import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import type { DownloadAssetKind } from "#lib/server/db/schema/seo.ts";
import { getMediaAssetById } from "#lib/server/repositories/media.repo.ts";
import {
  getResourceById,
  recordDownloadEventAndIncrement
} from "#lib/server/repositories/resources.repo.ts";
import { assertValidTaxonomyScope } from "#lib/server/repositories/taxonomy.repo.ts";
import { checkRateLimit, getClientIp, hashIdentifier } from "#lib/server/services/rate-limit.ts";
import { createPresignedDownloadUrl, isR2Configured } from "#lib/server/services/storage.ts";

export const GET: RequestHandler = (event) => {
  const resourceId = event.params.id.trim();
  if (!resourceId) {
    error(400, "Missing resource id");
  }

  const clientIp = getClientIp(event);
  const ipHash = hashIdentifier(clientIp);
  const limit = checkRateLimit(`download:${ipHash}`, {
    limit: 30,
    windowMs: 60_000
  });

  if (!limit.allowed) {
    return new Response("Too many download requests. Please try again shortly.", {
      status: 429,
      headers: {
        "Retry-After": String(limit.retryAfterSeconds),
        "Cache-Control": "no-store"
      }
    });
  }

  const resource = getResourceById(resourceId);
  if (!resource || resource.status !== "published") {
    error(404, "Resource not found");
  }

  const scope = assertValidTaxonomyScope({
    boardId: resource.boardId,
    gradeId: resource.gradeId,
    subjectId: resource.subjectId
  });
  if (!scope.board.isPublished || !scope.grade.isPublished || !scope.subject.isPublished) {
    error(404, "Resource not found");
  }

  const kindParam = event.url.searchParams.get("kind");
  const assetKind: DownloadAssetKind = kindParam === "solution" ? "solution" : "primary";
  const assetId = assetKind === "solution" ? resource.solutionAssetId : resource.pdfAssetId;

  if (!assetId) {
    error(404, "Requested file is not available");
  }

  const asset = getMediaAssetById(assetId);
  if (!asset) {
    error(404, "File asset not found");
  }

  if (!isR2Configured()) {
    error(503, "File download storage is not configured");
  }

  const inline = event.url.searchParams.get("inline") === "1";
  const signedUrl = createPresignedDownloadUrl({
    objectKey: asset.objectKey,
    downloadFileName: asset.fileName,
    expiresInSeconds: 60,
    inline
  });

  const userAgent = event.request.headers.get("user-agent") ?? "";
  const referer = event.request.headers.get("referer") ?? "";

  recordDownloadEventAndIncrement({
    resourceId: resource.id,
    assetKind,
    ipHash,
    userAgentHash: hashIdentifier(userAgent),
    referer
  });

  return new Response(null, {
    status: 302,
    headers: {
      Location: signedUrl,
      "Cache-Control": "no-store"
    }
  });
};
