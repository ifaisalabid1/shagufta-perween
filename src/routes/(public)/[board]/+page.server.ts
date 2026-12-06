import { error } from "@sveltejs/kit";
import { and, eq, sql } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { articles, resources } from "#lib/server/db/schema/content.ts";
import { mcqTests } from "#lib/server/db/schema/mcq.ts";
import { subjects } from "#lib/server/db/schema/taxonomy.ts";
import {
  getPublishedBoardBySlug,
  getTaxonomyTree,
  listPublishedBoards
} from "#lib/server/repositories/taxonomy.repo.ts";
import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
import { buildBoardPath, buildGradePath, buildSubjectPath } from "#lib/utils/slug.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  const board = getPublishedBoardBySlug(params.board);
  if (!board) {
    error(404, "Education board not found");
  }

  const treeBoard = getTaxonomyTree(true).find((entry) => entry.id === board.id);
  const publishedGrades = treeBoard?.grades ?? [];

  const articleCounts = db
    .select({
      gradeId: articles.gradeId,
      count: sql<number>`count(*)`
    })
    .from(articles)
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(
      and(
        eq(articles.boardId, board.id),
        eq(articles.status, "published"),
        eq(subjects.isPublished, true)
      )
    )
    .groupBy(articles.gradeId)
    .all();

  const resourceCounts = db
    .select({
      gradeId: resources.gradeId,
      count: sql<number>`count(*)`
    })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(
      and(
        eq(resources.boardId, board.id),
        eq(resources.status, "published"),
        eq(subjects.isPublished, true)
      )
    )
    .groupBy(resources.gradeId)
    .all();

  const mcqCounts = db
    .select({
      gradeId: mcqTests.gradeId,
      count: sql<number>`count(*)`
    })
    .from(mcqTests)
    .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
    .where(
      and(
        eq(mcqTests.boardId, board.id),
        eq(mcqTests.status, "published"),
        eq(subjects.isPublished, true)
      )
    )
    .groupBy(mcqTests.gradeId)
    .all();

  const articleMap = new Map(articleCounts.map((row) => [row.gradeId, row.count]));
  const resourceMap = new Map(resourceCounts.map((row) => [row.gradeId, row.count]));
  const mcqMap = new Map(mcqCounts.map((row) => [row.gradeId, row.count]));

  const grades = publishedGrades.map((grade) => ({
    id: grade.id,
    slug: grade.slug,
    name: grade.name,
    shortName: grade.shortName,
    description: grade.description,
    urlPath: buildGradePath(board.slug, grade.slug),
    articleCount: articleMap.get(grade.id) ?? 0,
    resourceCount: resourceMap.get(grade.id) ?? 0,
    mcqCount: mcqMap.get(grade.id) ?? 0,
    subjects: grade.subjects.map((subject) => ({
      id: subject.id,
      slug: subject.slug,
      name: subject.name,
      code: subject.code,
      urlPath: buildSubjectPath(board.slug, grade.slug, subject.slug)
    }))
  }));

  const otherBoards = listPublishedBoards()
    .filter((entry) => entry.id !== board.id)
    .map((entry) => ({
      id: entry.id,
      slug: entry.slug,
      name: entry.name,
      shortName: entry.shortName,
      urlPath: buildBoardPath(entry.slug)
    }));

  const boardPath = buildBoardPath(board.slug);
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: board.name, path: boardPath }
  ];

  const seo: SeoMeta = {
    title: board.seoTitle.trim() || `${board.name} Study Material, NCERT Solutions & Sample Papers`,
    description:
      board.seoDescription.trim() ||
      board.description.trim() ||
      `Explore class-wise ${board.name} NCERT solutions, revision notes, PDF sample papers, worksheets, and interactive MCQ tests.`,
    canonical: buildCanonicalUrl(boardPath),
    ogType: "website",
    jsonLd: buildBreadcrumbSchema(breadcrumbs)
  };

  return {
    board,
    grades,
    otherBoards,
    breadcrumbs,
    seo
  };
};
