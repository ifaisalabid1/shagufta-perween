import { fail } from "@sveltejs/kit";
import { APIError } from "better-auth/api";
import * as v from "valibot";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { handleActionError } from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage } from "#lib/server/auth/guards.ts";
import { auth } from "#lib/server/auth/index.ts";
import { checkRateLimit, getClientIp, hashIdentifier } from "#lib/server/services/rate-limit.ts";

const changePasswordSchema = v.pipe(
  v.object({
    currentPassword: v.pipe(v.string(), v.minLength(1, "Current password is required")),
    newPassword: v.pipe(
      v.string(),
      v.minLength(12, "New password must be at least 12 characters"),
      v.maxLength(128, "New password must be at most 128 characters")
    ),
    confirmPassword: v.string()
  }),
  v.forward(
    v.partialCheck(
      [["newPassword"], ["confirmPassword"]],
      (input) => input.newPassword === input.confirmPassword,
      "New passwords do not match"
    ),
    ["confirmPassword"]
  ),
  v.forward(
    v.partialCheck(
      [["currentPassword"], ["newPassword"]],
      (input) => input.currentPassword !== input.newPassword,
      "New password must be different from the current one"
    ),
    ["newPassword"]
  )
);

/** Passwords are read verbatim: unlike getFormString, no trimming. */
function rawField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export const load: PageServerLoad = ({ locals }) => {
  const { user } = requireEditorialPage(locals);
  return {
    account: {
      name: user.name,
      email: user.email,
      role: user.role ?? "editor"
    }
  };
};

export const actions: Actions = {
  changePassword: async (event) => {
    const { user } = requireEditorial(event.locals);

    const rate = checkRateLimit(
      `change-password:${hashIdentifier(`${getClientIp(event)}:${user.id}`)}`,
      {
        limit: 5,
        windowMs: 15 * 60_000
      }
    );
    if (!rate.allowed) {
      return fail(429, {
        error: `Too many attempts. Try again in ${rate.retryAfterSeconds}s.`
      });
    }

    const formData = await event.request.formData();
    const parsed = parseWithSchema(changePasswordSchema, {
      currentPassword: rawField(formData, "currentPassword"),
      newPassword: rawField(formData, "newPassword"),
      confirmPassword: rawField(formData, "confirmPassword")
    });
    if (!parsed.success) {
      return fail(400, { error: parsed.message });
    }

    try {
      await auth.api.changePassword({
        body: {
          currentPassword: parsed.data.currentPassword,
          newPassword: parsed.data.newPassword,
          // Sign out every other device; the current session is re-issued by Better-Auth
          revokeOtherSessions: true
        },
        headers: event.request.headers
      });
      return { passwordChanged: true as const };
    } catch (err) {
      if (err instanceof APIError) {
        return fail(400, {
          error:
            err.body?.code === "INVALID_PASSWORD"
              ? "Current password is incorrect"
              : (err.body?.message ?? "Unable to change password")
        });
      }
      return handleActionError(err);
    }
  }
};
