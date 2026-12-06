import { building } from "$app/env";
import { DATABASE_URL } from "$app/env/private";
import { createSqliteConnection, ensureFtsTable } from "./client";

const dbPath = building ? ":memory:" : DATABASE_URL;
const { sqlite, db } = createSqliteConnection(dbPath);

if (!building) {
  ensureFtsTable(sqlite);

  process.on("sveltekit:shutdown", () => {
    try {
      sqlite.exec("PRAGMA wal_checkpoint(TRUNCATE);");
      sqlite.close();
    } catch {
      // Ignore already-closed errors during shutdown
    }
  });
}

export { db, sqlite };
