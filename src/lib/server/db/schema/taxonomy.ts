import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date())
};

export const boards = sqliteTable(
  "boards",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    description: text("description").notNull().default(""),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: integer("is_published", { mode: "boolean" }).notNull().default(false),
    ...timestamps
  },
  (table) => [
    uniqueIndex("boards_slug_uidx").on(table.slug),
    index("boards_published_sort_idx").on(table.isPublished, table.sortOrder)
  ]
);

export const grades = sqliteTable(
  "grades",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    boardId: text("board_id")
      .notNull()
      .references(() => boards.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    description: text("description").notNull().default(""),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: integer("is_published", { mode: "boolean" }).notNull().default(false),
    ...timestamps
  },
  (table) => [
    uniqueIndex("grades_board_slug_uidx").on(table.boardId, table.slug),
    index("grades_board_published_idx").on(table.boardId, table.isPublished, table.sortOrder)
  ]
);

export const subjects = sqliteTable(
  "subjects",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    gradeId: text("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    code: text("code").notNull().default(""),
    description: text("description").notNull().default(""),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: integer("is_published", { mode: "boolean" }).notNull().default(false),
    ...timestamps
  },
  (table) => [
    uniqueIndex("subjects_grade_slug_uidx").on(table.gradeId, table.slug),
    index("subjects_grade_published_idx").on(table.gradeId, table.isPublished, table.sortOrder)
  ]
);

export const chapters = sqliteTable(
  "chapters",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    chapterNumber: integer("chapter_number").notNull().default(1),
    description: text("description").notNull().default(""),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: integer("is_published", { mode: "boolean" }).notNull().default(false),
    ...timestamps
  },
  (table) => [
    uniqueIndex("chapters_subject_slug_uidx").on(table.subjectId, table.slug),
    index("chapters_subject_published_idx").on(table.subjectId, table.isPublished, table.sortOrder)
  ]
);
