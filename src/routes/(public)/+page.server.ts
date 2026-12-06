import { PUBLIC_SITE_NAME } from "$app/env/public";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { articles, resources } from "#lib/server/db/schema/content.ts";
import { mcqTests } from "#lib/server/db/schema/mcq.ts";
import { boards, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import {
  buildCanonicalUrl,
  buildOrganizationSchema,
  buildWebsiteSchema,
  type SeoMeta
} from "#lib/utils/seo.ts";
import {
  buildArticlePath,
  buildBoardPath,
  buildGradePath,
  buildMcqPath,
  buildResourcePath
} from "#lib/utils/slug.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = () => {
  const siteName = PUBLIC_SITE_NAME.trim() || "StudyHub";
  const tree = getTaxonomyTree(true);

  const taxonomy = tree.map((board) => {
    const subjectCount = board.grades.reduce((sum, grade) => sum + grade.subjects.length, 0);
    return {
      id: board.id,
      slug: board.slug,
      name: board.name,
      shortName: board.shortName,
      description: board.description,
      urlPath: buildBoardPath(board.slug),
      subjectCount,
      grades: board.grades.map((grade) => ({
        id: grade.id,
        slug: grade.slug,
        name: grade.name,
        shortName: grade.shortName,
        subjectCount: grade.subjects.length,
        urlPath: buildGradePath(board.slug, grade.slug)
      }))
    };
  });

  const articleRows = db
    .select({
      id: articles.id,
      title: articles.title,
      summary: articles.summary,
      articleType: articles.articleType,
      slug: articles.slug,
      readingTimeMin: articles.readingTimeMin,
      hasMath: articles.hasMath,
      publishedAt: articles.publishedAt,
      boardSlug: boards.slug,
      boardName: boards.shortName,
      gradeSlug: grades.slug,
      gradeName: grades.shortName,
      subjectSlug: subjects.slug,
      subjectName: subjects.name
    })
    .from(articles)
    .innerJoin(boards, eq(articles.boardId, boards.id))
    .innerJoin(grades, eq(articles.gradeId, grades.id))
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(
      and(
        eq(articles.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .orderBy(desc(articles.publishedAt), desc(articles.updatedAt))
    .limit(6)
    .all();

  const latestArticles = articleRows.map((row) => ({
    ...row,
    urlPath: buildArticlePath({
      boardSlug: row.boardSlug,
      gradeSlug: row.gradeSlug,
      subjectSlug: row.subjectSlug,
      articleType: row.articleType,
      slug: row.slug
    })
  }));

  const resourceRows = db
    .select({
      id: resources.id,
      title: resources.title,
      description: resources.description,
      resourceType: resources.resourceType,
      slug: resources.slug,
      academicYear: resources.academicYear,
      hasSolutions: resources.hasSolutions,
      downloadCount: resources.downloadCount,
      publishedAt: resources.publishedAt,
      boardSlug: boards.slug,
      boardName: boards.shortName,
      gradeSlug: grades.slug,
      gradeName: grades.shortName,
      subjectSlug: subjects.slug,
      subjectName: subjects.name
    })
    .from(resources)
    .innerJoin(boards, eq(resources.boardId, boards.id))
    .innerJoin(grades, eq(resources.gradeId, grades.id))
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(
      and(
        eq(resources.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .orderBy(desc(resources.publishedAt), desc(resources.updatedAt))
    .limit(6)
    .all();

  const latestResources = resourceRows.map((row) => ({
    ...row,
    urlPath: buildResourcePath({
      boardSlug: row.boardSlug,
      gradeSlug: row.gradeSlug,
      subjectSlug: row.subjectSlug,
      resourceType: row.resourceType,
      slug: row.slug
    })
  }));

  const mcqRows = db
    .select({
      id: mcqTests.id,
      title: mcqTests.title,
      description: mcqTests.description,
      slug: mcqTests.slug,
      difficulty: mcqTests.difficulty,
      timeLimitMinutes: mcqTests.timeLimitMinutes,
      passPercentage: mcqTests.passPercentage,
      attemptCount: mcqTests.attemptCount,
      hasMath: mcqTests.hasMath,
      publishedAt: mcqTests.publishedAt,
      boardSlug: boards.slug,
      boardName: boards.shortName,
      gradeSlug: grades.slug,
      gradeName: grades.shortName,
      subjectSlug: subjects.slug,
      subjectName: subjects.name,
      questionCount: sql<number>`(select count(*) from mcq_questions q where q.test_id = ${mcqTests.id})`
    })
    .from(mcqTests)
    .innerJoin(boards, eq(mcqTests.boardId, boards.id))
    .innerJoin(grades, eq(mcqTests.gradeId, grades.id))
    .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
    .where(
      and(
        eq(mcqTests.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .orderBy(desc(mcqTests.publishedAt), desc(mcqTests.updatedAt))
    .limit(6)
    .all();

  const latestMcqTests = mcqRows.map((row) => ({
    ...row,
    urlPath: buildMcqPath({
      boardSlug: row.boardSlug,
      gradeSlug: row.gradeSlug,
      subjectSlug: row.subjectSlug,
      slug: row.slug
    })
  }));

  const articleCountRow = db
    .select({ count: sql<number>`count(*)` })
    .from(articles)
    .innerJoin(boards, eq(articles.boardId, boards.id))
    .innerJoin(grades, eq(articles.gradeId, grades.id))
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(
      and(
        eq(articles.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .get();

  const resourceCountRow = db
    .select({ count: sql<number>`count(*)` })
    .from(resources)
    .innerJoin(boards, eq(resources.boardId, boards.id))
    .innerJoin(grades, eq(resources.gradeId, grades.id))
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(
      and(
        eq(resources.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .get();

  const mcqCountRow = db
    .select({ count: sql<number>`count(*)` })
    .from(mcqTests)
    .innerJoin(boards, eq(mcqTests.boardId, boards.id))
    .innerJoin(grades, eq(mcqTests.gradeId, grades.id))
    .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
    .where(
      and(
        eq(mcqTests.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .get();

  const stats = {
    boards: taxonomy.length,
    grades: taxonomy.reduce((sum, b) => sum + b.grades.length, 0),
    subjects: taxonomy.reduce((sum, b) => sum + b.subjectCount, 0),
    articles: articleCountRow?.count ?? 0,
    resources: resourceCountRow?.count ?? 0,
    mcqTests: mcqCountRow?.count ?? 0
  };

  const seo: SeoMeta = {
    title: `${siteName} — NCERT Solutions, Notes, PDF Sample Papers & MCQ Tests`,
    description:
      "Free board exam study portal featuring chapter-wise NCERT solutions, revision notes, downloadable PDF sample papers, worksheets, and interactive MCQ practice tests.",
    canonical: buildCanonicalUrl("/"),
    ogType: "website",
    jsonLd: [buildOrganizationSchema(), buildWebsiteSchema()]
  };

  return {
    taxonomy,
    latestArticles,
    latestResources,
    latestMcqTests,
    stats,
    seo
  };
};
