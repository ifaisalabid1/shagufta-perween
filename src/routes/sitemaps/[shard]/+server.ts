import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { generateSitemapShardXml } from "#lib/server/services/sitemap.ts";

export const GET: RequestHandler = (event) => {
  const xml = generateSitemapShardXml(event.params.shard);
  if (!xml) {
    error(404, "Sitemap not found");
  }

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600"
    }
  });
};
