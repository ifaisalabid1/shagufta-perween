import { building } from "$app/env";
import { defineEnvVars } from "@sveltejs/kit/env";
import * as v from "valibot";

const optionalString = v.optional(v.string(), "");

export const variables = defineEnvVars({
  DATABASE_URL: {
    description: "SQLite database file path",
    schema: building
      ? v.optional(v.string(), "./data/app.db")
      : v.pipe(v.string(), v.minLength(1, "DATABASE_URL is required"))
  },
  BETTER_AUTH_SECRET: {
    description: "Secret key for Better-Auth signing/encryption (min 32 chars)",
    schema: building
      ? v.optional(v.string(), "build-placeholder-secret-min-32-chars")
      : v.pipe(v.string(), v.minLength(32, "BETTER_AUTH_SECRET must be at least 32 characters"))
  },
  BETTER_AUTH_URL: {
    description: "Canonical auth base URL",
    schema: building
      ? v.optional(v.string(), "http://localhost:5173")
      : v.pipe(v.string(), v.url("BETTER_AUTH_URL must be a valid URL"))
  },

  AUTH_CLIENT_IP_HEADER: {
    description:
      "Header carrying the real client IP for Better-Auth (match the adapter's ADDRESS_HEADER; never x-forwarded-for)",
    schema: v.pipe(
      v.optional(v.string(), "cf-connecting-ip"),
      v.trim(),
      v.toLowerCase(),
      v.check(
        (val) => val !== "x-forwarded-for",
        "AUTH_CLIENT_IP_HEADER must not be x-forwarded-for"
      )
    )
  },

  // Cloudflare R2 (validated lazily in storage service so local DB/Auth dev works before R2 setup)
  R2_ACCOUNT_ID: { schema: optionalString },
  R2_ACCESS_KEY_ID: { schema: optionalString },
  R2_SECRET_ACCESS_KEY: { schema: optionalString },
  R2_PRIVATE_BUCKET: { schema: optionalString },
  R2_PUBLIC_BUCKET: { schema: optionalString },

  // SMTP (Nodemailer)
  SMTP_HOST: { schema: optionalString },
  SMTP_PORT: {
    schema: v.pipe(
      v.optional(v.string(), "587"),
      v.transform((val) => Number(val)),
      v.number(),
      v.integer(),
      v.minValue(1),
      v.maxValue(65535)
    )
  },
  SMTP_SECURE: {
    schema: v.pipe(
      v.optional(v.string(), "false"),
      v.transform((val) => val === "true" || val === "1")
    )
  },
  SMTP_USER: { schema: optionalString },
  SMTP_PASS: { schema: optionalString },
  SMTP_FROM: { schema: v.optional(v.string(), "StudyPortal <no-reply@localhost>") },
  CONTACT_TO_EMAIL: { schema: v.optional(v.string(), "support@localhost") },

  // Public variables ($app/env/public)
  PUBLIC_SITE_NAME: {
    public: true,
    schema: v.optional(v.string(), "StudyPortal")
  },
  PUBLIC_SITE_URL: {
    public: true,
    schema: v.pipe(
      v.optional(v.string(), "http://localhost:5173"),
      v.url("PUBLIC_SITE_URL must be a valid URL")
    )
  },
  PUBLIC_R2_CDN_URL: {
    public: true,
    schema: optionalString
  },
  PUBLIC_CF_IMAGE_DOMAIN: {
    public: true,
    schema: optionalString
  }
});
