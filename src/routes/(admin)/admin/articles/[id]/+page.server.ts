import { error, fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import { articleInputSchema } from "#lib/schemas/content.ts";
import {
  getFormJson,
  getFormOptionalString,
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import {
  deleteArticle,
  getArticleById,
  updateArticle
} from "#lib/server/repositories/articles.repo.ts";
import { listMediaAssets } from "#lib/server/repositories/media.repo.ts";
import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import { removeSearchEntry, syncArticleSearchIndex } from "#lib/server/services/search.ts";
import { buildCfImageUrl, resolvePublicImageUrl } from "#lib/utils/images.ts";

function getPublicImages() {
  return listMediaAssets({ bucket: "public", limit: 100 }).map((img) => ({
    objectKey: img.objectKey,
    fileName: img.fileName,
    altText: img.altText,
    previewUrl: buildCfImageUrl(img.objectKey, { width: 320, quality: 75 }),
    publicUrl: resolvePublicImageUrl(img.objectKey)
  }));
}

export const load: PageServerLoad = ({ locals, params, url }) => {
  requireEditorialPage(locals);

  const idCheck = parseWithSchema(uuidSchema, params.id);
  if (!idCheck.success) {
    error(404, "Article not found");
  }

  const article = getArticleById(idCheck.data);
  if (!article) {
    error(404, "Article not found");
  }

  return {
    article,
    tree: getTaxonomyTree(false),
    publicImages: getPublicImages(),
    saved: url.searchParams.get("saved") === "1"
  };
};

export const actions: Actions = {
  save: async ({ locals, params, request }) => {
    requireEditorial(locals);
    try {
      const idCheck = parseWithSchema(uuidSchema, params.id);
      if (!idCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "Article not found",
          code: "ARTICLE_NOT_FOUND"
        });
      }

      const formData = await request.formData();
      const bodyJson = getFormJson(formData, "bodyJson", { type: "doc", content: [] });
      const faqJson = getFormJson(formData, "faqJson", []);

      if (bodyJson === Symbol.for("INVALID_JSON") || faqJson === Symbol.for("INVALID_JSON")) {
        return fail<ActionFailureBody>(400, {
          error: "Malformed rich-text or FAQ JSON payload",
          code: "INVALID_JSON"
        });
      }

      const parsed = parseWithSchema(articleInputSchema, {
        boardId: getFormString(formData, "boardId"),
        gradeId: getFormString(formData, "gradeId"),
        subjectId: getFormString(formData, "subjectId"),
        chapterId: getFormOptionalString(formData, "chapterId"),
        articleType: getFormString(formData, "articleType"),
        slug: getFormString(formData, "slug"),
        title: getFormString(formData, "title"),
        summary: getFormString(formData, "summary"),
        bodyJson,
        faqJson,
        coverImageKey: getFormOptionalString(formData, "coverImageKey"),
        seoTitle: getFormString(formData, "seoTitle"),
        seoDescription: getFormString(formData, "seoDescription"),
        status: getFormString(formData, "status") || "draft"
      });
      if (!parsed.success) return validationFail(parsed);

      const updated = updateArticle(idCheck.data, parsed.data);
      syncArticleSearchIndex(updated.article.id);
      return { ok: true, message: "Article saved" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  delete: ({ locals, params }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { content: ["delete"] })) {
      return permissionDenied("delete study articles");
    }
    try {
      const idCheck = parseWithSchema(uuidSchema, params.id);
      if (!idCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "Article not found",
          code: "ARTICLE_NOT_FOUND"
        });
      }

      const deleted = deleteArticle(idCheck.data);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Article not found",
          code: "ARTICLE_NOT_FOUND"
        });
      }

      removeSearchEntry("article", idCheck.data);
      redirect(303, "/admin/articles");
    } catch (err) {
      return handleActionError(err);
    }
  }
};
