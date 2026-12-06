import { relations } from "drizzle-orm";
import { user } from "./auth";
import { articles, resources } from "./content";
import { mcqQuestions, mcqTests } from "./mcq";
import { mediaAssets } from "./media";
import { downloadEvents } from "./seo";
import { boards, chapters, grades, subjects } from "./taxonomy";

export const boardsRelations = relations(boards, ({ many }) => ({
  grades: many(grades),
  articles: many(articles),
  resources: many(resources),
  mcqTests: many(mcqTests)
}));

export const gradesRelations = relations(grades, ({ one, many }) => ({
  board: one(boards, { fields: [grades.boardId], references: [boards.id] }),
  subjects: many(subjects),
  articles: many(articles),
  resources: many(resources),
  mcqTests: many(mcqTests)
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
  grade: one(grades, { fields: [subjects.gradeId], references: [grades.id] }),
  chapters: many(chapters),
  articles: many(articles),
  resources: many(resources),
  mcqTests: many(mcqTests)
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  subject: one(subjects, { fields: [chapters.subjectId], references: [subjects.id] }),
  articles: many(articles),
  resources: many(resources),
  mcqTests: many(mcqTests)
}));

export const articlesRelations = relations(articles, ({ one }) => ({
  board: one(boards, { fields: [articles.boardId], references: [boards.id] }),
  grade: one(grades, { fields: [articles.gradeId], references: [grades.id] }),
  subject: one(subjects, { fields: [articles.subjectId], references: [subjects.id] }),
  chapter: one(chapters, { fields: [articles.chapterId], references: [chapters.id] }),
  author: one(user, { fields: [articles.authorId], references: [user.id] })
}));

export const resourcesRelations = relations(resources, ({ one, many }) => ({
  board: one(boards, { fields: [resources.boardId], references: [boards.id] }),
  grade: one(grades, { fields: [resources.gradeId], references: [grades.id] }),
  subject: one(subjects, { fields: [resources.subjectId], references: [subjects.id] }),
  chapter: one(chapters, { fields: [resources.chapterId], references: [chapters.id] }),
  author: one(user, { fields: [resources.authorId], references: [user.id] }),
  pdfAsset: one(mediaAssets, {
    fields: [resources.pdfAssetId],
    references: [mediaAssets.id],
    relationName: "primaryPdf"
  }),
  solutionAsset: one(mediaAssets, {
    fields: [resources.solutionAssetId],
    references: [mediaAssets.id],
    relationName: "solutionPdf"
  }),
  downloadEvents: many(downloadEvents)
}));

export const mcqTestsRelations = relations(mcqTests, ({ one, many }) => ({
  board: one(boards, { fields: [mcqTests.boardId], references: [boards.id] }),
  grade: one(grades, { fields: [mcqTests.gradeId], references: [grades.id] }),
  subject: one(subjects, { fields: [mcqTests.subjectId], references: [subjects.id] }),
  chapter: one(chapters, { fields: [mcqTests.chapterId], references: [chapters.id] }),
  author: one(user, { fields: [mcqTests.authorId], references: [user.id] }),
  questions: many(mcqQuestions)
}));

export const mcqQuestionsRelations = relations(mcqQuestions, ({ one }) => ({
  test: one(mcqTests, { fields: [mcqQuestions.testId], references: [mcqTests.id] })
}));

export const downloadEventsRelations = relations(downloadEvents, ({ one }) => ({
  resource: one(resources, { fields: [downloadEvents.resourceId], references: [resources.id] })
}));
