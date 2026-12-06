import { redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { mcqTestInputSchema } from "#lib/schemas/mcq.ts";
import {
  getFormInt,
  getFormOptionalInt,
  getFormOptionalString,
  getFormString,
  handleActionError,
  validationFail
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage } from "#lib/server/auth/guards.ts";
import { createMcqTest } from "#lib/server/repositories/mcq.repo.ts";
import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import { syncMcqTestSearchIndex } from "#lib/server/services/search.ts";

export const load: PageServerLoad = ({ locals }) => {
  requireEditorialPage(locals);
  return {
    tree: getTaxonomyTree(false)
  };
};

export const actions: Actions = {
  default: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(mcqTestInputSchema, {
        boardId: getFormString(formData, "boardId"),
        gradeId: getFormString(formData, "gradeId"),
        subjectId: getFormString(formData, "subjectId"),
        chapterId: getFormOptionalString(formData, "chapterId"),
        slug: getFormString(formData, "slug"),
        title: getFormString(formData, "title"),
        description: getFormString(formData, "description"),
        difficulty: getFormString(formData, "difficulty") || "medium",
        timeLimitMinutes: getFormOptionalInt(formData, "timeLimitMinutes"),
        passPercentage: getFormInt(formData, "passPercentage", 40),
        seoTitle: getFormString(formData, "seoTitle"),
        seoDescription: getFormString(formData, "seoDescription"),
        status: getFormString(formData, "status") || "draft"
      });
      if (!parsed.success) return validationFail(parsed);

      const created = createMcqTest(parsed.data, user.id);
      syncMcqTestSearchIndex(created.test.id);
      redirect(303, `/admin/mcq/${created.test.id}?saved=1`);
    } catch (err) {
      return handleActionError(err);
    }
  }
};
