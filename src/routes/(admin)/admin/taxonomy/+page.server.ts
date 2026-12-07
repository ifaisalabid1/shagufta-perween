import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { parseWithSchema, uuidSchema } from "#lib/schemas/common.ts";
import {
  boardInputSchema,
  chapterInputSchema,
  gradeInputSchema,
  subjectInputSchema
} from "#lib/schemas/taxonomy.ts";
import {
  getFormBool,
  getFormInt,
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody,
  permissionDenied
} from "#lib/server/actions/helpers.ts";
import { requireEditorial, requireEditorialPage, hasPermission } from "#lib/server/auth/guards.ts";
import { isForeignKeyConstraintError } from "#lib/server/repositories/errors.ts";
import {
  createBoard,
  createChapter,
  createGrade,
  createSubject,
  deleteBoard,
  deleteChapter,
  deleteGrade,
  deleteSubject,
  getBoardById,
  getChapterById,
  getGradeById,
  getSubjectById,
  getTaxonomyTree,
  updateBoard,
  updateChapter,
  updateGrade,
  updateSubject
} from "#lib/server/repositories/taxonomy.repo.ts";
import { rebuildSearchIndex, syncSubjectSearchIndex } from "#lib/server/services/search.ts";

function parseEntityId(formData: FormData) {
  const id = getFormString(formData, "id");
  const parsed = parseWithSchema(uuidSchema, id);
  if (!parsed.success) {
    return { ok: false as const, failure: validationFail(parsed) };
  }
  return { ok: true as const, id: parsed.data };
}

function parseSharedFields(formData: FormData) {
  return {
    slug: getFormString(formData, "slug"),
    name: getFormString(formData, "name"),
    description: getFormString(formData, "description"),
    seoTitle: getFormString(formData, "seoTitle"),
    seoDescription: getFormString(formData, "seoDescription"),
    sortOrder: getFormInt(formData, "sortOrder", 0),
    isPublished: getFormBool(formData, "isPublished")
  };
}

function handleTaxonomyError(err: unknown) {
  if (isForeignKeyConstraintError(err)) {
    return fail<ActionFailureBody>(409, {
      error: "Cannot delete this item while linked content or child records exist",
      code: "FOREIGN_KEY_VIOLATION"
    });
  }
  return handleActionError(err);
}

export const load: PageServerLoad = ({ locals }) => {
  requireEditorialPage(locals);
  return {
    tree: getTaxonomyTree(false)
  };
};

