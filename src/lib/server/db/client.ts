import { Database } from "bun:sqlite";
import { drizzle, type BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as schema from "./schema";

export type AppDatabase = BunSQLiteDatabase<typeof schema>;

export function createSqliteConnection(dbPath: string): {
  sqlite: Database;
  db: AppDatabase;
} {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const sqlite = new Database(dbPath, { create: true });

  sqlite.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA busy_timeout = 5000;
        PRAGMA foreign_keys = ON;
        PRAGMA temp_store = MEMORY;
        PRAGMA cache_size = -64000;
      `);

  const db = drizzle({ client: sqlite, schema });

  return { sqlite, db };
}

export function ensureFtsTable(sqlite: Database): void {
  sqlite.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(
          entity_type UNINDEXED,
          entity_id UNINDEXED,
          url_path UNINDEXED,
          board_slug UNINDEXED,
          grade_slug UNINDEXED,
          subject_slug UNINDEXED,
          title,
          summary,
          keywords,
          tokenize = 'porter unicode61'
        );
      `);
}
