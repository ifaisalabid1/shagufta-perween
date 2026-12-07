import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import { mcqDifficultySchema } from "#lib/schemas/mcq.ts";
import {
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import type { PublishStatus } from "#lib/server/db/schema/content.ts";
import type { McqDifficulty } from "#lib/server/db/schema/mcq.ts";
import { deleteMcqTest, listMcqTests } from "#lib/server/repositories/mcq.repo.ts";
import { listBoards } from "#lib/server/repositories/taxonomy.repo.ts";
import { removeSearchEntry } from "#lib/server/services/search.ts";

const PAGE_SIZE = 20;

export const load: PageServerLoad = ({ locals, url }) => {
  requireEditorialPage(locals);

  const q = (url.searchParams.get("q") ?? "").trim();
  const rawDifficulty = url.searchParams.get("difficulty") ?? "";
  const diffCheck = parseWithSchema(mcqDifficultySchema, rawDifficulty);
  const difficulty: McqDifficulty | undefined = diffCheck.success ? diffCheck.data : undefined;

  const rawStatus = url.searchParams.get("status");
  const status: PublishStatus | undefined =
    rawStatus === "draft" || rawStatus === "published" || rawStatus === "archived"
      ? rawStatus
      : undefined;

  const rawBoard = url.searchParams.get("boardId") ?? "";
  const boardCheck = parseWithSchema(uuidSchema, rawBoard);
  const boardId = boardCheck.success ? boardCheck.data : undefined;

  const parsedPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const rows = listMcqTests({
    search: q || undefined,
    difficulty,
    status,
    boardId,
    limit: PAGE_SIZE + 1,
    offset
  });
  const hasNextPage = rows.length > PAGE_SIZE;

  return {
    tests: rows.slice(0, PAGE_SIZE),
    boards: listBoards(),
    filters: {
      q,
      difficulty: difficulty ?? ("all" as const),
      status: status ?? ("all" as const),
      boardId: boardId ?? ("all" as const),
      page
    },
    hasNextPage
  };
};

export const actions: Actions = {
  delete: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { mcq: ["delete"] })) {
      return permissionDenied("delete MCQ tests");
    }
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(uuidSchema, getFormString(formData, "id"));
      if (!parsed.success) return validationFail(parsed);

      const deleted = deleteMcqTest(parsed.data);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

      removeSearchEntry("mcq", parsed.data);
      return { ok: true, message: "MCQ test deleted" };
    } catch (err) {
      return handleActionError(err);
    }
  }
};
