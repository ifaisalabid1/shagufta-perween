import * as v from "valibot";
import { requiredTextSchema } from "./common.ts";

export const contactMessageStatusSchema = v.picklist(["new", "read", "replied"] as const);

export const contactSubmitSchema = v.object({
  name: requiredTextSchema("Name", 100),
  email: v.pipe(
    v.string(),
    v.trim(),
    v.email("Enter a valid email address"),
    v.maxLength(160, "Email must be at most 160 characters")
  ),
  subject: requiredTextSchema("Subject", 180),
  message: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(10, "Message must be at least 10 characters"),
    v.maxLength(4000, "Message must be at most 4000 characters")
  ),
  website: v.optional(v.string(), "")
});

export const contactStatusUpdateSchema = v.object({
  status: contactMessageStatusSchema
});

export type ContactSubmitInput = v.InferOutput<typeof contactSubmitSchema>;
export type ContactStatusUpdateInput = v.InferOutput<typeof contactStatusUpdateSchema>;
