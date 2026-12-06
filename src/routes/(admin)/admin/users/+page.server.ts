import { PUBLIC_SITE_URL } from "$app/env/public";
import { fail } from "@sveltejs/kit";
import { APIError } from "better-auth/api";
import { and, desc, eq, isNull, like, or, sql, type SQL } from "drizzle-orm";
import * as v from "valibot";
import { parseWithSchema, requiredTextSchema } from "#lib/schemas/common.ts";
import {
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody
} from "#lib/server/actions/helpers.ts";
import { requireAdmin, requireAdminPage } from "#lib/server/auth/guards.ts";
import { auth } from "#lib/server/auth/index.ts";
import { db } from "#lib/server/db/index.ts";
import { user, type UserRole } from "#lib/server/db/schema/auth.ts";
import { sendEditorialInviteEmail } from "#lib/server/services/email.ts";
import type { Actions, PageServerLoad } from "./$types";

const PAGE_SIZE = 25;

const userRoleSchema = v.picklist(["admin", "editor"] as const);

const inviteUserSchema = v.object({
  name: requiredTextSchema("Full name", 120),
  email: v.pipe(
    v.string(),
    v.trim(),
    v.email("Enter a valid email address"),
    v.maxLength(160, "Email must be at most 160 characters")
  ),
  role: userRoleSchema
});

const setRoleSchema = v.object({
  userId: requiredTextSchema("User ID", 120),
  role: userRoleSchema
});

const toggleBanSchema = v.object({
  userId: requiredTextSchema("User ID", 120),
  action: v.picklist(["ban", "unban"] as const),
  banReason: v.optional(
    v.pipe(v.string(), v.trim(), v.maxLength(300, "Reason must be at most 300 characters")),
    ""
  )
});

function generateTempPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*-_";
  const all = upper + lower + digits + symbols;

  const pick = (charset: string) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return charset[buf[0] % charset.length] ?? charset[0] ?? "A";
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < 18) {
    chars.push(pick(all));
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    const temp = chars[i];
    chars[i] = chars[j] ?? chars[i] ?? "a";
    chars[j] = temp ?? chars[j] ?? "a";
  }

  return chars.join("");
}

function handleAuthActionError(err: unknown) {
  if (err instanceof APIError) {
    const status = err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 400;
    const bodyMessage =
      typeof err.body?.message === "string" && err.body.message.trim()
        ? err.body.message
        : err.message || "User management request failed";
    const code = typeof err.body?.code === "string" ? err.body.code : "AUTH_API_ERROR";

    return fail<ActionFailureBody>(status, {
      error: bodyMessage,
      code
    });
  }

  return handleActionError(err);
}

export const load: PageServerLoad = ({ locals, url }) => {
  const { user: currentUser } = requireAdminPage(locals);

  const q = (url.searchParams.get("q") ?? "").trim();
  const rawRole = url.searchParams.get("role") ?? "all";
  const role: UserRole | "all" = rawRole === "admin" || rawRole === "editor" ? rawRole : "all";

  const rawStatus = url.searchParams.get("status") ?? "all";
  const status: "all" | "active" | "banned" =
    rawStatus === "active" || rawStatus === "banned" ? rawStatus : "all";

  const parsedPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const conditions: SQL[] = [];
  if (q) {
    const pattern = `%${q}%`;
    const searchCond = or(like(user.name, pattern), like(user.email, pattern));
    if (searchCond) conditions.push(searchCond);
  }
  if (role !== "all") {
    conditions.push(eq(user.role, role));
  }
  if (status === "active") {
    const activeCond = or(eq(user.banned, false), isNull(user.banned));
    if (activeCond) conditions.push(activeCond);
  } else if (status === "banned") {
    conditions.push(eq(user.banned, true));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const countRow = db
    .select({ count: sql<number>`count(*)` })
    .from(user)
    .where(whereClause)
    .get();
  const total = countRow?.count ?? 0;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const users = db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      twoFactorEnabled: user.twoFactorEnabled,
      createdAt: user.createdAt
    })
    .from(user)
    .where(whereClause)
    .orderBy(desc(user.createdAt))
    .limit(PAGE_SIZE)
    .offset(offset)
    .all();

  return {
    users,
    total,
    page: currentPage,
    totalPages,
    pageSize: PAGE_SIZE,
    currentUserId: currentUser.id,
    filters: { q, role, status }
  };
};

