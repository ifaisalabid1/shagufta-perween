import { PUBLIC_SITE_NAME } from "$app/env/public";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = ({ locals }) => {
  return {
    user: locals.user,
    siteName: PUBLIC_SITE_NAME.trim() || "StudyHub"
  };
};
