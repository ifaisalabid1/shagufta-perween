import { fail } from "@sveltejs/kit";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { redirectInputSchema } from "#lib/schemas/seo.ts";
import {
  getFormInt,
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody
} from "#lib/server/actions/helpers.ts";
import { requireAdmin, requireAdminPage } from "#lib/server/auth/guards.ts";
import {
  countRedirects,
  deleteRedirect,
  listRedirects,
  upsertRedirect
} from "#lib/server/repositories/redirects.repo.ts";
import type { Actions, PageServerLoad } from "./$types";

const PAGE_SIZE = 25;

export const load: PageServerLoad = ({ locals, url }) => {
  requireAdminPage(locals);

  const q = (url.searchParams.get("q") ?? "").trim();
  const parsedPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const total = countRedirects(q || undefined);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const items = listRedirects({
    search: q || undefined,
    limit: PAGE_SIZE,
    offset
  });

  return {
    items,
    total,
    page: currentPage,
    totalPages,
    pageSize: PAGE_SIZE,
    filters: { q }
  };
};

export const actions: Actions = {
  upsert: async ({ locals, request }) => {
    requireAdmin(locals);

    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(redirectInputSchema, {
        fromPath: getFormString(formData, "fromPath"),
        toPath: getFormString(formData, "toPath"),
        statusCode: getFormInt(formData, "statusCode", 301)
      });

      if (!parsed.success) {
        return validationFail(parsed);
      }

      const saved = upsertRedirect(parsed.data);
      return { saved: true as const, redirect: saved };
    } catch (err) {
      return handleActionError(err);
    }
  },

  delete: async ({ locals, request }) => {
    requireAdmin(locals);

    try {
      const formData = await request.formData();
      const id = getFormString(formData, "id");
      if (!id) {
        return fail<ActionFailureBody>(400, {
          error: "Redirect ID is required",
          code: "VALIDATION_ERROR"
        });
      }

      const deleted = deleteRedirect(id);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Redirect rule not found",
          code: "REDIRECT_NOT_FOUND"
        });
      }

      return { deleted: true as const, id };
    } catch (err) {
      return handleActionError(err);
    }
  }
};