export const actions: Actions = {
  invite: async ({ locals, request, url }) => {
    requireAdmin(locals);

    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(inviteUserSchema, {
        name: getFormString(formData, "name"),
        email: getFormString(formData, "email").toLowerCase(),
        role: getFormString(formData, "role")
      });

      if (!parsed.success) {
        return validationFail(parsed);
      }

      const tempPassword = generateTempPassword();
      const created = await auth.api.createUser({
        headers: request.headers,
        body: {
          name: parsed.data.name,
          email: parsed.data.email,
          password: tempPassword,
          role: parsed.data.role
        }
      });

      const baseUrl = (PUBLIC_SITE_URL.trim() || url.origin).replace(/\/+$/, "");
      const loginUrl = `${baseUrl}/admin/login`;

      let emailSent = true;
      let emailWarning: string | null = null;
      try {
        await sendEditorialInviteEmail({
          to: created.user.email,
          name: created.user.name,
          role: parsed.data.role,
          tempPassword,
          loginUrl
        });
      } catch (emailErr) {
        emailSent = false;
        emailWarning =
          emailErr instanceof Error
            ? `User created, but invite email could not be sent (${emailErr.message}). Share the temporary password manually.`
            : "User created, but invite email could not be sent. Share the temporary password manually.";
      }

      return {
        invited: true as const,
        user: {
          id: created.user.id,
          name: created.user.name,
          email: created.user.email,
          role: parsed.data.role
        },
        tempPassword,
        emailSent,
        emailWarning
      };
    } catch (err) {
      return handleAuthActionError(err);
    }
  },

  setRole: async ({ locals, request }) => {
    const { user: currentUser } = requireAdmin(locals);

    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(setRoleSchema, {
        userId: getFormString(formData, "userId"),
        role: getFormString(formData, "role")
      });

      if (!parsed.success) {
        return validationFail(parsed);
      }

      if (parsed.data.userId === currentUser.id && parsed.data.role !== "admin") {
        return fail<ActionFailureBody>(400, {
          error: "You cannot demote your own administrator account",
          code: "SELF_DEMOTION_FORBIDDEN"
        });
      }

      await auth.api.setRole({
        headers: request.headers,
        body: {
          userId: parsed.data.userId,
          role: parsed.data.role
        }
      });

      return {
        roleUpdated: true as const,
        userId: parsed.data.userId,
        role: parsed.data.role
      };
    } catch (err) {
      return handleAuthActionError(err);
    }
  },

  toggleBan: async ({ locals, request }) => {
    const { user: currentUser } = requireAdmin(locals);

    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(toggleBanSchema, {
        userId: getFormString(formData, "userId"),
        action: getFormString(formData, "action"),
        banReason: getFormString(formData, "banReason")
      });

      if (!parsed.success) {
        return validationFail(parsed);
      }

      if (parsed.data.userId === currentUser.id) {
        return fail<ActionFailureBody>(400, {
          error: "You cannot suspend or unsuspend your own account",
          code: "SELF_BAN_FORBIDDEN"
        });
      }

      if (parsed.data.action === "ban") {
        await auth.api.banUser({
          headers: request.headers,
          body: {
            userId: parsed.data.userId,
            banReason: parsed.data.banReason || "Suspended by administrator"
          }
        });
      } else {
        await auth.api.unbanUser({
          headers: request.headers,
          body: {
            userId: parsed.data.userId
          }
        });
      }

      return {
        banUpdated: true as const,
        userId: parsed.data.userId,
        banned: parsed.data.action === "ban"
      };
    } catch (err) {
      return handleAuthActionError(err);
    }
  }
};