export const actions: Actions = {
  createBoard: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(boardInputSchema, {
        ...parseSharedFields(formData),
        shortName: getFormString(formData, "shortName")
      });
      if (!parsed.success) return validationFail(parsed);

      const created = createBoard(parsed.data);
      return { ok: true, message: "Board created", selectedBoardId: created.id };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  updateBoard: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const prev = getBoardById(idCheck.id);
      if (!prev) {
        return fail<ActionFailureBody>(404, { error: "Board not found", code: "BOARD_NOT_FOUND" });
      }

      const parsed = parseWithSchema(boardInputSchema, {
        ...parseSharedFields(formData),
        shortName: getFormString(formData, "shortName")
      });
      if (!parsed.success) return validationFail(parsed);

      const updated = updateBoard(idCheck.id, parsed.data);
      if (prev.slug !== updated.slug || prev.isPublished !== updated.isPublished) {
        rebuildSearchIndex();
      }
      return { ok: true, message: "Board updated", selectedBoardId: updated.id };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  deleteBoard: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { taxonomy: ["delete"] })) {
      return permissionDenied("delete taxonomy records");
    }
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const deleted = deleteBoard(idCheck.id);
      if (!deleted) {
        return fail<ActionFailureBody>(404, { error: "Board not found", code: "BOARD_NOT_FOUND" });
      }
      rebuildSearchIndex();
      return { ok: true, message: "Board deleted" };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  createGrade: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(gradeInputSchema, {
        ...parseSharedFields(formData),
        boardId: getFormString(formData, "boardId"),
        shortName: getFormString(formData, "shortName")
      });
      if (!parsed.success) return validationFail(parsed);

      const created = createGrade(parsed.data);
      return {
        ok: true,
        message: "Class/Grade created",
        selectedBoardId: created.boardId,
        selectedGradeId: created.id
      };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  updateGrade: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const prev = getGradeById(idCheck.id);
      if (!prev) {
        return fail<ActionFailureBody>(404, { error: "Grade not found", code: "GRADE_NOT_FOUND" });
      }

      const parsed = parseWithSchema(gradeInputSchema, {
        ...parseSharedFields(formData),
        boardId: getFormString(formData, "boardId"),
        shortName: getFormString(formData, "shortName")
      });
      if (!parsed.success) return validationFail(parsed);

      const updated = updateGrade(idCheck.id, parsed.data);
      if (
        prev.slug !== updated.slug ||
        prev.isPublished !== updated.isPublished ||
        prev.boardId !== updated.boardId
      ) {
        rebuildSearchIndex();
      }
      return {
        ok: true,
        message: "Class/Grade updated",
        selectedBoardId: updated.boardId,
        selectedGradeId: updated.id
      };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  deleteGrade: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { taxonomy: ["delete"] })) {
      return permissionDenied("delete taxonomy records");
    }
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const deleted = deleteGrade(idCheck.id);
      if (!deleted) {
        return fail<ActionFailureBody>(404, { error: "Grade not found", code: "GRADE_NOT_FOUND" });
      }
      rebuildSearchIndex();
      return { ok: true, message: "Class/Grade deleted" };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  createSubject: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(subjectInputSchema, {
        ...parseSharedFields(formData),
        gradeId: getFormString(formData, "gradeId"),
        code: getFormString(formData, "code")
      });
      if (!parsed.success) return validationFail(parsed);

      const created = createSubject(parsed.data);
      syncSubjectSearchIndex(created.id);
      return {
        ok: true,
        message: "Subject created",
        selectedGradeId: created.gradeId,
        selectedSubjectId: created.id
      };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  updateSubject: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const prev = getSubjectById(idCheck.id);
      if (!prev) {
        return fail<ActionFailureBody>(404, {
          error: "Subject not found",
          code: "SUBJECT_NOT_FOUND"
        });
      }

      const parsed = parseWithSchema(subjectInputSchema, {
        ...parseSharedFields(formData),
        gradeId: getFormString(formData, "gradeId"),
        code: getFormString(formData, "code")
      });
      if (!parsed.success) return validationFail(parsed);

      const updated = updateSubject(idCheck.id, parsed.data);
      if (
        prev.slug !== updated.slug ||
        prev.isPublished !== updated.isPublished ||
        prev.gradeId !== updated.gradeId
      ) {
        rebuildSearchIndex();
      } else {
        syncSubjectSearchIndex(updated.id);
      }
      return {
        ok: true,
        message: "Subject updated",
        selectedGradeId: updated.gradeId,
        selectedSubjectId: updated.id
      };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  deleteSubject: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { taxonomy: ["delete"] })) {
      return permissionDenied("delete taxonomy records");
    }
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const deleted = deleteSubject(idCheck.id);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Subject not found",
          code: "SUBJECT_NOT_FOUND"
        });
      }
      rebuildSearchIndex();
      return { ok: true, message: "Subject deleted" };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  createChapter: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const parsed = parseWithSchema(chapterInputSchema, {
        ...parseSharedFields(formData),
        subjectId: getFormString(formData, "subjectId"),
        chapterNumber: getFormInt(formData, "chapterNumber", 1)
      });
      if (!parsed.success) return validationFail(parsed);

      const created = createChapter(parsed.data);
      syncSubjectSearchIndex(created.subjectId);
      return {
        ok: true,
        message: "Chapter created",
        selectedSubjectId: created.subjectId
      };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  updateChapter: async ({ locals, request }) => {
    requireEditorial(locals);
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const prev = getChapterById(idCheck.id);
      if (!prev) {
        return fail<ActionFailureBody>(404, {
          error: "Chapter not found",
          code: "CHAPTER_NOT_FOUND"
        });
      }

      const parsed = parseWithSchema(chapterInputSchema, {
        ...parseSharedFields(formData),
        subjectId: getFormString(formData, "subjectId"),
        chapterNumber: getFormInt(formData, "chapterNumber", 1)
      });
      if (!parsed.success) return validationFail(parsed);

      const updated = updateChapter(idCheck.id, parsed.data);
      syncSubjectSearchIndex(updated.subjectId);
      if (prev.subjectId !== updated.subjectId) {
        syncSubjectSearchIndex(prev.subjectId);
      }
      return {
        ok: true,
        message: "Chapter updated",
        selectedSubjectId: updated.subjectId
      };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  },

  deleteChapter: async ({ locals, request }) => {
    const { user } = requireEditorial(locals);
    if (!hasPermission(user.role, { taxonomy: ["delete"] })) {
      return permissionDenied("delete taxonomy records");
    }
    try {
      const formData = await request.formData();
      const idCheck = parseEntityId(formData);
      if (!idCheck.ok) return idCheck.failure;

      const prev = getChapterById(idCheck.id);
      if (!prev) {
        return fail<ActionFailureBody>(404, {
          error: "Chapter not found",
          code: "CHAPTER_NOT_FOUND"
        });
      }

      const deleted = deleteChapter(idCheck.id);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Chapter not found",
          code: "CHAPTER_NOT_FOUND"
        });
      }
      syncSubjectSearchIndex(prev.subjectId);
      return { ok: true, message: "Chapter deleted" };
    } catch (err) {
      return handleTaxonomyError(err);
    }
  }
};
