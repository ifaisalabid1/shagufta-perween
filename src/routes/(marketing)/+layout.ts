import { PUBLIC_SITE_NAME } from "$app/env/public";
import type { LayoutLoad } from "./$types";

export const prerender = true;

export const load: LayoutLoad = () => {
  return {
    siteName: PUBLIC_SITE_NAME.trim() || "StudyHub",
    currentYear: new Date().getFullYear()
  };
};
