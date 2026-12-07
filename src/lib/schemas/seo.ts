import * as v from "valibot";

export const redirectStatusCodeSchema = v.union([v.literal(301), v.literal(302)]);

/**
 * True only for same-origin absolute paths. Browsers treat "\" like "/" in URLs, so
 * "/\evil.com" would otherwise resolve to https://evil.com; control characters and
 * whitespace are rejected for the same reason.
 */
export function isSafeInternalPath(value: string): boolean {
  return (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f\s]/.test(value)
  );
}

const internalPathSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, "Path is required"),
  v.maxLength(500, "Path must be at most 500 characters"),
  v.startsWith("/", "Path must start with '/'"),
  v.check(
    isSafeInternalPath,
    "Path must be a same-site path without '//', backslashes, spaces or control characters"
  )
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
