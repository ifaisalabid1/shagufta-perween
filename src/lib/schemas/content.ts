import * as v from "valibot";
import {
  optionalTextSchema,
  publishStatusSchema,
  requiredTextSchema,
  seoDescriptionSchema,
  seoTitleSchema,
  slugSchema,
  tiptapDocSchema,
  uuidSchema
} from "./common.ts";

export const articleTypeSchema = v.picklist([
  "ncert-solutions",
  "revision-notes",
  "syllabus"
] as const);

export const resourceTypeSchema = v.picklist([
  "worksheets",
  "sample-papers",
  "previous-year-papers",
  "books"
] as const);

export const faqItemSchema = v.object({
  question: requiredTextSchema("FAQ question", 300),
  answer: requiredTextSchema("FAQ answer", 2000)
});

export const articleInputSchema = v.object({
  boardId: uuidSchema,
  gradeId: uuidSchema,
  subjectId: uuidSchema,
  chapterId: v.optional(v.nullable(uuidSchema), null),
  articleType: articleTypeSchema,
  slug: slugSchema,
  title: requiredTextSchema("Title", 220),
  summary: optionalTextSchema(600),
  bodyJson: tiptapDocSchema,
  faqJson: v.optional(v.pipe(v.array(faqItemSchema), v.maxLength(20)), []),
  coverImageKey: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(500))), null),
  seoTitle: seoTitleSchema,
  seoDescription: seoDescriptionSchema,
  status: v.optional(publishStatusSchema, "draft")
});

export const resourceInputSchema = v.object({
  boardId: uuidSchema,
  gradeId: uuidSchema,
  subjectId: uuidSchema,
  chapterId: v.optional(v.nullable(uuidSchema), null),
  resourceType: resourceTypeSchema,
  slug: slugSchema,
  title: requiredTextSchema("Title", 220),
  description: optionalTextSchema(2000),
  academicYear: v.optional(
    v.nullable(
      v.pipe(
        v.string(),
        v.trim(),
        v.regex(/^(20\d{2})(?:-(?:20)?\d{2})?$/, "Academic year must look like 2026 or 2025-26")
      )
    ),
    null
  ),
  hasSolutions: v.optional(v.boolean(), false),
  bodyJson: v.optional(tiptapDocSchema, { type: "doc", content: [] }),
  pdfAssetId: uuidSchema,
  solutionAssetId: v.optional(v.nullable(uuidSchema), null),
  previewImageKey: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(500))), null),
  seoTitle: seoTitleSchema,
  seoDescription: seoDescriptionSchema,
  status: v.optional(publishStatusSchema, "draft")
});

export type ArticleInput = v.InferOutput<typeof articleInputSchema>;
export type ResourceInput = v.InferOutput<typeof resourceInputSchema>;
