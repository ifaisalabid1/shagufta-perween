import { PUBLIC_SITE_NAME } from "$app/env/public";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = ({ locals }) => {
  const user = locals.user
    ? {
        id: locals.user.id,
        name: locals.user.name,
        email: locals.user.email,
        role: locals.user.role,
        twoFactorEnabled: Boolean(locals.user.twoFactorEnabled)
      }
    : null;

  return {
    user,
    siteName: PUBLIC_SITE_NAME.trim() || "StudyHub"
  };
};
