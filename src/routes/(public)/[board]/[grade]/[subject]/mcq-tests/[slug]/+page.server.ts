import { error, fail } from "@sveltejs/kit";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { mcqSubmitSchema } from "#lib/schemas/mcq.ts";
import { RepositoryError } from "#lib/server/repositories/errors.ts";
import {
  getPublishedMcqTestForAttempt,
  gradeMcqTestSubmission
} from "#lib/server/repositories/mcq.repo.ts";
import { checkRateLimit, getClientIp, hashIdentifier } from "#lib/server/services/rate-limit.ts";
import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  buildQuizSchema,
  type SeoMeta
} from "#lib/utils/seo.ts";
import {
  buildBoardPath,
  buildGradePath,
  buildMcqListPath,
  buildMcqPath,
  buildSubjectPath
} from "#lib/utils/slug.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  const record = getPublishedMcqTestForAttempt({
    boardSlug: params.board,
    gradeSlug: params.grade,
    subjectSlug: params.subject,
    slug: params.slug
  });

  if (!record) {
    error(404, "MCQ test not found");
  }

  const { board, grade, subject, test, questions } = record;
  const visibleChapter =
    record.chapter && record.chapter.isPublished
      ? {
          id: record.chapter.id,
          slug: record.chapter.slug,
          name: record.chapter.name,
          chapterNumber: record.chapter.chapterNumber
        }
      : null;

  const totalMarks = questions.reduce((sum, question) => sum + question.marks, 0);
  const subjectPath = buildSubjectPath(board.slug, grade.slug, subject.slug);
  const mcqListPath = buildMcqListPath({
    boardSlug: board.slug,
    gradeSlug: grade.slug,
    subjectSlug: subject.slug
  });
  const testPath = buildMcqPath({
    boardSlug: board.slug,
    gradeSlug: grade.slug,
    subjectSlug: subject.slug,
    slug: test.slug
  });

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: board.shortName, path: buildBoardPath(board.slug) },
    { name: grade.shortName, path: buildGradePath(board.slug, grade.slug) },
    { name: subject.name, path: subjectPath },
    { name: "MCQ Tests", path: mcqListPath },
    { name: test.title, path: testPath }
  ];

  const seoTitle =
    test.seoTitle.trim() ||
    `${test.title} — ${board.shortName} ${grade.shortName} ${subject.name} MCQ Quiz`;
  const seoDescription =
    test.seoDescription.trim() ||
    test.description.trim() ||
    `Practice ${questions.length} MCQ questions for ${test.title} (${board.shortName} ${grade.name} ${subject.name}) with instant scoring and detailed explanations.`;

  const seo: SeoMeta = {
    title: seoTitle,
    description: seoDescription,
    canonical: buildCanonicalUrl(testPath),
    ogType: "website",
    jsonLd: [
      buildQuizSchema({
        title: test.title,
        description: seoDescription,
        path: testPath,
        educationalLevel: `${board.shortName} ${grade.name}`,
        subjectName: subject.name,
        questionCount: questions.length
      }),
      buildBreadcrumbSchema(breadcrumbs)
    ]
  };

  return {
    board,
    grade,
    subject,
    chapter: visibleChapter,
    test: {
      id: test.id,
      slug: test.slug,
      title: test.title,
      description: test.description,
      difficulty: test.difficulty,
      timeLimitMinutes: test.timeLimitMinutes,
      passPercentage: test.passPercentage,
      hasMath: test.hasMath,
      attemptCount: test.attemptCount
    },
    questions,
    totalMarks,
    subjectPath,
    mcqListPath,
    breadcrumbs,
    seo
  };
};

export const actions: Actions = {
  submit: async (event) => {
    const ipHash = hashIdentifier(getClientIp(event));
    const rate = checkRateLimit(`mcq-submit:${ipHash}`, {
      limit: 30,
      windowMs: 600_000
    });

    if (!rate.allowed) {
      return fail(429, {
        code: "RATE_LIMITED" as const,
        error: `Too many quiz submissions. Please wait ${rate.retryAfterSeconds} seconds and try again.`
      });
    }

    const { params, request } = event;
    const record = getPublishedMcqTestForAttempt({
      boardSlug: params.board,
      gradeSlug: params.grade,
      subjectSlug: params.subject,
      slug: params.slug
    });

    if (!record) {
      return fail(404, {
        code: "NOT_FOUND" as const,
        error: "This MCQ test is no longer available."
      });
    }

    const formData = await request.formData();
    const rawAnswers: Record<string, string> = {};
    for (const [key, value] of formData.entries()) {
      if (key.startsWith("q_") && typeof value === "string") {
        const trimmed = value.trim();
        if (trimmed.length > 0) {
          rawAnswers[key.slice(2)] = trimmed;
        }
      }
    }

    const parsed = parseWithSchema(mcqSubmitSchema, { answers: rawAnswers });
    if (!parsed.success) {
      return fail(400, {
        code: "VALIDATION_ERROR" as const,
        error: parsed.message
      });
    }

    try {
      const result = gradeMcqTestSubmission(record.test.id, parsed.data.answers);
      return {
        graded: true as const,
        result
      };
    } catch (err) {
      if (err instanceof RepositoryError) {
        return fail(err.status, {
          code: "GRADING_ERROR" as const,
          error: err.message
        });
      }
      throw err;
    }
  }
};
