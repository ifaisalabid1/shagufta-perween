import { and, eq } from "drizzle-orm";
import { createSqliteConnection, ensureFtsTable } from "./client.ts";
import { boards, chapters, grades, subjects } from "./schema/index.ts";

const dbPath = process.env.DATABASE_URL ?? "./data/app.db";
const { sqlite, db } = createSqliteConnection(dbPath);
ensureFtsTable(sqlite);

function seedStarterTaxonomy(): void {
  db.insert(boards)
    .values({
      slug: "cbse",
      name: "Central Board of Secondary Education",
      shortName: "CBSE",
      description:
        "Free CBSE NCERT solutions, worksheets, sample papers, revision notes, and MCQ tests for Classes 1 to 12.",
      seoTitle: "CBSE Study Material, NCERT Solutions & Sample Papers (Class 1-12)",
      seoDescription:
        "Download free CBSE NCERT solutions, printable worksheets, previous year papers, and practice MCQs for Classes 1 to 12.",
      sortOrder: 1,
      isPublished: true
    })
    .onConflictDoNothing()
    .run();

  const cbse = db.select().from(boards).where(eq(boards.slug, "cbse")).get();
  if (!cbse) return;

  const gradeRows = Array.from({ length: 12 }, (_, idx) => {
    const num = idx + 1;
    return {
      boardId: cbse.id,
      slug: `class-${num}`,
      name: `Class ${num}`,
      shortName: `Class ${num}`,
      description: `CBSE Class ${num} NCERT solutions, syllabus, worksheets, and sample papers.`,
      seoTitle: `CBSE Class ${num} Study Material, NCERT Solutions & Worksheets`,
      seoDescription: `Free downloadable PDFs, NCERT chapter solutions, and online MCQ tests for CBSE Class ${num}.`,
      sortOrder: num,
      isPublished: true
    };
  });

  db.insert(grades).values(gradeRows).onConflictDoNothing().run();

  const class10 = db
    .select()
    .from(grades)
    .where(and(eq(grades.boardId, cbse.id), eq(grades.slug, "class-10")))
    .get();

  if (class10) {
    const class10Subjects = [
      { slug: "mathematics", name: "Mathematics", code: "041", sortOrder: 1 },
      { slug: "science", name: "Science", code: "086", sortOrder: 2 },
      { slug: "social-science", name: "Social Science", code: "087", sortOrder: 3 },
      { slug: "english", name: "English", code: "184", sortOrder: 4 }
    ].map((s) => ({
      gradeId: class10.id,
      slug: s.slug,
      name: s.name,
      code: s.code,
      description: `CBSE Class 10 ${s.name} NCERT solutions, worksheets, revision notes, and sample papers.`,
      seoTitle: `CBSE Class 10 ${s.name} — NCERT Solutions, Notes & Sample Papers`,
      seoDescription: `Chapter-wise CBSE Class 10 ${s.name} study material, solved papers, and MCQ quizzes.`,
      sortOrder: s.sortOrder,
      isPublished: true
    }));

    db.insert(subjects).values(class10Subjects).onConflictDoNothing().run();

    const math10 = db
      .select()
      .from(subjects)
      .where(and(eq(subjects.gradeId, class10.id), eq(subjects.slug, "mathematics")))
      .get();

    if (math10) {
      db.insert(chapters)
        .values([
          {
            subjectId: math10.id,
            slug: "real-numbers",
            name: "Real Numbers",
            chapterNumber: 1,
            sortOrder: 1,
            isPublished: true
          },
          {
            subjectId: math10.id,
            slug: "polynomials",
            name: "Polynomials",
            chapterNumber: 2,
            sortOrder: 2,
            isPublished: true
          },
          {
            subjectId: math10.id,
            slug: "quadratic-equations",
            name: "Quadratic Equations",
            chapterNumber: 4,
            sortOrder: 3,
            isPublished: true
          }
        ])
        .onConflictDoNothing()
        .run();
    }
  }

  console.log("Starter CBSE taxonomy seeded.");
}

try {
  seedStarterTaxonomy();
} finally {
  sqlite.close();
}
