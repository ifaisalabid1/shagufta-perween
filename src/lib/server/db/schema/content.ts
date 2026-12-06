import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import { mediaAssets } from "./media";
import { boards, chapters, grades, subjects } from "./taxonomy";

export type PublishStatus = "draft" | "published" | "archived";
export type ArticleType = "ncert-solutions" | "revision-notes" | "syllabus";
export type ResourceType = "worksheets" | "sample-papers" | "previous-year-papers" | "books";

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface FaqItem {
  question: string;
  answer: string;
}

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date())
};

export const articles = sqliteTable(
  "articles",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    boardId: text("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    gradeId: text("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    chapterId: text("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    articleType: text("article_type").$type<ArticleType>().notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    bodyJson: text("body_json").notNull(),
    bodyHtml: text("body_html").notNull(),
    hasMath: integer("has_math", { mode: "boolean" }).notNull().default(false),
    readingTimeMin: integer("reading_time_min").notNull().default(1),
    tocJson: text("toc_json", { mode: "json" }).$type<TocItem[]>().notNull().default([]),
    faqJson: text("faq_json", { mode: "json" }).$type<FaqItem[]>().notNull().default([]),
    coverImageKey: text("cover_image_key"),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    status: text("status").$type<PublishStatus>().notNull().default("draft"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    viewCount: integer("view_count").notNull().default(0),
    ...timestamps
  },
  (table) => [
    uniqueIndex("articles_scope_slug_uidx").on(
      table.boardId,
      table.gradeId,
      table.subjectId,
      table.articleType,
      table.slug
    ),
    index("articles_subject_type_status_idx").on(table.subjectId, table.articleType, table.status),
    index("articles_chapter_status_idx").on(table.chapterId, table.status),
    index("articles_status_published_idx").on(table.status, table.publishedAt)
  ]
);

export const resources = sqliteTable(
  "resources",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    boardId: text("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    gradeId: text("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    chapterId: text("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    resourceType: text("resource_type").$type<ResourceType>().notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    academicYear: text("academic_year"),
    hasSolutions: integer("has_solutions", { mode: "boolean" }).notNull().default(false),
    bodyJson: text("body_json").notNull().default('{"type":"doc","content":[]}'),
    bodyHtml: text("body_html").notNull().default(""),
    hasMath: integer("has_math", { mode: "boolean" }).notNull().default(false),
    pdfAssetId: text("pdf_asset_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    solutionAssetId: text("solution_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null"
    }),
    previewImageKey: text("preview_image_key"),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    status: text("status").$type<PublishStatus>().notNull().default("draft"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    downloadCount: integer("download_count").notNull().default(0),
    ...timestamps
  },
  (table) => [
    uniqueIndex("resources_scope_slug_uidx").on(
      table.boardId,
      table.gradeId,
      table.subjectId,
      table.resourceType,
      table.slug
    ),
    index("resources_subject_type_status_idx").on(
      table.subjectId,
      table.resourceType,
      table.status
    ),
    index("resources_chapter_status_idx").on(table.chapterId, table.status),
    index("resources_status_published_idx").on(table.status, table.publishedAt)
  ]
);
