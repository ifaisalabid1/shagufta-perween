import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import { articleTypeSchema } from "#lib/schemas/content.ts";
import {
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import type { ArticleType, PublishStatus } from "#lib/server/db/schema/content.ts";
import { deleteArticle, listArticles } from "#lib/server/repositories/articles.repo.ts";
import { listBoards } from "#lib/server/repositories/taxonomy.repo.ts";
import { removeSearchEntry } from "#lib/server/services/search.ts";

const PAGE_SIZE = 20;

export const load: PageServerLoad = ({ locals, url }) => {
  requireEditorialPage(locals);

  const q = (url.searchParams.get("q") ?? "").trim();
  const rawType = url.searchParams.get("articleType") ?? "";
  const typeCheck = parseWithSchema(articleTypeSchema, rawType);
  const articleType: ArticleType | undefined = typeCheck.success ? typeCheck.data : undefined;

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

  const rows = listArticles({
    search: q || undefined,
    articleType,
    status,
    boardId,
    limit: PAGE_SIZE + 1,
    offset
  });
  const hasNextPage = rows.length > PAGE_SIZE;

  return {
    articles: rows.slice(0, PAGE_SIZE),
    boards: listBoards(),
    filters: {
      q,
      articleType: articleType ?? ("all" as const),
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
    if (!hasPermission(user.role, { content: ["delete"] })) {
      return permissionDenied("delete study articles");
    }
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(uuidSchema, getFormString(formData, "id"));
      if (!parsed.success) return validationFail(parsed);

      const deleted = deleteArticle(parsed.data);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Article not found",
          code: "ARTICLE_NOT_FOUND"
        });
      }

      removeSearchEntry("article", parsed.data);
      return { ok: true, message: "Article deleted" };
    } catch (err) {
      return handleActionError(err);
    }
  }
};
