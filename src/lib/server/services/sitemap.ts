import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { articles, resources } from "#lib/server/db/schema/content.ts";
import { mcqTests } from "#lib/server/db/schema/mcq.ts";
import { boards, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import { buildCanonicalUrl } from "#lib/utils/seo.ts";
import {
  buildArticlePath,
  buildBoardPath,
  buildGradePath,
  buildMcqListPath,
  buildMcqPath,
  buildResourcePath,
  buildSubjectPath
} from "#lib/utils/slug.ts";

export const SITEMAP_SHARD_SIZE = 5000;

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: Date | null;
  changefreq?: "daily" | "weekly" | "monthly";
  priority?: string;
}

export interface SitemapIndexEntry {
  loc: string;
  lastmod?: Date | null;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function renderUrlSetXml(entries: SitemapUrlEntry[]): string {
  const urls = entries
    .map((entry) => {
      const parts = [`<loc>${escapeXml(entry.loc)}</loc>`];
      if (entry.lastmod) {
        parts.push(`<lastmod>${entry.lastmod.toISOString()}</lastmod>`);
      }
      if (entry.changefreq) {
        parts.push(`<changefreq>${entry.changefreq}</changefreq>`);
      }
      if (entry.priority) {
        parts.push(`<priority>${entry.priority}</priority>`);
      }
      return `  <url>${parts.join("")}</url>`;
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    "</urlset>"
  ].join("\n");
}

export function renderSitemapIndexXml(sitemaps: SitemapIndexEntry[]): string {
  const nodes = sitemaps
    .map((entry) => {
      const lastmodTag = entry.lastmod ? `<lastmod>${entry.lastmod.toISOString()}</lastmod>` : "";
      return `  <sitemap><loc>${escapeXml(entry.loc)}</loc>${lastmodTag}</sitemap>`;
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    nodes,
    "</sitemapindex>"
  ].join("\n");
}

function countPublishedArticles(): number {
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(articles)
    .innerJoin(boards, eq(articles.boardId, boards.id))
    .innerJoin(grades, eq(articles.gradeId, grades.id))
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(
      and(
        eq(articles.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .get();
  return row?.count ?? 0;
}

function countPublishedResources(): number {
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(resources)
    .innerJoin(boards, eq(resources.boardId, boards.id))
    .innerJoin(grades, eq(resources.gradeId, grades.id))
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(
      and(
        eq(resources.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .get();
  return row?.count ?? 0;
}

function countPublishedMcqs(): number {
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(mcqTests)
    .innerJoin(boards, eq(mcqTests.boardId, boards.id))
    .innerJoin(grades, eq(mcqTests.gradeId, grades.id))
    .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
    .where(
      and(
        eq(mcqTests.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .get();
  return row?.count ?? 0;
}

export function listSitemapShards(): SitemapIndexEntry[] {
  const shards: SitemapIndexEntry[] = [
    { loc: buildCanonicalUrl("/sitemaps/static.xml") },
    { loc: buildCanonicalUrl("/sitemaps/taxonomy.xml") }
  ];

  const articlePages = Math.ceil(countPublishedArticles() / SITEMAP_SHARD_SIZE);
  for (let page = 1; page <= articlePages; page += 1) {
    shards.push({ loc: buildCanonicalUrl(`/sitemaps/articles-${page}.xml`) });
  }

  const resourcePages = Math.ceil(countPublishedResources() / SITEMAP_SHARD_SIZE);
  for (let page = 1; page <= resourcePages; page += 1) {
    shards.push({ loc: buildCanonicalUrl(`/sitemaps/resources-${page}.xml`) });
  }

  const mcqPages = Math.ceil(countPublishedMcqs() / SITEMAP_SHARD_SIZE);
  for (let page = 1; page <= mcqPages; page += 1) {
    shards.push({ loc: buildCanonicalUrl(`/sitemaps/mcq-${page}.xml`) });
  }

  return shards;
}

function buildStaticSitemap(): string {
  const paths = ["/", "/about", "/contact", "/privacy-policy", "/terms", "/disclaimer"];
  return renderUrlSetXml(
    paths.map((path) => ({
      loc: buildCanonicalUrl(path),
      changefreq: path === "/" ? "daily" : "monthly",
      priority: path === "/" ? "1.0" : "0.5"
    }))
  );
}

function buildTaxonomySitemap(): string {
  const entries: SitemapUrlEntry[] = [];

  const pubBoards = db
    .select({ slug: boards.slug, updatedAt: boards.updatedAt })
    .from(boards)
    .where(eq(boards.isPublished, true))
    .orderBy(asc(boards.sortOrder))
    .all();

  for (const board of pubBoards) {
    entries.push({
      loc: buildCanonicalUrl(buildBoardPath(board.slug)),
      lastmod: board.updatedAt,
      changefreq: "weekly",
      priority: "0.9"
    });
  }

  const pubGrades = db
    .select({
      boardSlug: boards.slug,
      gradeSlug: grades.slug,
      updatedAt: grades.updatedAt
    })
    .from(grades)
    .innerJoin(boards, eq(grades.boardId, boards.id))
    .where(and(eq(grades.isPublished, true), eq(boards.isPublished, true)))
    .orderBy(asc(grades.sortOrder))
    .all();

  for (const row of pubGrades) {
    entries.push({
      loc: buildCanonicalUrl(buildGradePath(row.boardSlug, row.gradeSlug)),
      lastmod: row.updatedAt,
      changefreq: "weekly",
      priority: "0.8"
    });
  }

  const pubSubjects = db
    .select({
      boardSlug: boards.slug,
      gradeSlug: grades.slug,
      subjectSlug: subjects.slug,
      updatedAt: subjects.updatedAt
    })
    .from(subjects)
    .innerJoin(grades, eq(subjects.gradeId, grades.id))
    .innerJoin(boards, eq(grades.boardId, boards.id))
    .where(
      and(
        eq(subjects.isPublished, true),
        eq(grades.isPublished, true),
        eq(boards.isPublished, true)
      )
    )
    .orderBy(asc(subjects.sortOrder))
    .all();

  for (const row of pubSubjects) {
    entries.push({
      loc: buildCanonicalUrl(buildSubjectPath(row.boardSlug, row.gradeSlug, row.subjectSlug)),
      lastmod: row.updatedAt,
      changefreq: "daily",
      priority: "0.8"
    });
    entries.push({
      loc: buildCanonicalUrl(
        buildMcqListPath({
          boardSlug: row.boardSlug,
          gradeSlug: row.gradeSlug,
          subjectSlug: row.subjectSlug
        })
      ),
      lastmod: row.updatedAt,
      changefreq: "weekly",
      priority: "0.7"
    });
  }

  return renderUrlSetXml(entries);
}

function buildArticlesShard(page: number): string | null {
  if (page < 1) return null;
  const offset = (page - 1) * SITEMAP_SHARD_SIZE;

  const rows = db
    .select({
      boardSlug: boards.slug,
      gradeSlug: grades.slug,
      subjectSlug: subjects.slug,
      articleType: articles.articleType,
      slug: articles.slug,
      updatedAt: articles.updatedAt
    })
    .from(articles)
    .innerJoin(boards, eq(articles.boardId, boards.id))
    .innerJoin(grades, eq(articles.gradeId, grades.id))
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(
      and(
        eq(articles.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .orderBy(desc(articles.publishedAt), asc(articles.id))
    .limit(SITEMAP_SHARD_SIZE)
    .offset(offset)
    .all();

  if (rows.length === 0) return null;

  return renderUrlSetXml(
    rows.map((row) => ({
      loc: buildCanonicalUrl(buildArticlePath(row)),
      lastmod: row.updatedAt,
      changefreq: "weekly",
      priority: "0.7"
    }))
  );
}

function buildResourcesShard(page: number): string | null {
  if (page < 1) return null;
  const offset = (page - 1) * SITEMAP_SHARD_SIZE;

  const rows = db
    .select({
      boardSlug: boards.slug,
      gradeSlug: grades.slug,
      subjectSlug: subjects.slug,
      resourceType: resources.resourceType,
      slug: resources.slug,
      updatedAt: resources.updatedAt
    })
    .from(resources)
    .innerJoin(boards, eq(resources.boardId, boards.id))
    .innerJoin(grades, eq(resources.gradeId, grades.id))
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(
      and(
        eq(resources.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .orderBy(desc(resources.publishedAt), asc(resources.id))
    .limit(SITEMAP_SHARD_SIZE)
    .offset(offset)
    .all();

  if (rows.length === 0) return null;

  return renderUrlSetXml(
    rows.map((row) => ({
      loc: buildCanonicalUrl(buildResourcePath(row)),
      lastmod: row.updatedAt,
      changefreq: "weekly",
      priority: "0.7"
    }))
  );
}

function buildMcqShard(page: number): string | null {
  if (page < 1) return null;
  const offset = (page - 1) * SITEMAP_SHARD_SIZE;

  const rows = db
    .select({
      boardSlug: boards.slug,
      gradeSlug: grades.slug,
      subjectSlug: subjects.slug,
      slug: mcqTests.slug,
      updatedAt: mcqTests.updatedAt
    })
    .from(mcqTests)
    .innerJoin(boards, eq(mcqTests.boardId, boards.id))
    .innerJoin(grades, eq(mcqTests.gradeId, grades.id))
    .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
    .where(
      and(
        eq(mcqTests.status, "published"),
        eq(boards.isPublished, true),
        eq(grades.isPublished, true),
        eq(subjects.isPublished, true)
      )
    )
    .orderBy(desc(mcqTests.publishedAt), asc(mcqTests.id))
    .limit(SITEMAP_SHARD_SIZE)
    .offset(offset)
    .all();

  if (rows.length === 0) return null;

  return renderUrlSetXml(
    rows.map((row) => ({
      loc: buildCanonicalUrl(buildMcqPath(row)),
      lastmod: row.updatedAt,
      changefreq: "weekly",
      priority: "0.7"
    }))
  );
}

export function generateSitemapShardXml(shardName: string): string | null {
  if (shardName === "static.xml") {
    return buildStaticSitemap();
  }
  if (shardName === "taxonomy.xml") {
    return buildTaxonomySitemap();
  }

  const articlesMatch = /^articles-(\d+)\.xml$/.exec(shardName);
  if (articlesMatch?.[1]) {
    return buildArticlesShard(Number(articlesMatch[1]));
  }

  const resourcesMatch = /^resources-(\d+)\.xml$/.exec(shardName);
  if (resourcesMatch?.[1]) {
    return buildResourcesShard(Number(resourcesMatch[1]));
  }

  const mcqMatch = /^mcq-(\d+)\.xml$/.exec(shardName);
  if (mcqMatch?.[1]) {
    return buildMcqShard(Number(mcqMatch[1]));
  }

  return null;
}
