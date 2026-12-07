import { error, fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import { resourceInputSchema } from "#lib/schemas/content.ts";
import {
  getFormBool,
  getFormJson,
  getFormOptionalString,
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import { listMediaAssets } from "#lib/server/repositories/media.repo.ts";
import {
  deleteResource,
  getResourceById,
  updateResource
} from "#lib/server/repositories/resources.repo.ts";
import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import { removeSearchEntry, syncResourceSearchIndex } from "#lib/server/services/search.ts";
import { buildCfImageUrl, resolvePublicImageUrl } from "#lib/utils/images.ts";

function getPdfAssets() {
  return listMediaAssets({
    bucket: "private",
    mimePrefix: "application/pdf",
    limit: 200
  }).map((asset) => ({
    id: asset.id,
    fileName: asset.fileName,
    sizeBytes: asset.sizeBytes,
    pageCount: asset.pageCount
  }));
}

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
    error(404, "Resource not found");
  }

  const resource = getResourceById(idCheck.data);
  if (!resource) {
    error(404, "Resource not found");
  }

  return {
    resource,
    tree: getTaxonomyTree(false),
    pdfAssets: getPdfAssets(),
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
          error: "Resource not found",
          code: "RESOURCE_NOT_FOUND"
        });
      }

      const formData = await request.formData();
      const bodyJson = getFormJson(formData, "bodyJson", { type: "doc", content: [] });
      if (bodyJson === Symbol.for("INVALID_JSON")) {
        return fail<ActionFailureBody>(400, {
          error: "Malformed rich-text JSON payload",
          code: "INVALID_JSON"
        });
      }

      const parsed = parseWithSchema(resourceInputSchema, {
        boardId: getFormString(formData, "boardId"),
        gradeId: getFormString(formData, "gradeId"),
        subjectId: getFormString(formData, "subjectId"),
        chapterId: getFormOptionalString(formData, "chapterId"),
        resourceType: getFormString(formData, "resourceType"),
        slug: getFormString(formData, "slug"),
        title: getFormString(formData, "title"),
        description: getFormString(formData, "description"),
        academicYear: getFormOptionalString(formData, "academicYear"),
        hasSolutions: getFormBool(formData, "hasSolutions"),
        bodyJson,
        pdfAssetId: getFormString(formData, "pdfAssetId"),
        solutionAssetId: getFormOptionalString(formData, "solutionAssetId"),
        previewImageKey: getFormOptionalString(formData, "previewImageKey"),
        seoTitle: getFormString(formData, "seoTitle"),
        seoDescription: getFormString(formData, "seoDescription"),
        status: getFormString(formData, "status") || "draft"
      });
      if (!parsed.success) return validationFail(parsed);

      const updated = updateResource(idCheck.data, parsed.data);
      syncResourceSearchIndex(updated.resource.id);
      return { ok: true, message: "Resource saved" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  delete: ({ locals, params }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { content: ["delete"] })) {
      return permissionDenied("delete study resources");
    }
    try {
      const idCheck = parseWithSchema(uuidSchema, params.id);
      if (!idCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "Resource not found",
          code: "RESOURCE_NOT_FOUND"
        });
      }

      const deleted = deleteResource(idCheck.data);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Resource not found",
          code: "RESOURCE_NOT_FOUND"
        });
      }

      removeSearchEntry("resource", idCheck.data);
      redirect(303, "/admin/resources");
    } catch (err) {
      return handleActionError(err);
    }
  }
};
