import * as v from "valibot";

export const redirectStatusCodeSchema = v.union([v.literal(301), v.literal(302)]);

const internalPathSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, "Path is required"),
  v.maxLength(500, "Path must be at most 500 characters"),
  v.startsWith("/", "Path must start with '/'"),
  v.check((val) => !val.startsWith("//"), "Protocol-relative paths are not allowed")
);

export const redirectInputSchema = v.pipe(
  v.object({
    fromPath: internalPathSchema,
    toPath: internalPathSchema,
    statusCode: v.optional(redirectStatusCodeSchema, 301)
  }),
  v.check((data) => data.fromPath !== data.toPath, "Source and target paths must differ")
);

export type RedirectInput = v.InferOutput<typeof redirectInputSchema>;
