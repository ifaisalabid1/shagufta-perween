import { error } from "@sveltejs/kit";
import {
  getPublishedArticleBySlugs,
  incrementArticleViewCount,
  listPublishedArticlesBySubject
} from "#lib/server/repositories/articles.repo.ts";
import { buildResponsiveImageAttrs } from "#lib/utils/images.ts";
import { formatContentCategory } from "#lib/utils/paths.ts";
import {
  buildArticleSchema,
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  buildFaqSchema,
  type SeoMeta
} from "#lib/utils/seo.ts";
import {
  buildArticlePath,
  buildBoardPath,
  buildGradePath,
  buildSubjectPath
} from "#lib/utils/slug.ts";
import type { PageServerLoad } from "./$types";

const BOT_USER_AGENT_RE =
  /bot|crawler|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegrambot|discordbot|linkedinbot|preview|curl|wget|python-requests|go-http-client|headless/i;

function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return BOT_USER_AGENT_RE.test(userAgent);
}

export const load: PageServerLoad = ({ params, request }) => {
  const record = getPublishedArticleBySlugs({
    boardSlug: params.board,
    gradeSlug: params.grade,
    subjectSlug: params.subject,
    articleType: params.articleType,
    slug: params.slug
  });

  if (!record) {
    error(404, "Article not found");
  }

  const counted = !isLikelyBot(request.headers.get("user-agent"));
  if (counted) {
    incrementArticleViewCount(record.article.id);
  }

  const { board, grade, subject, article } = record;
  const visibleChapter =
    record.chapter && record.chapter.isPublished
      ? {
          id: record.chapter.id,
          slug: record.chapter.slug,
          name: record.chapter.name,
          chapterNumber: record.chapter.chapterNumber
        }
      : null;

  const subjectPath = buildSubjectPath(board.slug, grade.slug, subject.slug);
  const articlePath = buildArticlePath({
    boardSlug: board.slug,
    gradeSlug: grade.slug,
    subjectSlug: subject.slug,
    articleType: article.articleType,
    slug: article.slug
  });
  const chapterFilterPath = visibleChapter
    ? `${subjectPath}?chapter=${encodeURIComponent(visibleChapter.slug)}`
    : null;

  const coverImage = article.coverImageKey
    ? buildResponsiveImageAttrs(article.coverImageKey, {
        widths: [480, 800, 1200],
        defaultWidth: 800,
        sizes: "(max-width: 1024px) 100vw, 800px"
      })
    : null;

  const relatedArticles = listPublishedArticlesBySubject({
    subjectId: subject.id,
    limit: 6
  })
    .filter((entry) => entry.id !== article.id)
    .slice(0, 5)
    .map((entry) => ({
      id: entry.id,
      articleType: entry.articleType,
      slug: entry.slug,
      title: entry.title,
      summary: entry.summary,
      readingTimeMin: entry.readingTimeMin,
      hasMath: entry.hasMath,
      publishedAt: entry.publishedAt,
      urlPath: buildArticlePath({
        boardSlug: board.slug,
        gradeSlug: grade.slug,
        subjectSlug: subject.slug,
        articleType: entry.articleType,
        slug: entry.slug
      })
    }));

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: board.shortName, path: buildBoardPath(board.slug) },
    { name: grade.shortName, path: buildGradePath(board.slug, grade.slug) },
    { name: subject.name, path: subjectPath },
    { name: article.title, path: articlePath }
  ];

  const categoryLabel = formatContentCategory(article.articleType);
  const seoTitle =
    article.seoTitle.trim() ||
    `${article.title} — ${board.shortName} ${grade.shortName} ${subject.name} ${categoryLabel}`;
  const seoDescription =
    article.seoDescription.trim() ||
    article.summary.trim() ||
    `${article.title} for ${board.shortName} ${grade.name} ${subject.name}. Step-by-step ${categoryLabel.toLowerCase()} for exam preparation.`;

  const jsonLd: Array<Record<string, unknown>> = [
    buildArticleSchema({
      title: article.title,
      description: seoDescription,
      path: articlePath,
      publishedAt: article.publishedAt,
      updatedAt: article.updatedAt,
      imageUrl: coverImage?.src ?? null,
      section: categoryLabel
    }),
    buildBreadcrumbSchema(breadcrumbs)
  ];

  const faqSchema = buildFaqSchema(article.faqJson);
  if (faqSchema) {
    jsonLd.push(faqSchema);
  }

  const seo: SeoMeta = {
    title: seoTitle,
    description: seoDescription,
    canonical: buildCanonicalUrl(articlePath),
    ogType: "article",
    ogImage: coverImage?.src,
    jsonLd
  };

  return {
    board,
    grade,
    subject,
    chapter: visibleChapter,
    article: {
      id: article.id,
      articleType: article.articleType,
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      bodyHtml: article.bodyHtml,
      hasMath: article.hasMath,
      readingTimeMin: article.readingTimeMin,
      tocJson: article.tocJson,
      faqJson: article.faqJson,
      publishedAt: article.publishedAt,
      updatedAt: article.updatedAt,
      viewCount: counted ? article.viewCount + 1 : article.viewCount
    },
    coverImage,
    relatedArticles,
    subjectPath,
    chapterFilterPath,
    breadcrumbs,
    seo
  };
};
