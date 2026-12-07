import { resolve } from "$app/paths";
import type { ResolvedPathname } from "$app/types";

export interface SnippetToken {
  text: string;
  highlighted: boolean;
}

export type SubjectAccentKey = "brand" | "emerald" | "amber" | "rose" | "sky" | "violet";

const CATEGORY_LABELS: Record<string, string> = {
  "ncert-solutions": "NCERT Solutions",
  "revision-notes": "Revision Notes",
  syllabus: "Syllabus",
  worksheets: "Worksheets",
  "sample-papers": "Sample Papers",
  "previous-year-papers": "Previous Year Papers",
  books: "Books & Textbooks",
  mcq: "MCQ Tests",
  "mcq-tests": "MCQ Tests",
  subject: "Subject",
  article: "Study Guide",
  resource: "PDF Resource"
};

/**
 * Resolves a dynamic internal URL path (e.g. "/cbse/class-10" or "/search?type=mcq")
 * via SvelteKit's `resolve()` so links stay base-path safe and satisfy lint rules.
 */
export function resolvePublicPath(path: string): ResolvedPathname {
  const normalized = path.trim().replace(/^\/+/, "");
  return resolve(normalized);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replaceAll("&#39;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
}

/**
 * Splits an FTS5 `<mark>...</mark>` snippet into plain text tokens so templates
 * can highlight matches without using `{@html}`.
 */
export function splitSearchSnippet(snippet: string): SnippetToken[] {
  if (!snippet) return [];

  const tokens: SnippetToken[] = [];
  const regex = /<mark>([\s\S]*?)<\/mark>/g;
  let lastIndex = 0;

  for (const match of snippet.matchAll(regex)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      tokens.push({
        text: decodeHtmlEntities(snippet.slice(lastIndex, start)),
        highlighted: false
      });
    }
    const inner = match[1] ?? "";
    if (inner) {
      tokens.push({
        text: decodeHtmlEntities(inner),
        highlighted: true
      });
    }
    lastIndex = start + match[0].length;
  }

  if (lastIndex < snippet.length) {
    tokens.push({
      text: decodeHtmlEntities(snippet.slice(lastIndex)),
      highlighted: false
    });
  }

  return tokens;
}

export function formatContentCategory(type: string): string {
  const clean = type.trim().toLowerCase();
  const mapped = CATEGORY_LABELS[clean];
  if (mapped) return mapped;

  return clean
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "PDF";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(Math.round(value));
}

export function getSubjectAccentKey(nameOrSlug: string): SubjectAccentKey {
  const value = nameOrSlug.toLowerCase();
  if (value.includes("comp") || value.includes("info") || value.includes("coding")) {
    return "violet";
  }
  if (
    value.includes("social") ||
    value.includes("history") ||
    value.includes("geo") ||
    value.includes("econ")
  ) {
    return "amber";
  }
  if (value.includes("math") || value.includes("physics") || value.includes("account")) {
    return "brand";
  }
  if (value.includes("science") || value.includes("chem") || value.includes("evs")) {
    return "emerald";
  }
  if (value.includes("bio") || value.includes("hindi") || value.includes("sanskrit")) {
    return "rose";
  }
  if (value.includes("english") || value.includes("gram")) {
    return "sky";
  }
  return "brand";
}
