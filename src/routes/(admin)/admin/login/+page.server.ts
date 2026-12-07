import { fail, redirect } from "@sveltejs/kit";
import { APIError } from "better-auth/api";
import * as v from "valibot";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema } from "#lib/schemas/common.ts";
import {
  getFormBool,
  getFormString,
  handleActionError,
  validationFail
} from "#lib/server/actions/helpers.ts";
import { isEditorialRole } from "#lib/server/auth/guards.ts";
import { auth } from "#lib/server/auth/index.ts";
import { checkRateLimit, getClientIp, hashIdentifier } from "#lib/server/services/rate-limit.ts";

const loginCredentialsSchema = v.object({
  email: v.pipe(v.string(), v.trim(), v.email("Enter a valid email address")),
  password: v.pipe(v.string(), v.minLength(1, "Password is required"))
});

const totpCodeSchema = v.object({
  code: v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app")
  )
});

const backupCodeSchema = v.object({
  code: v.pipe(v.string(), v.trim(), v.minLength(4, "Enter a valid backup code"))
});

export const load: PageServerLoad = ({ locals, url }) => {
  if (locals.user && locals.session) {
    redirect(303, locals.user.twoFactorEnabled ? "/admin" : "/admin/setup-2fa");
  }

  return {
    initialStep:
      url.searchParams.get("step") === "2fa" ? ("2fa" as const) : ("credentials" as const)
  };
};

export const actions: Actions = {
  login: async (event) => {
    const formData = await event.request.formData();
    const rawEmail = getFormString(formData, "email");
    const parsed = parseWithSchema(loginCredentialsSchema, {
      email: rawEmail,
      password: getFormString(formData, "password")
    });

    if (!parsed.success) {
      return validationFail(parsed);
    }

    const clientIp = getClientIp(event);
    const ipRate = checkRateLimit(`login-ip:${hashIdentifier(clientIp)}`, {
      limit: 25,
      windowMs: 15 * 60_000
    });
    if (!ipRate.allowed) {
      return fail(429, {
        error: `Too many sign-in attempts from your network. Try again in ${ipRate.retryAfterSeconds}s.`,
        email: parsed.data.email
      });
    }

    const rateKey = `login:${hashIdentifier(`${clientIp}:${parsed.data.email.toLowerCase()}`)}`;
    const rate = checkRateLimit(rateKey, { limit: 10, windowMs: 15 * 60_000 });
    if (!rate.allowed) {
      return fail(429, {
        error: `Too many sign-in attempts. Try again in ${rate.retryAfterSeconds}s.`,
        email: parsed.data.email
      });
    }

    try {
      const result = await auth.api.signInEmail({
        body: {
          email: parsed.data.email,
          password: parsed.data.password
        },
        headers: event.request.headers
      });

      if ("twoFactorRedirect" in result && result.twoFactorRedirect) {
        return {
          requiresTwoFactor: true,
          email: parsed.data.email
        };
      }

      if ("user" in result && result.user) {
        const userRole = (result.user as { role?: string | null }).role;
        if (!isEditorialRole(userRole)) {
          await auth.api.signOut({ headers: event.request.headers });
          return fail(403, {
            error: "Editorial privileges are required to access the admin portal",
            email: parsed.data.email
          });
        }
      }

      redirect(303, "/admin/setup-2fa");
    } catch (err) {
      if (err instanceof APIError) {
        return fail(400, {
          error: err.body?.message ?? "Invalid email or password",
          email: parsed.data.email
        });
      }
      return handleActionError(err);
    }
  },

  verifyTotp: async (event) => {
    const formData = await event.request.formData();
    const parsed = parseWithSchema(totpCodeSchema, {
      code: getFormString(formData, "code").replace(/\s+/g, "")
    });
    const trustDevice = getFormBool(formData, "trustDevice");

    if (!parsed.success) {
      return fail(400, {
        error: parsed.message,
        requiresTwoFactor: true
      });
    }

    const rateKey = `totp:${hashIdentifier(getClientIp(event))}`;
    const rate = checkRateLimit(rateKey, { limit: 10, windowMs: 15 * 60_000 });
    if (!rate.allowed) {
      return fail(429, {
        error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.`,
        requiresTwoFactor: true
      });
    }

    try {
      await auth.api.verifyTOTP({
        body: {
          code: parsed.data.code,
          trustDevice
        },
        headers: event.request.headers
      });
      redirect(303, "/admin");
    } catch (err) {
      if (err instanceof APIError) {
        return fail(400, {
          error: err.body?.message ?? "Invalid authenticator code",
          requiresTwoFactor: true
        });
      }
      return handleActionError(err);
    }
  },

  verifyBackupCode: async (event) => {
    const formData = await event.request.formData();
    const parsed = parseWithSchema(backupCodeSchema, {
      code: getFormString(formData, "code")
    });
    const trustDevice = getFormBool(formData, "trustDevice");

    if (!parsed.success) {
      return fail(400, {
        error: parsed.message,
        requiresTwoFactor: true,
        useBackupCode: true
      });
    }

    const rateKey = `totp:${hashIdentifier(getClientIp(event))}`;
    const rate = checkRateLimit(rateKey, { limit: 10, windowMs: 15 * 60_000 });
    if (!rate.allowed) {
      return fail(429, {
        error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.`,
        requiresTwoFactor: true,
        useBackupCode: true
      });
    }

    try {
      await auth.api.verifyBackupCode({
        body: {
          code: parsed.data.code,
          trustDevice
        },
        headers: event.request.headers
      });
      redirect(303, "/admin");
    } catch (err) {
      if (err instanceof APIError) {
        return fail(400, {
          error: err.body?.message ?? "Invalid or already-used backup code",
          requiresTwoFactor: true,
          useBackupCode: true
        });
      }
      return handleActionError(err);
    }
  }
};
