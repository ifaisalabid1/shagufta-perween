import { and, desc, eq, like, or, type SQL } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { resources } from "#lib/server/db/schema/content.ts";
import { mediaAssets, type StorageBucketKind } from "#lib/server/db/schema/media.ts";
import { normalizePagination, RepositoryError, runWithConstraintHandling } from "./errors.ts";

export interface CreateMediaAssetInput {
  bucket: StorageBucketKind;
  objectKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  pageCount?: number | null;
  width?: number | null;
  height?: number | null;
  altText?: string;
  checksumSha256?: string;
  uploadedBy?: string | null;
}

export function listMediaAssets(params?: {
  bucket?: StorageBucketKind;
  mimePrefix?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const { limit, offset } = normalizePagination(params);
  const conditions: SQL[] = [];

  if (params?.bucket) {
    conditions.push(eq(mediaAssets.bucket, params.bucket));
  }
  if (params?.mimePrefix) {
    conditions.push(like(mediaAssets.mimeType, `${params.mimePrefix}%`));
  }
  if (params?.search?.trim()) {
    const pattern = `%${params.search.trim()}%`;
    conditions.push(or(like(mediaAssets.fileName, pattern), like(mediaAssets.altText, pattern))!);
  }

  return db
    .select()
    .from(mediaAssets)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(mediaAssets.createdAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function getMediaAssetById(id: string) {
  return db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).get() ?? null;
}

export function getMediaAssetByObjectKey(objectKey: string) {
  return db.select().from(mediaAssets).where(eq(mediaAssets.objectKey, objectKey)).get() ?? null;
}

export function createMediaAsset(input: CreateMediaAssetInput) {
  return runWithConstraintHandling(
    () =>
      db
        .insert(mediaAssets)
        .values({
          bucket: input.bucket,
          objectKey: input.objectKey,
          fileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
          pageCount: input.pageCount ?? null,
          width: input.width ?? null,
          height: input.height ?? null,
          altText: input.altText ?? "",
          checksumSha256: input.checksumSha256 ?? "",
          uploadedBy: input.uploadedBy ?? null
        })
        .returning()
        .get(),
    { unique: "A media asset with this object key is already registered" }
  );
}

export function updateMediaAssetAltText(id: string, altText: string) {
  const updated = db
    .update(mediaAssets)
    .set({ altText: altText.trim() })
    .where(eq(mediaAssets.id, id))
    .returning()
    .get();
  if (!updated) {
    throw new RepositoryError(404, "MEDIA_NOT_FOUND", "Media asset not found");
  }
  return updated;
}

export function isMediaAssetReferenced(id: string): boolean {
  const ref = db
    .select({ id: resources.id })
    .from(resources)
    .where(or(eq(resources.pdfAssetId, id), eq(resources.solutionAssetId, id)))
    .limit(1)
    .get();
  return Boolean(ref);
}

export function deleteMediaAsset(id: string) {
  const existing = getMediaAssetById(id);
  if (!existing) {
    throw new RepositoryError(404, "MEDIA_NOT_FOUND", "Media asset not found");
  }
  if (isMediaAssetReferenced(id)) {
    throw new RepositoryError(
      409,
      "MEDIA_IN_USE",
      "Cannot delete PDF asset while it is attached to a study resource"
    );
  }
  db.delete(mediaAssets).where(eq(mediaAssets.id, id)).run();
  return existing;
}
