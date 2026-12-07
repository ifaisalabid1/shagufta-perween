import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { createSqliteConnection } from "./client.ts";
import { runPrune } from "./prune.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function freshDb(): string {
  const dir = mkdtempSync(join(tmpdir(), "prune-test-"));
  dirs.push(dir);
  const path = join(dir, "app.db");
  const { sqlite, db } = createSqliteConnection(path);
  migrate(db, { migrationsFolder: "./drizzle" });
  sqlite.close();
  return path;
}

describe("runPrune", () => {
  test("removes only expired/old rows and keeps unread contact messages", () => {
    const path = freshDb();
    const day = 86_400_000;
    const now = Date.now();
    const { sqlite } = createSqliteConnection(path);
    const insertMsg = sqlite.query(
      "INSERT INTO contact_messages (id, name, email, subject, message, ip_hash, status, created_at) VALUES (?, 'n', 'e@x.test', 's', 'message body', 'h', ?, ?)"
    );
    insertMsg.run("old-read", "read", now - 800 * day);
    insertMsg.run("old-new", "new", now - 800 * day);
    insertMsg.run("recent-read", "read", now - 10 * day);
    sqlite.close();

    const result = runPrune(path);
    expect(result.contactMessages).toBe(1);

    const check = createSqliteConnection(path).sqlite;
    const ids = (
      check.query("SELECT id FROM contact_messages ORDER BY id").all() as { id: string }[]
    ).map((r) => r.id);
    check.close();
    expect(ids).toEqual(["old-new", "recent-read"]);
  });
});
