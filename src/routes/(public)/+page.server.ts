import { PUBLIC_SITE_NAME } from "$app/env/public";
import { fail } from "@sveltejs/kit";
import { and, desc, eq, sql } from "drizzle-orm";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { contactSubmitSchema } from "#lib/schemas/contact.ts";
import { getFormString } from "#lib/server/actions/helpers.ts";
import { db } from "#lib/server/db/index.ts";
import { articles, resources } from "#lib/server/db/schema/content.ts";
import { mediaAssets } from "#lib/server/db/schema/media.ts";
import { mcqQuestions, mcqTests } from "#lib/server/db/schema/mcq.ts";
import { boards, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import { createContactMessage } from "#lib/server/repositories/analytics.repo.ts";
import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import { sendContactNotificationEmail } from "#lib/server/services/email.ts";
import { checkRateLimit, getClientIp, hashIdentifier } from "#lib/server/services/rate-limit.ts";
import { buildCfImageUrl } from "#lib/utils/images.ts";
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
  buildResourcePath,
  buildSubjectPath
} from "#lib/utils/slug.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = () => {
  const siteName = PUBLIC_SITE_NAME.trim() || "StudyHub";
  const tree = getTaxonomyTree(true);

  const articleGroupRows = db
    .select({
      subjectId: articles.subjectId,
      articleType: articles.articleType,
      count: sql<number>`count(*)`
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
    .groupBy(articles.subjectId, articles.articleType)
    .all();

  const resourceGroupRows = db
    .select({
      subjectId: resources.subjectId,
      resourceType: resources.resourceType,
      count: sql<number>`count(*)`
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
    .groupBy(resources.subjectId, resources.resourceType)
    .all();

  const mcqTestGroupRows = db
    .select({
      subjectId: mcqTests.subjectId,
      count: sql<number>`count(*)`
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
    .groupBy(mcqTests.subjectId)
    .all();

  const mcqQuestionGroupRows = db
    .select({
      subjectId: mcqTests.subjectId,
      count: sql<number>`count(${mcqQuestions.id})`
    })
    .from(mcqQuestions)
    .innerJoin(mcqTests, eq(mcqQuestions.testId, mcqTests.id))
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
    .groupBy(mcqTests.subjectId)
    .all();

  const ncertCountsBySubject = new Map<string, number>();
  const worksheetCountsBySubject = new Map<string, number>();
  const paperCountsBySubject = new Map<string, number>();
  const mcqCountsBySubject = new Map<string, number>();

  let totalArticles = 0;
  for (const row of articleGroupRows) {
    totalArticles += row.count;
    const prev = ncertCountsBySubject.get(row.subjectId) ?? 0;
    ncertCountsBySubject.set(row.subjectId, prev + row.count);
  }

  let totalResources = 0;
  for (const row of resourceGroupRows) {
    totalResources += row.count;
    if (row.resourceType === "worksheets") {
      const prev = worksheetCountsBySubject.get(row.subjectId) ?? 0;
      worksheetCountsBySubject.set(row.subjectId, prev + row.count);
    } else {
      const prev = paperCountsBySubject.get(row.subjectId) ?? 0;
      paperCountsBySubject.set(row.subjectId, prev + row.count);
    }
  }

  let totalMcqTests = 0;
  for (const row of mcqTestGroupRows) {
    totalMcqTests += row.count;
  }

  let totalMcqQuestions = 0;
  for (const row of mcqQuestionGroupRows) {
    totalMcqQuestions += row.count;
    mcqCountsBySubject.set(row.subjectId, row.count);
  }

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
        urlPath: buildGradePath(board.slug, grade.slug),
        subjects: grade.subjects.map((subject) => {
          const subjectUrlPath = buildSubjectPath(board.slug, grade.slug, subject.slug);
          return {
            id: subject.id,
            slug: subject.slug,
            name: subject.name,
            code: subject.code,
            urlPath: subjectUrlPath,
            mcqIndexPath: `${subjectUrlPath}/mcq-tests`,
            ncertCount: ncertCountsBySubject.get(subject.id) ?? 0,
            worksheetCount: worksheetCountsBySubject.get(subject.id) ?? 0,
            paperCount: paperCountsBySubject.get(subject.id) ?? 0,
            mcqCount: mcqCountsBySubject.get(subject.id) ?? 0
          };
        })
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
      coverImageKey: articles.coverImageKey,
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
    id: row.id,
    title: row.title,
    summary: row.summary,
    articleType: row.articleType,
    slug: row.slug,
    readingTimeMin: row.readingTimeMin,
    hasMath: row.hasMath,
    publishedAt: row.publishedAt,
    coverImageUrl: row.coverImageKey
      ? buildCfImageUrl(row.coverImageKey, { width: 800, fit: "cover" })
      : null,
    boardSlug: row.boardSlug,
    boardName: row.boardName,
    gradeSlug: row.gradeSlug,
    gradeName: row.gradeName,
    subjectSlug: row.subjectSlug,
    subjectName: row.subjectName,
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
      sizeBytes: mediaAssets.sizeBytes,
      pageCount: mediaAssets.pageCount,
      publishedAt: resources.publishedAt,
      boardSlug: boards.slug,
      boardName: boards.shortName,
      gradeSlug: grades.slug,
      gradeName: grades.shortName,
      subjectSlug: subjects.slug,
      subjectName: subjects.name
    })
    .from(resources)
    .innerJoin(mediaAssets, eq(resources.pdfAssetId, mediaAssets.id))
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
    .limit(12)
    .all();

  const latestResources = resourceRows.map((row) => ({
    ...row,
    urlPath: buildResourcePath({
      boardSlug: row.boardSlug,
      gradeSlug: row.gradeSlug,
      subjectSlug: row.subjectSlug,
      resourceType: row.resourceType,
      slug: row.slug
    }),
    downloadUrl: `/downloads/${row.id}`,
    previewUrl: `/downloads/${row.id}?inline=1`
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

  const stats = {
    boards: taxonomy.length,
    grades: taxonomy.reduce((sum, b) => sum + b.grades.length, 0),
    subjects: taxonomy.reduce((sum, b) => sum + b.subjectCount, 0),
    articles: totalArticles,
    resources: totalResources,
    mcqTests: totalMcqTests,
    mcqQuestions: totalMcqQuestions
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

export const actions: Actions = {
  requestResource: async (event) => {
    const clientIp = getClientIp(event);
    const ipHash = hashIdentifier(clientIp);
    const rate = checkRateLimit(`contact:${ipHash}`, {
      limit: 5,
      windowMs: 600_000
    });

    if (!rate.allowed) {
      return fail(429, {
        error: `Too many requests submitted. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
        code: "RATE_LIMITED" as const
      });
    }

    const formData = await event.request.formData();
    const name = getFormString(formData, "name");
    const email = getFormString(formData, "email");
    const gradeLabel = getFormString(formData, "gradeLabel");
    const topic = getFormString(formData, "topic");
    const details = getFormString(formData, "details");
    const website = getFormString(formData, "website");

    if (website) {
      return { requested: true as const };
    }

    const subject = gradeLabel && topic ? `[${gradeLabel}] ${topic}` : topic;
    const message = details || (subject ? `Resource request for ${subject}` : "");

    const parsed = parseWithSchema(contactSubmitSchema, {
      name,
      email,
      subject,
      message,
      website: ""
    });

    if (!parsed.success) {
      return fail(400, {
        error: parsed.message,
        code: "VALIDATION_ERROR" as const,
        fieldErrors: parsed.errors,
        values: {
          name,
          email,
          gradeLabel,
          topic,
          details
        }
      });
    }

    createContactMessage(parsed.data, ipHash);

    try {
      await sendContactNotificationEmail({
        name: parsed.data.name,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message
      });
    } catch (err) {
      console.error("[contact] notification email failed:", err);
    }

    return { requested: true as const };
  }
};
