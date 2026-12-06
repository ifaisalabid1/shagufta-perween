import type { JSONContent } from "@tiptap/core";
import * as v from "valibot";
import { SLUG_PATTERN } from "#lib/utils/slug.ts";

export const uuidSchema = v.pipe(v.string(), v.trim(), v.uuid("Invalid identifier format"));

export const slugSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, "Slug is required"),
  v.maxLength(160, "Slug must be at most 160 characters"),
  v.regex(SLUG_PATTERN, "Slug must contain lowercase letters, numbers, and single hyphens only")
);

export function requiredTextSchema(label: string, maxLength = 200) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, `${label} is required`),
    v.maxLength(maxLength, `${label} must be at most ${maxLength} characters`)
  );
}

export function optionalTextSchema(maxLength = 2000) {
  return v.optional(
    v.pipe(v.string(), v.trim(), v.maxLength(maxLength, `Must be at most ${maxLength} characters`)),
    ""
  );
}

export const seoTitleSchema = optionalTextSchema(120);
export const seoDescriptionSchema = optionalTextSchema(320);

export const publishStatusSchema = v.picklist(["draft", "published", "archived"] as const);

export const nonNegativeIntSchema = v.pipe(
  v.number(),
  v.integer("Must be a whole number"),
  v.minValue(0, "Must be 0 or greater")
);

export const tiptapDocSchema = v.pipe(
  v.looseObject({
    type: v.literal("doc", "Document root must have type 'doc'"),
    content: v.optional(v.array(v.looseObject({ type: v.string() })), [])
  }),
  v.transform((doc): JSONContent => doc as JSONContent)
);

export const paginationQuerySchema = v.object({
  limit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)), 25),
  offset: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 0)
});

export type ParseResult<T> =
  | { success: true; data: T }
  | { success: false; errors: Record<string, string[] | undefined>; message: string };

export function parseWithSchema<
  TSchema extends v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>
>(schema: TSchema, input: unknown): ParseResult<v.InferOutput<TSchema>> {
  const result = v.safeParse(schema, input);
  if (result.success) {
    return { success: true, data: result.output };
  }

  const flattened = v.flatten<TSchema>(result.issues);
  const firstIssue = result.issues[0]?.message ?? "Validation failed";
  const fieldErrors: Record<string, string[] | undefined> = {};

  if (flattened.nested) {
    for (const [key, messages] of Object.entries(flattened.nested)) {
      if (Array.isArray(messages)) {
        fieldErrors[key] = messages.filter((msg): msg is string => typeof msg === "string");
      }
    }
  }
  if (flattened.root && flattened.root.length > 0) {
    fieldErrors._root = flattened.root;
  }

  return {
    success: false,
    errors: fieldErrors,
    message: firstIssue
  };
}
