import {
  R2_ACCESS_KEY_ID,
  R2_ACCOUNT_ID,
  R2_PRIVATE_BUCKET,
  R2_PUBLIC_BUCKET,
  R2_SECRET_ACCESS_KEY
} from "$app/env/private";
import type { StorageBucketKind } from "#lib/server/db/schema/media.ts";
import { S3Client } from "bun";

export const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_PDF_MIMES = new Set(["application/pdf"]);
export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif"
]);

export interface ObjectStatResult {
  size: number;
  etag: string;
  type: string;
  lastModified: Date;
}

const clients: Partial<Record<StorageBucketKind, S3Client>> = {};

export function isR2Configured(): boolean {
  return Boolean(
    R2_ACCOUNT_ID.trim() &&
    R2_ACCESS_KEY_ID.trim() &&
    R2_SECRET_ACCESS_KEY.trim() &&
    R2_PRIVATE_BUCKET.trim() &&
    R2_PUBLIC_BUCKET.trim()
  );
}

function getBucketName(kind: StorageBucketKind): string {
  const bucket = kind === "private" ? R2_PRIVATE_BUCKET.trim() : R2_PUBLIC_BUCKET.trim();
  if (!bucket) {
    throw new Error(`R2_${kind.toUpperCase()}_BUCKET is not configured.`);
  }
  return bucket;
}

function getClient(kind: StorageBucketKind): S3Client {
  const existing = clients[kind];
  if (existing) return existing;

  const accountId = R2_ACCOUNT_ID.trim();
  const accessKeyId = R2_ACCESS_KEY_ID.trim();
  const secretAccessKey = R2_SECRET_ACCESS_KEY.trim();

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are not configured."
    );
  }

  const client = new S3Client({
    accessKeyId,
    secretAccessKey,
    bucket: getBucketName(kind),
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`
  });

  clients[kind] = client;
  return client;
}

export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? "file";
  const cleaned = base
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  return cleaned || "file";
}

export function buildObjectKey(category: "pdfs" | "images" | "backups", fileName: string): string {
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const safeName = sanitizeFileName(fileName);
  const id = crypto.randomUUID().slice(0, 8);
  return `${category}/${year}/${month}/${id}-${safeName}`;
}

export function validateUploadRequest(params: {
  bucket: StorageBucketKind;
  mimeType: string;
  sizeBytes: number;
}): { ok: true } | { ok: false; message: string } {
  if (params.sizeBytes <= 0) {
    return { ok: false, message: "File size must be greater than 0 bytes" };
  }

  if (params.bucket === "private") {
    if (!ALLOWED_PDF_MIMES.has(params.mimeType)) {
      return { ok: false, message: "Private bucket only accepts PDF files (application/pdf)" };
    }
    if (params.sizeBytes > MAX_PDF_BYTES) {
      return { ok: false, message: "PDF exceeds maximum allowed size of 50 MB" };
    }
    return { ok: true };
  }

  if (!ALLOWED_IMAGE_MIMES.has(params.mimeType)) {
    return {
      ok: false,
      message: "Public image bucket only accepts JPEG, PNG, WebP, AVIF, or GIF files"
    };
  }
  if (params.sizeBytes > MAX_IMAGE_BYTES) {
    return { ok: false, message: "Image exceeds maximum allowed size of 10 MB" };
  }
  return { ok: true };
}

export function createPresignedUploadUrl(params: {
  bucket: StorageBucketKind;
  objectKey: string;
  mimeType: string;
  expiresInSeconds?: number;
}): {
  uploadUrl: string;
  objectKey: string;
  bucket: StorageBucketKind;
  expiresInSeconds: number;
} {
  const expiresInSeconds = params.expiresInSeconds ?? 300;
  const client = getClient(params.bucket);

  const uploadUrl = client.file(params.objectKey).presign({
    method: "PUT",
    expiresIn: expiresInSeconds,
    type: params.mimeType
  });

  return {
    uploadUrl,
    objectKey: params.objectKey,
    bucket: params.bucket,
    expiresInSeconds
  };
}

export function createPresignedDownloadUrl(params: {
  objectKey: string;
  downloadFileName: string;
  expiresInSeconds?: number;
  inline?: boolean;
}): string {
  const client = getClient("private");
  const safeName = sanitizeFileName(params.downloadFileName);
  const dispositionType = params.inline ? "inline" : "attachment";

  return client.file(params.objectKey).presign({
    method: "GET",
    expiresIn: params.expiresInSeconds ?? 60,
    type: "application/pdf",
    contentDisposition: `${dispositionType}; filename="${safeName}"`
  });
}

export async function statObject(
  bucket: StorageBucketKind,
  objectKey: string
): Promise<ObjectStatResult | null> {
  const file = getClient(bucket).file(objectKey);
  const exists = await file.exists();
  if (!exists) return null;

  const stats = await file.stat();
  return {
    size: stats.size,
    etag: stats.etag,
    type: stats.type,
    lastModified: stats.lastModified
  };
}

export async function uploadObject(params: {
  bucket: StorageBucketKind;
  objectKey: string;
  data: Uint8Array | ArrayBuffer | Blob | string;
  mimeType: string;
}): Promise<number> {
  const file = getClient(params.bucket).file(params.objectKey);
  return file.write(params.data, { type: params.mimeType });
}

export async function deleteObject(bucket: StorageBucketKind, objectKey: string): Promise<void> {
  await getClient(bucket).delete(objectKey);
}
