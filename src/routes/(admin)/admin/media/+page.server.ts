import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { optionalTextSchema, parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import { confirmUploadSchema, presignUploadSchema } from "#lib/schemas/media.ts";
import {
  getFormInt,
  getFormOptionalInt,
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import type { StorageBucketKind } from "#lib/server/db/schema/media.ts";
import {
  createMediaAsset,
  deleteMediaAsset,
  isMediaAssetReferenced,
  listMediaAssets,
  updateMediaAssetAltText
} from "#lib/server/repositories/media.repo.ts";
import {
  buildObjectKey,
  createPresignedUploadUrl,
  deleteObject,
  isR2Configured,
  statObject,
  validateUploadRequest
} from "#lib/server/services/storage.ts";
import { buildCfImageUrl, resolvePublicImageUrl } from "#lib/utils/images.ts";

const PAGE_SIZE = 24;

export const load: PageServerLoad = ({ locals, url }) => {
  requireEditorialPage(locals);

  const rawBucket = url.searchParams.get("bucket");
  const bucket: StorageBucketKind | undefined =
    rawBucket === "private" || rawBucket === "public" ? rawBucket : undefined;
  const q = (url.searchParams.get("q") ?? "").trim();
  const parsedPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const rows = listMediaAssets({
    bucket,
    search: q || undefined,
    limit: PAGE_SIZE + 1,
    offset
  });
  const hasNextPage = rows.length > PAGE_SIZE;

  const assets = rows.slice(0, PAGE_SIZE).map((asset) => ({
    ...asset,
    previewUrl:
      asset.bucket === "public"
        ? buildCfImageUrl(asset.objectKey, { width: 400, quality: 75 })
        : null,
    publicUrl: asset.bucket === "public" ? resolvePublicImageUrl(asset.objectKey) : null,
    inUse: isMediaAssetReferenced(asset.id)
  }));

  return {
    assets,
    r2Configured: isR2Configured(),
    filters: {
      bucket: bucket ?? ("all" as const),
      q,
      page
    },
    hasNextPage
  };
};

export const actions: Actions = {
  presign: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      if (!isR2Configured()) {
        return fail<ActionFailureBody>(503, {
          error: "Cloudflare R2 is not configured. Set R2_* environment variables first.",
          code: "R2_NOT_CONFIGURED"
        });
      }

      const formData = await request.formData();
      const rawBucket = getFormString(formData, "bucket");
      const category = rawBucket === "private" ? "pdfs" : rawBucket === "public" ? "images" : "";

      const parsed = parseWithSchema(presignUploadSchema, {
        bucket: rawBucket,
        category,
        fileName: getFormString(formData, "fileName"),
        mimeType: getFormString(formData, "mimeType"),
        sizeBytes: getFormInt(formData, "sizeBytes", 0)
      });
      if (!parsed.success) return validationFail(parsed);

      const validation = validateUploadRequest({
        bucket: parsed.data.bucket,
        mimeType: parsed.data.mimeType,
        sizeBytes: parsed.data.sizeBytes
      });
      if (!validation.ok) {
        return fail<ActionFailureBody>(400, {
          error: validation.message,
          code: "INVALID_UPLOAD"
        });
      }

      const objectKey = buildObjectKey(parsed.data.category, parsed.data.fileName);
      const presigned = createPresignedUploadUrl({
        bucket: parsed.data.bucket,
        objectKey,
        mimeType: parsed.data.mimeType,
        expiresInSeconds: 300
      });

      return { presigned };
    } catch (err) {
      return handleActionError(err);
    }
  },

  confirm: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    try {
      if (!isR2Configured()) {
        return fail<ActionFailureBody>(503, {
          error: "Cloudflare R2 is not configured. Set R2_* environment variables first.",
          code: "R2_NOT_CONFIGURED"
        });
      }

      const formData = await request.formData();
      const parsed = parseWithSchema(confirmUploadSchema, {
        bucket: getFormString(formData, "bucket"),
        objectKey: getFormString(formData, "objectKey"),
        fileName: getFormString(formData, "fileName"),
        mimeType: getFormString(formData, "mimeType"),
        altText: getFormString(formData, "altText"),
        pageCount: getFormOptionalInt(formData, "pageCount"),
        width: getFormOptionalInt(formData, "width"),
        height: getFormOptionalInt(formData, "height")
      });
      if (!parsed.success) return validationFail(parsed);

      const expectedPrefix = parsed.data.bucket === "private" ? "pdfs/" : "images/";
      if (
        !parsed.data.objectKey.startsWith(expectedPrefix) ||
        parsed.data.objectKey.includes("..")
      ) {
        return fail<ActionFailureBody>(400, {
          error: "Invalid object key for selected bucket",
          code: "INVALID_OBJECT_KEY"
        });
      }

      const stat = await statObject(parsed.data.bucket, parsed.data.objectKey);
      if (!stat) {
        return fail<ActionFailureBody>(400, {
          error: "Uploaded object not found in R2 storage. Please retry upload.",
          code: "OBJECT_NOT_FOUND"
        });
      }

      const actualMime = stat.type.split(";")[0]?.trim().toLowerCase() ?? "";
      const mimeMismatch = Boolean(
        actualMime &&
        actualMime !== "application/octet-stream" &&
        actualMime !== parsed.data.mimeType.toLowerCase()
      );

      const sizeCheck = validateUploadRequest({
        bucket: parsed.data.bucket,
        mimeType: parsed.data.mimeType,
        sizeBytes: stat.size
      });
      if (!sizeCheck.ok || mimeMismatch) {
        await deleteObject(parsed.data.bucket, parsed.data.objectKey).catch(() => {});
        return fail<ActionFailureBody>(400, {
          error: !sizeCheck.ok
            ? sizeCheck.message
            : "Uploaded file Content-Type does not match declared MIME type",
          code: "INVALID_UPLOAD"
        });
      }

      const created = createMediaAsset({
        bucket: parsed.data.bucket,
        objectKey: parsed.data.objectKey,
        fileName: parsed.data.fileName,
        mimeType: parsed.data.mimeType,
        sizeBytes: stat.size,
        pageCount: parsed.data.pageCount,
        width: parsed.data.width,
        height: parsed.data.height,
        altText: parsed.data.altText,
        checksumSha256: stat.etag,
        uploadedBy: user.id
      });

      return { created, message: "File uploaded and registered" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  updateAlt: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const idParsed = parseWithSchema(uuidSchema, getFormString(formData, "id"));
      if (!idParsed.success) return validationFail(idParsed);

      const altParsed = parseWithSchema(
        optionalTextSchema(300),
        getFormString(formData, "altText")
      );
      if (!altParsed.success) return validationFail(altParsed);

      updateMediaAssetAltText(idParsed.data, altParsed.data);
      return { ok: true, message: "Alt text updated" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  delete: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { media: ["delete"] })) {
      return permissionDenied("delete media files");
    }
    try {
      const formData = await request.formData();
      const idParsed = parseWithSchema(uuidSchema, getFormString(formData, "id"));
      if (!idParsed.success) return validationFail(idParsed);

      const deleted = deleteMediaAsset(idParsed.data);
      if (isR2Configured()) {
        try {
          await deleteObject(deleted.bucket, deleted.objectKey);
        } catch (r2Err) {
          console.warn("[media] Failed to delete R2 object after DB deletion:", r2Err);
        }
      }

      return { ok: true, message: "Media asset deleted" };
    } catch (err) {
      return handleActionError(err);
    }
  }
};
