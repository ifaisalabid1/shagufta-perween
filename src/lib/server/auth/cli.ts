import { createSqliteConnection, ensureFtsTable } from "../db/client.ts";
import { createAuth } from "./factory.ts";

const dbPath = process.env.DATABASE_URL ?? "./data/app.db";
const secret = process.env.BETTER_AUTH_SECRET;

if (!secret || secret.length < 32) {
  throw new Error("BETTER_AUTH_SECRET (min 32 chars) must be set in .env");
}

const { sqlite, db } = createSqliteConnection(dbPath);
ensureFtsTable(sqlite);

export const auth = createAuth({
  db,
  secret,
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:5173",
  appName: process.env.PUBLIC_SITE_NAME ?? "StudyPortal"
});
