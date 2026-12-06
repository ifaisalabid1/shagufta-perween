import { and, asc, eq } from "drizzle-orm";
import { db } from "#lib/server/db/index.ts";
import { boards, chapters, grades, subjects } from "#lib/server/db/schema/taxonomy.ts";
import type { BoardInput, ChapterInput, GradeInput, SubjectInput } from "#lib/schemas/taxonomy.ts";
import { RepositoryError, runWithConstraintHandling } from "./errors.ts";

export interface TaxonomyScopeIds {
  boardId: string;
  gradeId: string;
  subjectId: string;
  chapterId?: string | null;
}

export function listBoards() {
  return db.select().from(boards).orderBy(asc(boards.sortOrder), asc(boards.name)).all();
}

export function listPublishedBoards() {
  return db
    .select()
    .from(boards)
    .where(eq(boards.isPublished, true))
    .orderBy(asc(boards.sortOrder), asc(boards.name))
    .all();
}

export function getBoardById(id: string) {
  return db.select().from(boards).where(eq(boards.id, id)).get() ?? null;
}

export function getPublishedBoardBySlug(slug: string) {
  return (
    db
      .select()
      .from(boards)
      .where(and(eq(boards.slug, slug), eq(boards.isPublished, true)))
      .get() ?? null
  );
}

export function createBoard(input: BoardInput) {
  return runWithConstraintHandling(() => db.insert(boards).values(input).returning().get(), {
    unique: `A board with slug "${input.slug}" already exists`
  });
}

export function updateBoard(id: string, input: BoardInput) {
  return runWithConstraintHandling(
    () => {
      const updated = db.update(boards).set(input).where(eq(boards.id, id)).returning().get();
      if (!updated) {
        throw new RepositoryError(404, "BOARD_NOT_FOUND", "Board not found");
      }
      return updated;
    },
    { unique: `A board with slug "${input.slug}" already exists` }
  );
}

export function deleteBoard(id: string): boolean {
  return runWithConstraintHandling(
    () => {
      const deleted = db.delete(boards).where(eq(boards.id, id)).returning({ id: boards.id }).get();
      return Boolean(deleted);
    },
    { foreignKey: "Cannot delete board while linked content exists" }
  );
}

export function listGrades(boardId?: string) {
  if (boardId) {
    return db
      .select()
      .from(grades)
      .where(eq(grades.boardId, boardId))
      .orderBy(asc(grades.sortOrder), asc(grades.name))
      .all();
  }
  return db.select().from(grades).orderBy(asc(grades.sortOrder), asc(grades.name)).all();
}

export function listPublishedGradesByBoard(boardId: string) {
  return db
    .select()
    .from(grades)
    .where(and(eq(grades.boardId, boardId), eq(grades.isPublished, true)))
    .orderBy(asc(grades.sortOrder), asc(grades.name))
    .all();
}

export function getGradeById(id: string) {
  return db.select().from(grades).where(eq(grades.id, id)).get() ?? null;
}

export function getPublishedGradeBySlugs(boardSlug: string, gradeSlug: string) {
  const board = getPublishedBoardBySlug(boardSlug);
  if (!board) return null;

  const grade = db
    .select()
    .from(grades)
    .where(
      and(eq(grades.boardId, board.id), eq(grades.slug, gradeSlug), eq(grades.isPublished, true))
    )
    .get();

  if (!grade) return null;
  return { board, grade };
}

export function createGrade(input: GradeInput) {
  if (!getBoardById(input.boardId)) {
    throw new RepositoryError(400, "INVALID_BOARD", "Selected board does not exist");
  }
  return runWithConstraintHandling(() => db.insert(grades).values(input).returning().get(), {
    unique: `A class/grade with slug "${input.slug}" already exists in this board`
  });
}

export function updateGrade(id: string, input: GradeInput) {
  if (!getBoardById(input.boardId)) {
    throw new RepositoryError(400, "INVALID_BOARD", "Selected board does not exist");
  }
  return runWithConstraintHandling(
    () => {
      const updated = db.update(grades).set(input).where(eq(grades.id, id)).returning().get();
      if (!updated) {
        throw new RepositoryError(404, "GRADE_NOT_FOUND", "Grade not found");
      }
      return updated;
    },
    { unique: `A class/grade with slug "${input.slug}" already exists in this board` }
  );
}

