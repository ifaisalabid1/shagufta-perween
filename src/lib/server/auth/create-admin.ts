import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { createSqliteConnection, ensureFtsTable } from "../db/client.ts";
import { user } from "../db/schema/auth.ts";
import { createAuth } from "./factory.ts";

export interface CreateAdminOptions {
  email: string;
  password: string;
  name?: string;
  promote?: boolean;
  dbPath?: string;
  secret?: string;
  baseURL?: string;
  appName?: string;
}

export interface CreateAdminResult {
  status: "created" | "exists" | "promoted";
  user: {
    id: string;
    name: string;
    email: string;
    role: string | null;
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createAdminUser(options: CreateAdminOptions): Promise<CreateAdminResult> {
  const secret = (options.secret ?? process.env.BETTER_AUTH_SECRET ?? "").trim();
  if (secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET (min 32 chars) must be set in environment.");
  }

  const normalizedEmail = options.email.trim().toLowerCase();
  if (!EMAIL_RE.test(normalizedEmail)) {
    throw new Error(`Invalid admin email address: "${options.email}"`);
  }

  const resolvedName = (options.name ?? "").trim() || "Site Administrator";
  if (options.password.length < 10) {
    throw new Error("Admin password must be at least 10 characters long.");
  }
  if (options.password.length > 128) {
    throw new Error("Admin password must be at most 128 characters long.");
  }

  const dbPath = (options.dbPath ?? process.env.DATABASE_URL ?? "./data/app.db").trim();
  const baseURL = (
    options.baseURL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:5173"
  ).trim();
  const appName = (options.appName ?? process.env.PUBLIC_SITE_NAME ?? "StudyPortal").trim();

  const { sqlite, db } = createSqliteConnection(dbPath);
  ensureFtsTable(sqlite);

  try {
    const existing = db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      })
      .from(user)
      .where(eq(user.email, normalizedEmail))
      .get();

    if (existing) {
      if (options.promote && existing.role !== "admin") {
        db.update(user)
          .set({ role: "admin", updatedAt: new Date() })
          .where(eq(user.id, existing.id))
          .run();

        console.log(
          `Promoted existing user ${existing.email} (id: ${existing.id}) from "${existing.role ?? "none"}" to "admin".`
        );
        return {
          status: "promoted",
          user: {
            ...existing,
            role: "admin"
          }
        };
      }

      console.log(
        `User ${existing.email} already exists (id: ${existing.id}, role: ${existing.role ?? "none"}). No changes made.`
      );
      return {
        status: "exists",
        user: existing
      };
    }

    const auth = createAuth({
      db,
      secret,
      baseURL,
      appName
    });

    const created = await auth.api.createUser({
      body: {
        email: normalizedEmail,
        password: options.password,
        name: resolvedName,
        role: "admin",
        data: {
          emailVerified: true
        }
      }
    });

    console.log(
      `Created initial admin user ${created.user.email} (id: ${created.user.id}). Sign in at /admin/login to configure mandatory 2FA.`
    );

    return {
      status: "created",
      user: {
        id: created.user.id,
        name: created.user.name,
        email: created.user.email,
        role: created.user.role ?? "admin"
      }
    };
  } finally {
    try {
      sqlite.run("PRAGMA wal_checkpoint(PASSIVE);");
    } catch {
      // Ignore checkpoint errors before closing
    }
    sqlite.close();
  }
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      email: { type: "string" },
      name: { type: "string" },
      password: { type: "string" },
      promote: { type: "boolean", default: false }
    },
    strict: true
  });

  const email = values.email ?? process.env.ADMIN_EMAIL ?? "";
  const password = values.password ?? process.env.ADMIN_PASSWORD ?? "";
  const name = values.name ?? process.env.ADMIN_NAME;

  if (!email || !password) {
    console.error(
      "Usage: bun run auth:create-admin -- --email admin@yourdomain.com --password 'StrongPassword123!' [--name 'Site Admin'] [--promote]"
    );
    console.error("Or set ADMIN_EMAIL and ADMIN_PASSWORD environment variables.");
    process.exit(1);
  }

  await createAdminUser({
    email,
    password,
    name,
    promote: values.promote
  });
}
