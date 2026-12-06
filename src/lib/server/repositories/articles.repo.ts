import { and, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { articles, type ArticleType, type PublishStatus } from "#lib/server/db/schema/content.ts";
import { boards, chapters, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import type { ArticleInput } from "#lib/schemas/content.ts";
import { renderRichTextDocument } from "#lib/server/services/richtext.ts";
import { buildArticlePath } from "#lib/utils/slug.ts";
import {
  normalizePagination,
  RepositoryError,
  resolvePublishedAt,
  runWithConstraintHandling
} from "./errors.ts";
import { recordPublishedPathChange } from "./redirects.repo.ts";
import { assertValidTaxonomyScope, getPublishedSubjectBySlugs } from "./taxonomy.repo.ts";

export interface ArticleListFilters {
  boardId?: string;
  gradeId?: string;
  subjectId?: string;
  chapterId?: string;
  articleType?: ArticleType;
  status?: PublishStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export function listArticles(filters?: ArticleListFilters) {
  const { limit, offset } = normalizePagination(filters);
  const conditions: SQL[] = [];

  if (filters?.boardId) conditions.push(eq(articles.boardId, filters.boardId));
  if (filters?.gradeId) conditions.push(eq(articles.gradeId, filters.gradeId));
  if (filters?.subjectId) conditions.push(eq(articles.subjectId, filters.subjectId));
  if (filters?.chapterId) conditions.push(eq(articles.chapterId, filters.chapterId));
  if (filters?.articleType) conditions.push(eq(articles.articleType, filters.articleType));
  if (filters?.status) conditions.push(eq(articles.status, filters.status));
  if (filters?.search?.trim()) {
    const pattern = `%${filters.search.trim()}%`;
    conditions.push(or(like(articles.title, pattern), like(articles.slug, pattern))!);
  }

  return db
    .select({
      id: articles.id,
      boardId: articles.boardId,
      gradeId: articles.gradeId,
      subjectId: articles.subjectId,
      chapterId: articles.chapterId,
      articleType: articles.articleType,
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      hasMath: articles.hasMath,
      readingTimeMin: articles.readingTimeMin,
      status: articles.status,
      publishedAt: articles.publishedAt,
      viewCount: articles.viewCount,
      updatedAt: articles.updatedAt,
      boardSlug: boards.slug,
      boardName: boards.shortName,
      gradeSlug: grades.slug,
      gradeName: grades.shortName,
      subjectSlug: subjects.slug,
      subjectName: subjects.name,
      chapterName: chapters.name
    })
    .from(articles)
    .innerJoin(boards, eq(articles.boardId, boards.id))
    .innerJoin(grades, eq(articles.gradeId, grades.id))
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .leftJoin(chapters, eq(articles.chapterId, chapters.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(articles.updatedAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function getArticleById(id: string) {
  return db.select().from(articles).where(eq(articles.id, id)).get() ?? null;
}

export function listPublishedArticlesBySubject(params: {
  subjectId: string;
  articleType?: ArticleType;
  chapterId?: string;
  limit?: number;
  offset?: number;
}) {
  const { limit, offset } = normalizePagination(params, 100);
  const conditions: SQL[] = [
    eq(articles.subjectId, params.subjectId),
    eq(articles.status, "published")
  ];

  if (params.articleType) conditions.push(eq(articles.articleType, params.articleType));
  if (params.chapterId) conditions.push(eq(articles.chapterId, params.chapterId));

  return db
    .select({
      id: articles.id,
      articleType: articles.articleType,
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      readingTimeMin: articles.readingTimeMin,
      hasMath: articles.hasMath,
      chapterId: articles.chapterId,
      publishedAt: articles.publishedAt,
      updatedAt: articles.updatedAt
    })
    .from(articles)
    .where(and(...conditions))
    .orderBy(desc(articles.publishedAt), desc(articles.updatedAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function getPublishedArticleBySlugs(params: {
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  articleType: ArticleType;
  slug: string;
}) {
  const scope = getPublishedSubjectBySlugs(params.boardSlug, params.gradeSlug, params.subjectSlug);
  if (!scope) return null;

  const article = db
    .select()
    .from(articles)
    .where(
      and(
        eq(articles.boardId, scope.board.id),
        eq(articles.gradeId, scope.grade.id),
        eq(articles.subjectId, scope.subject.id),
        eq(articles.articleType, params.articleType),
        eq(articles.slug, params.slug),
        eq(articles.status, "published")
      )
    )
    .get();

  if (!article) return null;

  const chapter = article.chapterId
    ? (db.select().from(chapters).where(eq(chapters.id, article.chapterId)).get() ?? null)
    : null;

  return {
    ...scope,
    chapter,
    article
  };
}

export function createArticle(input: ArticleInput, authorId: string | null) {
  const scope = assertValidTaxonomyScope(input);
  const rendered = renderRichTextDocument(input.bodyJson);
  const publishedAt = resolvePublishedAt(input.status, null);

  const created = runWithConstraintHandling(
    () =>
      db
        .insert(articles)
        .values({
          boardId: input.boardId,
          gradeId: input.gradeId,
          subjectId: input.subjectId,
          chapterId: input.chapterId ?? null,
          articleType: input.articleType,
          slug: input.slug,
          title: input.title,
          summary: input.summary,
          bodyJson: rendered.json,
          bodyHtml: rendered.html,
          hasMath: rendered.hasMath,
          readingTimeMin: rendered.readingTimeMin,
          tocJson: rendered.toc,
          faqJson: input.faqJson,
          coverImageKey: input.coverImageKey ?? null,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          status: input.status,
          publishedAt,
          authorId
        })
        .returning()
        .get(),
    { unique: `An article with slug "${input.slug}" already exists in this subject & category` }
  );

  return {
    article: created,
    plainText: rendered.plainText,
    scope
  };
}

export function updateArticle(id: string, input: ArticleInput) {
  const existing = getArticleById(id);
  if (!existing) {
    throw new RepositoryError(404, "ARTICLE_NOT_FOUND", "Article not found");
  }

  const prevScope = assertValidTaxonomyScope({
    boardId: existing.boardId,
    gradeId: existing.gradeId,
    subjectId: existing.subjectId
  });
  const nextScope = assertValidTaxonomyScope(input);
  const rendered = renderRichTextDocument(input.bodyJson);
  const publishedAt = resolvePublishedAt(input.status, existing.publishedAt);

  const updated = runWithConstraintHandling(
    () =>
      db
        .update(articles)
        .set({
          boardId: input.boardId,
          gradeId: input.gradeId,
          subjectId: input.subjectId,
          chapterId: input.chapterId ?? null,
          articleType: input.articleType,
          slug: input.slug,
          title: input.title,
          summary: input.summary,
          bodyJson: rendered.json,
          bodyHtml: rendered.html,
          hasMath: rendered.hasMath,
          readingTimeMin: rendered.readingTimeMin,
          tocJson: rendered.toc,
          faqJson: input.faqJson,
          coverImageKey: input.coverImageKey ?? null,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          status: input.status,
          publishedAt
        })
        .where(eq(articles.id, id))
        .returning()
        .get(),
    { unique: `An article with slug "${input.slug}" already exists in this subject & category` }
  );

  if (existing.status === "published" && updated.status === "published") {
    const oldPath = buildArticlePath({
      boardSlug: prevScope.board.slug,
      gradeSlug: prevScope.grade.slug,
      subjectSlug: prevScope.subject.slug,
      articleType: existing.articleType,
      slug: existing.slug
    });
    const newPath = buildArticlePath({
      boardSlug: nextScope.board.slug,
      gradeSlug: nextScope.grade.slug,
      subjectSlug: nextScope.subject.slug,
      articleType: updated.articleType,
      slug: updated.slug
    });
    recordPublishedPathChange(oldPath, newPath);
  }

  return {
    article: updated,
    plainText: rendered.plainText,
    scope: nextScope
  };
}

export function deleteArticle(id: string): boolean {
  const deleted = db
    .delete(articles)
    .where(eq(articles.id, id))
    .returning({ id: articles.id })
    .get();
  return Boolean(deleted);
}

export function incrementArticleViewCount(id: string): void {
  db.update(articles)
    .set({ viewCount: sql`${articles.viewCount} + 1` })
    .where(eq(articles.id, id))
    .run();
}
