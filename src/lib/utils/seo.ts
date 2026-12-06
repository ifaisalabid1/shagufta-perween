import { PUBLIC_SITE_NAME, PUBLIC_SITE_URL } from "$app/env/public";
import type { FaqItem } from "#lib/server/db/schema/content.ts";

export interface SeoMeta {
  title: string;
  description: string;
  canonical: string;
  robots?: string;
  ogType?: "website" | "article";
  ogImage?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function getSiteUrl(): string {
  const raw = PUBLIC_SITE_URL.trim();
  if (!raw) return "http://localhost:5173";
  return raw.replace(/\/+$/, "");
}

export function buildCanonicalUrl(pathname: string): string {
  const base = getSiteUrl();
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === "/") {
    return `${base}/`;
  }
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const normalized = withLeading.replace(/\/+$/, "") || "/";
  return `${base}${normalized}`;
}

export function buildPageTitle(title?: string | null): string {
  const siteName = PUBLIC_SITE_NAME.trim() || "StudyHub";
  const clean = title?.trim();
  if (!clean) return siteName;
  if (clean.includes(siteName)) return clean;
  return `${clean} | ${siteName}`;
}

export function safeJsonLd(data: Record<string, unknown> | Array<Record<string, unknown>>): string {
  return JSON.stringify(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
}

export function buildOrganizationSchema(): Record<string, unknown> {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: PUBLIC_SITE_NAME.trim() || "StudyHub",
    url: siteUrl
  };
}

export function buildWebsiteSchema(): Record<string, unknown> {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: PUBLIC_SITE_NAME.trim() || "StudyHub",
    url: `${siteUrl}/`,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string"
    }
  };
}

export function buildBreadcrumbSchema(
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path)
    }))
  };
}

export function buildArticleSchema(params: {
  title: string;
  description: string;
  path: string;
  publishedAt?: Date | null;
  updatedAt?: Date | null;
  imageUrl?: string | null;
  section?: string;
}): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: params.title,
    description: params.description,
    mainEntityOfPage: buildCanonicalUrl(params.path),
    publisher: {
      "@type": "EducationalOrganization",
      name: PUBLIC_SITE_NAME.trim() || "StudyHub"
    }
  };

  if (params.publishedAt) {
    schema.datePublished = params.publishedAt.toISOString();
  }
  if (params.updatedAt) {
    schema.dateModified = params.updatedAt.toISOString();
  }
  if (params.imageUrl) {
    schema.image = params.imageUrl;
  }
  if (params.section) {
    schema.articleSection = params.section;
  }

  return schema;
}

export function buildFaqSchema(faqs: FaqItem[]): Record<string, unknown> | null {
  if (!faqs || faqs.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer
      }
    }))
  };
}

export function buildLearningResourceSchema(params: {
  title: string;
  description: string;
  path: string;
  educationalLevel: string;
  subjectName: string;
  learningResourceType: string;
  datePublished?: Date | null;
  dateModified?: Date | null;
}): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: params.title,
    description: params.description,
    url: buildCanonicalUrl(params.path),
    educationalLevel: params.educationalLevel,
    about: params.subjectName,
    learningResourceType: params.learningResourceType,
    isAccessibleForFree: true
  };

  if (params.datePublished) {
    schema.datePublished = params.datePublished.toISOString();
  }
  if (params.dateModified) {
    schema.dateModified = params.dateModified.toISOString();
  }

  return schema;
}

export function buildQuizSchema(params: {
  title: string;
  description: string;
  path: string;
  educationalLevel: string;
  subjectName: string;
  questionCount: number;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: params.title,
    description: params.description,
    url: buildCanonicalUrl(params.path),
    educationalLevel: params.educationalLevel,
    about: params.subjectName,
    numberOfQuestions: params.questionCount,
    isAccessibleForFree: true
  };
}
