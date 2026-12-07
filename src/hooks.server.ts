import { building } from "$app/env";
import { isEditorialRole } from "#lib/server/auth/guards.ts";
import { auth } from "#lib/server/auth/index.ts";
import { db } from "#lib/server/db/index.ts";
import { redirects } from "#lib/server/db/schema/index.ts";
import { type Handle, sequence } from "@sveltejs/kit/hooks";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { eq, sql } from "drizzle-orm";

function applySecurityHeaders(headers: Headers, pathname: string): void {
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/downloads")
  ) {
    headers.set("X-Robots-Tag", "noindex, nofollow");
  }
}

const securityHeadersHandle: Handle = async ({ event, resolve }) => {
  event.locals.requestId = crypto.randomUUID();
  const response = await resolve(event);

  try {
    applySecurityHeaders(response.headers, event.url.pathname);
    return response;
  } catch {
    // Response headers can be immutable (e.g. Response.redirect()); clone cleanly
    const headers = new Headers(response.headers);
    applySecurityHeaders(headers, event.url.pathname);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
};

const redirectHandle: Handle = async ({ event, resolve }) => {
  if (building || (event.request.method !== "GET" && event.request.method !== "HEAD")) {
    return resolve(event);
  }

  const pathname = event.url.pathname;
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/downloads/") ||
    pathname.startsWith("/_app/")
  ) {
    return resolve(event);
  }

  const match = db
    .select({
      id: redirects.id,
      toPath: redirects.toPath,
      statusCode: redirects.statusCode
    })
    .from(redirects)
    .where(eq(redirects.fromPath, pathname))
    .get();

  if (match) {
    db.update(redirects)
      .set({ hitCount: sql`${redirects.hitCount} + 1` })
      .where(eq(redirects.id, match.id))
      .run();

    const target = match.toPath.startsWith("http")
      ? match.toPath
      : new URL(match.toPath, event.url).toString();
    return Response.redirect(target, match.statusCode);
  }

  return resolve(event);
};

const authHandle: Handle = async ({ event, resolve }) => {
  event.locals.user = null;
  event.locals.session = null;

  const cookieHeader = event.request.headers.get("cookie");
  if (!building && cookieHeader?.includes("better-auth")) {
    const sessionData = await auth.api.getSession({
      headers: event.request.headers
    });

    if (sessionData) {
      event.locals.session = sessionData.session;
      event.locals.user = sessionData.user;
    }
  }

  return svelteKitHandler({ event, resolve, auth, building });
};

const adminGuardHandle: Handle = async ({ event, resolve }) => {
  const { pathname } = event.url;

  if (!pathname.startsWith("/admin") || pathname.startsWith("/admin/login")) {
    return resolve(event);
  }

  // Let GET/HEAD requests pass through to SvelteKit load functions, which perform
  // native SvelteKit redirects cleanly for both SSR and CSR (__data.json) navigations.
  if (event.request.method === "GET" || event.request.method === "HEAD") {
    return resolve(event);
  }

  const user = event.locals.user;
  const session = event.locals.session;

  if (!user || !session) {
    return Response.json(
      { error: "UNAUTHORIZED", message: "Authentication required" },
      { status: 401 }
    );
  }

  if (user.banned) {
    return Response.json({ error: "FORBIDDEN", message: "Account suspended" }, { status: 403 });
  }

  if (!isEditorialRole(user.role)) {
    return Response.json(
      { error: "FORBIDDEN", message: "Editorial privileges required" },
      { status: 403 }
    );
  }

  const is2faSetupRoute = pathname.startsWith("/admin/setup-2fa");
  const isLogoutAction = pathname === "/admin" && event.url.searchParams.has("/logout");
  if (!is2faSetupRoute && !isLogoutAction && !user.twoFactorEnabled) {
    return Response.json(
      {
        error: "2FA_REQUIRED",
        message: "Authenticator 2FA setup is mandatory before accessing admin actions"
      },
      { status: 403 }
    );
  }

  const isAdminOnlyRoute =
    pathname.startsWith("/admin/users") || pathname.startsWith("/admin/redirects");
  if (isAdminOnlyRoute && user.role !== "admin") {
    return Response.json(
      { error: "FORBIDDEN", message: "Administrator role required" },
      { status: 403 }
    );
  }

  return resolve(event);
};

export const handle: Handle = sequence(
  securityHeadersHandle,
  redirectHandle,
  authHandle,
  adminGuardHandle
);
