import { adminClient, twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/svelte";
import { ac, authRoles } from "./auth/permissions";

export const authClient = createAuthClient({
  plugins: [
    adminClient({
      ac,
      roles: authRoles
    }),
    twoFactorClient({
      onTwoFactorRedirect() {
        window.location.href = "/admin/login?step=2fa";
      }
    })
  ]
});
