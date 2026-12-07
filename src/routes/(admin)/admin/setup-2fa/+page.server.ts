import { fail, redirect } from "@sveltejs/kit";
import { APIError } from "better-auth/api";
import QRCode from "qrcode";
import * as v from "valibot";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { getFormString, handleActionError } from "#lib/server/actions/helpers.ts";
import {
  requireEditorialSessionOnly,
  requireEditorialSessionPage
} from "#lib/server/auth/guards.ts";
import { auth } from "#lib/server/auth/index.ts";
import { checkRateLimit, getClientIp, hashIdentifier } from "#lib/server/services/rate-limit.ts";

const passwordConfirmSchema = v.object({
  password: v.pipe(v.string(), v.minLength(1, "Current password is required"))
});

const verifyCodeSchema = v.object({
  code: v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^\d{6}$/, "Enter the 6-digit code shown in your authenticator app")
  )
});

export const load: PageServerLoad = ({ locals }) => {
  const ctx = requireEditorialSessionPage(locals);
  if (ctx.user.twoFactorEnabled) {
    redirect(303, "/admin");
  }

  return {
    user: {
      name: ctx.user.name,
      email: ctx.user.email
    }
  };
};

export const actions: Actions = {
  generate: async (event) => {
    const { user } = requireEditorialSessionOnly(event.locals);
    const rate = checkRateLimit(
      `2fa-setup-gen:${hashIdentifier(`${getClientIp(event)}:${user.id}`)}`,
      { limit: 10, windowMs: 15 * 60_000 }
    );
    if (!rate.allowed) {
      return fail(429, {
        error: `Too many 2FA setup attempts. Try again in ${rate.retryAfterSeconds}s.`
      });
    }
    const formData = await event.request.formData();
    const parsed = parseWithSchema(passwordConfirmSchema, {
      password: getFormString(formData, "password")
    });

    if (!parsed.success) {
      return fail(400, { error: parsed.message });
    }

    try {
      const result = await auth.api.enableTwoFactor({
        body: { password: parsed.data.password },
        headers: event.request.headers
      });

      if (!("totpURI" in result)) {
        return fail(500, { error: "TOTP setup is not enabled on the authentication server" });
      }

      const qrDataUrl = await QRCode.toDataURL(result.totpURI, {
        width: 240,
        margin: 1
      });
      const manualSecret = new URL(result.totpURI).searchParams.get("secret") ?? "";

      return {
        qrDataUrl,
        manualSecret,
        backupCodes: result.backupCodes
      };
    } catch (err) {
      if (err instanceof APIError) {
        return fail(400, {
          error: err.body?.message ?? "Incorrect password. Unable to initialize 2FA."
        });
      }
      return handleActionError(err);
    }
  },

  confirm: async (event) => {
    const { user } = requireEditorialSessionOnly(event.locals);
    const rate = checkRateLimit(
      `2fa-setup-verify:${hashIdentifier(`${getClientIp(event)}:${user.id}`)}`,
      { limit: 10, windowMs: 15 * 60_000 }
    );
    if (!rate.allowed) {
      return fail(429, {
        error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.`
      });
    }
    const formData = await event.request.formData();
    const parsed = parseWithSchema(verifyCodeSchema, {
      code: getFormString(formData, "code").replace(/\s+/g, "")
    });

    if (!parsed.success) {
      return fail(400, { error: parsed.message });
    }

    try {
      await auth.api.verifyTOTP({
        body: {
          code: parsed.data.code,
          trustDevice: true
        },
        headers: event.request.headers
      });
      redirect(303, "/admin");
    } catch (err) {
      if (err instanceof APIError) {
        return fail(400, {
          error: err.body?.message ?? "Invalid 6-digit code. Check your clock and try again."
        });
      }
      return handleActionError(err);
    }
  }
};