export function deleteGrade(id: string): boolean {
  const deleted = db.delete(grades).where(eq(grades.id, id)).returning({ id: grades.id }).get();
  return Boolean(deleted);
}

export function listSubjects(gradeId?: string) {
  if (gradeId) {
    return db
      .select()
      .from(subjects)
      .where(eq(subjects.gradeId, gradeId))
      .orderBy(asc(subjects.sortOrder), asc(subjects.name))
      .all();
  }
  return db.select().from(subjects).orderBy(asc(subjects.sortOrder), asc(subjects.name)).all();
}

export function listPublishedSubjectsByGrade(gradeId: string) {
  return db
    .select()
    .from(subjects)
    .where(and(eq(subjects.gradeId, gradeId), eq(subjects.isPublished, true)))
    .orderBy(asc(subjects.sortOrder), asc(subjects.name))
    .all();
}

export function getSubjectById(id: string) {
  return db.select().from(subjects).where(eq(subjects.id, id)).get() ?? null;
}

export function getPublishedSubjectBySlugs(
  boardSlug: string,
  gradeSlug: string,
  subjectSlug: string
) {
  const parent = getPublishedGradeBySlugs(boardSlug, gradeSlug);
  if (!parent) return null;

  const subject = db
    .select()
    .from(subjects)
    .where(
      and(
        eq(subjects.gradeId, parent.grade.id),
        eq(subjects.slug, subjectSlug),
        eq(subjects.isPublished, true)
      )
    )
    .get();

  if (!subject) return null;
  return { ...parent, subject };
}

export function createSubject(input: SubjectInput) {
  if (!getGradeById(input.gradeId)) {
    throw new RepositoryError(400, "INVALID_GRADE", "Selected grade does not exist");
  }
  return runWithConstraintHandling(() => db.insert(subjects).values(input).returning().get(), {
    unique: `A subject with slug "${input.slug}" already exists in this grade`
  });
}

export function updateSubject(id: string, input: SubjectInput) {
  if (!getGradeById(input.gradeId)) {
    throw new RepositoryError(400, "INVALID_GRADE", "Selected grade does not exist");
  }
  return runWithConstraintHandling(
    () => {
      const updated = db.update(subjects).set(input).where(eq(subjects.id, id)).returning().get();
      if (!updated) {
        throw new RepositoryError(404, "SUBJECT_NOT_FOUND", "Subject not found");
      }
      return updated;
    },
    { unique: `A subject with slug "${input.slug}" already exists in this grade` }
  );
}

export function deleteSubject(id: string): boolean {
  const deleted = db
    .delete(subjects)
    .where(eq(subjects.id, id))
    .returning({ id: subjects.id })
    .get();
  return Boolean(deleted);
}

export function listChapters(subjectId?: string) {
  if (subjectId) {
    return db
      .select()
      .from(chapters)
      .where(eq(chapters.subjectId, subjectId))
      .orderBy(asc(chapters.sortOrder), asc(chapters.chapterNumber), asc(chapters.name))
      .all();
  }
  return db
    .select()
    .from(chapters)
    .orderBy(asc(chapters.sortOrder), asc(chapters.chapterNumber), asc(chapters.name))
    .all();
}

export function listPublishedChaptersBySubject(subjectId: string) {
  return db
    .select()
    .from(chapters)
    .where(and(eq(chapters.subjectId, subjectId), eq(chapters.isPublished, true)))
    .orderBy(asc(chapters.sortOrder), asc(chapters.chapterNumber), asc(chapters.name))
    .all();
}

export function getChapterById(id: string) {
  return db.select().from(chapters).where(eq(chapters.id, id)).get() ?? null;
}

export function getPublishedChapterBySlug(subjectId: string, slug: string) {
  return (
    db
      .select()
      .from(chapters)
      .where(
        and(
          eq(chapters.subjectId, subjectId),
          eq(chapters.slug, slug),
          eq(chapters.isPublished, true)
        )
      )
      .get() ?? null
  );
}

export function createChapter(input: ChapterInput) {
  if (!getSubjectById(input.subjectId)) {
    throw new RepositoryError(400, "INVALID_SUBJECT", "Selected subject does not exist");
  }
  return runWithConstraintHandling(() => db.insert(chapters).values(input).returning().get(), {
    unique: `A chapter with slug "${input.slug}" already exists in this subject`
  });
}

