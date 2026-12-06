import type { PublishStatus } from "#lib/server/db/schema/content.ts";

export class RepositoryError extends Error {
  readonly status: 400 | 404 | 409;
  readonly code: string;

  constructor(status: 400 | 404 | 409, code: string, message: string) {
    super(message);
    this.name = "RepositoryError";
    this.status = status;
    this.code = code;
  }
}

export function isUniqueConstraintError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string" && code.startsWith("SQLITE_CONSTRAINT_UNIQUE")) {
    return true;
  }
  return err.message.includes("UNIQUE constraint failed");
}

export function isForeignKeyConstraintError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string" && code.startsWith("SQLITE_CONSTRAINT_FOREIGNKEY")) {
    return true;
  }
  return err.message.includes("FOREIGN KEY constraint failed");
}

export function runWithConstraintHandling<T>(
  operation: () => T,
  messages: { unique?: string; foreignKey?: string }
): T {
  try {
    return operation();
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new RepositoryError(409, "CONFLICT", messages.unique ?? "Record already exists");
    }
    if (isForeignKeyConstraintError(err)) {
      throw new RepositoryError(
        409,
        "FOREIGN_KEY_CONFLICT",
        messages.foreignKey ?? "Record is referenced by other items"
      );
    }
    throw err;
  }
}

export function resolvePublishedAt(
  nextStatus: PublishStatus,
  existingPublishedAt: Date | null
): Date | null {
  if (nextStatus === "published") {
    return existingPublishedAt ?? new Date();
  }
  return existingPublishedAt;
}

export function normalizePagination(
  params?: { limit?: number; offset?: number },
  maxLimit = 100
): { limit: number; offset: number } {
  const rawLimit = params?.limit ?? 25;
  const rawOffset = params?.offset ?? 0;
  return {
    limit: Math.min(Math.max(1, Math.trunc(rawLimit)), maxLimit),
    offset: Math.max(0, Math.trunc(rawOffset))
  };
}
