import { fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { articleInputSchema } from "#lib/schemas/content.ts";
import {
  getFormJson,
  getFormOptionalString,
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage } from "#lib/server/auth/guards.ts";
import { createArticle } from "#lib/server/repositories/articles.repo.ts";
import { listMediaAssets } from "#lib/server/repositories/media.repo.ts";
import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import { syncArticleSearchIndex } from "#lib/server/services/search.ts";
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

export const load: PageServerLoad = ({ locals }) => {
  requireEditorialPage(locals);
  return {
    tree: getTaxonomyTree(false),
    publicImages: getPublicImages()
  };
};

export const actions: Actions = {
  default: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    try {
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

      const created = createArticle(parsed.data, user.id);
      syncArticleSearchIndex(created.article.id);
      redirect(303, `/admin/articles/${created.article.id}?saved=1`);
    } catch (err) {
      return handleActionError(err);
    }
  }
};