export function updateChapter(id: string, input: ChapterInput) {
  if (!getSubjectById(input.subjectId)) {
    throw new RepositoryError(400, "INVALID_SUBJECT", "Selected subject does not exist");
  }
  return runWithConstraintHandling(
    () => {
      const updated = db.update(chapters).set(input).where(eq(chapters.id, id)).returning().get();
      if (!updated) {
        throw new RepositoryError(404, "CHAPTER_NOT_FOUND", "Chapter not found");
      }
      return updated;
    },
    { unique: `A chapter with slug "${input.slug}" already exists in this subject` }
  );
}

export function deleteChapter(id: string): boolean {
  const deleted = db
    .delete(chapters)
    .where(eq(chapters.id, id))
    .returning({ id: chapters.id })
    .get();
  return Boolean(deleted);
}

export function assertValidTaxonomyScope(scope: TaxonomyScopeIds) {
  const board = getBoardById(scope.boardId);
  if (!board) {
    throw new RepositoryError(400, "INVALID_TAXONOMY", "Selected board does not exist");
  }

  const grade = getGradeById(scope.gradeId);
  if (!grade || grade.boardId !== board.id) {
    throw new RepositoryError(
      400,
      "INVALID_TAXONOMY",
      "Selected grade does not belong to the chosen board"
    );
  }

  const subject = getSubjectById(scope.subjectId);
  if (!subject || subject.gradeId !== grade.id) {
    throw new RepositoryError(
      400,
      "INVALID_TAXONOMY",
      "Selected subject does not belong to the chosen grade"
    );
  }

  let chapter = null;
  if (scope.chapterId) {
    chapter = getChapterById(scope.chapterId);
    if (!chapter || chapter.subjectId !== subject.id) {
      throw new RepositoryError(
        400,
        "INVALID_TAXONOMY",
        "Selected chapter does not belong to the chosen subject"
      );
    }
  }

  return { board, grade, subject, chapter };
}

export function getTaxonomyTree(onlyPublished = false) {
  const allBoards = onlyPublished ? listPublishedBoards() : listBoards();
  const allGrades = onlyPublished
    ? db
        .select()
        .from(grades)
        .where(eq(grades.isPublished, true))
        .orderBy(asc(grades.sortOrder), asc(grades.name))
        .all()
    : listGrades();
  const allSubjects = onlyPublished
    ? db
        .select()
        .from(subjects)
        .where(eq(subjects.isPublished, true))
        .orderBy(asc(subjects.sortOrder), asc(subjects.name))
        .all()
    : listSubjects();
  const allChapters = onlyPublished
    ? db
        .select()
        .from(chapters)
        .where(eq(chapters.isPublished, true))
        .orderBy(asc(chapters.sortOrder), asc(chapters.chapterNumber), asc(chapters.name))
        .all()
    : listChapters();

  const chaptersBySubject = new Map<string, typeof allChapters>();
  for (const ch of allChapters) {
    const arr = chaptersBySubject.get(ch.subjectId) ?? [];
    arr.push(ch);
    chaptersBySubject.set(ch.subjectId, arr);
  }

  const subjectsByGrade = new Map<
    string,
    Array<(typeof allSubjects)[number] & { chapters: typeof allChapters }>
  >();
  for (const sub of allSubjects) {
    const arr = subjectsByGrade.get(sub.gradeId) ?? [];
    arr.push({ ...sub, chapters: chaptersBySubject.get(sub.id) ?? [] });
    subjectsByGrade.set(sub.gradeId, arr);
  }

  const gradesByBoard = new Map<
    string,
    Array<
      (typeof allGrades)[number] & {
        subjects: Array<(typeof allSubjects)[number] & { chapters: typeof allChapters }>;
      }
    >
  >();
  for (const grade of allGrades) {
    const arr = gradesByBoard.get(grade.boardId) ?? [];
    arr.push({ ...grade, subjects: subjectsByGrade.get(grade.id) ?? [] });
    gradesByBoard.set(grade.boardId, arr);
  }

  return allBoards.map((board) => ({
    ...board,
    grades: gradesByBoard.get(board.id) ?? []
  }));
}
