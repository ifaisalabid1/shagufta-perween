import { AUTH_CLIENT_IP_HEADER, BETTER_AUTH_SECRET, BETTER_AUTH_URL } from "$app/env/private";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_URL } from "$app/env/public";
import { getRequestEvent } from "$app/server";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { db } from "../db";
import { sendPasswordResetEmail } from "../services/email";
import { createAuth } from "./factory";

export const auth = createAuth({
  db,
  secret: BETTER_AUTH_SECRET,
  baseURL: BETTER_AUTH_URL,
  appName: PUBLIC_SITE_NAME,
  trustedOrigins: [BETTER_AUTH_URL, PUBLIC_SITE_URL],
  clientIpHeader: AUTH_CLIENT_IP_HEADER,
  sendResetPassword: async ({ user, url }) => {
    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      url
    });
  },
  extraPlugins: [sveltekitCookies(getRequestEvent)]
});
