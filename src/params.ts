import { defineParams } from "@sveltejs/kit/params";
import type { ArticleType, ResourceType } from "#lib/server/db/schema/content.ts";

const ARTICLE_TYPES: ReadonlySet<string> = new Set<ArticleType>([
  "ncert-solutions",
  "revision-notes",
  "syllabus"
]);

const RESOURCE_TYPES: ReadonlySet<string> = new Set<ResourceType>([
  "worksheets",
  "sample-papers",
  "previous-year-papers",
  "books"
]);

export const params = defineParams({
  articleType: (param): ArticleType | undefined =>
    ARTICLE_TYPES.has(param) ? (param as ArticleType) : undefined,
  resourceType: (param): ResourceType | undefined =>
    RESOURCE_TYPES.has(param) ? (param as ResourceType) : undefined
});
