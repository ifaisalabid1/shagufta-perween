import { error } from "@sveltejs/kit";
import { and, eq, sql } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { articles, resources } from "#lib/server/db/schema/content.ts";
import { mcqTests } from "#lib/server/db/schema/mcq.ts";
import { chapters, subjects } from "#lib/server/db/schema/taxonomy.ts";
import {
  getPublishedGradeBySlugs,
  listPublishedGradesByBoard,
  listPublishedSubjectsByGrade
} from "#lib/server/repositories/taxonomy.repo.ts";
import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
import {
  buildBoardPath,
  buildGradePath,
  buildMcqListPath,
  buildSubjectPath
} from "#lib/utils/slug.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  const scope = getPublishedGradeBySlugs(params.board, params.grade);
  if (!scope) {
    error(404, "Class not found");
  }

  const { board, grade } = scope;
  const publishedSubjects = listPublishedSubjectsByGrade(grade.id);

  const chapterCountRows = db
    .select({
      subjectId: chapters.subjectId,
      count: sql<number>`count(*)`
    })
    .from(chapters)
    .innerJoin(subjects, eq(chapters.subjectId, subjects.id))
    .where(
      and(
        eq(subjects.gradeId, grade.id),
        eq(subjects.isPublished, true),
        eq(chapters.isPublished, true)
      )
    )
    .groupBy(chapters.subjectId)
    .all();

  const articleCountRows = db
    .select({
      subjectId: articles.subjectId,
      count: sql<number>`count(*)`
    })
    .from(articles)
    .where(
      and(
        eq(articles.boardId, board.id),
        eq(articles.gradeId, grade.id),
        eq(articles.status, "published")
      )
    )
    .groupBy(articles.subjectId)
    .all();

  const resourceCountRows = db
    .select({
      subjectId: resources.subjectId,
      count: sql<number>`count(*)`
    })
    .from(resources)
    .where(
      and(
        eq(resources.boardId, board.id),
        eq(resources.gradeId, grade.id),
        eq(resources.status, "published")
      )
    )
    .groupBy(resources.subjectId)
    .all();

  const mcqCountRows = db
    .select({
      subjectId: mcqTests.subjectId,
      count: sql<number>`count(*)`
    })
    .from(mcqTests)
    .where(
      and(
        eq(mcqTests.boardId, board.id),
        eq(mcqTests.gradeId, grade.id),
        eq(mcqTests.status, "published")
      )
    )
    .groupBy(mcqTests.subjectId)
    .all();

  const chapterMap = new Map(chapterCountRows.map((row) => [row.subjectId, row.count]));
  const articleMap = new Map(articleCountRows.map((row) => [row.subjectId, row.count]));
  const resourceMap = new Map(resourceCountRows.map((row) => [row.subjectId, row.count]));
  const mcqMap = new Map(mcqCountRows.map((row) => [row.subjectId, row.count]));

  const enrichedSubjects = publishedSubjects.map((subject) => ({
    ...subject,
    urlPath: buildSubjectPath(board.slug, grade.slug, subject.slug),
    mcqIndexPath: buildMcqListPath({
      boardSlug: board.slug,
      gradeSlug: grade.slug,
      subjectSlug: subject.slug
    }),
    chapterCount: chapterMap.get(subject.id) ?? 0,
    articleCount: articleMap.get(subject.id) ?? 0,
    resourceCount: resourceMap.get(subject.id) ?? 0,
    mcqCount: mcqMap.get(subject.id) ?? 0
  }));

  const siblingGrades = listPublishedGradesByBoard(board.id).map((entry) => ({
    id: entry.id,
    slug: entry.slug,
    name: entry.name,
    shortName: entry.shortName,
    urlPath: buildGradePath(board.slug, entry.slug),
    isCurrent: entry.id === grade.id
  }));

  const gradePath = buildGradePath(board.slug, grade.slug);
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: board.shortName, path: buildBoardPath(board.slug) },
    { name: grade.name, path: gradePath }
  ];

  const seo: SeoMeta = {
    title:
      grade.seoTitle.trim() ||
      `${board.shortName} ${grade.name} Study Material, NCERT Solutions, PDFs & MCQ Tests`,
    description:
      grade.seoDescription.trim() ||
      grade.description.trim() ||
      `Browse subject-wise ${board.shortName} ${grade.name} NCERT solutions, revision notes, PDF sample papers, worksheets, and interactive MCQ tests.`,
    canonical: buildCanonicalUrl(gradePath),
    ogType: "website",
    jsonLd: buildBreadcrumbSchema(breadcrumbs)
  };

  return {
    board,
    grade,
    subjects: enrichedSubjects,
    siblingGrades,
    breadcrumbs,
    seo
  };
};
