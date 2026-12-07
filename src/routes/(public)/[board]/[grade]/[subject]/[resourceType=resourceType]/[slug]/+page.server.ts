import { error } from "@sveltejs/kit";
import {
  getPublishedResourceBySlugs,
  listPublishedResourcesBySubject
} from "#lib/server/repositories/resources.repo.ts";
import { formatContentCategory } from "#lib/utils/paths.ts";
import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  buildLearningResourceSchema,
  type SeoMeta
} from "#lib/utils/seo.ts";
import {
  buildBoardPath,
  buildGradePath,
  buildResourcePath,
  buildSubjectPath
} from "#lib/utils/slug.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  const record = getPublishedResourceBySlugs({
    boardSlug: params.board,
    gradeSlug: params.grade,
    subjectSlug: params.subject,
    resourceType: params.resourceType,
    slug: params.slug
  });

  if (!record) {
    error(404, "Resource not found");
  }

  const { board, grade, subject, resource, pdfAsset, solutionAsset } = record;
  const visibleChapter =
    record.chapter && record.chapter.isPublished
      ? {
          id: record.chapter.id,
          slug: record.chapter.slug,
          name: record.chapter.name,
          chapterNumber: record.chapter.chapterNumber
        }
      : null;

  const subjectPath = buildSubjectPath(board.slug, grade.slug, subject.slug);
  const resourcePath = buildResourcePath({
    boardSlug: board.slug,
    gradeSlug: grade.slug,
    subjectSlug: subject.slug,
    resourceType: resource.resourceType,
    slug: resource.slug
  });
  const chapterFilterPath = visibleChapter
    ? `${subjectPath}?chapter=${encodeURIComponent(visibleChapter.slug)}`
    : null;

  const primaryDownloadUrl = `/downloads/${resource.id}`;
  const inlinePreviewUrl = `/downloads/${resource.id}?inline=1`;
  const solutionDownloadUrl = solutionAsset ? `/downloads/${resource.id}?kind=solution` : null;

  const relatedResources = listPublishedResourcesBySubject({
    subjectId: subject.id,
    limit: 6
  })
    .filter((entry) => entry.id !== resource.id)
    .slice(0, 5)
    .map((entry) => ({
      id: entry.id,
      resourceType: entry.resourceType,
      slug: entry.slug,
      title: entry.title,
      description: entry.description,
      academicYear: entry.academicYear,
      hasSolutions: entry.hasSolutions,
      downloadCount: entry.downloadCount,
      urlPath: buildResourcePath({
        boardSlug: board.slug,
        gradeSlug: grade.slug,
        subjectSlug: subject.slug,
        resourceType: entry.resourceType,
        slug: entry.slug
      }),
      downloadUrl: `/downloads/${entry.id}`
    }));

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: board.shortName, path: buildBoardPath(board.slug) },
    { name: grade.shortName, path: buildGradePath(board.slug, grade.slug) },
    { name: subject.name, path: subjectPath },
    { name: resource.title, path: resourcePath }
  ];

  const categoryLabel = formatContentCategory(resource.resourceType);
  const seoTitle =
    resource.seoTitle.trim() ||
    `${resource.title} PDF — ${board.shortName} ${grade.shortName} ${subject.name} ${categoryLabel}`;
  const seoDescription =
    resource.seoDescription.trim() ||
    resource.description.trim() ||
    `Free printable PDF download for ${resource.title} (${board.shortName} ${grade.name} ${subject.name}).`;

  const seo: SeoMeta = {
    title: seoTitle,
    description: seoDescription,
    canonical: buildCanonicalUrl(resourcePath),
    ogType: "article",
    jsonLd: [
      buildLearningResourceSchema({
        title: resource.title,
        description: seoDescription,
        path: resourcePath,
        educationalLevel: `${board.shortName} ${grade.name}`,
        subjectName: subject.name,
        learningResourceType: categoryLabel,
        datePublished: resource.publishedAt,
        dateModified: resource.updatedAt
      }),
      buildBreadcrumbSchema(breadcrumbs)
    ]
  };

  return {
    board,
    grade,
    subject,
    chapter: visibleChapter,
    resource: {
      id: resource.id,
      resourceType: resource.resourceType,
      slug: resource.slug,
      title: resource.title,
      description: resource.description,
      academicYear: resource.academicYear,
      hasSolutions: resource.hasSolutions,
      bodyHtml: resource.bodyHtml,
      hasMath: resource.hasMath,
      downloadCount: resource.downloadCount,
      publishedAt: resource.publishedAt,
      updatedAt: resource.updatedAt
    },
    pdfAsset: pdfAsset
      ? {
          fileName: pdfAsset.fileName,
          sizeBytes: pdfAsset.sizeBytes,
          pageCount: pdfAsset.pageCount
        }
      : null,
    solutionAsset: solutionAsset
      ? {
          fileName: solutionAsset.fileName,
          sizeBytes: solutionAsset.sizeBytes,
          pageCount: solutionAsset.pageCount
        }
      : null,
    primaryDownloadUrl,
    inlinePreviewUrl,
    solutionDownloadUrl,
    relatedResources,
    subjectPath,
    chapterFilterPath,
    breadcrumbs,
    seo
  };
};
