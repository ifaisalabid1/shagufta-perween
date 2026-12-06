import { redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { handleActionError } from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage } from "#lib/server/auth/guards.ts";
import { auth } from "#lib/server/auth/index.ts";
import { getDashboardStats } from "#lib/server/repositories/analytics.repo.ts";
import { rebuildSearchIndex } from "#lib/server/services/search.ts";

export const load: PageServerLoad = ({ locals }) => {
  const ctx = requireEditorialPage(locals);
  const stats = getDashboardStats();

  return {
    stats,
    user: {
      name: ctx.user.name
    }
  };
};

export const actions: Actions = {
  rebuildSearch: ({ locals }) => {
    requireEditorial(locals);
    try {
      const rebuilt = rebuildSearchIndex();
      return { rebuilt };
    } catch (err) {
      return handleActionError(err);
    }
  },

  logout: async (event) => {
    await auth.api.signOut({
      headers: event.request.headers
    });
    redirect(303, "/admin/login");
  }
};
