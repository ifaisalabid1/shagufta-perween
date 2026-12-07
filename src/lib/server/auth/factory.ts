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
}

export function createAuth(options: CreateAuthOptions) {
  return betterAuth({
    appName: options.appName,
    baseURL: options.baseURL,
    secret: options.secret,
    trustedOrigins: options.trustedOrigins,
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"]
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
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5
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
