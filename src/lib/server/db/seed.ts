import { getBaseRichTextExtensions } from "#lib/editor/extensions.ts";
import { createSqliteConnection, ensureFtsTable } from "#lib/server/db/client.ts";
import {
  articles,
  boards,
  chapters,
  grades,
  mcqQuestions,
  mcqTests,
  mediaAssets,
  resources,
  subjects,
  type ArticleType,
  type FaqItem,
  type McqDifficulty,
  type McqOption,
  type ResourceType,
  type TocItem
} from "#lib/server/db/schema/index.ts";
import {
  buildArticlePath,
  buildMcqPath,
  buildResourcePath,
  buildSubjectPath
} from "#lib/utils/slug.ts";
import type { JSONContent } from "@tiptap/core";
import {
  renderToHTMLString,
  serializeAttrsToHTMLString,
  serializeChildrenToHTMLString
} from "@tiptap/static-renderer/pm/html-string";
import type { Database } from "bun:sqlite";
import { and, eq, sql } from "drizzle-orm";
import katex from "katex";

export interface SeedSummary {
  boards: number;
  grades: number;
  subjects: number;
  chapters: number;
  articles: number;
  resources: number;
  mcqTests: number;
  mcqQuestions: number;
  searchEntries: number;
}

interface RenderedRichText {
  json: string;
  html: string;
  plainText: string;
  hasMath: boolean;
  readingTimeMin: number;
  toc: TocItem[];
}

interface SearchEntry {
  entityType: "subject" | "article" | "resource" | "mcq";
  entityId: string;
  urlPath: string;
  boardSlug: string;
  gradeSlug: string;
  subjectSlug: string;
  title: string;
  summary: string;
  keywords: string;
}

function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-") || "section"
  );
}

function extractPlainText(doc: JSONContent): string {
  const parts: string[] = [];

  function walk(node: JSONContent): void {
    if (typeof node.text === "string") {
      parts.push(node.text);
    }
    if (node.type === "inlineMath" || node.type === "blockMath") {
      const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
      if (latex) parts.push(latex);
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
      if (
        node.type === "paragraph" ||
        node.type === "heading" ||
        node.type === "listItem" ||
        node.type === "blockquote"
      ) {
        parts.push(" ");
      }
    }
  }

  walk(doc);
  return parts.join("").replace(/\s+/g, " ").trim();
}

