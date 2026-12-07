import * as v from "valibot";
import {
  nonNegativeIntSchema,
  optionalTextSchema,
  publishStatusSchema,
  requiredTextSchema,
  seoDescriptionSchema,
  seoTitleSchema,
  slugSchema,
  tiptapDocSchema,
  uuidSchema
} from "./common.ts";

export const mcqDifficultySchema = v.picklist(["easy", "medium", "hard"] as const);

export const mcqOptionInputSchema = v.object({
  id: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(64))),
  label: requiredTextSchema("Option label", 20),
  text: requiredTextSchema("Option text", 1500),
  isCorrect: v.boolean()
});

export const mcqTestInputSchema = v.object({
  boardId: uuidSchema,
  gradeId: uuidSchema,
  subjectId: uuidSchema,
  chapterId: v.optional(v.nullable(uuidSchema), null),
  slug: slugSchema,
  title: requiredTextSchema("Test title", 220),
  description: optionalTextSchema(2000),
  difficulty: v.optional(mcqDifficultySchema, "medium"),
  timeLimitMinutes: v.optional(
    v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(300))),
    null
  ),
  passPercentage: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)), 40),
  seoTitle: seoTitleSchema,
  seoDescription: seoDescriptionSchema,
  status: v.optional(publishStatusSchema, "draft")
});

export const mcqQuestionInputSchema = v.object({
  sortOrder: v.optional(nonNegativeIntSchema, 0),
  questionJson: tiptapDocSchema,
  options: v.pipe(
    v.array(mcqOptionInputSchema),
    v.minLength(2, "Provide at least 2 options"),
    v.maxLength(6, "Provide at most 6 options"),
    v.check(
      (options) => options.filter((opt) => opt.isCorrect).length === 1,
      "Exactly one option must be marked as correct"
    )
  ),
  explanationJson: v.optional(tiptapDocSchema, { type: "doc", content: [] }),
  marks: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(20)), 1)
});

export const mcqReorderSchema = v.object({
  questionIds: v.pipe(v.array(uuidSchema), v.minLength(1))
});

export const mcqSubmitSchema = v.object({
  answers: v.pipe(
    v.record(uuidSchema, v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(80))),
    v.check(
      (answers) => Object.keys(answers).length <= 200,
      "Too many answers submitted in a single attempt"
    )
  )
});

export type McqOptionInput = v.InferOutput<typeof mcqOptionInputSchema>;
export type McqTestInput = v.InferOutput<typeof mcqTestInputSchema>;
export type McqQuestionInput = v.InferOutput<typeof mcqQuestionInputSchema>;
export type McqSubmitInput = v.InferOutput<typeof mcqSubmitSchema>;
