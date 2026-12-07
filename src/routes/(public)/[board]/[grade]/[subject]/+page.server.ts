import { error } from "@sveltejs/kit";
import { and, desc, eq, type SQL } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { resources } from "#lib/server/db/schema/content.ts";
import { mediaAssets } from "#lib/server/db/schema/media.ts";
import { listPublishedArticlesBySubject } from "#lib/server/repositories/articles.repo.ts";
import { listPublishedMcqTestsBySubject } from "#lib/server/repositories/mcq.repo.ts";
import {
  getPublishedSubjectBySlugs,
  listPublishedChaptersBySubject,
  listPublishedSubjectsByGrade
} from "#lib/server/repositories/taxonomy.repo.ts";
import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
import {
  buildArticlePath,
  buildBoardPath,
  buildGradePath,
  buildMcqListPath,
  buildMcqPath,
  buildResourcePath,
  buildSubjectPath
} from "#lib/utils/slug.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params, url }) => {
  const scope = getPublishedSubjectBySlugs(params.board, params.grade, params.subject);
  if (!scope) {
    error(404, "Subject not found");
  }

  const { board, grade, subject } = scope;
  const chapters = listPublishedChaptersBySubject(subject.id);
  const chapterMap = new Map(chapters.map((ch) => [ch.id, ch]));

  const requestedChapterSlug = (url.searchParams.get("chapter") ?? "").trim();
  const matchedChapter = requestedChapterSlug
    ? (chapters.find((ch) => ch.slug === requestedChapterSlug) ?? null)
    : null;

  const activeChapter = matchedChapter
    ? {
        id: matchedChapter.id,
        slug: matchedChapter.slug,
        name: matchedChapter.name,
        chapterNumber: matchedChapter.chapterNumber
      }
    : null;

  const articles = listPublishedArticlesBySubject({
    subjectId: subject.id,
    chapterId: activeChapter?.id,
    limit: 100
  }).map((art) => ({
    id: art.id,
    articleType: art.articleType,
    slug: art.slug,
    title: art.title,
    summary: art.summary,
    readingTimeMin: art.readingTimeMin,
    hasMath: art.hasMath,
    chapterId: art.chapterId,
    chapterName: art.chapterId ? (chapterMap.get(art.chapterId)?.name ?? null) : null,
    publishedAt: art.publishedAt,
    urlPath: buildArticlePath({
      boardSlug: board.slug,
      gradeSlug: grade.slug,
      subjectSlug: subject.slug,
      articleType: art.articleType,
      slug: art.slug
    })
  }));

  const resourceConditions: SQL[] = [
    eq(resources.subjectId, subject.id),
    eq(resources.status, "published")
  ];
  if (activeChapter) {
    resourceConditions.push(eq(resources.chapterId, activeChapter.id));
  }

  const mappedResources = db
    .select({
      id: resources.id,
      resourceType: resources.resourceType,
      slug: resources.slug,
      title: resources.title,
      description: resources.description,
      academicYear: resources.academicYear,
      hasSolutions: resources.hasSolutions,
      downloadCount: resources.downloadCount,
      sizeBytes: mediaAssets.sizeBytes,
      pageCount: mediaAssets.pageCount,
      chapterId: resources.chapterId,
      publishedAt: resources.publishedAt
    })
    .from(resources)
    .innerJoin(mediaAssets, eq(resources.pdfAssetId, mediaAssets.id))
    .where(and(...resourceConditions))
    .orderBy(desc(resources.academicYear), desc(resources.publishedAt))
    .limit(100)
    .all()
    .map((res) => ({
      ...res,
      chapterName: res.chapterId ? (chapterMap.get(res.chapterId)?.name ?? null) : null,
      urlPath: buildResourcePath({
        boardSlug: board.slug,
        gradeSlug: grade.slug,
        subjectSlug: subject.slug,
        resourceType: res.resourceType,
        slug: res.slug
      }),
      downloadUrl: `/downloads/${res.id}`
    }));

  const mcqTests = listPublishedMcqTestsBySubject({
    subjectId: subject.id,
    chapterId: activeChapter?.id,
    limit: 100
  }).map((test) => ({
    ...test,
    chapterName: test.chapterId ? (chapterMap.get(test.chapterId)?.name ?? null) : null,
    urlPath: buildMcqPath({
      boardSlug: board.slug,
      gradeSlug: grade.slug,
      subjectSlug: subject.slug,
      slug: test.slug
    })
  }));

  const siblingSubjects = listPublishedSubjectsByGrade(grade.id)
    .filter((entry) => entry.id !== subject.id)
    .map((entry) => ({
      id: entry.id,
      slug: entry.slug,
      name: entry.name,
      urlPath: buildSubjectPath(board.slug, grade.slug, entry.slug)
    }));

  const subjectPath = buildSubjectPath(board.slug, grade.slug, subject.slug);
  const mcqIndexPath = buildMcqListPath({
    boardSlug: board.slug,
    gradeSlug: grade.slug,
    subjectSlug: subject.slug
  });

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: board.shortName, path: buildBoardPath(board.slug) },
    { name: grade.shortName, path: buildGradePath(board.slug, grade.slug) },
    { name: subject.name, path: subjectPath }
  ];

  const seo: SeoMeta = {
    title:
      subject.seoTitle.trim() ||
      `${board.shortName} ${grade.name} ${subject.name} — NCERT Solutions, Notes, PDFs & MCQs`,
    description:
      subject.seoDescription.trim() ||
      subject.description.trim() ||
      `Free chapter-wise ${board.shortName} ${grade.name} ${subject.name} NCERT solutions, revision notes, PDF sample papers, worksheets, and interactive MCQ tests.`,
    canonical: buildCanonicalUrl(subjectPath),
    ogType: "website",
    jsonLd: buildBreadcrumbSchema(breadcrumbs)
  };

  return {
    board,
    grade,
    subject,
    chapters,
    activeChapter,
    articles,
    resources: mappedResources,
    mcqTests,
    siblingSubjects,
    subjectPath,
    mcqIndexPath,
    breadcrumbs,
    seo
  };
};