function renderSeedRichText(doc: JSONContent): RenderedRichText {
  const toc: TocItem[] = [];
  const usedIds = new Map<string, number>();
  let hasMath = false;

  const html = renderToHTMLString({
    extensions: getBaseRichTextExtensions(),
    content: doc,
    options: {
      nodeMapping: {
        heading({ node, children }) {
          const rawLevel = typeof node.attrs?.level === "number" ? node.attrs.level : 2;
          const level = Math.min(Math.max(rawLevel, 1), 6);
          const text = node.textContent.trim();
          const htmlAttrs: Record<string, string> = {};

          if (level === 2 || level === 3) {
            const baseId = slugifyHeading(text);
            const count = usedIds.get(baseId) ?? 0;
            usedIds.set(baseId, count + 1);
            const id = count === 0 ? baseId : `${baseId}-${count + 1}`;
            htmlAttrs.id = id;
            if (text) {
              toc.push({ id, text, level });
            }
          }

          return `<h${level}${serializeAttrsToHTMLString(htmlAttrs)}>${serializeChildrenToHTMLString(children)}</h${level}>`;
        },
        inlineMath({ node }) {
          hasMath = true;
          const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
          const rendered = katex.renderToString(latex, {
            throwOnError: false,
            displayMode: false,
            strict: "ignore"
          });
          return `<span class="math-inline">${rendered}</span>`;
        },
        blockMath({ node }) {
          hasMath = true;
          const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
          const rendered = katex.renderToString(latex, {
            throwOnError: false,
            displayMode: true,
            strict: "ignore"
          });
          return `<div class="math-block my-4 overflow-x-auto">${rendered}</div>`;
        },
        table({ children }) {
          return `<div class="my-4 overflow-x-auto"><table>${serializeChildrenToHTMLString(children)}</table></div>`;
        }
      },
      unhandledNode: () => "",
      unhandledMark: ({ children }) => serializeChildrenToHTMLString(children)
    }
  });

  const plainText = extractPlainText(doc);
  const words = plainText ? plainText.split(/\s+/).length : 0;
  const readingTimeMin = Math.max(1, Math.ceil(words / 200));

  return {
    json: JSON.stringify(doc),
    html,
    plainText,
    hasMath,
    readingTimeMin,
    toc
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderOptionText(raw: string): { html: string; hasMath: boolean } {
  const mathRegex = /\$\$([\s\S]+?)\$\$|\$([^\n$]+?)\$/g;
  let lastIndex = 0;
  let html = "";
  let hasMath = false;

  for (const match of raw.matchAll(mathRegex)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      html += escapeHtml(raw.slice(lastIndex, start));
    }
    const displayLatex = match[1];
    const inlineLatex = match[2];
    const latex = (displayLatex ?? inlineLatex ?? "").trim();

    if (latex) {
      hasMath = true;
      html += katex.renderToString(latex, {
        displayMode: Boolean(displayLatex),
        throwOnError: false,
        strict: "ignore"
      });
    } else {
      html += escapeHtml(match[0]);
    }
    lastIndex = start + match[0].length;
  }

  if (lastIndex < raw.length) {
    html += escapeHtml(raw.slice(lastIndex));
  }

  return { html, hasMath };
}

function upsertFtsEntry(sqlite: Database, entry: SearchEntry): void {
  const clean = (input: string) =>
    input
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replace(/\s+/g, " ")
      .trim();

  sqlite
    .query("DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?")
    .run(entry.entityType, entry.entityId);

  sqlite
    .query(
      `INSERT INTO search_index (
            entity_type, entity_id, url_path, board_slug, grade_slug, subject_slug, title, summary, keywords
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.entityType,
      entry.entityId,
      entry.urlPath,
      entry.boardSlug,
      entry.gradeSlug,
      entry.subjectSlug,
      clean(entry.title),
      clean(entry.summary).slice(0, 4000),
      clean(entry.keywords).slice(0, 4000)
    );
}

// Compact Tiptap JSON node helpers
const t = (text: string): JSONContent => ({ type: "text", text });
const bold = (text: string): JSONContent => ({ type: "text", text, marks: [{ type: "bold" }] });
const m = (latex: string): JSONContent => ({ type: "inlineMath", attrs: { latex } });
const mb = (latex: string): JSONContent => ({ type: "blockMath", attrs: { latex } });
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const h2 = (text: string): JSONContent => ({
  type: "heading",
  attrs: { level: 2 },
  content: [t(text)]
});
const h3 = (text: string): JSONContent => ({
  type: "heading",
  attrs: { level: 3 },
  content: [t(text)]
});
const ul = (...items: JSONContent[][]): JSONContent => ({
  type: "bulletList",
  content: items.map((content) => ({ type: "listItem", content: [p(...content)] }))
});
const tableNode = (headers: string[], rows: string[][]): JSONContent => ({
  type: "table",
  content: [
    {
      type: "tableRow",
      content: headers.map((header) => ({
        type: "tableHeader",
        content: [p(bold(header))]
      }))
    },
    ...rows.map((row) => ({
      type: "tableRow",
      content: row.map((cell) => ({
        type: "tableCell",
        content: [p(t(cell))]
      }))
    }))
  ]
});
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });

export function seedDatabase(
  dbPath = process.env.DATABASE_URL?.trim() || "./data/app.db"
): SeedSummary {
  const { sqlite, db } = createSqliteConnection(dbPath);
  ensureFtsTable(sqlite);

  try {
    const now = new Date();

    // 1. Boards
    const boardSeeds = [
      {
        slug: "cbse",
        name: "Central Board of Secondary Education",
        shortName: "CBSE",
        description:
          "Free CBSE NCERT solutions, worksheets, sample papers, revision notes, and MCQ tests for Classes 1 to 12.",
        seoTitle: "CBSE Study Material, NCERT Solutions & Sample Papers (Class 1–12)",
        seoDescription:
          "Download free CBSE NCERT solutions, printable worksheets, previous year papers, and practice MCQs for Classes 1 to 12.",
        sortOrder: 1,
        isPublished: true
      },
      {
        slug: "icse",
        name: "Council for the Indian School Certificate Examinations",
        shortName: "ICSE",
        description:
          "Concise ICSE revision notes, chapter-wise question banks, specimen papers, and concept tests for Classes 9 and 10.",
        seoTitle: "ICSE Study Material, Notes & Specimen Papers (Class 9–10)",
        seoDescription:
          "Free ICSE Class 9 and Class 10 Mathematics, Physics, and Chemistry notes, sample papers, and MCQ tests.",
        sortOrder: 2,
        isPublished: true
      }
    ];

    for (const item of boardSeeds) {
      db.insert(boards).values(item).onConflictDoNothing().run();
    }

    const cbse = db.select().from(boards).where(eq(boards.slug, "cbse")).get()!;
    const icse = db.select().from(boards).where(eq(boards.slug, "icse")).get()!;

    // 2. Grades (CBSE 1–12, ICSE 9–10)
    const cbseGrades = Array.from({ length: 12 }, (_, idx) => {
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

    const icseGrades = [9, 10].map((num) => ({
      boardId: icse.id,
      slug: `class-${num}`,
      name: `Class ${num}`,
      shortName: `Class ${num}`,
      description: `ICSE Class ${num} revision notes, worksheets, and specimen papers.`,
      seoTitle: `ICSE Class ${num} Study Material, Notes & Specimen Papers`,
      seoDescription: `Free ICSE Class ${num} chapter notes, printable worksheets, and MCQ quizzes.`,
      sortOrder: num,
      isPublished: true
    }));

    db.insert(grades)
      .values([...cbseGrades, ...icseGrades])
      .onConflictDoNothing()
      .run();

    const getGrade = (boardId: string, slug: string) =>
      db
        .select()
        .from(grades)
        .where(and(eq(grades.boardId, boardId), eq(grades.slug, slug)))
        .get()!;

    const cbse9 = getGrade(cbse.id, "class-9");
    const cbse10 = getGrade(cbse.id, "class-10");
    const cbse12 = getGrade(cbse.id, "class-12");
    const icse10 = getGrade(icse.id, "class-10");

    // 3. Subjects
    const subjectSeeds = [
      // CBSE Class 9
      { gradeId: cbse9.id, slug: "mathematics", name: "Mathematics", code: "041", sortOrder: 1 },
      { gradeId: cbse9.id, slug: "science", name: "Science", code: "086", sortOrder: 2 },
      // CBSE Class 10
      { gradeId: cbse10.id, slug: "mathematics", name: "Mathematics", code: "041", sortOrder: 1 },
      { gradeId: cbse10.id, slug: "science", name: "Science", code: "086", sortOrder: 2 },
      {
        gradeId: cbse10.id,
        slug: "social-science",
        name: "Social Science",
        code: "087",
        sortOrder: 3
      },
      { gradeId: cbse10.id, slug: "english", name: "English", code: "184", sortOrder: 4 },
      // CBSE Class 12
      { gradeId: cbse12.id, slug: "physics", name: "Physics", code: "042", sortOrder: 1 },
      { gradeId: cbse12.id, slug: "chemistry", name: "Chemistry", code: "043", sortOrder: 2 },
      { gradeId: cbse12.id, slug: "mathematics", name: "Mathematics", code: "041", sortOrder: 3 },
      {
        gradeId: cbse12.id,
        slug: "computer-science",
        name: "Computer Science",
        code: "083",
        sortOrder: 4
      },
      // ICSE Class 10
      {
        gradeId: icse10.id,
        slug: "mathematics",
        name: "Mathematics",
        code: "ICSE-51",
        sortOrder: 1
      },
      { gradeId: icse10.id, slug: "physics", name: "Physics", code: "ICSE-52", sortOrder: 2 },
      { gradeId: icse10.id, slug: "chemistry", name: "Chemistry", code: "ICSE-53", sortOrder: 3 }
    ].map((s) => ({
      ...s,
      description: `Chapter-wise ${s.name} NCERT solutions, revision notes, sample papers, and MCQ quizzes.`,
      seoTitle: `${s.name} Study Material — Solutions, PDFs & MCQ Tests`,
      seoDescription: `Free chapter-wise ${s.name} study guides, printable PDF worksheets, and MCQ quizzes.`,
      isPublished: true
    }));

    db.insert(subjects).values(subjectSeeds).onConflictDoNothing().run();

    const getSubject = (gradeId: string, slug: string) =>
      db
        .select()
        .from(subjects)
        .where(and(eq(subjects.gradeId, gradeId), eq(subjects.slug, slug)))
        .get()!;

    const math10 = getSubject(cbse10.id, "mathematics");
    const sci10 = getSubject(cbse10.id, "science");
    const sst10 = getSubject(cbse10.id, "social-science");
    const eng10 = getSubject(cbse10.id, "english");
    const phys12 = getSubject(cbse12.id, "physics");
    const math12 = getSubject(cbse12.id, "mathematics");
    const math9 = getSubject(cbse9.id, "mathematics");
    const icseMath10 = getSubject(icse10.id, "mathematics");

    // 4. Chapters
    const chapterSeeds = [
      {
        subjectId: math10.id,
        slug: "real-numbers",
        name: "Real Numbers",
        chapterNumber: 1,
        sortOrder: 1
      },
      {
        subjectId: math10.id,
        slug: "polynomials",
        name: "Polynomials",
        chapterNumber: 2,
        sortOrder: 2
      },
      {
        subjectId: math10.id,
        slug: "quadratic-equations",
        name: "Quadratic Equations",
        chapterNumber: 4,
        sortOrder: 3
      },
      {
        subjectId: math10.id,
        slug: "trigonometry",
        name: "Introduction to Trigonometry",
        chapterNumber: 8,
        sortOrder: 4
      },
      {
        subjectId: sci10.id,
        slug: "chemical-reactions",
        name: "Chemical Reactions and Equations",
        chapterNumber: 1,
        sortOrder: 1
      },
      {
        subjectId: sci10.id,
        slug: "light-reflection-refraction",
        name: "Light — Reflection and Refraction",
        chapterNumber: 10,
        sortOrder: 2
      },
      {
        subjectId: sci10.id,
        slug: "electricity",
        name: "Electricity",
        chapterNumber: 12,
        sortOrder: 3
      },
      {
        subjectId: sst10.id,
        slug: "nationalism-in-india",
        name: "Nationalism in India",
        chapterNumber: 2,
        sortOrder: 1
      },
      {
        subjectId: eng10.id,
        slug: "a-letter-to-god",
        name: "A Letter to God",
        chapterNumber: 1,
        sortOrder: 1
      },
      {
        subjectId: phys12.id,
        slug: "electric-charges-and-fields",
        name: "Electric Charges and Fields",
        chapterNumber: 1,
        sortOrder: 1
      },
      {
        subjectId: math12.id,
        slug: "relations-and-functions",
        name: "Relations and Functions",
        chapterNumber: 1,
        sortOrder: 1
      },
      {
        subjectId: math9.id,
        slug: "number-systems",
        name: "Number Systems",
        chapterNumber: 1,
        sortOrder: 1
      },
      {
        subjectId: icseMath10.id,
        slug: "gst-and-banking",
        name: "Goods and Services Tax (GST) & Banking",
        chapterNumber: 1,
        sortOrder: 1
      }
    ].map((c) => ({
      ...c,
      description: "",
      seoTitle: "",
      seoDescription: "",
      isPublished: true
    }));

    db.insert(chapters).values(chapterSeeds).onConflictDoNothing().run();

    const getChapter = (subjectId: string, slug: string) =>
      db
        .select()
        .from(chapters)
        .where(and(eq(chapters.subjectId, subjectId), eq(chapters.slug, slug)))
        .get()!;

    const chRealNumbers = getChapter(math10.id, "real-numbers");
    const chQuadratic = getChapter(math10.id, "quadratic-equations");
    const chLight = getChapter(sci10.id, "light-reflection-refraction");
    const chElectricity = getChapter(sci10.id, "electricity");
    const chNationalism = getChapter(sst10.id, "nationalism-in-india");
    const chElectrostatics = getChapter(phys12.id, "electric-charges-and-fields");

    // 5. Published Articles
    const articleSeeds: Array<{
      boardId: string;
      gradeId: string;
      subjectId: string;
      chapterId: string | null;
      articleType: ArticleType;
      slug: string;
      title: string;
      summary: string;
      bodyDoc: JSONContent;
      faqJson: FaqItem[];
      viewCount: number;
    }> = [
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: math10.id,
        chapterId: chRealNumbers.id,
        articleType: "ncert-solutions",
        slug: "real-numbers-exercise-1-1-solutions",
        title: "NCERT Solutions Class 10 Maths Chapter 1 Real Numbers (Exercise 1.1)",
        summary:
          "Step-by-step solved prime factorisation, HCF, and LCM problems using the Fundamental Theorem of Arithmetic for CBSE Class 10.",
        bodyDoc: doc(
          h2("Fundamental Theorem of Arithmetic"),
          p(
            t(
              "Every composite integer can be expressed (factorised) as a product of primes, and this factorisation is unique apart from the order in which the prime factors appear."
            )
          ),
          mb("\\text{HCF}(a, b) \\times \\text{LCM}(a, b) = a \\times b"),
          h2("Question 1: Express Prime Factors of 140 and 156"),
          h3("Part (i) Factor Tree for 140"),
          p(t("Divide step by step by the smallest prime divisor:")),
          mb("140 = 2 \\times 2 \\times 5 \\times 7 = 2^2 \\times 5 \\times 7"),
          h3("Part (ii) Factor Tree for 156"),
          mb("156 = 2^2 \\times 3 \\times 13"),
          h2("Question 2: Verify HCF × LCM = Product for 26 and 91"),
          p(
            t("Factorising both numbers: "),
            m("26 = 2 \\times 13"),
            t(" and "),
            m("91 = 7 \\times 13"),
            t(".")
          ),
          ul(
            [bold("HCF(26, 91): "), t("Smallest power of common prime = "), m("13")],
            [
              bold("LCM(26, 91): "),
              t("Greatest powers of each prime = "),
              m("2 \\times 7 \\times 13 = 182")
            ],
            [
              bold("Verification: "),
              m("13 \\times 182 = 2366"),
              t(" and "),
              m("26 \\times 91 = 2366"),
              t(" (verified).")
            ]
          )
        ),
        faqJson: [
          {
            question: "Does HCF × LCM = Product of numbers hold for three integers?",
            answer:
              "No. The identity HCF(a, b) × LCM(a, b) = a × b holds strictly for two positive integers, not three."
          },
          {
            question: "What is the HCF of two co-prime numbers?",
            answer:
              "Two co-prime numbers share no prime factor other than 1, so their HCF is always 1."
          },
          {
            question: "Is 1 considered a prime number?",
            answer:
              "No, 1 is neither prime nor composite. The smallest prime number is 2 (the only even prime)."
          }
        ],
        viewCount: 1420
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: math10.id,
        chapterId: chQuadratic.id,
        articleType: "revision-notes",
        slug: "quadratic-equations-revision-notes",
        title: "Quadratic Equations Class 10 Revision Notes & Formula Sheet",
        summary:
          "Quick board-exam summary covering standard form, quadratic formula, discriminant nature of roots, and word problem strategies.",
        bodyDoc: doc(
          h2("Standard Form of a Quadratic Equation"),
          p(
            t("Any equation in variable "),
            m("x"),
            t(" of the form below where "),
            m("a, b, c \\in \\mathbb{R}"),
            t(" and "),
            m("a \\neq 0"),
            t(" is called a quadratic equation:")
          ),
          mb("ax^2 + bx + c = 0"),
          h2("Quadratic Formula & Discriminant"),
          p(
            t("The roots of "),
            m("ax^2 + bx + c = 0"),
            t(" are given by Sridharacharya's formula:")
          ),
          mb("x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}"),
          h3("Nature of Roots via Discriminant (D = b² − 4ac)"),
          ul(
            [bold("Two distinct real roots: "), m("D > 0")],
            [
              bold("Two equal real roots: "),
              m("D = 0"),
              t(" where each root equals "),
              m("-\\frac{b}{2a}")
            ],
            [bold("No real roots: "), m("D < 0")]
          )
        ),
        faqJson: [
          {
            question: "Can coefficient 'a' ever be zero in a quadratic equation?",
            answer:
              "No. If a = 0, the x^2 term vanishes and the equation reduces to a linear equation bx + c = 0."
          },
          {
            question: "Which method should I use in board exams if roots are hard to split?",
            answer:
              "Whenever middle-term splitting is not obvious, use the quadratic formula directly to avoid calculation mistakes."
          }
        ],
        viewCount: 980
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: math10.id,
        chapterId: null,
        articleType: "syllabus",
        slug: "cbse-class-10-maths-syllabus-2025-26",
        title: "CBSE Class 10 Mathematics Syllabus & Unit-Wise Marks Weightage (2025–26)",
        summary:
          "Complete CBSE Class 10 Maths (Code 041) unit-wise marks distribution for the 80-mark theory paper and 20-mark internal assessment.",
        bodyDoc: doc(
          h2("Annual Examination Structure (80 + 20 Marks)"),
          p(
            t(
              "The CBSE Class 10 Mathematics theory examination carries 80 marks for 3 hours, complemented by 20 marks of internal school assessment covering periodic tests, portfolio, and lab activities."
            )
          ),
          tableNode(
            ["Unit No.", "Unit Name", "Marks"],
            [
              ["I", "Number Systems (Real Numbers)", "06"],
              ["II", "Algebra (Polynomials, Linear Eqns, Quadratic, AP)", "20"],
              ["III", "Coordinate Geometry", "06"],
              ["IV", "Geometry (Triangles & Circles)", "15"],
              ["V", "Trigonometry & Applications", "12"],
              ["VI", "Mensuration (Areas Related to Circles, Surface Areas)", "10"],
              ["VII", "Statistics and Probability", "11"]
            ]
          ),
          h2("Internal Assessment Breakdown (20 Marks)"),
          ul(
            [bold("Pen Paper Test & Multiple Assessment: "), t("10 Marks")],
            [bold("Portfolio: "), t("5 Marks")],
            [bold("Lab Practical Activities: "), t("5 Marks")]
          )
        ),
        faqJson: [
          {
            question: "Is the unit-wise weightage same for Maths Basic and Maths Standard?",
            answer:
              "Yes, both Basic (241) and Standard (041) follow the same 80-mark syllabus and unit weightage; only question difficulty and application depth differ."
          },
          {
            question: "What is the minimum passing percentage in Class 10 CBSE Maths?",
            answer:
              "Students must score at least 33% overall combining theory and internal assessment to pass."
          }
        ],
        viewCount: 1850
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: sci10.id,
        chapterId: chLight.id,
        articleType: "revision-notes",
        slug: "light-reflection-refraction-notes",
        title: "Class 10 Science Chapter 10: Light — Reflection & Refraction Notes",
        summary:
          "Mirror formula, lens formula, magnification, Snell's law, power of lens in dioptres, and New Cartesian sign conventions.",
        bodyDoc: doc(
          h2("Mirror Formula and Magnification"),
          p(
            t(
              "For spherical mirrors (concave and convex), object distance u, image distance v, and focal length f are related as:"
            )
          ),
          mb("\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}"),
          p(t("Linear magnification "), m("m"), t(" produced by a spherical mirror:")),
          mb("m = \\frac{h'}{h} = -\\frac{v}{u}"),
          h2("Refraction, Snell's Law & Lens Formula"),
          p(t("Snell's law connects angle of incidence i and angle of refraction r:")),
          mb("\\frac{\\sin i}{\\sin r} = n_{21} = \\frac{v_1}{v_2}"),
          h3("Thin Lens Formula & Power"),
          mb(
            "\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}, \\qquad P = \\frac{1}{f\\text{ (in metres)}}"
          )
        ),
        faqJson: [
          {
            question: "When is the focal length positive or negative in sign convention?",
            answer:
              "A convex (converging) lens and convex mirror have positive focal length (+f), whereas a concave mirror and concave lens have negative focal length (-f)."
          },
          {
            question: "What is the SI unit of power of a lens?",
            answer: "The SI unit of power of a lens is the dioptre (D), where 1 D = 1 m^-1."
          }
        ],
        viewCount: 1190
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: sci10.id,
        chapterId: chElectricity.id,
        articleType: "ncert-solutions",
        slug: "electricity-ncert-numericals-solutions",
        title: "NCERT Solutions Class 10 Science Chapter 12 Electricity Numericals",
        summary:
          "Solved board numericals on electric current, Ohm's law, series & parallel combinations, resistivity, and Joule's law of heating.",
        bodyDoc: doc(
          h2("Key Electricity Equations"),
          ul(
            [bold("Electric Current: "), m("I = \\frac{Q}{t}")],
            [bold("Ohm's Law: "), m("V = I R")],
            [bold("Series Resistance: "), m("R_s = R_1 + R_2 + R_3")],
            [bold("Parallel Resistance: "), m("\\frac{1}{R_p} = \\frac{1}{R_1} + \\frac{1}{R_2}")],
            [
              bold("Electrical Power & Heating: "),
              m("P = VI = I^2R = \\frac{V^2}{R}"),
              t(" and "),
              m("H = I^2Rt")
            ]
          ),
          h2("Solved Numerical: Equivalent Parallel Resistance"),
          p(
            t("Calculate the total resistance when "),
            m("R_1 = 6\\,\\Omega"),
            t(" and "),
            m("R_2 = 3\\,\\Omega"),
            t(" are connected in parallel across a "),
            m("12\\,\\text{V}"),
            t(" battery.")
          ),
          mb(
            "\\frac{1}{R_p} = \\frac{1}{6} + \\frac{1}{3} = \\frac{3}{6} = \\frac{1}{2} \\implies R_p = 2\\,\\Omega"
          ),
          p(
            t("Total current drawn from the battery: "),
            m("I = \\frac{12}{2} = 6\\,\\text{A}"),
            t(".")
          )
        ),
        faqJson: [
          {
            question: "Why are household appliances connected in parallel instead of series?",
            answer:
              "In parallel, every appliance receives the full mains voltage (220 V), operates independently with its own switch, and has lower equivalent circuit resistance."
          },
          {
            question:
              "What happens to resistivity if a copper wire is stretched to double its length?",
            answer:
              "Resistivity depends solely on material and temperature—so resistivity stays unchanged while total resistance increases four times."
          }
        ],
        viewCount: 890
      },
      {
        boardId: cbse.id,
        gradeId: cbse12.id,
        subjectId: phys12.id,
        chapterId: chElectrostatics.id,
        articleType: "revision-notes",
        slug: "electric-charges-and-fields-notes",
        title: "Class 12 Physics Chapter 1: Electric Charges and Fields Quick Notes",
        summary:
          "Coulomb's law in vector form, electric dipole axial & equatorial fields, electric flux, and Gauss's law applications.",
        bodyDoc: doc(
          h2("Coulomb's Law & Permittivity"),
          mb("F = \\frac{1}{4\\pi\\varepsilon_0} \\frac{|q_1 q_2|}{r^2}"),
          p(
            t("Here "),
            m(
              "\\frac{1}{4\\pi\\varepsilon_0} \\approx 9 \\times 10^9\\,\\text{N}\\cdot\\text{m}^2\\,\\text{C}^{-2}"
            ),
            t(".")
          ),
          h2("Electric Field Due to a Dipole"),
          ul(
            [
              bold("Axial line (r ≫ a): "),
              m("E_{\\text{axial}} = \\frac{2p}{4\\pi\\varepsilon_0 r^3}")
            ],
            [
              bold("Equatorial line (r ≫ a): "),
              m("E_{\\text{eq}} = \\frac{p}{4\\pi\\varepsilon_0 r^3}")
            ]
          ),
          h2("Gauss's Law in Electrostatics"),
          mb(
            "\\Phi_E = \\oint \\vec{E} \\cdot d\\vec{S} = \\frac{q_{\\text{enclosed}}}{\\varepsilon_0}"
          )
        ),
        faqJson: [
          {
            question: "Does electric flux through a Gaussian surface depend on its shape?",
            answer:
              "No. By Gauss's law, total outward flux depends only on the net charge enclosed inside the closed surface and permittivity of the medium."
          },
          {
            question: "What is the angle between axial and equatorial dipole fields?",
            answer:
              "Axial field points parallel to the dipole moment vector p, while equatorial field points antiparallel (180 degrees) to p."
          }
        ],
        viewCount: 740
      }
    ];

    for (const seed of articleSeeds) {
      const rendered = renderSeedRichText(seed.bodyDoc);
      db.insert(articles)
        .values({
          boardId: seed.boardId,
          gradeId: seed.gradeId,
          subjectId: seed.subjectId,
          chapterId: seed.chapterId,
          articleType: seed.articleType,
          slug: seed.slug,
          title: seed.title,
          summary: seed.summary,
          bodyJson: rendered.json,
          bodyHtml: rendered.html,
          hasMath: rendered.hasMath,
          readingTimeMin: rendered.readingTimeMin,
          tocJson: rendered.toc,
          faqJson: seed.faqJson,
          coverImageKey: null,
          seoTitle: "",
          seoDescription: "",
          status: "published",
          publishedAt: now,
          authorId: null,
          viewCount: seed.viewCount
        })
        .onConflictDoNothing()
        .run();
    }

    // 6. Media Assets + Published PDF Resources
    const mediaSeeds = [
      {
        objectKey: "demo/pdfs/cbse-class-10-maths-sample-paper-2025-26.pdf",
        fileName: "cbse-class-10-maths-standard-sample-paper-2025-26.pdf",
        sizeBytes: 1_840_000,
        pageCount: 14
      },
      {
        objectKey: "demo/pdfs/cbse-class-10-maths-sample-paper-2025-26-solutions.pdf",
        fileName: "cbse-class-10-maths-standard-marking-scheme-2025-26.pdf",
        sizeBytes: 1_260_000,
        pageCount: 18
      },
      {
        objectKey: "demo/pdfs/cbse-class-10-quadratic-worksheet-2025-26.pdf",
        fileName: "cbse-class-10-quadratic-equations-worksheet.pdf",
        sizeBytes: 640_000,
        pageCount: 6
      },
      {
        objectKey: "demo/pdfs/cbse-class-10-quadratic-worksheet-solutions.pdf",
        fileName: "cbse-class-10-quadratic-equations-answer-key.pdf",
        sizeBytes: 490_000,
        pageCount: 8
      },
      {
        objectKey: "demo/pdfs/cbse-class-10-science-pyq-2025.pdf",
        fileName: "cbse-class-10-science-board-paper-2025.pdf",
        sizeBytes: 2_150_000,
        pageCount: 16
      },
      {
        objectKey: "demo/pdfs/cbse-class-10-science-pyq-2025-solutions.pdf",
        fileName: "cbse-class-10-science-board-paper-2025-solutions.pdf",
        sizeBytes: 1_510_000,
        pageCount: 19
      },
      {
        objectKey: "demo/pdfs/cbse-class-10-sst-map-work-booklet.pdf",
        fileName: "cbse-class-10-social-science-map-work-booklet.pdf",
        sizeBytes: 3_120_000,
        pageCount: 24
      },
      {
        objectKey: "demo/pdfs/cbse-class-12-physics-sample-paper-2025-26.pdf",
        fileName: "cbse-class-12-physics-sample-paper-2025-26.pdf",
        sizeBytes: 1_720_000,
        pageCount: 15
      },
      {
        objectKey: "demo/pdfs/cbse-class-12-physics-sample-paper-2025-26-solutions.pdf",
        fileName: "cbse-class-12-physics-marking-scheme-2025-26.pdf",
        sizeBytes: 1_390_000,
        pageCount: 17
      }
    ];

    for (const asset of mediaSeeds) {
      db.insert(mediaAssets)
        .values({
          bucket: "private",
          objectKey: asset.objectKey,
          fileName: asset.fileName,
          mimeType: "application/pdf",
          sizeBytes: asset.sizeBytes,
          pageCount: asset.pageCount,
          width: null,
          height: null,
          altText: asset.fileName,
          checksumSha256: "",
          uploadedBy: null
        })
        .onConflictDoNothing()
        .run();
    }

    const getAssetId = (objectKey: string) =>
      db
        .select({ id: mediaAssets.id })
        .from(mediaAssets)
        .where(eq(mediaAssets.objectKey, objectKey))
        .get()!.id;

    const resourceSeeds: Array<{
      boardId: string;
      gradeId: string;
      subjectId: string;
      chapterId: string | null;
      resourceType: ResourceType;
      slug: string;
      title: string;
      description: string;
      academicYear: string | null;
      hasSolutions: boolean;
      bodyDoc: JSONContent;
      pdfAssetKey: string;
      solutionAssetKey: string | null;
      downloadCount: number;
    }> = [
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: math10.id,
        chapterId: null,
        resourceType: "sample-papers",
        slug: "cbse-class-10-maths-standard-sample-paper-2025-26",
        title: "CBSE Class 10 Maths Standard Sample Paper 2025–26 with Marking Scheme",
        description:
          "Official 80-mark 5-section CBSE Class 10 Mathematics Standard sample paper including competency-based MCQs, assertion-reason, and case study questions.",
        academicYear: "2025-26",
        hasSolutions: true,
        bodyDoc: doc(
          h2("Question Paper Section Pattern"),
          ul(
            [bold("Section A: "), t("18 MCQs + 2 Assertion-Reason questions (1 mark each)")],
            [bold("Section B: "), t("5 Very Short Answer questions (2 marks each)")],
            [bold("Section C: "), t("6 Short Answer questions (3 marks each)")],
            [bold("Section D: "), t("4 Long Answer questions (5 marks each)")],
            [bold("Section E: "), t("3 Case-Study integrated units (4 marks each)")]
          )
        ),
        pdfAssetKey: "demo/pdfs/cbse-class-10-maths-sample-paper-2025-26.pdf",
        solutionAssetKey: "demo/pdfs/cbse-class-10-maths-sample-paper-2025-26-solutions.pdf",
        downloadCount: 2340
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: math10.id,
        chapterId: chQuadratic.id,
        resourceType: "worksheets",
        slug: "quadratic-equations-practice-worksheet",
        title: "Class 10 Maths Quadratic Equations Printable Worksheet & Answer Key",
        description:
          "25 graded practice problems covering factorisation, discriminant roots, and speed/stream word problems.",
        academicYear: "2025-26",
        hasSolutions: true,
        bodyDoc: doc(
          h2("Included Topics"),
          p(
            t("Covers quadratic roots using "),
            m("D = b^2 - 4ac"),
            t(", condition for equal roots "),
            m("b^2 = 4ac"),
            t(", and board-style word numericals.")
          )
        ),
        pdfAssetKey: "demo/pdfs/cbse-class-10-quadratic-worksheet-2025-26.pdf",
        solutionAssetKey: "demo/pdfs/cbse-class-10-quadratic-worksheet-solutions.pdf",
        downloadCount: 1120
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: sci10.id,
        chapterId: null,
        resourceType: "previous-year-papers",
        slug: "cbse-class-10-science-board-paper-2025",
        title: "CBSE Class 10 Science Previous Year Question Paper 2025 (Solved PDF)",
        description:
          "Complete 2025 CBSE Class 10 Science board exam question paper (Set 1) paired with official step-wise marking scheme.",
        academicYear: "2025",
        hasSolutions: true,
        bodyDoc: doc(
          h2("Paper Highlights"),
          p(
            t(
              "Includes balanced Physics, Chemistry, and Biology case-based questions alongside full numerical steps for Electricity and Light."
            )
          )
        ),
        pdfAssetKey: "demo/pdfs/cbse-class-10-science-pyq-2025.pdf",
        solutionAssetKey: "demo/pdfs/cbse-class-10-science-pyq-2025-solutions.pdf",
        downloadCount: 1765
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: sst10.id,
        chapterId: chNationalism.id,
        resourceType: "books",
        slug: "cbse-class-10-social-science-map-work-booklet",
        title: "Class 10 Social Science History & Geography Map Work Booklet PDF",
        description:
          "Consolidated CBSE map pointing list covering Indian National Congress sessions, Satyagraha centres, dams, minerals, and ports.",
        academicYear: "2025-26",
        hasSolutions: false,
        bodyDoc: doc(
          h2("Map Items Covered"),
          ul(
            [
              bold("History: "),
              t("Calcutta, Nagpur, Madras Congress sessions & Champaran, Kheda, Dandi")
            ],
            [
              bold("Geography: "),
              t("Major soil types, river valley projects, power plants, and sea ports")
            ]
          )
        ),
        pdfAssetKey: "demo/pdfs/cbse-class-10-sst-map-work-booklet.pdf",
        solutionAssetKey: null,
        downloadCount: 685
      },
      {
        boardId: cbse.id,
        gradeId: cbse12.id,
        subjectId: phys12.id,
        chapterId: chElectrostatics.id,
        resourceType: "sample-papers",
        slug: "cbse-class-12-physics-sample-paper-2025-26",
        title: "CBSE Class 12 Physics Sample Paper 2025–26 with Marking Scheme",
        description:
          "33-question Class 12 Physics (Code 042) board pattern sample paper with step-marking guidelines.",
        academicYear: "2025-26",
        hasSolutions: true,
        bodyDoc: doc(
          h2("Marking Distribution"),
          p(
            t(
              "70-mark theory paper featuring numericals on Electrostatics, Current Electricity, Optics, and Semiconductor Electronics."
            )
          )
        ),
        pdfAssetKey: "demo/pdfs/cbse-class-12-physics-sample-paper-2025-26.pdf",
        solutionAssetKey: "demo/pdfs/cbse-class-12-physics-sample-paper-2025-26-solutions.pdf",
        downloadCount: 920
      }
    ];

    for (const seed of resourceSeeds) {
      const rendered = renderSeedRichText(seed.bodyDoc);
      db.insert(resources)
        .values({
          boardId: seed.boardId,
          gradeId: seed.gradeId,
          subjectId: seed.subjectId,
          chapterId: seed.chapterId,
          resourceType: seed.resourceType,
          slug: seed.slug,
          title: seed.title,
          description: seed.description,
          academicYear: seed.academicYear,
          hasSolutions: seed.hasSolutions,
          bodyJson: rendered.json,
          bodyHtml: rendered.html,
          hasMath: rendered.hasMath,
          pdfAssetId: getAssetId(seed.pdfAssetKey),
          solutionAssetId: seed.solutionAssetKey ? getAssetId(seed.solutionAssetKey) : null,
          previewImageKey: null,
          seoTitle: "",
          seoDescription: "",
          status: "published",
          publishedAt: now,
          authorId: null,
          downloadCount: seed.downloadCount
        })
        .onConflictDoNothing()
        .run();
    }

    // 7. Published MCQ Tests + Questions
    interface QuestionSeed {
      questionDoc: JSONContent;
      options: Array<{ label: string; text: string; isCorrect: boolean }>;
      explanationDoc: JSONContent;
      marks: number;
    }

    const mcqSeeds: Array<{
      boardId: string;
      gradeId: string;
      subjectId: string;
      chapterId: string | null;
      slug: string;
      title: string;
      description: string;
      difficulty: McqDifficulty;
      timeLimitMinutes: number | null;
      passPercentage: number;
      attemptCount: number;
      questions: QuestionSeed[];
    }> = [
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: math10.id,
        chapterId: chRealNumbers.id,
        slug: "real-numbers-prime-factorisation-quiz",
        title: "Real Numbers & Fundamental Theorem of Arithmetic MCQ Quiz",
        description: "Test HCF/LCM concepts, irrational number proofs, and prime factor trees.",
        difficulty: "easy",
        timeLimitMinutes: 10,
        passPercentage: 50,
        attemptCount: 412,
        questions: [
          {
            questionDoc: doc(
              p(
                t("If two positive integers "),
                m("a = p^3 q^2"),
                t(" and "),
                m("b = p q^3"),
                t(" (where "),
                m("p, q"),
                t(" are primes), what is "),
                m("\\text{HCF}(a, b)"),
                t("?")
              )
            ),
            options: [
              { label: "A", text: "$p q^2$", isCorrect: true },
              { label: "B", text: "$p^3 q^3$", isCorrect: false },
              { label: "C", text: "$p^2 q^2$", isCorrect: false },
              { label: "D", text: "$p q$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t("HCF takes the smallest exponent of each common prime factor: "),
                m("p^1 q^2"),
                t(".")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(t("The product of a non-zero rational number and an irrational number is:"))
            ),
            options: [
              { label: "A", text: "Always irrational", isCorrect: true },
              { label: "B", text: "Always rational", isCorrect: false },
              { label: "C", text: "Always an integer", isCorrect: false },
              { label: "D", text: "Zero", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t(
                  "Multiplying any non-zero rational number by an irrational number always yields an irrational result."
                )
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("Given "),
                m("\\text{HCF}(306, 657) = 9"),
                t(", what is "),
                m("\\text{LCM}(306, 657)"),
                t("?")
              )
            ),
            options: [
              { label: "A", text: "22338", isCorrect: true },
              { label: "B", text: "22383", isCorrect: false },
              { label: "C", text: "21338", isCorrect: false },
              { label: "D", text: "19836", isCorrect: false }
            ],
            explanationDoc: doc(
              p(m("\\text{LCM} = \\frac{306 \\times 657}{9} = 34 \\times 657 = 22338"), t("."))
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("What is the HCF of the smallest prime number and the smallest composite number?")
              )
            ),
            options: [
              { label: "A", text: "1", isCorrect: false },
              { label: "B", text: "2", isCorrect: true },
              { label: "C", text: "4", isCorrect: false },
              { label: "D", text: "6", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t("Smallest prime = 2, smallest composite = 4, and "),
                m("\\text{HCF}(2, 4) = 2"),
                t(".")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("For any natural number "),
                m("n"),
                t(", "),
                m("6^n"),
                t(" can end with the digit 0 when:")
              )
            ),
            options: [
              { label: "A", text: "$n = 5$", isCorrect: false },
              { label: "B", text: "$n$ is even", isCorrect: false },
              { label: "C", text: "$n$ is odd", isCorrect: false },
              { label: "D", text: "Never for any natural number $n$", isCorrect: true }
            ],
            explanationDoc: doc(
              p(
                t("Prime factorisation of "),
                m("6^n = 2^n \\times 3^n"),
                t(" lacks factor 5, so it never ends in 0.")
              )
            ),
            marks: 1
          }
        ]
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: math10.id,
        chapterId: chQuadratic.id,
        slug: "quadratic-equations-mastery-test",
        title: "Quadratic Equations & Discriminant Mastery Test",
        description: "Check root conditions, equal-root values of k, and quadratic formula speed.",
        difficulty: "medium",
        timeLimitMinutes: 15,
        passPercentage: 60,
        attemptCount: 318,
        questions: [
          {
            questionDoc: doc(p(t("The discriminant of "), m("2x^2 - 4x + 3 = 0"), t(" is:"))),
            options: [
              { label: "A", text: "$8$", isCorrect: false },
              { label: "B", text: "$-8$", isCorrect: true },
              { label: "C", text: "$16$", isCorrect: false },
              { label: "D", text: "$0$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                m("D = b^2 - 4ac = (-4)^2 - 4(2)(3) = 16 - 24 = -8"),
                t(", so the equation has no real roots.")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("If "),
                m("2x^2 + kx + 3 = 0"),
                t(" has two equal real roots, then "),
                m("k"),
                t(" equals:")
              )
            ),
            options: [
              { label: "A", text: "$\\pm 2\\sqrt{6}$", isCorrect: true },
              { label: "B", text: "$\\pm 6$", isCorrect: false },
              { label: "C", text: "$\\pm 2\\sqrt{3}$", isCorrect: false },
              { label: "D", text: "$24$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                m(
                  "D = 0 \\implies k^2 - 4(2)(3) = 0 \\implies k^2 = 24 \\implies k = \\pm 2\\sqrt{6}"
                ),
                t(".")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(t("Which of the following equations has "), m("2"), t(" as a root?"))
            ),
            options: [
              { label: "A", text: "$x^2 - 4x + 5 = 0$", isCorrect: false },
              { label: "B", text: "$x^2 + 3x - 12 = 0$", isCorrect: false },
              { label: "C", text: "$2x^2 - 7x + 6 = 0$", isCorrect: true },
              { label: "D", text: "$3x^2 - 6x - 2 = 0$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t("Substituting "),
                m("x = 2"),
                t(": "),
                m("2(4) - 7(2) + 6 = 8 - 14 + 6 = 0"),
                t(".")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(p(t("Sum of the roots of "), m("3x^2 - 12x + 5 = 0"), t(" is:"))),
            options: [
              { label: "A", text: "$-4$", isCorrect: false },
              { label: "B", text: "$4$", isCorrect: true },
              { label: "C", text: "$5/3$", isCorrect: false },
              { label: "D", text: "$12$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(m("\\alpha + \\beta = -\\frac{b}{a} = -\\frac{-12}{3} = 4"), t("."))
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("If one root of "),
                m("x^2 - 3x + k = 0"),
                t(" is "),
                m("5"),
                t(", then "),
                m("k"),
                t(" equals:")
              )
            ),
            options: [
              { label: "A", text: "$10$", isCorrect: false },
              { label: "B", text: "$-10$", isCorrect: true },
              { label: "C", text: "$15$", isCorrect: false },
              { label: "D", text: "$-2$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(t("Setting "), m("x = 5"), t(": "), m("25 - 15 + k = 0 \\implies k = -10"), t("."))
            ),
            marks: 1
          }
        ]
      },
      {
        boardId: cbse.id,
        gradeId: cbse10.id,
        subjectId: sci10.id,
        chapterId: chElectricity.id,
        slug: "light-and-electricity-rapid-quiz",
        title: "Class 10 Science: Light & Electricity Rapid Practice Quiz",
        description:
          "Mixed Physics MCQs on lens power, Ohm's law, electric power, and spherical mirrors.",
        difficulty: "medium",
        timeLimitMinutes: 12,
        passPercentage: 50,
        attemptCount: 276,
        questions: [
          {
            questionDoc: doc(
              p(
                t("What is the focal length of a convex lens of power "),
                m("+2.5\\,\\text{D}"),
                t("?")
              )
            ),
            options: [
              { label: "A", text: "$+40\\,\\text{cm}$", isCorrect: true },
              { label: "B", text: "$-40\\,\\text{cm}$", isCorrect: false },
              { label: "C", text: "$+25\\,\\text{cm}$", isCorrect: false },
              { label: "D", text: "$+2.5\\,\\text{m}$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(m("f = \\frac{1}{P} = \\frac{1}{2.5} = 0.4\\,\\text{m} = +40\\,\\text{cm}"), t("."))
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("An electric bulb is rated "),
                m("220\\,\\text{V}, 100\\,\\text{W}"),
                t(". Its resistance is:")
              )
            ),
            options: [
              { label: "A", text: "$220\\,\\Omega$", isCorrect: false },
              { label: "B", text: "$484\\,\\Omega$", isCorrect: true },
              { label: "C", text: "$100\\,\\Omega$", isCorrect: false },
              { label: "D", text: "$2.2\\,\\Omega$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(m("R = \\frac{V^2}{P} = \\frac{220^2}{100} = 484\\,\\Omega"), t("."))
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(t("Which mirror always produces a virtual, erect, and diminished image?"))
            ),
            options: [
              { label: "A", text: "Concave mirror", isCorrect: false },
              { label: "B", text: "Plane mirror", isCorrect: false },
              { label: "C", text: "Convex mirror", isCorrect: true },
              { label: "D", text: "Parabolic concave mirror", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t(
                  "A convex mirror diverges rays from any object position to form an erect, diminished virtual image."
                )
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(t("One kilowatt-hour ("), m("1\\,\\text{kWh}"), t(") expressed in joules is:"))
            ),
            options: [
              { label: "A", text: "$3.6 \\times 10^5\\,\\text{J}$", isCorrect: false },
              { label: "B", text: "$3.6 \\times 10^6\\,\\text{J}$", isCorrect: true },
              { label: "C", text: "$3600\\,\\text{J}$", isCorrect: false },
              { label: "D", text: "$1000\\,\\text{J}$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                m(
                  "1\\,\\text{kWh} = 1000\\,\\text{W} \\times 3600\\,\\text{s} = 3.6 \\times 10^6\\,\\text{J}"
                ),
                t(".")
              )
            ),
            marks: 1
          }
        ]
      },
      {
        boardId: cbse.id,
        gradeId: cbse12.id,
        subjectId: phys12.id,
        chapterId: chElectrostatics.id,
        slug: "electrostatics-gauss-law-quiz",
        title: "Class 12 Physics: Electrostatics & Gauss's Law Concept Check",
        description:
          "Exam-level conceptual MCQs on Coulomb's law, electric flux, and electric dipoles.",
        difficulty: "hard",
        timeLimitMinutes: 15,
        passPercentage: 60,
        attemptCount: 164,
        questions: [
          {
            questionDoc: doc(p(t("The SI unit of electric flux is:"))),
            options: [
              {
                label: "A",
                text: "$\\text{N}\\cdot\\text{m}^2\\,\\text{C}^{-1}$",
                isCorrect: true
              },
              { label: "B", text: "$\\text{N}\\cdot\\text{C}^{-1}$", isCorrect: false },
              { label: "C", text: "$\\text{N}\\cdot\\text{m}\\,\\text{C}^{-2}$", isCorrect: false },
              { label: "D", text: "$\\text{J}\\cdot\\text{C}^{-1}$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t("Electric flux is "),
                m("E \\cdot A"),
                t(", giving units "),
                m("(\\text{N/C})\\cdot\\text{m}^2"),
                t(".")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("If a Gaussian sphere radius doubles while enclosing the same charge "),
                m("q"),
                t(", the outward flux:")
              )
            ),
            options: [
              { label: "A", text: "Doubles", isCorrect: false },
              { label: "B", text: "Becomes one-fourth", isCorrect: false },
              { label: "C", text: "Remains unchanged", isCorrect: true },
              { label: "D", text: "Becomes half", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t("By Gauss's law, "),
                m("\\Phi_E = q / \\varepsilon_0"),
                t(" is independent of surface radius.")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("Two point charges repel with force "),
                m("F"),
                t(". If distance is halved, new force is:")
              )
            ),
            options: [
              { label: "A", text: "$2F$", isCorrect: false },
              { label: "B", text: "$4F$", isCorrect: true },
              { label: "C", text: "$F/4$", isCorrect: false },
              { label: "D", text: "$F/2$", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t("Coulomb force varies as "),
                m("1/r^2"),
                t(", so halving "),
                m("r"),
                t(" multiplies force by "),
                m("4"),
                t(".")
              )
            ),
            marks: 1
          },
          {
            questionDoc: doc(
              p(
                t("An electric dipole is placed in a uniform electric field "),
                m("\\vec{E}"),
                t(". It experiences:")
              )
            ),
            options: [
              { label: "A", text: "Zero net force, possible torque", isCorrect: true },
              { label: "B", text: "Non-zero net force, zero torque", isCorrect: false },
              { label: "C", text: "Always zero torque and zero force", isCorrect: false },
              { label: "D", text: "Always both non-zero force and torque", isCorrect: false }
            ],
            explanationDoc: doc(
              p(
                t("Equal and opposite forces on "),
                m("+q"),
                t(" and "),
                m("-q"),
                t(" sum to zero net force, while "),
                m("\\vec{\\tau} = \\vec{p} \\times \\vec{E}"),
                t(" acts unless aligned.")
              )
            ),
            marks: 1
          }
        ]
      }
    ];

    for (const seed of mcqSeeds) {
      db.insert(mcqTests)
        .values({
          boardId: seed.boardId,
          gradeId: seed.gradeId,
          subjectId: seed.subjectId,
          chapterId: seed.chapterId,
          slug: seed.slug,
          title: seed.title,
          description: seed.description,
          difficulty: seed.difficulty,
          timeLimitMinutes: seed.timeLimitMinutes,
          passPercentage: seed.passPercentage,
          hasMath: false,
          seoTitle: "",
          seoDescription: "",
          status: "published",
          publishedAt: now,
          authorId: null,
          attemptCount: seed.attemptCount
        })
        .onConflictDoNothing()
        .run();

      const testRow = db
        .select()
        .from(mcqTests)
        .where(
          and(
            eq(mcqTests.boardId, seed.boardId),
            eq(mcqTests.gradeId, seed.gradeId),
            eq(mcqTests.subjectId, seed.subjectId),
            eq(mcqTests.slug, seed.slug)
          )
        )
        .get()!;

      const existingCountRow = db
        .select({ count: sql<number>`count(*)` })
        .from(mcqQuestions)
        .where(eq(mcqQuestions.testId, testRow.id))
        .get();

      if ((existingCountRow?.count ?? 0) === 0) {
        let testHasMath = false;

        seed.questions.forEach((qSeed, idx) => {
          const qRendered = renderSeedRichText(qSeed.questionDoc);
          const eRendered = renderSeedRichText(qSeed.explanationDoc);
          let optionsHasMath = false;

          const optionsJson: McqOption[] = qSeed.options.map((opt, optIdx) => {
            const renderedOpt = renderOptionText(opt.text);
            if (renderedOpt.hasMath) optionsHasMath = true;
            return {
              id: `opt-${idx + 1}-${optIdx + 1}-${crypto.randomUUID().slice(0, 6)}`,
              label: opt.label,
              html: renderedOpt.html,
              isCorrect: opt.isCorrect
            };
          });

          const qHasMath = qRendered.hasMath || eRendered.hasMath || optionsHasMath;
          if (qHasMath) testHasMath = true;

          db.insert(mcqQuestions)
            .values({
              testId: testRow.id,
              sortOrder: idx + 1,
              questionJson: qRendered.json,
              questionHtml: qRendered.html,
              optionsJson,
              explanationJson: eRendered.json,
              explanationHtml: eRendered.html,
              hasMath: qHasMath,
              marks: qSeed.marks
            })
            .run();
        });

        db.update(mcqTests).set({ hasMath: testHasMath }).where(eq(mcqTests.id, testRow.id)).run();
      }
    }

    // 8. Rebuild FTS5 Search Index across all published entities
    const pubSubjects = db
      .select({ subject: subjects, grade: grades, board: boards })
      .from(subjects)
      .innerJoin(grades, eq(subjects.gradeId, grades.id))
      .innerJoin(boards, eq(grades.boardId, boards.id))
      .where(
        and(
          eq(subjects.isPublished, true),
          eq(grades.isPublished, true),
          eq(boards.isPublished, true)
        )
      )
      .all();

    const pubArticles = db
      .select({
        article: articles,
        board: boards,
        grade: grades,
        subject: subjects,
        chapter: chapters
      })
      .from(articles)
      .innerJoin(boards, eq(articles.boardId, boards.id))
      .innerJoin(grades, eq(articles.gradeId, grades.id))
      .innerJoin(subjects, eq(articles.subjectId, subjects.id))
      .leftJoin(chapters, eq(articles.chapterId, chapters.id))
      .where(eq(articles.status, "published"))
      .all();

    const pubResources = db
      .select({
        resource: resources,
        board: boards,
        grade: grades,
        subject: subjects,
        chapter: chapters
      })
      .from(resources)
      .innerJoin(boards, eq(resources.boardId, boards.id))
      .innerJoin(grades, eq(resources.gradeId, grades.id))
      .innerJoin(subjects, eq(resources.subjectId, subjects.id))
      .leftJoin(chapters, eq(resources.chapterId, chapters.id))
      .where(eq(resources.status, "published"))
      .all();

    const pubTests = db
      .select({
        test: mcqTests,
        board: boards,
        grade: grades,
        subject: subjects,
        chapter: chapters
      })
      .from(mcqTests)
      .innerJoin(boards, eq(mcqTests.boardId, boards.id))
      .innerJoin(grades, eq(mcqTests.gradeId, grades.id))
      .innerJoin(subjects, eq(mcqTests.subjectId, subjects.id))
      .leftJoin(chapters, eq(mcqTests.chapterId, chapters.id))
      .where(eq(mcqTests.status, "published"))
      .all();

    sqlite.transaction(() => {
      for (const s of pubSubjects) {
        const chNames = db
          .select({ name: chapters.name })
          .from(chapters)
          .where(and(eq(chapters.subjectId, s.subject.id), eq(chapters.isPublished, true)))
          .all()
          .map((c) => c.name);

        upsertFtsEntry(sqlite, {
          entityType: "subject",
          entityId: s.subject.id,
          urlPath: buildSubjectPath(s.board.slug, s.grade.slug, s.subject.slug),
          boardSlug: s.board.slug,
          gradeSlug: s.grade.slug,
          subjectSlug: s.subject.slug,
          title: `${s.board.shortName} ${s.grade.name} ${s.subject.name}`,
          summary: s.subject.description,
          keywords: [s.board.name, s.grade.name, s.subject.name, s.subject.code, ...chNames].join(
            " "
          )
        });
      }

      for (const a of pubArticles) {
        const plainBody = extractPlainText(JSON.parse(a.article.bodyJson) as JSONContent);
        const faqText = a.article.faqJson.map((f) => `${f.question} ${f.answer}`).join(" ");
        upsertFtsEntry(sqlite, {
          entityType: "article",
          entityId: a.article.id,
          urlPath: buildArticlePath({
            boardSlug: a.board.slug,
            gradeSlug: a.grade.slug,
            subjectSlug: a.subject.slug,
            articleType: a.article.articleType,
            slug: a.article.slug
          }),
          boardSlug: a.board.slug,
          gradeSlug: a.grade.slug,
          subjectSlug: a.subject.slug,
          title: a.article.title,
          summary: a.article.summary || plainBody.slice(0, 320),
          keywords: [
            a.board.shortName,
            a.grade.name,
            a.subject.name,
            a.chapter?.name ?? "",
            a.article.articleType.replaceAll("-", " "),
            faqText,
            plainBody
          ].join(" ")
        });
      }

      for (const r of pubResources) {
        const plainBody = extractPlainText(JSON.parse(r.resource.bodyJson) as JSONContent);
        upsertFtsEntry(sqlite, {
          entityType: "resource",
          entityId: r.resource.id,
          urlPath: buildResourcePath({
            boardSlug: r.board.slug,
            gradeSlug: r.grade.slug,
            subjectSlug: r.subject.slug,
            resourceType: r.resource.resourceType,
            slug: r.resource.slug
          }),
          boardSlug: r.board.slug,
          gradeSlug: r.grade.slug,
          subjectSlug: r.subject.slug,
          title: r.resource.title,
          summary: r.resource.description || plainBody.slice(0, 320),
          keywords: [
            r.board.shortName,
            r.grade.name,
            r.subject.name,
            r.chapter?.name ?? "",
            r.resource.resourceType.replaceAll("-", " "),
            r.resource.academicYear ?? "",
            r.resource.hasSolutions ? "with solutions" : "",
            plainBody
          ].join(" ")
        });
      }

      for (const q of pubTests) {
        const preview = db
          .select({ questionJson: mcqQuestions.questionJson })
          .from(mcqQuestions)
          .where(eq(mcqQuestions.testId, q.test.id))
          .all()
          .slice(0, 15)
          .map((row) => extractPlainText(JSON.parse(row.questionJson) as JSONContent))
          .join(" ");

        upsertFtsEntry(sqlite, {
          entityType: "mcq",
          entityId: q.test.id,
          urlPath: buildMcqPath({
            boardSlug: q.board.slug,
            gradeSlug: q.grade.slug,
            subjectSlug: q.subject.slug,
            slug: q.test.slug
          }),
          boardSlug: q.board.slug,
          gradeSlug: q.grade.slug,
          subjectSlug: q.subject.slug,
          title: q.test.title,
          summary: q.test.description,
          keywords: [
            q.board.shortName,
            q.grade.name,
            q.subject.name,
            q.chapter?.name ?? "",
            "mcq practice quiz test",
            q.test.difficulty,
            preview
          ].join(" ")
        });
      }
    })();

    const countTable = (tableName: string): number => {
      const row = sqlite.query(`SELECT COUNT(*) AS count FROM ${tableName}`).get() as {
        count: number;
      } | null;
      return row?.count ?? 0;
    };

    const summary: SeedSummary = {
      boards: countTable("boards"),
      grades: countTable("grades"),
      subjects: countTable("subjects"),
      chapters: countTable("chapters"),
      articles: countTable("articles"),
      resources: countTable("resources"),
      mcqTests: countTable("mcq_tests"),
      mcqQuestions: countTable("mcq_questions"),
      searchEntries: countTable("search_index")
    };

    console.log(
      `Seeded demo catalog: ${summary.boards} boards, ${summary.grades} grades, ${summary.subjects} subjects, ${summary.chapters} chapters, ${summary.articles} articles,
          ${summary.resources} PDFs, ${summary.mcqTests} MCQ tests (${summary.mcqQuestions} questions), ${summary.searchEntries} FTS5 entries.`
    );

    return summary;
  } finally {
    sqlite.close();
  }
}

if (import.meta.main) {
  if (process.env.NODE_ENV === "production" && !Bun.argv.includes("--force")) {
    console.error(
      "Refusing to load demo seed data while NODE_ENV=production. Re-run with `bun run db:seed -- --force` if this is intentional."
    );
    process.exit(1);
  }
  seedDatabase();
}
