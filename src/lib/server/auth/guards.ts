import { error } from "@sveltejs/kit";

export type AuthUser = NonNullable<App.Locals["user"]>;
export type AuthSession = NonNullable<App.Locals["session"]>;

export interface VerifiedEditorialContext {
  user: AuthUser;
  session: AuthSession;
}

export function isEditorialRole(role: string | null | undefined): role is "admin" | "editor" {
  return role === "admin" || role === "editor";
}

export function requireEditorialSessionOnly(locals: App.Locals): VerifiedEditorialContext {
  if (!locals.user || !locals.session) {
    error(401, "Authentication required");
  }

  if (locals.user.banned) {
    error(403, "Your account has been suspended");
  }

  if (!isEditorialRole(locals.user.role)) {
    error(403, "Editorial privileges required");
  }

  return {
    user: locals.user,
    session: locals.session
  };
}

export function requireEditorial(locals: App.Locals): VerifiedEditorialContext {
  const ctx = requireEditorialSessionOnly(locals);

  if (!ctx.user.twoFactorEnabled) {
    error(403, "Two-factor authenticator setup is required before accessing admin tools");
  }

  return ctx;
}

export function requireAdmin(locals: App.Locals): VerifiedEditorialContext {
  const ctx = requireEditorial(locals);

  if (ctx.user.role !== "admin") {
    error(403, "Administrator role required");
  }

  return ctx;
}
