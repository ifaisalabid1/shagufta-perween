import * as v from "valibot";
import { optionalTextSchema, requiredTextSchema } from "./common.ts";

export const storageBucketKindSchema = v.picklist(["private", "public"] as const);
export const uploadCategorySchema = v.picklist(["pdfs", "images"] as const);

export const presignUploadSchema = v.object({
  bucket: storageBucketKindSchema,
  category: uploadCategorySchema,
  fileName: requiredTextSchema("File name", 255),
  mimeType: requiredTextSchema("MIME type", 120),
  sizeBytes: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(50 * 1024 * 1024))
});

export const confirmUploadSchema = v.object({
  bucket: storageBucketKindSchema,
  objectKey: requiredTextSchema("Object key", 500),
  fileName: requiredTextSchema("File name", 255),
  mimeType: requiredTextSchema("MIME type", 120),
  altText: optionalTextSchema(300),
  pageCount: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1))), null),
  width: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1))), null),
  height: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1))), null)
});

export type PresignUploadInput = v.InferOutput<typeof presignUploadSchema>;
export type ConfirmUploadInput = v.InferOutput<typeof confirmUploadSchema>;
