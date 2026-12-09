import type { RequestHandler } from "./$types";
import { getSiteUrl } from "#lib/utils/seo.ts";

export const GET: RequestHandler = () => {
  const siteUrl = getSiteUrl();
  const body = [
    "User-agent: *",
    "Disallow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "Disallow: /downloads/",
    "Disallow: /search",
    "",
    `Sitemap: ${siteUrl}/sitemap.xml`,
    ""
  ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    }
  });
};
