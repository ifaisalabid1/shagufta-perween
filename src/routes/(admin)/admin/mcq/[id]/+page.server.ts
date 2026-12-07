import { error, fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import { mcqQuestionInputSchema, mcqReorderSchema, mcqTestInputSchema } from "#lib/schemas/mcq.ts";
import {
  getFormInt,
  getFormJson,
  getFormOptionalInt,
  getFormOptionalString,
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import {
  createMcqQuestion,
  deleteMcqQuestion,
  deleteMcqTest,
  getMcqTestById,
  listQuestionsForTest,
  reorderMcqQuestions,
  updateMcqQuestion,
  updateMcqTest
} from "#lib/server/repositories/mcq.repo.ts";
import { listMediaAssets } from "#lib/server/repositories/media.repo.ts";
import { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
import { removeSearchEntry, syncMcqTestSearchIndex } from "#lib/server/services/search.ts";
import { buildCfImageUrl, resolvePublicImageUrl } from "#lib/utils/images.ts";

function getPublicImages() {
  return listMediaAssets({ bucket: "public", limit: 100 }).map((img) => ({
    objectKey: img.objectKey,
    fileName: img.fileName,
    altText: img.altText,
    previewUrl: buildCfImageUrl(img.objectKey, { width: 320, quality: 75 }),
    publicUrl: resolvePublicImageUrl(img.objectKey)
  }));
}

function parseQuestionForm(formData: FormData) {
  const questionJson = getFormJson(formData, "questionJson", { type: "doc", content: [] });
  const explanationJson = getFormJson(formData, "explanationJson", { type: "doc", content: [] });
  const options = getFormJson(formData, "options", []);

  if (
    questionJson === Symbol.for("INVALID_JSON") ||
    explanationJson === Symbol.for("INVALID_JSON") ||
    options === Symbol.for("INVALID_JSON")
  ) {
    return {
      ok: false as const,
      failure: fail<ActionFailureBody>(400, {
        error: "Malformed question JSON payload",
        code: "INVALID_JSON"
      })
    };
  }

  const parsed = parseWithSchema(mcqQuestionInputSchema, {
    sortOrder: getFormInt(formData, "sortOrder", 0),
    marks: getFormInt(formData, "marks", 1),
    questionJson,
    explanationJson,
    options
  });
  if (!parsed.success) {
    return { ok: false as const, failure: validationFail(parsed) };
  }

  return { ok: true as const, data: parsed.data };
}

export const load: PageServerLoad = ({ locals, params, url }) => {
  requireEditorialPage(locals);

  const idCheck = parseWithSchema(uuidSchema, params.id);
  if (!idCheck.success) {
    error(404, "MCQ test not found");
  }

  const found = getMcqTestById(idCheck.data);
  if (!found) {
    error(404, "MCQ test not found");
  }

  return {
    test: found.test,
    questions: found.questions,
    tree: getTaxonomyTree(false),
    publicImages: getPublicImages(),
    saved: url.searchParams.get("saved") === "1"
  };
};

export const actions: Actions = {
  saveTest: async ({ locals, params, request }) => {
    requireEditorial(locals);
    try {
      const idCheck = parseWithSchema(uuidSchema, params.id);
      if (!idCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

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

      const updated = updateMcqTest(idCheck.data, parsed.data);
      syncMcqTestSearchIndex(updated.test.id);
      return { ok: true, message: "MCQ test saved" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  deleteTest: ({ locals, params }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { mcq: ["delete"] })) {
      return permissionDenied("delete MCQ tests");
    }
    try {
      const idCheck = parseWithSchema(uuidSchema, params.id);
      if (!idCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

      const deleted = deleteMcqTest(idCheck.data);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

      removeSearchEntry("mcq", idCheck.data);
      redirect(303, "/admin/mcq");
    } catch (err) {
      return handleActionError(err);
    }
  },

  createQuestion: async ({ locals, params, request }) => {
    requireEditorial(locals);
    try {
      const idCheck = parseWithSchema(uuidSchema, params.id);
      if (!idCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

      const formData = await request.formData();
      const qCheck = parseQuestionForm(formData);
      if (!qCheck.ok) return qCheck.failure;

      createMcqQuestion(idCheck.data, qCheck.data);
      syncMcqTestSearchIndex(idCheck.data);
      return { ok: true, message: "Question added" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  updateQuestion: async ({ locals, params, request }) => {
    requireEditorial(locals);
    try {
      const testIdCheck = parseWithSchema(uuidSchema, params.id);
      if (!testIdCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

      const formData = await request.formData();
      const qIdCheck = parseWithSchema(uuidSchema, getFormString(formData, "questionId"));
      if (!qIdCheck.success) return validationFail(qIdCheck);

      const belongs = listQuestionsForTest(testIdCheck.data).some((q) => q.id === qIdCheck.data);
      if (!belongs) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ question not found in this test",
          code: "QUESTION_NOT_FOUND"
        });
      }

      const qCheck = parseQuestionForm(formData);
      if (!qCheck.ok) return qCheck.failure;

      updateMcqQuestion(qIdCheck.data, qCheck.data);
      syncMcqTestSearchIndex(testIdCheck.data);
      return { ok: true, message: "Question updated" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  deleteQuestion: async ({ locals, params, request }) => {
    requireEditorial(locals);
    try {
      const testIdCheck = parseWithSchema(uuidSchema, params.id);
      if (!testIdCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

      const formData = await request.formData();
      const qIdCheck = parseWithSchema(uuidSchema, getFormString(formData, "questionId"));
      if (!qIdCheck.success) return validationFail(qIdCheck);

      const belongs = listQuestionsForTest(testIdCheck.data).some((q) => q.id === qIdCheck.data);
      if (!belongs) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ question not found in this test",
          code: "QUESTION_NOT_FOUND"
        });
      }

      deleteMcqQuestion(qIdCheck.data);
      syncMcqTestSearchIndex(testIdCheck.data);
      return { ok: true, message: "Question deleted" };
    } catch (err) {
      return handleActionError(err);
    }
  },

  reorderQuestions: async ({ locals, params, request }) => {
    requireEditorial(locals);
    try {
      const testIdCheck = parseWithSchema(uuidSchema, params.id);
      if (!testIdCheck.success) {
        return fail<ActionFailureBody>(404, {
          error: "MCQ test not found",
          code: "MCQ_TEST_NOT_FOUND"
        });
      }

      const formData = await request.formData();
      const rawIds = getFormJson(formData, "questionIds", []);
      if (rawIds === Symbol.for("INVALID_JSON")) {
        return fail<ActionFailureBody>(400, {
          error: "Invalid question order payload",
          code: "INVALID_JSON"
        });
      }

      const parsed = parseWithSchema(mcqReorderSchema, { questionIds: rawIds });
      if (!parsed.success) return validationFail(parsed);

      reorderMcqQuestions(testIdCheck.data, parsed.data.questionIds);
      return { ok: true, message: "Questions reordered" };
    } catch (err) {
      return handleActionError(err);
    }
  }
};
