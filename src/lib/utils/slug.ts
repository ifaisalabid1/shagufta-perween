import type { ArticleType, ResourceType } from "#lib/server/db/schema/content.ts";

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

export function buildBoardPath(boardSlug: string): string {
  return `/${boardSlug}`;
}

export function buildGradePath(boardSlug: string, gradeSlug: string): string {
  return `/${boardSlug}/${gradeSlug}`;
}

export function buildSubjectPath(
  boardSlug: string,
  gradeSlug: string,
  subjectSlug: string
): string {
  return `/${boardSlug}/${gradeSlug}/${subjectSlug}`;
}

export function buildArticlePath(params: {
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  articleType: ArticleType;
  slug: string;
}): string {
  return `/${params.boardSlug}/${params.gradeSlug}/${params.subjectSlug}/${params.articleType}/${params.slug}`;
}

export function buildResourcePath(params: {
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  resourceType: ResourceType;
  slug: string;
}): string {
  return `/${params.boardSlug}/${params.gradeSlug}/${params.subjectSlug}/${params.resourceType}/${params.slug}`;
}

export function buildMcqListPath(params: {
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
}): string {
  return `/${params.boardSlug}/${params.gradeSlug}/${params.subjectSlug}/mcq-tests`;
}

export function buildMcqPath(params: {
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  slug: string;
}): string {
  return `/${params.boardSlug}/${params.gradeSlug}/${params.subjectSlug}/mcq-tests/${params.slug}`;
}
