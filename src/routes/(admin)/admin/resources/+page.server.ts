import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import { resourceTypeSchema } from "#lib/schemas/content.ts";
import {
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import type { PublishStatus, ResourceType } from "#lib/server/db/schema/content.ts";
import { deleteResource, listResources } from "#lib/server/repositories/resources.repo.ts";
import { listBoards } from "#lib/server/repositories/taxonomy.repo.ts";
import { removeSearchEntry } from "#lib/server/services/search.ts";

const PAGE_SIZE = 20;

export const load: PageServerLoad = ({ locals, url }) => {
  requireEditorialPage(locals);

  const q = (url.searchParams.get("q") ?? "").trim();
  const rawType = url.searchParams.get("resourceType") ?? "";
  const typeCheck = parseWithSchema(resourceTypeSchema, rawType);
  const resourceType: ResourceType | undefined = typeCheck.success ? typeCheck.data : undefined;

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

  const rows = listResources({
    search: q || undefined,
    resourceType,
    status,
    boardId,
    limit: PAGE_SIZE + 1,
    offset
  });
  const hasNextPage = rows.length > PAGE_SIZE;

  return {
    resources: rows.slice(0, PAGE_SIZE),
    boards: listBoards(),
    filters: {
      q,
      resourceType: resourceType ?? ("all" as const),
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
      return permissionDenied("delete study resources");
    }
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(uuidSchema, getFormString(formData, "id"));
      if (!parsed.success) return validationFail(parsed);

      const deleted = deleteResource(parsed.data);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Resource not found",
          code: "RESOURCE_NOT_FOUND"
        });
      }

      removeSearchEntry("resource", parsed.data);
      return { ok: true, message: "Resource deleted" };
    } catch (err) {
      return handleActionError(err);
    }
  }
};
