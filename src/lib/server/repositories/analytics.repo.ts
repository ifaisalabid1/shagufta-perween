import { desc, eq, gte, sql } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { articles, resources } from "#lib/server/db/schema/content.ts";
import { mcqTests } from "#lib/server/db/schema/mcq.ts";
import {
  contactMessages,
  downloadEvents,
  type ContactMessageStatus
} from "#lib/server/db/schema/seo.ts";
import type { ContactSubmitInput } from "#lib/schemas/contact.ts";
import { normalizePagination, RepositoryError } from "./errors.ts";

export function createContactMessage(input: ContactSubmitInput, ipHash: string) {
  return db
    .insert(contactMessages)
    .values({
      name: input.name,
      email: input.email,
      subject: input.subject,
      message: input.message,
      ipHash,
      status: "new"
    })
    .returning()
    .get();
}

export function listContactMessages(params?: {
  status?: ContactMessageStatus;
  limit?: number;
  offset?: number;
}) {
  const { limit, offset } = normalizePagination(params);

  if (params?.status) {
    return db
      .select()
      .from(contactMessages)
      .where(eq(contactMessages.status, params.status))
      .orderBy(desc(contactMessages.createdAt))
      .limit(limit)
      .offset(offset)
      .all();
  }

  return db
    .select()
    .from(contactMessages)
    .orderBy(desc(contactMessages.createdAt))
    .limit(limit)
    .offset(offset)
    .all();
}

export function updateContactMessageStatus(id: string, status: ContactMessageStatus) {
  const updated = db
    .update(contactMessages)
    .set({ status })
    .where(eq(contactMessages.id, id))
    .returning()
    .get();
  if (!updated) {
    throw new RepositoryError(404, "MESSAGE_NOT_FOUND", "Contact message not found");
  }
  return updated;
}

export function deleteContactMessage(id: string): boolean {
  const deleted = db
    .delete(contactMessages)
    .where(eq(contactMessages.id, id))
    .returning({ id: contactMessages.id })
    .get();
  return Boolean(deleted);
}

export function getDashboardStats() {
  const articleStats = db
    .select({
      total: sql<number>`count(*)`,
      published: sql<number>`coalesce(sum(case when ${articles.status} = 'published' then 1 else 0 end), 0)`,
      drafts: sql<number>`coalesce(sum(case when ${articles.status} = 'draft' then 1 else 0 end), 0)`,
      views: sql<number>`coalesce(sum(${articles.viewCount}), 0)`
    })
    .from(articles)
    .get();

  const resourceStats = db
    .select({
      total: sql<number>`count(*)`,
      published: sql<number>`coalesce(sum(case when ${resources.status} = 'published' then 1 else 0 end), 0)`,
      drafts: sql<number>`coalesce(sum(case when ${resources.status} = 'draft' then 1 else 0 end), 0)`,
      downloads: sql<number>`coalesce(sum(${resources.downloadCount}), 0)`
    })
    .from(resources)
    .get();

  const mcqStats = db
    .select({
      total: sql<number>`count(*)`,
      published: sql<number>`coalesce(sum(case when ${mcqTests.status} = 'published' then 1 else 0 end), 0)`,
      attempts: sql<number>`coalesce(sum(${mcqTests.attemptCount}), 0)`
    })
    .from(mcqTests)
    .get();

  const unreadInbox = db
    .select({ count: sql<number>`count(*)` })
    .from(contactMessages)
    .where(eq(contactMessages.status, "new"))
    .get();

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentDownloads = db
    .select({
      day: sql<string>`date(${downloadEvents.createdAt} / 1000, 'unixepoch')`,
      count: sql<number>`count(*)`
    })
    .from(downloadEvents)
    .where(gte(downloadEvents.createdAt, sevenDaysAgo))
    .groupBy(sql`date(${downloadEvents.createdAt} / 1000, 'unixepoch')`)
    .orderBy(sql`date(${downloadEvents.createdAt} / 1000, 'unixepoch') asc`)
    .all();

  const topResources = db
    .select({
      id: resources.id,
      title: resources.title,
      resourceType: resources.resourceType,
      downloadCount: resources.downloadCount
    })
    .from(resources)
    .orderBy(desc(resources.downloadCount))
    .limit(10)
    .all();

  return {
    articles: articleStats ?? { total: 0, published: 0, drafts: 0, views: 0 },
    resources: resourceStats ?? { total: 0, published: 0, drafts: 0, downloads: 0 },
    mcqTests: mcqStats ?? { total: 0, published: 0, attempts: 0 },
    unreadMessages: unreadInbox?.count ?? 0,
    recentDownloads,
    topResources
  };
}
