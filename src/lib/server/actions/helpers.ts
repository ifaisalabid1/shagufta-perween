import { error, fail, isHttpError, isRedirect, redirect } from "@sveltejs/kit";
import { RepositoryError } from "#lib/server/repositories/errors.ts";
import type { ParseResult } from "#lib/schemas/common.ts";

export interface ActionFailureBody {
  error: string;
  code?: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

export function getFormString(formData: FormData, key: string): string {
  const val = formData.get(key);
  return typeof val === "string" ? val.trim() : "";
}

export function getFormOptionalString(formData: FormData, key: string): string | null {
  const val = getFormString(formData, key);
  return val.length > 0 ? val : null;
}

export function getFormInt(formData: FormData, key: string, fallback = 0): number {
  const raw = getFormString(formData, key);
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
}

export function getFormOptionalInt(formData: FormData, key: string): number | null {
  const raw = getFormString(formData, key);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
}

export function getFormBool(formData: FormData, key: string): boolean {
  const val = formData.get(key);
  if (typeof val !== "string") return false;
  return val === "true" || val === "on" || val === "1";
}

export function getFormJson(formData: FormData, key: string, fallback: unknown = null): unknown {
  const raw = formData.get(key);
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return Symbol.for("INVALID_JSON");
  }
}

export function validationFail<T>(parsed: Extract<ParseResult<T>, { success: false }>) {
  return fail<ActionFailureBody>(400, {
    error: parsed.message,
    code: "VALIDATION_ERROR",
    fieldErrors: parsed.errors
  });
}

export function handleActionError(err: unknown) {
  if (isRedirect(err)) {
    redirect(err.status, err.location);
  }
  if (isHttpError(err)) {
    error(err.status, err.body.message);
  }
  if (err instanceof RepositoryError) {
    return fail<ActionFailureBody>(err.status, {
      error: err.message,
      code: err.code
    });
  }
  console.error("[action] unexpected error:", err);
  return fail<ActionFailureBody>(500, {
    error: "An unexpected server error occurred",
    code: "INTERNAL_ERROR"
  });
}

export function permissionDenied(action: string) {
  return fail<ActionFailureBody>(403, {
    error: `Your role is not allowed to ${action}. Ask an administrator.`,
    code: "FORBIDDEN"
  });
}
