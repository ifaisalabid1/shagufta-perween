import { and, lt, ne } from "drizzle-orm";
import { createSqliteConnection } from "#lib/server/db/client.ts";
import { session, verification } from "#lib/server/db/schema/auth.ts";
import { contactMessages, downloadEvents } from "#lib/server/db/schema/seo.ts";

export interface PruneResult {
  downloadEvents: number;
  contactMessages: number;
  expiredSessions: number;
  expiredVerifications: number;
}

function readRetentionDays(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a non-negative number of days (0 disables pruning)`);
  }
  return value;
}

function cutoff(now: number, days: number): Date {
  return new Date(now - days * 86_400_000);
}

/**
 * Deletes data the app no longer needs:
 * - download_events older than DOWNLOAD_EVENTS_RETENTION_DAYS (default 365); the
 *   per-resource download counter is kept, only the raw event rows go.
 * - handled contact messages (status read/replied) older than
 *   CONTACT_MESSAGES_RETENTION_DAYS (default 730); "new" messages are never pruned.
 * - expired auth sessions and verification tokens.
 * A retention value of 0 disables that rule.
 */
export function runPrune(
  dbPath = process.env.DATABASE_URL?.trim() || "./data/app.db"
): PruneResult {
  const now = Date.now();
  const downloadDays = readRetentionDays("DOWNLOAD_EVENTS_RETENTION_DAYS", 365);
  const contactDays = readRetentionDays("CONTACT_MESSAGES_RETENTION_DAYS", 730);

  const { sqlite, db } = createSqliteConnection(dbPath);
  try {
    const result = db.transaction((tx) => ({
      downloadEvents:
        downloadDays > 0
          ? tx
              .delete(downloadEvents)
              .where(lt(downloadEvents.createdAt, cutoff(now, downloadDays)))
              .returning({ id: downloadEvents.id })
              .all().length
          : 0,
      contactMessages:
        contactDays > 0
          ? tx
              .delete(contactMessages)
              .where(
                and(
                  ne(contactMessages.status, "new"),
                  lt(contactMessages.createdAt, cutoff(now, contactDays))
                )
              )
              .returning({ id: contactMessages.id })
              .all().length
          : 0,
      expiredSessions: tx
        .delete(session)
        .where(lt(session.expiresAt, new Date(now)))
        .returning({ id: session.id })
        .all().length,
      expiredVerifications: tx
        .delete(verification)
        .where(lt(verification.expiresAt, new Date(now)))
        .returning({ id: verification.id })
        .all().length
    }));

    sqlite.run("PRAGMA optimize;");
    console.log(`Pruned database ${dbPath}: ${JSON.stringify(result)}`);
    return result;
  } finally {
    sqlite.close();
  }
}

if (import.meta.main) {
  runPrune();
}
