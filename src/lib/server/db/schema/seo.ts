import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { resources } from "./content";

export type RedirectStatusCode = 301 | 302;
export type DownloadAssetKind = "primary" | "solution";
export type ContactMessageStatus = "new" | "read" | "replied";

export const redirects = sqliteTable(
  "redirects",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    fromPath: text("from_path").notNull(),
    toPath: text("to_path").notNull(),
    statusCode: integer("status_code").$type<RedirectStatusCode>().notNull().default(301),
    hitCount: integer("hit_count").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date())
  },
  (table) => [uniqueIndex("redirects_from_path_uidx").on(table.fromPath)]
);

export const downloadEvents = sqliteTable(
  "download_events",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    resourceId: text("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    assetKind: text("asset_kind").$type<DownloadAssetKind>().notNull().default("primary"),
    ipHash: text("ip_hash").notNull(),
    userAgentHash: text("user_agent_hash").notNull(),
    referer: text("referer").notNull().default(""),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date())
  },
  (table) => [
    index("download_events_resource_created_idx").on(table.resourceId, table.createdAt),
    index("download_events_created_idx").on(table.createdAt)
  ]
);

export const contactMessages = sqliteTable(
  "contact_messages",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    ipHash: text("ip_hash").notNull(),
    status: text("status").$type<ContactMessageStatus>().notNull().default("new"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date())
  },
  (table) => [index("contact_messages_status_created_idx").on(table.status, table.createdAt)]
);
