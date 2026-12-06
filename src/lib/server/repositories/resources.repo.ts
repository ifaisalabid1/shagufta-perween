import { and, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { resources, type PublishStatus, type ResourceType } from "#lib/server/db/schema/content.ts";
import { downloadEvents, type DownloadAssetKind } from "#lib/server/db/schema/seo.ts";
import { boards, chapters, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import type { ResourceInput } from "#lib/schemas/content.ts";
import { renderRichTextDocument } from "#lib/server/services/richtext.ts";
import { buildResourcePath } from "#lib/utils/slug.ts";
import {
  normalizePagination,
  RepositoryError,
  resolvePublishedAt,
  runWithConstraintHandling
} from "./errors.ts";
import { getMediaAssetById } from "./media.repo.ts";
import { recordPublishedPathChange } from "./redirects.repo.ts";
import { assertValidTaxonomyScope, getPublishedSubjectBySlugs } from "./taxonomy.repo.ts";

export interface ResourceListFilters {
  boardId?: string;
  gradeId?: string;
  subjectId?: string;
  chapterId?: string;
  resourceType?: ResourceType;
  status?: PublishStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

function assertPdfAssetExists(assetId: string, label: string) {
  const asset = getMediaAssetById(assetId);
  if (!asset) {
    throw new RepositoryError(400, "INVALID_ASSET", `${label} does not exist`);
  }
  if (asset.mimeType !== "application/pdf") {
    throw new RepositoryError(400, "INVALID_ASSET", `${label} must be a PDF file`);
  }
  return asset;
}

export function listResources(filters?: ResourceListFilters) {
  const { limit, offset } = normalizePagination(filters);
  const conditions: SQL[] = [];

  if (filters?.boardId) conditions.push(eq(resources.boardId, filters.boardId));
  if (filters?.gradeId) conditions.push(eq(resources.gradeId, filters.gradeId));
  if (filters?.subjectId) conditions.push(eq(resources.subjectId, filters.subjectId));
  if (filters?.chapterId) conditions.push(eq(resources.chapterId, filters.chapterId));
  if (filters?.resourceType) conditions.push(eq(resources.resourceType, filters.resourceType));
  if (filters?.status) conditions.push(eq(resources.status, filters.status));
  if (filters?.search?.trim()) {
    const pattern = `%${filters.search.trim()}%`;
    conditions.push(or(like(resources.title, pattern), like(resources.slug, pattern))!);
  }

  return db
    .select({
      id: resources.id,
      boardId: resources.boardId,
      gradeId: resources.gradeId,
      subjectId: resources.subjectId,
      chapterId: resources.chapterId,
      resourceType: resources.resourceType,
      slug: resources.slug,
      title: resources.title,
      academicYear: resources.academicYear,
      hasSolutions: resources.hasSolutions,
      hasMath: resources.hasMath,
      status: resources.status,
      publishedAt: resources.publishedAt,
      downloadCount: resources.downloadCount,
      updatedAt: resources.updatedAt,
      boardSlug: boards.slug,
      boardName: boards.shortName,
      gradeSlug: grades.slug,
      gradeName: grades.shortName,
      subjectSlug: subjects.slug,
      subjectName: subjects.name,
      chapterName: chapters.name
    })
    .from(resources)
    .innerJoin(boards, eq(resources.boardId, boards.id))
    .innerJoin(grades, eq(resources.gradeId, grades.id))
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .leftJoin(chapters, eq(resources.chapterId, chapters.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(resources.updatedAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function getResourceById(id: string) {
  return db.select().from(resources).where(eq(resources.id, id)).get() ?? null;
}

export function listPublishedResourcesBySubject(params: {
  subjectId: string;
  resourceType?: ResourceType;
  chapterId?: string;
  limit?: number;
  offset?: number;
}) {
  const { limit, offset } = normalizePagination(params, 100);
  const conditions: SQL[] = [
    eq(resources.subjectId, params.subjectId),
    eq(resources.status, "published")
  ];

  if (params.resourceType) conditions.push(eq(resources.resourceType, params.resourceType));
  if (params.chapterId) conditions.push(eq(resources.chapterId, params.chapterId));

  return db
    .select({
      id: resources.id,
      resourceType: resources.resourceType,
      slug: resources.slug,
      title: resources.title,
      description: resources.description,
      academicYear: resources.academicYear,
      hasSolutions: resources.hasSolutions,
      downloadCount: resources.downloadCount,
      chapterId: resources.chapterId,
      publishedAt: resources.publishedAt
    })
    .from(resources)
    .where(and(...conditions))
    .orderBy(desc(resources.academicYear), desc(resources.publishedAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function getPublishedResourceBySlugs(params: {
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  resourceType: ResourceType;
  slug: string;
}) {
  const scope = getPublishedSubjectBySlugs(params.boardSlug, params.gradeSlug, params.subjectSlug);
  if (!scope) return null;

  const resource = db
    .select()
    .from(resources)
    .where(
      and(
        eq(resources.boardId, scope.board.id),
        eq(resources.gradeId, scope.grade.id),
        eq(resources.subjectId, scope.subject.id),
        eq(resources.resourceType, params.resourceType),
        eq(resources.slug, params.slug),
        eq(resources.status, "published")
      )
    )
    .get();

  if (!resource) return null;

  const pdfAsset = getMediaAssetById(resource.pdfAssetId);
  const solutionAsset = resource.solutionAssetId
    ? getMediaAssetById(resource.solutionAssetId)
    : null;
  const chapter = resource.chapterId
    ? (db.select().from(chapters).where(eq(chapters.id, resource.chapterId)).get() ?? null)
    : null;

  return {
    ...scope,
    chapter,
    resource,
    pdfAsset,
    solutionAsset
  };
}

export function createResource(input: ResourceInput, authorId: string | null) {
  const scope = assertValidTaxonomyScope(input);
  assertPdfAssetExists(input.pdfAssetId, "Primary PDF asset");
  if (input.solutionAssetId) {
    assertPdfAssetExists(input.solutionAssetId, "Solution PDF asset");
  }

  const rendered = renderRichTextDocument(input.bodyJson);
  const publishedAt = resolvePublishedAt(input.status, null);

  const created = runWithConstraintHandling(
    () =>
      db
        .insert(resources)
        .values({
          boardId: input.boardId,
          gradeId: input.gradeId,
          subjectId: input.subjectId,
          chapterId: input.chapterId ?? null,
          resourceType: input.resourceType,
          slug: input.slug,
          title: input.title,
          description: input.description,
          academicYear: input.academicYear ?? null,
          hasSolutions: input.hasSolutions || Boolean(input.solutionAssetId),
          bodyJson: rendered.json,
          bodyHtml: rendered.html,
          hasMath: rendered.hasMath,
          pdfAssetId: input.pdfAssetId,
          solutionAssetId: input.solutionAssetId ?? null,
          previewImageKey: input.previewImageKey ?? null,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          status: input.status,
          publishedAt,
          authorId
        })
        .returning()
        .get(),
    { unique: `A resource with slug "${input.slug}" already exists in this subject & category` }
  );

  return {
    resource: created,
    plainText: rendered.plainText,
    scope
  };
}

export function updateResource(id: string, input: ResourceInput) {
  const existing = getResourceById(id);
  if (!existing) {
    throw new RepositoryError(404, "RESOURCE_NOT_FOUND", "Resource not found");
  }

  const prevScope = assertValidTaxonomyScope({
    boardId: existing.boardId,
    gradeId: existing.gradeId,
    subjectId: existing.subjectId
  });
  const nextScope = assertValidTaxonomyScope(input);

  assertPdfAssetExists(input.pdfAssetId, "Primary PDF asset");
  if (input.solutionAssetId) {
    assertPdfAssetExists(input.solutionAssetId, "Solution PDF asset");
  }

  const rendered = renderRichTextDocument(input.bodyJson);
  const publishedAt = resolvePublishedAt(input.status, existing.publishedAt);

  const updated = runWithConstraintHandling(
    () =>
      db
        .update(resources)
        .set({
          boardId: input.boardId,
          gradeId: input.gradeId,
          subjectId: input.subjectId,
          chapterId: input.chapterId ?? null,
          resourceType: input.resourceType,
          slug: input.slug,
          title: input.title,
          description: input.description,
          academicYear: input.academicYear ?? null,
          hasSolutions: input.hasSolutions || Boolean(input.solutionAssetId),
          bodyJson: rendered.json,
          bodyHtml: rendered.html,
          hasMath: rendered.hasMath,
          pdfAssetId: input.pdfAssetId,
          solutionAssetId: input.solutionAssetId ?? null,
          previewImageKey: input.previewImageKey ?? null,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          status: input.status,
          publishedAt
        })
        .where(eq(resources.id, id))
        .returning()
        .get(),
    { unique: `A resource with slug "${input.slug}" already exists in this subject & category` }
  );

  if (existing.status === "published" && updated.status === "published") {
    const oldPath = buildResourcePath({
      boardSlug: prevScope.board.slug,
      gradeSlug: prevScope.grade.slug,
      subjectSlug: prevScope.subject.slug,
      resourceType: existing.resourceType,
      slug: existing.slug
    });
    const newPath = buildResourcePath({
      boardSlug: nextScope.board.slug,
      gradeSlug: nextScope.grade.slug,
      subjectSlug: nextScope.subject.slug,
      resourceType: updated.resourceType,
      slug: updated.slug
    });
    recordPublishedPathChange(oldPath, newPath);
  }

  return {
    resource: updated,
    plainText: rendered.plainText,
    scope: nextScope
  };
}

export function deleteResource(id: string): boolean {
  const deleted = db
    .delete(resources)
    .where(eq(resources.id, id))
    .returning({ id: resources.id })
    .get();
  return Boolean(deleted);
}

export function recordDownloadEventAndIncrement(params: {
  resourceId: string;
  assetKind: DownloadAssetKind;
  ipHash: string;
  userAgentHash: string;
  referer: string;
}): void {
  db.transaction((tx) => {
    tx.insert(downloadEvents)
      .values({
        resourceId: params.resourceId,
        assetKind: params.assetKind,
        ipHash: params.ipHash,
        userAgentHash: params.userAgentHash,
        referer: params.referer.slice(0, 500)
      })
      .run();

    tx.update(resources)
      .set({ downloadCount: sql`${resources.downloadCount} + 1` })
      .where(eq(resources.id, params.resourceId))
      .run();
  });
}
