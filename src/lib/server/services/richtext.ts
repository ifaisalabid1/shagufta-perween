import { getBaseRichTextExtensions } from "#lib/editor/extensions.ts";
import type { TocItem } from "#lib/server/db/schema/content.ts";
import { buildResponsiveImageAttrs } from "#lib/utils/images.ts";
import type { JSONContent } from "@tiptap/core";
import {
  renderToHTMLString,
  serializeAttrsToHTMLString,
  serializeChildrenToHTMLString
} from "@tiptap/static-renderer/pm/html-string";
import katex from "katex";

export interface RenderedRichText {
  json: string;
  html: string;
  plainText: string;
  hasMath: boolean;
  readingTimeMin: number;
  toc: TocItem[];
}

const ALLOWED_TEXT_ALIGNS = new Set(["center", "right", "justify"]);
const KATEX_SAFE_OPTIONS = {
  throwOnError: false,
  trust: false,
  maxSize: 10,
  maxExpand: 1000
} as const;

function getStringAttr(attrs: Record<string, unknown> | undefined, key: string): string {
  const val = attrs?.[key];
  return typeof val === "string" ? val : "";
}

function getNumberAttr(
  attrs: Record<string, unknown> | undefined,
  key: string,
  fallback: number
): number {
  const val = attrs?.[key];
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}

function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-") || "section"
  );
}

function sanitizeHref(raw: string): string {
  const href = raw.trim();
  if (!href || href.startsWith("//")) return "#";
  if (/^(\/$|https?:\/\/|mailto:|\/[^/]|#)/i.test(href)) {
    return href;
  }
  return "#";
}

function sanitizeImageSrc(raw: string): string {
  const src = raw.trim();
  if (!src || src.startsWith("//")) return "";
  if (/^(javascript|vbscript|data):/i.test(src)) {
    return "";
  }
  return src;
}

function extractPlainText(doc: JSONContent): string {
  const parts: string[] = [];

  function walk(node: JSONContent): void {
    if (typeof node.text === "string") {
      parts.push(node.text);
    }
    if (node.type === "inlineMath" || node.type === "blockMath") {
      const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
      if (latex) parts.push(latex);
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
      if (
        node.type === "paragraph" ||
        node.type === "heading" ||
        node.type === "listItem" ||
        node.type === "blockquote"
      ) {
        parts.push(" ");
      }
    }
  }

  walk(doc);
  return parts.join("").replace(/\s+/g, " ").trim();
}

export function parseRichTextInput(input: string | JSONContent): JSONContent {
  let parsed: unknown = input;
  if (typeof input === "string") {
    try {
      parsed = JSON.parse(input);
    } catch {
      throw new Error("Invalid rich-text JSON payload");
    }
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    (parsed as JSONContent).type !== "doc"
  ) {
    throw new Error('Rich-text document must be a Tiptap JSON object with type "doc"');
  }

  return parsed;
}

export function renderRichTextDocument(input: string | JSONContent): RenderedRichText {
  const doc = parseRichTextInput(input);
  const toc: TocItem[] = [];
  const usedIds = new Map<string, number>();
  let hasMath = false;

  const html = renderToHTMLString({
    extensions: getBaseRichTextExtensions(),
    content: doc,
    options: {
      nodeMapping: {
        paragraph({ node, children }) {
          const attrs = node.attrs as Record<string, unknown> | undefined;
          const textAlign = getStringAttr(attrs, "textAlign");
          const htmlAttrs: Record<string, string> = {};
          if (ALLOWED_TEXT_ALIGNS.has(textAlign)) {
            htmlAttrs.style = `text-align: ${textAlign}`;
          }
          return `<p${serializeAttrsToHTMLString(htmlAttrs)}>${serializeChildrenToHTMLString(children)}</p>`;
        },
        heading({ node, children }) {
          const attrs = node.attrs as Record<string, unknown> | undefined;
          const rawLevel = getNumberAttr(attrs, "level", 2);
          const level = Math.min(Math.max(rawLevel, 1), 6);
          const text = node.textContent.trim();
          const htmlAttrs: Record<string, string> = {};

          const textAlign = getStringAttr(attrs, "textAlign");
          if (ALLOWED_TEXT_ALIGNS.has(textAlign)) {
            htmlAttrs.style = `text-align: ${textAlign}`;
          }

          if (level === 2 || level === 3) {
            const baseId = slugifyHeading(text);
            const count = usedIds.get(baseId) ?? 0;
            usedIds.set(baseId, count + 1);
            const id = count === 0 ? baseId : `${baseId}-${count + 1}`;
            htmlAttrs.id = id;
            if (text) {
              toc.push({ id, text, level });
            }
          }

          return `<h${level}${serializeAttrsToHTMLString(htmlAttrs)}>${serializeChildrenToHTMLString(children)}</h${level}>`;
        },
        inlineMath({ node }) {
          hasMath = true;
          const attrs = node.attrs as Record<string, unknown> | undefined;
          const latex = getStringAttr(attrs, "latex");
          const rendered = katex.renderToString(latex, {
            ...KATEX_SAFE_OPTIONS,
            displayMode: false
          });
          return `<span class="math-inline">${rendered}</span>`;
        },
        blockMath({ node }) {
          hasMath = true;
          const attrs = node.attrs as Record<string, unknown> | undefined;
          const latex = getStringAttr(attrs, "latex");
          const rendered = katex.renderToString(latex, {
            ...KATEX_SAFE_OPTIONS,
            displayMode: true
          });
          return `<div class="math-block my-4 overflow-x-auto">${rendered}</div>`;
        },
        table({ children }) {
          return `<div class="my-4 overflow-x-auto"><table>${serializeChildrenToHTMLString(children)}</table></div>`;
        },
        image({ node }) {
          const attrs = node.attrs as Record<string, unknown> | undefined;
          const safeSrc = sanitizeImageSrc(getStringAttr(attrs, "src"));
          if (!safeSrc) return "";

          const responsive = buildResponsiveImageAttrs(safeSrc, {
            widths: [480, 800, 1200],
            defaultWidth: 800
          });
          const alt = getStringAttr(attrs, "alt");
          const title = getStringAttr(attrs, "title") || undefined;

          return `<img${serializeAttrsToHTMLString({
            src: responsive.src,
            srcset: responsive.srcset,
            sizes: responsive.sizes,
            alt,
            title,
            loading: "lazy",
            decoding: "async",
            class: "rounded-lg max-w-full h-auto"
          })} />`;
        }
      },
      markMapping: {
        link({ mark, children }) {
          const attrs = mark.attrs as Record<string, unknown> | undefined;
          const safeHref = sanitizeHref(getStringAttr(attrs, "href"));
          const isExternal = /^https?:\/\//i.test(safeHref);
          return `<a${serializeAttrsToHTMLString({
            href: safeHref,
            target: isExternal ? "_blank" : undefined,
            rel: isExternal ? "noopener noreferrer nofollow" : undefined
          })}>${serializeChildrenToHTMLString(children)}</a>`;
        }
      },
      unhandledNode: () => "",
      unhandledMark: ({ children }) => serializeChildrenToHTMLString(children)
    }
  });

  const plainText = extractPlainText(doc);
  const words = plainText ? plainText.split(/\s+/).length : 0;
  const readingTimeMin = Math.max(1, Math.ceil(words / 200));

  return {
    json: JSON.stringify(doc),
    html,
    plainText,
    hasMath,
    readingTimeMin,
    toc
  };
}
