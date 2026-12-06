import type { RequestHandler } from "./$types";
import { listSitemapShards, renderSitemapIndexXml } from "#lib/server/services/sitemap.ts";

export const GET: RequestHandler = () => {
  const xml = renderSitemapIndexXml(listSitemapShards());
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600"
    }
  });
};
