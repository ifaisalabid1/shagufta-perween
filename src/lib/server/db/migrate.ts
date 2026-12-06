import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { createSqliteConnection, ensureFtsTable } from "./client";

const dbPath = process.env.DATABASE_URL ?? "./data/app.db";
const { sqlite, db } = createSqliteConnection(dbPath);

try {
  migrate(db, { migrationsFolder: "./drizzle" });
  ensureFtsTable(sqlite);
  console.log(`Migrations and FTS5 index applied successfully to ${dbPath}`);
} finally {
  sqlite.close();
}
