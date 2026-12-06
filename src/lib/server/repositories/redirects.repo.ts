import { desc, eq, like, or, sql } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { redirects, type RedirectStatusCode } from "#lib/server/db/schema/seo.ts";
import type { RedirectInput } from "#lib/schemas/seo.ts";
import { normalizePagination, RepositoryError } from "./errors.ts";

export function normalizeRedirectPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === "/") return "/";
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash.replace(/\/+$/, "") || "/";
}

export function listRedirects(params?: { search?: string; limit?: number; offset?: number }) {
  const { limit, offset } = normalizePagination(params);
  const term = params?.search?.trim();

  if (term) {
    const pattern = `%${term}%`;
    return db
      .select()
      .from(redirects)
      .where(or(like(redirects.fromPath, pattern), like(redirects.toPath, pattern)))
      .orderBy(desc(redirects.createdAt))
      .limit(limit)
      .offset(offset)
      .all();
  }

  return db
    .select()
    .from(redirects)
    .orderBy(desc(redirects.createdAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function countRedirects(search?: string): number {
  const term = search?.trim();
  if (term) {
    const pattern = `%${term}%`;
    const row = db
      .select({ count: sql<number>`count(*)` })
      .from(redirects)
      .where(or(like(redirects.fromPath, pattern), like(redirects.toPath, pattern)))
      .get();
    return row?.count ?? 0;
  }

  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(redirects)
    .get();
  return row?.count ?? 0;
}

export function getRedirectByFromPath(fromPath: string) {
  const normalized = normalizeRedirectPath(fromPath);
  return db.select().from(redirects).where(eq(redirects.fromPath, normalized)).get() ?? null;
}

export function upsertRedirect(input: RedirectInput) {
  const fromPath = normalizeRedirectPath(input.fromPath);
  const toPath = normalizeRedirectPath(input.toPath);
  const statusCode: RedirectStatusCode = input.statusCode;

  if (fromPath === toPath) {
    throw new RepositoryError(400, "INVALID_REDIRECT", "Source and target paths must differ");
  }

  // Prevent trivial 2-hop cycle (A -> B when B -> A exists) by removing reverse rule.
  db.delete(redirects).where(eq(redirects.fromPath, toPath)).run();

  const existing = db.select().from(redirects).where(eq(redirects.fromPath, fromPath)).get();
  if (existing) {
    return db
      .update(redirects)
      .set({ toPath, statusCode })
      .where(eq(redirects.id, existing.id))
      .returning()
      .get();
  }

  return db
    .insert(redirects)
    .values({
      fromPath,
      toPath,
      statusCode
    })
    .returning()
    .get();
}

export function recordPublishedPathChange(oldPath: string, newPath: string): void {
  const normalizedOld = normalizeRedirectPath(oldPath);
  const normalizedNew = normalizeRedirectPath(newPath);
  if (normalizedOld === normalizedNew) return;
  upsertRedirect({
    fromPath: normalizedOld,
    toPath: normalizedNew,
    statusCode: 301
  });
}

export function incrementRedirectHit(id: string): void {
  db.update(redirects)
    .set({ hitCount: sql`${redirects.hitCount} + 1` })
    .where(eq(redirects.id, id))
    .run();
}

export function deleteRedirect(id: string): boolean {
  const deleted = db
    .delete(redirects)
    .where(eq(redirects.id, id))
    .returning({ id: redirects.id })
    .get();
  return Boolean(deleted);
}
