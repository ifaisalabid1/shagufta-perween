import { error } from "@sveltejs/kit";
import { listPublishedMcqTestsBySubject } from "#lib/server/repositories/mcq.repo.ts";
import {
  getPublishedSubjectBySlugs,
  listPublishedChaptersBySubject
} from "#lib/server/repositories/taxonomy.repo.ts";
import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
import {
  buildBoardPath,
  buildGradePath,
  buildMcqListPath,
  buildMcqPath,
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
  const chapterNameById = new Map(chapters.map((ch) => [ch.id, ch.name]));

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

  const mcqTests = listPublishedMcqTestsBySubject({
    subjectId: subject.id,
    chapterId: activeChapter?.id,
    limit: 100
  }).map((test) => ({
    ...test,
    chapterName: test.chapterId ? (chapterNameById.get(test.chapterId) ?? null) : null,
    urlPath: buildMcqPath({
      boardSlug: board.slug,
      gradeSlug: grade.slug,
      subjectSlug: subject.slug,
      slug: test.slug
    })
  }));

  const totalQuestions = mcqTests.reduce((sum, test) => sum + test.questionCount, 0);
  const subjectPath = buildSubjectPath(board.slug, grade.slug, subject.slug);
  const mcqListPath = buildMcqListPath({
    boardSlug: board.slug,
    gradeSlug: grade.slug,
    subjectSlug: subject.slug
  });

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: board.shortName, path: buildBoardPath(board.slug) },
    { name: grade.shortName, path: buildGradePath(board.slug, grade.slug) },
    { name: subject.name, path: subjectPath },
    { name: "MCQ Tests", path: mcqListPath }
  ];

  const seo: SeoMeta = {
    title: `${board.shortName} ${grade.name} ${subject.name} MCQ Practice Tests & Online Quizzes`,
    description: `Attempt chapter-wise ${board.shortName} ${grade.name} ${subject.name} MCQ tests online with instant scoring, pass percentages, and step-by-step explanations.`,
    canonical: buildCanonicalUrl(mcqListPath),
    ogType: "website",
    jsonLd: buildBreadcrumbSchema(breadcrumbs)
  };

  return {
    board,
    grade,
    subject,
    chapters,
    activeChapter,
    mcqTests,
    totalQuestions,
    subjectPath,
    mcqListPath,
    breadcrumbs,
    seo
  };
};
