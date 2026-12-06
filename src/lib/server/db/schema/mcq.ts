import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import type { PublishStatus } from "./content";
import { boards, chapters, grades, subjects } from "./taxonomy";

export type McqDifficulty = "easy" | "medium" | "hard";

export interface McqOption {
  id: string;
  label: string;
  html: string;
  isCorrect: boolean;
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

export const mcqTests = sqliteTable(
  "mcq_tests",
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
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    difficulty: text("difficulty").$type<McqDifficulty>().notNull().default("medium"),
    timeLimitMinutes: integer("time_limit_minutes"),
    passPercentage: integer("pass_percentage").notNull().default(40),
    hasMath: integer("has_math", { mode: "boolean" }).notNull().default(false),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    status: text("status").$type<PublishStatus>().notNull().default("draft"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    attemptCount: integer("attempt_count").notNull().default(0),
    ...timestamps
  },
  (table) => [
    uniqueIndex("mcq_tests_scope_slug_uidx").on(
      table.boardId,
      table.gradeId,
      table.subjectId,
      table.slug
    ),
    index("mcq_tests_subject_status_idx").on(table.subjectId, table.status),
    index("mcq_tests_chapter_status_idx").on(table.chapterId, table.status)
  ]
);

export const mcqQuestions = sqliteTable(
  "mcq_questions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    testId: text("test_id")
      .notNull()
      .references(() => mcqTests.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
    questionJson: text("question_json").notNull(),
    questionHtml: text("question_html").notNull(),
    optionsJson: text("options_json", { mode: "json" }).$type<McqOption[]>().notNull(),
    explanationJson: text("explanation_json").notNull().default('{"type":"doc","content":[]}'),
    explanationHtml: text("explanation_html").notNull().default(""),
    hasMath: integer("has_math", { mode: "boolean" }).notNull().default(false),
    marks: integer("marks").notNull().default(1),
    ...timestamps
  },
  (table) => [index("mcq_questions_test_sort_idx").on(table.testId, table.sortOrder)]
);
