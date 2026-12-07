import { PUBLIC_SITE_NAME } from "$app/env/public";
import {
  listPublishedBoards,
  listPublishedGradesByBoard
} from "#lib/server/repositories/taxonomy.repo.ts";
import { buildGradePath } from "#lib/utils/slug.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = () => {
  const boards = listPublishedBoards();
  const primaryBoard = boards[0];
  const quickGrades = primaryBoard
    ? listPublishedGradesByBoard(primaryBoard.id)
        .slice(0, 12)
        .map((grade) => ({
          id: grade.id,
          shortName: grade.shortName,
          name: grade.name,
          urlPath: buildGradePath(primaryBoard.slug, grade.slug)
        }))
    : [];

  return {
    siteName: PUBLIC_SITE_NAME.trim() || "StudyHub",
    boards,
    quickGrades,
    currentYear: new Date().getFullYear()
  };
};
