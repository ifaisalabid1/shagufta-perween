import type { RequestHandler } from "./$types";
import { sqlite } from "#lib/server/db/index.ts";

export const GET: RequestHandler = () => {
  try {
    const row = sqlite.query("SELECT 1 AS ok").get() as { ok: number } | null;
    if (row?.ok !== 1) {
      return Response.json(
        { status: "error", db: "unhealthy" },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return Response.json(
      {
        status: "ok",
        db: "ok",
        timestamp: new Date().toISOString()
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" }
      }
    );
  } catch {
    return Response.json(
      { status: "error", db: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};
