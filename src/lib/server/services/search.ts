import { and, eq } from "drizzle-orm";
import { db, sqlite } from "#lib/server/db/index.ts";
import { articles, resources } from "#lib/server/db/schema/content.ts";
import { mcqQuestions, mcqTests } from "#lib/server/db/schema/mcq.ts";
import { boards, chapters, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import { renderRichTextDocument } from "#lib/server/services/richtext.ts";
import { normalizePagination } from "#lib/server/repositories/errors.ts";
import {
  buildArticlePath,
  buildMcqPath,
  buildResourcePath,
  buildSubjectPath
} from "#lib/utils/slug.ts";

export type SearchEntityType = "subject" | "article" | "resource" | "mcq";

export interface SearchDocumentEntry {
  entityType: SearchEntityType;
  entityId: string;
  urlPath: string;
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  title: string;
  summary: string;
  keywords: string;
}

export interface SearchQueryOptions {
  query: string;
  entityType?: SearchEntityType;
  boardSlug?: string;
  gradeSlug?: string;
  subjectSlug?: string;
  limit?: number;
  offset?: number;
}

export interface SearchResultItem {
  entityType: SearchEntityType;
  entityId: string;
  urlPath: string;
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  title: string;
  snippet: string;
  rank: number;
}

interface RawSearchRow {
  entity_type: SearchEntityType;
  entity_id: string;
  url_path: string;
  board_slug: string;
  grade_slug: string;
  subject_slug: string;
  title: string;
  snippet: string;
  rank: number;
}

function extractPlainTextSafe(jsonStr: string): string {
  try {
    return renderRichTextDocument(jsonStr).plainText;
  } catch {
    return "";
  }
}

function escapePlainForSnippet(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildFtsMatchQuery(rawQuery: string): string | null {
  const tokens = rawQuery.trim().match(/[\p{L}\p{N}]+/gu);
  if (!tokens || tokens.length === 0) return null;

  const limited = tokens.slice(0, 8).map((token) => {
    const clean = token.replaceAll('"', "");
    return `("${clean}" OR "${clean}"*)`;
  });
  return limited.join(" AND ");
}

function upsertEntryRaw(entry: SearchDocumentEntry): void {
  sqlite
    .query("DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?")
    .run(entry.entityType, entry.entityId);

  sqlite
    .query(
      `INSERT INTO search_index (
            entity_type, entity_id, url_path, board_slug, grade_slug, subject_slug, title, summary, keywords
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.entityType,
      entry.entityId,
      entry.urlPath,
      entry.boardSlug,
      entry.gradeSlug,
      entry.subjectSlug,
      escapePlainForSnippet(entry.title),
      escapePlainForSnippet(entry.summary).slice(0, 4000),
      escapePlainForSnippet(entry.keywords).slice(0, 4000)
    );
}

export function upsertSearchEntry(entry: SearchDocumentEntry): void {
  sqlite.transaction(() => {
    upsertEntryRaw(entry);
  })();
}

export function removeSearchEntry(entityType: SearchEntityType, entityId: string): void {
  sqlite
    .query("DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?")
    .run(entityType, entityId);
}

export function syncSubjectSearchIndex(subjectId: string): void {
  const row = db
    .select({
      subject: subjects,
      grade: grades,
      board: boards
    })
    .from(subjects)
    .innerJoin(grades, eq(subjects.gradeId, grades.id))
    .innerJoin(boards, eq(grades.boardId, boards.id))
    .where(eq(subjects.id, subjectId))
    .get();

  if (!row || !row.subject.isPublished || !row.grade.isPublished || !row.board.isPublished) {
    removeSearchEntry("subject", subjectId);
    return;
  }

  const chapterNames = db
    .select({ name: chapters.name })
    .from(chapters)
    .where(and(eq(chapters.subjectId, row.subject.id), eq(chapters.isPublished, true)))
    .all()
    .map((c) => c.name);

  upsertSearchEntry({
    entityType: "subject",
    entityId: row.subject.id,
    urlPath: buildSubjectPath(row.board.slug, row.grade.slug, row.subject.slug),
    boardSlug: row.board.slug,
    gradeSlug: row.grade.slug,
    subjectSlug: row.subject.slug,
    title: `${row.board.shortName} ${row.grade.name} ${row.subject.name}`,
    summary:
      row.subject.description ||
      `NCERT solutions, revision notes, worksheets, sample papers, and MCQ practice tests for ${row.board.shortName} ${row.grade.name} ${row.subject.name}.`,
    keywords: [row.board.name, row.grade.name, row.subject.name, row.subject.code, ...chapterNames]
      .filter(Boolean)
      .join(" ")
  });
}

export function syncArticleSearchIndex(articleId: string): void {
  const row = db
    .select({
      article: articles,
      board: boards,
      grade: grades,
      subject: subjects,
      chapter: chapters
    })
    .from(articles)
    .innerJoin(boards, eq(articles.boardId, boards.id))
    .innerJoin(grades, eq(articles.gradeId, grades.id))
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .leftJoin(chapters, eq(articles.chapterId, chapters.id))
    .where(eq(articles.id, articleId))
    .get();

  if (
    !row ||
    row.article.status !== "published" ||
    !row.board.isPublished ||
    !row.grade.isPublished ||
    !row.subject.isPublished
  ) {
    removeSearchEntry("article", articleId);
    return;
  }

  const plainBody = extractPlainTextSafe(row.article.bodyJson);
  const faqText = row.article.faqJson.map((f) => `${f.question} ${f.answer}`).join(" ");

  upsertSearchEntry({
    entityType: "article",
    entityId: row.article.id,
    urlPath: buildArticlePath({
      boardSlug: row.board.slug,
      gradeSlug: row.grade.slug,
      subjectSlug: row.subject.slug,
      articleType: row.article.articleType,
      slug: row.article.slug
    }),
    boardSlug: row.board.slug,
    gradeSlug: row.grade.slug,
    subjectSlug: row.subject.slug,
    title: row.article.title,
    summary: row.article.summary || plainBody.slice(0, 320),
    keywords: [
      row.board.shortName,
      row.grade.name,
      row.subject.name,
      row.chapter?.name ?? "",
      row.article.articleType.replaceAll("-", " "),
      faqText,
      plainBody
    ]
      .filter(Boolean)
      .join(" ")
  });
}

export function syncResourceSearchIndex(resourceId: string): void {
  const row = db
    .select({
      resource: resources,
      board: boards,
      grade: grades,
      subject: subjects,
      chapter: chapters
    })
    .from(resources)
    .innerJoin(boards, eq(resources.boardId, boards.id))
    .innerJoin(grades, eq(resources.gradeId, grades.id))
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .leftJoin(chapters, eq(resources.chapterId, chapters.id))
    .where(eq(resources.id, resourceId))
    .get();

  if (
    !row ||
    row.resource.status !== "published" ||
    !row.board.isPublished ||
    !row.grade.isPublished ||
    !row.subject.isPublished
  ) {
    removeSearchEntry("resource", resourceId);
    return;
  }

  const plainBody = extractPlainTextSafe(row.resource.bodyJson);

  upsertSearchEntry({
    entityType: "resource",
    entityId: row.resource.id,
    urlPath: buildResourcePath({
      boardSlug: row.board.slug,
      gradeSlug: row.grade.slug,
      subjectSlug: row.subject.slug,
      resourceType: row.resource.resourceType,
      slug: row.resource.slug
    }),
    boardSlug: row.board.slug,
    gradeSlug: row.grade.slug,
    subjectSlug: row.subject.slug,
    title: row.resource.title,
    summary: row.resource.description || plainBody.slice(0, 320),
    keywords: [
      row.board.shortName,
      row.grade.name,
      row.subject.name,
      row.chapter?.name ?? "",
      row.resource.resourceType.replaceAll("-", " "),
      row.resource.academicYear ?? "",
      row.resource.hasSolutions ? "with solutions" : "",
      plainBody
    ]
      .filter(Boolean)
      .join(" ")
  });
}

export function syncMcqTestSearchIndex(testId: string): void {
  const row = db
    .select({
      test: mcqTests,
      board: boards,
      grade: grades,
      subject: subjects,
      chapter: chapters
    })
    .from(mcqTests)
    .innerJoin(boards, eq(mcqTests.boardId, boards.id))
    .innerJoin(grades, eq(mcqTests.gradeId, grades.id))
    .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
    .leftJoin(chapters, eq(mcqTests.chapterId, chapters.id))
    .where(eq(mcqTests.id, testId))
    .get();

  if (
    !row ||
    row.test.status !== "published" ||
    !row.board.isPublished ||
    !row.grade.isPublished ||
    !row.subject.isPublished
  ) {
    removeSearchEntry("mcq", testId);
    return;
  }

  const questions = db
    .select({ questionJson: mcqQuestions.questionJson })
    .from(mcqQuestions)
    .where(eq(mcqQuestions.testId, testId))
    .all();

  const questionPreview = questions
    .slice(0, 15)
    .map((q) => extractPlainTextSafe(q.questionJson))
    .filter(Boolean)
    .join(" ");

  upsertSearchEntry({
    entityType: "mcq",
    entityId: row.test.id,
    urlPath: buildMcqPath({
      boardSlug: row.board.slug,
      gradeSlug: row.grade.slug,
      subjectSlug: row.subject.slug,
      slug: row.test.slug
    }),
    boardSlug: row.board.slug,
    gradeSlug: row.grade.slug,
    subjectSlug: row.subject.slug,
    title: row.test.title,
    summary:
      row.test.description ||
      `Online MCQ practice test for ${row.board.shortName} ${row.grade.name} ${row.subject.name}.`,
    keywords: [
      row.board.shortName,
      row.grade.name,
      row.subject.name,
      row.chapter?.name ?? "",
      "mcq practice quiz test",
      row.test.difficulty,
      questionPreview
    ]
      .filter(Boolean)
      .join(" ")
  });
}

export function rebuildSearchIndex(): {
  subjects: number;
  articles: number;
  resources: number;
  mcqTests: number;
  total: number;
} {
  const pubSubjects = db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.isPublished, true))
    .all();
  const pubArticles = db
    .select({ id: articles.id })
    .from(articles)
    .where(eq(articles.status, "published"))
    .all();
  const pubResources = db
    .select({ id: resources.id })
    .from(resources)
    .where(eq(resources.status, "published"))
    .all();
  const pubTests = db
    .select({ id: mcqTests.id })
    .from(mcqTests)
    .where(eq(mcqTests.status, "published"))
    .all();

  sqlite.transaction(() => {
    sqlite.run("DELETE FROM search_index;");
    for (const s of pubSubjects) syncSubjectSearchIndex(s.id);
    for (const a of pubArticles) syncArticleSearchIndex(a.id);
    for (const r of pubResources) syncResourceSearchIndex(r.id);
    for (const t of pubTests) syncMcqTestSearchIndex(t.id);
  })();

  const countRow = sqlite.query("SELECT COUNT(*) as total FROM search_index").get() as {
    total: number;
  } | null;

  return {
    subjects: pubSubjects.length,
    articles: pubArticles.length,
    resources: pubResources.length,
    mcqTests: pubTests.length,
    total: countRow?.total ?? 0
  };
}

export function searchDocuments(options: SearchQueryOptions): {
  items: SearchResultItem[];
  total: number;
  matchQuery: string | null;
} {
  const matchQuery = buildFtsMatchQuery(options.query);
  if (!matchQuery) {
    return { items: [], total: 0, matchQuery: null };
  }

  const { limit, offset } = normalizePagination(
    { limit: options.limit, offset: options.offset },
    50
  );

  const whereClauses: string[] = ["search_index MATCH ?"];
  const filterParams: (string | number)[] = [matchQuery];

  if (options.entityType) {
    whereClauses.push("entity_type = ?");
    filterParams.push(options.entityType);
  }
  if (options.boardSlug?.trim()) {
    whereClauses.push("board_slug = ?");
    filterParams.push(options.boardSlug.trim());
  }
  if (options.gradeSlug?.trim()) {
    whereClauses.push("grade_slug = ?");
    filterParams.push(options.gradeSlug.trim());
  }
  if (options.subjectSlug?.trim()) {
    whereClauses.push("subject_slug = ?");
    filterParams.push(options.subjectSlug.trim());
  }

  const whereSql = whereClauses.join(" AND ");

  const countRow = sqlite
    .query(`SELECT COUNT(*) AS total FROM search_index WHERE ${whereSql}`)
    .get(...filterParams) as { total: number } | null;

  const rows = sqlite
    .query(
      `SELECT
            entity_type,
            entity_id,
            url_path,
            board_slug,
            grade_slug,
            subject_slug,
            title,
            snippet(search_index, 7, '<mark>', '</mark>', '…', 24) AS snippet,
            bm25(search_index, 0, 0, 0, 0, 0, 0, 10.0, 4.0, 2.0) AS rank
          FROM search_index
          WHERE ${whereSql}
          ORDER BY rank ASC
          LIMIT ? OFFSET ?`
    )
    .all(...filterParams, limit, offset) as RawSearchRow[];

  return {
    items: rows.map((row) => ({
      entityType: row.entity_type,
      entityId: row.entity_id,
      urlPath: row.url_path,
      boardSlug: row.board_slug,
      gradeSlug: row.grade_slug,
      subjectSlug: row.subject_slug,
      title: row.title,
      snippet: row.snippet,
      rank: row.rank
    })),
    total: countRow?.total ?? 0,
    matchQuery
  };
}
