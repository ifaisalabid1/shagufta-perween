import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import { searchDocuments, type SearchEntityType } from "#lib/server/services/search.ts";
import { splitSearchSnippet } from "#lib/utils/paths.ts";
import { buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
import type { PageServerLoad } from "./$types";

const PAGE_SIZE = 20;

function parseEntityType(raw: string): SearchEntityType | "all" {
  if (raw === "subject" || raw === "article" || raw === "resource" || raw === "mcq") {
    return raw;
  }
  return "all";
}

export const load: PageServerLoad = ({ url }) => {
  const q = (url.searchParams.get("q") ?? "").trim();
  const type = parseEntityType((url.searchParams.get("type") ?? "all").trim());
  const board = (url.searchParams.get("board") ?? "").trim();
  const grade = (url.searchParams.get("grade") ?? "").trim();
  const subject = (url.searchParams.get("subject") ?? "").trim();

  const parsedPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const tree = getTaxonomyTree(true);
  const taxonomy = tree.map((b) => ({
    slug: b.slug,
    name: b.name,
    shortName: b.shortName,
    grades: b.grades.map((g) => ({
      slug: g.slug,
      name: g.name,
      shortName: g.shortName
    }))
  }));

  let total = 0;
  let totalPages = 1;
  let currentPage = 1;
  let rawItems: ReturnType<typeof searchDocuments>["items"] = [];

  if (q) {
    const initialOffset = (requestedPage - 1) * PAGE_SIZE;
    let searchResult = searchDocuments({
      query: q,
      entityType: type === "all" ? undefined : type,
      boardSlug: board || undefined,
      gradeSlug: grade || undefined,
      subjectSlug: subject || undefined,
      limit: PAGE_SIZE,
      offset: initialOffset
    });

    total = searchResult.total;
    totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    currentPage = Math.min(requestedPage, totalPages);

    if (currentPage !== requestedPage && total > 0) {
      searchResult = searchDocuments({
        query: q,
        entityType: type === "all" ? undefined : type,
        boardSlug: board || undefined,
        gradeSlug: grade || undefined,
        subjectSlug: subject || undefined,
        limit: PAGE_SIZE,
        offset: (currentPage - 1) * PAGE_SIZE
      });
    }

    rawItems = searchResult.items;
  }

  const items = rawItems.map((item) => ({
    ...item,
    snippetTokens: splitSearchSnippet(item.snippet)
  }));

  const seo: SeoMeta = {
    title: q ? `Search results for "${q}"` : "Search Study Materials",
    description:
      "Search across free NCERT solutions, revision notes, PDF worksheets, sample papers, previous year papers, and MCQ practice tests.",
    canonical: buildCanonicalUrl("/search"),
    robots: "noindex, follow",
    ogType: "website"
  };

  return {
    items,
    total,
    page: currentPage,
    totalPages,
    filters: {
      q,
      type,
      board,
      grade,
      subject
    },
    taxonomy,
    seo
  };
};
