import { and, asc, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import katex from "katex";
import { db } from "#lib/server/db/index.ts";
import type { PublishStatus } from "#lib/server/db/schema/content.ts";
import {
  mcqQuestions,
  mcqTests,
  type McqDifficulty,
  type McqOption
} from "#lib/server/db/schema/mcq.ts";
import { boards, chapters, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import type { McqQuestionInput, McqTestInput } from "#lib/schemas/mcq.ts";
import { renderRichTextDocument } from "#lib/server/services/richtext.ts";
import { buildMcqPath } from "#lib/utils/slug.ts";
import {
  normalizePagination,
  RepositoryError,
  resolvePublishedAt,
  runWithConstraintHandling
} from "./errors.ts";
import { recordPublishedPathChange } from "./redirects.repo.ts";
import { assertValidTaxonomyScope, getPublishedSubjectBySlugs } from "./taxonomy.repo.ts";

export interface McqTestListFilters {
  boardId?: string;
  gradeId?: string;
  subjectId?: string;
  chapterId?: string;
  difficulty?: McqDifficulty;
  status?: PublishStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface PublicMcqOption {
  id: string;
  label: string;
  html: string;
}

export interface PublicMcqQuestion {
  id: string;
  sortOrder: number;
  questionHtml: string;
  options: PublicMcqOption[];
  hasMath: boolean;
  marks: number;
}

export interface GradedQuestionResult {
  questionId: string;
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  marks: number;
  marksEarned: number;
  explanationHtml: string;
}

export interface McqSubmissionResult {
  testId: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  results: GradedQuestionResult[];
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderSafeOptionText(raw: string): { html: string; hasMath: boolean } {
  const mathRegex = /\$\$([\s\S]+?)\$\$|\$([^\n$]+?)\$/g;
  let lastIndex = 0;
  let html = "";
  let hasMath = false;

  for (const match of raw.matchAll(mathRegex)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      html += escapeHtml(raw.slice(lastIndex, start));
    }

    const displayLatex = match[1];
    const inlineLatex = match[2];
    const latex = (displayLatex ?? inlineLatex ?? "").trim();

    if (latex) {
      hasMath = true;
      html += katex.renderToString(latex, {
        displayMode: Boolean(displayLatex),
        throwOnError: false,
        strict: "ignore",
        trust: false,
        maxSize: 10,
        maxExpand: 1000
      });
    } else {
      html += escapeHtml(match[0]);
    }

    lastIndex = start + match[0].length;
  }

  if (lastIndex < raw.length) {
    html += escapeHtml(raw.slice(lastIndex));
  }

  return { html, hasMath };
}

function buildMcqOptions(options: McqQuestionInput["options"]): {
  optionsJson: McqOption[];
  hasMath: boolean;
} {
  let hasMath = false;
  const optionsJson: McqOption[] = options.map((opt, idx) => {
    const renderedOpt = renderSafeOptionText(opt.text);
    if (renderedOpt.hasMath) hasMath = true;
    return {
      id: opt.id ?? `opt-${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
      label: opt.label,
      html: renderedOpt.html,
      isCorrect: opt.isCorrect
    };
  });
  return { optionsJson, hasMath };
}

function syncTestHasMathFlag(testId: string): void {
  const mathQuestion = db
    .select({ id: mcqQuestions.id })
    .from(mcqQuestions)
    .where(and(eq(mcqQuestions.testId, testId), eq(mcqQuestions.hasMath, true)))
    .limit(1)
    .get();

  db.update(mcqTests)
    .set({ hasMath: Boolean(mathQuestion) })
    .where(eq(mcqTests.id, testId))
    .run();
}

export function listMcqTests(filters?: McqTestListFilters) {
  const { limit, offset } = normalizePagination(filters);
  const conditions: SQL[] = [];

  if (filters?.boardId) conditions.push(eq(mcqTests.boardId, filters.boardId));
  if (filters?.gradeId) conditions.push(eq(mcqTests.gradeId, filters.gradeId));
  if (filters?.subjectId) conditions.push(eq(mcqTests.subjectId, filters.subjectId));
  if (filters?.chapterId) conditions.push(eq(mcqTests.chapterId, filters.chapterId));
  if (filters?.difficulty) conditions.push(eq(mcqTests.difficulty, filters.difficulty));
  if (filters?.status) conditions.push(eq(mcqTests.status, filters.status));
  if (filters?.search?.trim()) {
    const pattern = `%${filters.search.trim()}%`;
    conditions.push(or(like(mcqTests.title, pattern), like(mcqTests.slug, pattern))!);
  }

  return db
    .select({
      id: mcqTests.id,
      boardId: mcqTests.boardId,
      gradeId: mcqTests.gradeId,
      subjectId: mcqTests.subjectId,
      chapterId: mcqTests.chapterId,
      slug: mcqTests.slug,
      title: mcqTests.title,
      difficulty: mcqTests.difficulty,
      timeLimitMinutes: mcqTests.timeLimitMinutes,
      passPercentage: mcqTests.passPercentage,
      hasMath: mcqTests.hasMath,
      status: mcqTests.status,
      publishedAt: mcqTests.publishedAt,
      attemptCount: mcqTests.attemptCount,
      updatedAt: mcqTests.updatedAt,
      boardSlug: boards.slug,
      boardName: boards.shortName,
      gradeSlug: grades.slug,
      gradeName: grades.shortName,
      subjectSlug: subjects.slug,
      subjectName: subjects.name,
      chapterName: chapters.name,
      questionCount: sql<number>`(select count(*) from mcq_questions q where q.test_id = ${mcqTests.id})`
    })
    .from(mcqTests)
    .innerJoin(boards, eq(mcqTests.boardId, boards.id))
    .innerJoin(grades, eq(mcqTests.gradeId, grades.id))
    .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
    .leftJoin(chapters, eq(mcqTests.chapterId, chapters.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(mcqTests.updatedAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function getMcqTestById(id: string) {
  const test = db.select().from(mcqTests).where(eq(mcqTests.id, id)).get();
  if (!test) return null;
  const questions = listQuestionsForTest(id);
  return { test, questions };
}

export function listPublishedMcqTestsBySubject(params: {
  subjectId: string;
  chapterId?: string;
  limit?: number;
  offset?: number;
}) {
  const { limit, offset } = normalizePagination(params, 100);
  const conditions: SQL[] = [
    eq(mcqTests.subjectId, params.subjectId),
    eq(mcqTests.status, "published")
  ];
  if (params.chapterId) conditions.push(eq(mcqTests.chapterId, params.chapterId));

  return db
    .select({
      id: mcqTests.id,
      slug: mcqTests.slug,
      title: mcqTests.title,
      description: mcqTests.description,
      difficulty: mcqTests.difficulty,
      timeLimitMinutes: mcqTests.timeLimitMinutes,
      passPercentage: mcqTests.passPercentage,
      hasMath: mcqTests.hasMath,
      attemptCount: mcqTests.attemptCount,
      chapterId: mcqTests.chapterId,
      publishedAt: mcqTests.publishedAt,
      questionCount: sql<number>`(select count(*) from mcq_questions q where q.test_id = mcq_tests.id)`
    })
    .from(mcqTests)
    .where(and(...conditions))
    .orderBy(desc(mcqTests.publishedAt), desc(mcqTests.updatedAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function getPublishedMcqTestForAttempt(params: {
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  slug: string;
}) {
  const scope = getPublishedSubjectBySlugs(params.boardSlug, params.gradeSlug, params.subjectSlug);
  if (!scope) return null;

  const test = db
    .select()
    .from(mcqTests)
    .where(
      and(
        eq(mcqTests.boardId, scope.board.id),
        eq(mcqTests.gradeId, scope.grade.id),
        eq(mcqTests.subjectId, scope.subject.id),
        eq(mcqTests.slug, params.slug),
        eq(mcqTests.status, "published")
      )
    )
    .get();

  if (!test) return null;

  const rawQuestions = listQuestionsForTest(test.id);
  const publicQuestions: PublicMcqQuestion[] = rawQuestions.map((q) => ({
    id: q.id,
    sortOrder: q.sortOrder,
    questionHtml: q.questionHtml,
    hasMath: q.hasMath,
    marks: q.marks,
    options: q.optionsJson.map((opt) => ({
      id: opt.id,
      label: opt.label,
      html: opt.html
    }))
  }));

  const chapter = test.chapterId
    ? (db.select().from(chapters).where(eq(chapters.id, test.chapterId)).get() ?? null)
    : null;

  return {
    ...scope,
    chapter,
    test,
    questions: publicQuestions
  };
}

export function createMcqTest(input: McqTestInput, authorId: string | null) {
  const scope = assertValidTaxonomyScope(input);
  const publishedAt = resolvePublishedAt(input.status, null);

  const test = runWithConstraintHandling(
    () =>
      db
        .insert(mcqTests)
        .values({
          boardId: input.boardId,
          gradeId: input.gradeId,
          subjectId: input.subjectId,
          chapterId: input.chapterId ?? null,
          slug: input.slug,
          title: input.title,
          description: input.description,
          difficulty: input.difficulty,
          timeLimitMinutes: input.timeLimitMinutes ?? null,
          passPercentage: input.passPercentage,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          status: input.status,
          publishedAt,
          authorId
        })
        .returning()
        .get(),
    { unique: `An MCQ test with slug "${input.slug}" already exists in this subject` }
  );

  return { test, scope };
}

export function updateMcqTest(id: string, input: McqTestInput) {
  const existing = db.select().from(mcqTests).where(eq(mcqTests.id, id)).get();
  if (!existing) {
    throw new RepositoryError(404, "MCQ_TEST_NOT_FOUND", "MCQ test not found");
  }

  const prevScope = assertValidTaxonomyScope({
    boardId: existing.boardId,
    gradeId: existing.gradeId,
    subjectId: existing.subjectId
  });
  const nextScope = assertValidTaxonomyScope(input);
  const publishedAt = resolvePublishedAt(input.status, existing.publishedAt);

  const updated = runWithConstraintHandling(
    () =>
      db
        .update(mcqTests)
        .set({
          boardId: input.boardId,
          gradeId: input.gradeId,
          subjectId: input.subjectId,
          chapterId: input.chapterId ?? null,
          slug: input.slug,
          title: input.title,
          description: input.description,
          difficulty: input.difficulty,
          timeLimitMinutes: input.timeLimitMinutes ?? null,
          passPercentage: input.passPercentage,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          status: input.status,
          publishedAt
        })
        .where(eq(mcqTests.id, id))
        .returning()
        .get(),
    { unique: `An MCQ test with slug "${input.slug}" already exists in this subject` }
  );

  if (existing.status === "published" && updated.status === "published") {
    const oldPath = buildMcqPath({
      boardSlug: prevScope.board.slug,
      gradeSlug: prevScope.grade.slug,
      subjectSlug: prevScope.subject.slug,
      slug: existing.slug
    });
    const newPath = buildMcqPath({
      boardSlug: nextScope.board.slug,
      gradeSlug: nextScope.grade.slug,
      subjectSlug: nextScope.subject.slug,
      slug: updated.slug
    });
    recordPublishedPathChange(oldPath, newPath);
  }

  return { test: updated, scope: nextScope };
}

export function deleteMcqTest(id: string): boolean {
  const deleted = db
    .delete(mcqTests)
    .where(eq(mcqTests.id, id))
    .returning({ id: mcqTests.id })
    .get();
  return Boolean(deleted);
}

export function listQuestionsForTest(testId: string) {
  return db
    .select()
    .from(mcqQuestions)
    .where(eq(mcqQuestions.testId, testId))
    .orderBy(asc(mcqQuestions.sortOrder), asc(mcqQuestions.createdAt))
    .all();
}

export function createMcqQuestion(testId: string, input: McqQuestionInput) {
  const test = db.select().from(mcqTests).where(eq(mcqTests.id, testId)).get();
  if (!test) {
    throw new RepositoryError(404, "MCQ_TEST_NOT_FOUND", "MCQ test not found");
  }

  const questionRendered = renderRichTextDocument(input.questionJson);
  const explanationRendered = renderRichTextDocument(input.explanationJson);
  const { optionsJson, hasMath: optionsHasMath } = buildMcqOptions(input.options);
  const hasMath = questionRendered.hasMath || explanationRendered.hasMath || optionsHasMath;

  const created = db
    .insert(mcqQuestions)
    .values({
      testId,
      sortOrder: input.sortOrder,
      questionJson: questionRendered.json,
      questionHtml: questionRendered.html,
      optionsJson,
      explanationJson: explanationRendered.json,
      explanationHtml: explanationRendered.html,
      hasMath,
      marks: input.marks
    })
    .returning()
    .get();

  syncTestHasMathFlag(testId);
  return created;
}

export function updateMcqQuestion(questionId: string, input: McqQuestionInput) {
  const existing = db.select().from(mcqQuestions).where(eq(mcqQuestions.id, questionId)).get();
  if (!existing) {
    throw new RepositoryError(404, "QUESTION_NOT_FOUND", "MCQ question not found");
  }

  const questionRendered = renderRichTextDocument(input.questionJson);
  const explanationRendered = renderRichTextDocument(input.explanationJson);
  const { optionsJson, hasMath: optionsHasMath } = buildMcqOptions(input.options);
  const hasMath = questionRendered.hasMath || explanationRendered.hasMath || optionsHasMath;

  const updated = db
    .update(mcqQuestions)
    .set({
      sortOrder: input.sortOrder,
      questionJson: questionRendered.json,
      questionHtml: questionRendered.html,
      optionsJson,
      explanationJson: explanationRendered.json,
      explanationHtml: explanationRendered.html,
      hasMath,
      marks: input.marks
    })
    .where(eq(mcqQuestions.id, questionId))
    .returning()
    .get();

  syncTestHasMathFlag(existing.testId);
  return updated;
}

export function deleteMcqQuestion(questionId: string): boolean {
  const existing = db.select().from(mcqQuestions).where(eq(mcqQuestions.id, questionId)).get();
  if (!existing) return false;

  db.delete(mcqQuestions).where(eq(mcqQuestions.id, questionId)).run();
  syncTestHasMathFlag(existing.testId);
  return true;
}

export function reorderMcqQuestions(testId: string, orderedQuestionIds: string[]): void {
  const existing = listQuestionsForTest(testId);
  if (existing.length === 0) {
    throw new RepositoryError(404, "MCQ_TEST_NOT_FOUND", "No questions found for test");
  }
  const validIds = new Set(existing.map((q) => q.id));

  db.transaction((tx) => {
    let order = 1;
    for (const qId of orderedQuestionIds) {
      if (!validIds.has(qId)) {
        throw new RepositoryError(400, "INVALID_QUESTION_ID", "Question does not belong to test");
      }
      tx.update(mcqQuestions)
        .set({ sortOrder: order })
        .where(and(eq(mcqQuestions.id, qId), eq(mcqQuestions.testId, testId)))
        .run();
      order += 1;
    }
  });
}

export function gradeMcqTestSubmission(
  testId: string,
  answers: Record<string, string>
): McqSubmissionResult {
  const test = db
    .select()
    .from(mcqTests)
    .where(and(eq(mcqTests.id, testId), eq(mcqTests.status, "published")))
    .get();

  if (!test) {
    throw new RepositoryError(404, "MCQ_TEST_NOT_FOUND", "Published MCQ test not found");
  }

  const questions = listQuestionsForTest(testId);
  if (questions.length === 0) {
    throw new RepositoryError(400, "EMPTY_TEST", "MCQ test has no questions");
  }

  let score = 0;
  let totalMarks = 0;
  let correctCount = 0;
  let answeredCount = 0;

  const results: GradedQuestionResult[] = questions.map((question) => {
    totalMarks += question.marks;
    const selectedOptionId = answers[question.id] ?? null;
    if (selectedOptionId) answeredCount += 1;

    const correctOption = question.optionsJson.find((opt) => opt.isCorrect);
    const correctOptionId = correctOption?.id ?? "";
    const isCorrect = Boolean(selectedOptionId && selectedOptionId === correctOptionId);

    if (isCorrect) {
      correctCount += 1;
      score += question.marks;
    }

    return {
      questionId: question.id,
      selectedOptionId,
      correctOptionId,
      isCorrect,
      marks: question.marks,
      marksEarned: isCorrect ? question.marks : 0,
      explanationHtml: question.explanationHtml
    };
  });

  db.update(mcqTests)
    .set({ attemptCount: sql`${mcqTests.attemptCount} + 1` })
    .where(eq(mcqTests.id, testId))
    .run();

  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

  return {
    testId: test.id,
    totalQuestions: questions.length,
    answeredCount,
    correctCount,
    score,
    totalMarks,
    percentage,
    passed: percentage >= test.passPercentage,
    results
  };
}
