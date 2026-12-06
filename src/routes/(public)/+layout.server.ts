import { PUBLIC_SITE_NAME } from "$app/env/public";
import { listPublishedBoards } from "#lib/server/repositories/taxonomy.repo.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = () => {
  return {
    siteName: PUBLIC_SITE_NAME.trim() || "StudyHub",
    boards: listPublishedBoards(),
    currentYear: new Date().getFullYear()
  };
};
