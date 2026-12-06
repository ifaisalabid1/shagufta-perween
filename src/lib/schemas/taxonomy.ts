import * as v from "valibot";
import {
  nonNegativeIntSchema,
  optionalTextSchema,
  requiredTextSchema,
  seoDescriptionSchema,
  seoTitleSchema,
  slugSchema,
  uuidSchema
} from "./common.ts";

export const boardInputSchema = v.object({
  slug: slugSchema,
  name: requiredTextSchema("Board name", 120),
  shortName: requiredTextSchema("Short name", 40),
  description: optionalTextSchema(2000),
  seoTitle: seoTitleSchema,
  seoDescription: seoDescriptionSchema,
  sortOrder: v.optional(nonNegativeIntSchema, 0),
  isPublished: v.optional(v.boolean(), false)
});

export const gradeInputSchema = v.object({
  boardId: uuidSchema,
  slug: slugSchema,
  name: requiredTextSchema("Grade name", 120),
  shortName: requiredTextSchema("Short name", 40),
  description: optionalTextSchema(2000),
  seoTitle: seoTitleSchema,
  seoDescription: seoDescriptionSchema,
  sortOrder: v.optional(nonNegativeIntSchema, 0),
  isPublished: v.optional(v.boolean(), false)
});

export const subjectInputSchema = v.object({
  gradeId: uuidSchema,
  slug: slugSchema,
  name: requiredTextSchema("Subject name", 120),
  code: optionalTextSchema(40),
  description: optionalTextSchema(2000),
  seoTitle: seoTitleSchema,
  seoDescription: seoDescriptionSchema,
  sortOrder: v.optional(nonNegativeIntSchema, 0),
  isPublished: v.optional(v.boolean(), false)
});

export const chapterInputSchema = v.object({
  subjectId: uuidSchema,
  slug: slugSchema,
  name: requiredTextSchema("Chapter name", 200),
  chapterNumber: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(999)), 1),
  description: optionalTextSchema(2000),
  seoTitle: seoTitleSchema,
  seoDescription: seoDescriptionSchema,
  sortOrder: v.optional(nonNegativeIntSchema, 0),
  isPublished: v.optional(v.boolean(), false)
});

export type BoardInput = v.InferOutput<typeof boardInputSchema>;
export type GradeInput = v.InferOutput<typeof gradeInputSchema>;
export type SubjectInput = v.InferOutput<typeof subjectInputSchema>;
export type ChapterInput = v.InferOutput<typeof chapterInputSchema>;
