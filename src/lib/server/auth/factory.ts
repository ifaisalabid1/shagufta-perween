import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { admin, twoFactor } from "better-auth/plugins";
import { ac, authRoles } from "../../auth/permissions";
import type { AppDatabase } from "../db/client";
import * as schema from "../db/schema";

export interface CreateAuthOptions {
  db: AppDatabase;
  secret: string;
  baseURL: string;
  appName: string;
  trustedOrigins?: string[];
  sendResetPassword?: (data: {
    user: { id: string; name: string; email: string };
    url: string;
    token: string;
  }) => Promise<void>;
  extraPlugins?: BetterAuthPlugin[];
  /**
   * The single header holding the real client IP. It must be one your proxy sets and
   * overwrites (Cloudflare's cf-connecting-ip, or x-real-ip from your own nginx), and it
   * should match the adapter's ADDRESS_HEADER. Never use x-forwarded-for: its left-most
   * value is client-controlled.
   */
  clientIpHeader?: string;
}

export function createAuth(options: CreateAuthOptions) {
  return betterAuth({
    appName: options.appName,
    baseURL: options.baseURL,
    secret: options.secret,
    trustedOrigins: options.trustedOrigins,
    advanced: {
      ipAddress: {
        ipAddressHeaders: [options.clientIpHeader?.trim().toLowerCase() || "cf-connecting-ip"]
      }
    },
    database: drizzleAdapter(options.db, {
      provider: "sqlite",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        twoFactor: schema.twoFactor
      }
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: options.sendResetPassword
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh daily
      // Disabled so bans, role changes, 2FA enrolment and session revocation take effect
      // on the next request. Only admin users carry a session, so the per-request
      // SQLite lookup is negligible.
      cookieCache: {
        enabled: false
      }
    },
    plugins: [
      admin({
        ac,
        roles: authRoles,
        defaultRole: "editor",
        adminRoles: ["admin"]
      }),
      twoFactor({
        issuer: options.appName,
        skipVerificationOnEnable: false
      }),
      ...(options.extraPlugins ?? [])
    ]
  });
}
