<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import GraduationCapIcon from "@lucide/svelte/icons/graduation-cap";
  import SparklesIcon from "@lucide/svelte/icons/sparkles";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import {
    buildBreadcrumbSchema,
    buildCanonicalUrl,
    buildOrganizationSchema,
    type SeoMeta
  } from "#lib/utils/seo.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "About", path: "/about" }
  ];

  const seo = $derived<SeoMeta>({
    title: `About ${data.siteName} — Free NCERT Solutions, PDFs & MCQ Practice`,
    description: `Learn how ${data.siteName} helps Classes 1–12 students prepare for school and board exams with free NCERT solutions, printable PDF papers, and interactive MCQ
        tests.`,
    canonical: buildCanonicalUrl("/about"),
    ogType: "website",
    jsonLd: [buildOrganizationSchema(), buildBreadcrumbSchema(breadcrumbs)]
  });
</script>

<SeoHead meta={seo} siteName={data.siteName} />

<div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs items={breadcrumbs} />

  <header
    class="from-brand-50/75 shadow-soft dark:from-brand-950/60 rounded-3xl border border-slate-200 bg-gradient-to-br via-white to-slate-50 p-6 sm:p-10 dark:border-slate-800
        dark:via-slate-900 dark:to-slate-900"
  >
    <span
      class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold"
    >
      <GraduationCapIcon class="size-3.5" aria-hidden="true" />
      <span>About Our Learning Portal</span>
    </span>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      Built to make exam preparation fast, structured, and 100% free
    </h1>

    <p class="mt-3 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
      {data.siteName} brings together syllabus-aligned NCERT solutions, concise chapter revision notes,
      printable sample question papers, and interactive MCQ practice tests for Classes 1 through 12—without
      paywalls or mandatory sign-ups.
    </p>
  </header>

  <div class="mt-8 grid gap-6 md:grid-cols-3">
    <section
      class="shadow-soft rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div
        class="bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400 flex size-10 items-center justify-center rounded-xl"
      >
        <BookOpenIcon class="size-5" aria-hidden="true" />
      </div>
      <h2 class="font-display mt-4 text-lg font-bold text-slate-900 dark:text-white">
        NCERT Solutions &amp; Notes
      </h2>
      <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Step-by-step exercise explanations and cleanly typeset KaTeX mathematical formulas organized
        by board, class, subject, and chapter.
      </p>
    </section>

    <section
      class="shadow-soft rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div
        class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
      >
        <CircleCheckIcon class="size-5" aria-hidden="true" />
      </div>
      <h2 class="font-display mt-4 text-lg font-bold text-slate-900 dark:text-white">
        Printable PDF Library
      </h2>
      <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Download sample papers, previous year question sets, worksheets, and marking schemes for
        offline self-study and classroom practice.
      </p>
    </section>

    <section
      class="shadow-soft rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div
        class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
      >
        <SparklesIcon class="size-5" aria-hidden="true" />
      </div>
      <h2 class="font-display mt-4 text-lg font-bold text-slate-900 dark:text-white">
        Instant MCQ Practice
      </h2>
      <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Test conceptual mastery online with timed chapter quizzes, automated scoring, pass
        benchmarks, and per-question answer explanations.
      </p>
    </section>
  </div>

  <article
    class="shadow-soft prose-headings:font-display prose mt-8 max-w-none rounded-3xl border border-slate-200 bg-white p-6 prose-slate sm:p-10 dark:border-slate-800 dark:bg-slate-900
        dark:prose-invert"
  >
    <h2>Our Editorial &amp; Quality Approach</h2>
    <p>
      Students lose valuable revision time hunting across fragmented links, intrusive pop-ups, and
      outdated syllabi. Every study guide, PDF worksheet, and quiz on {data.siteName} is structured into
      a clear academic hierarchy—Board &rarr; Class &rarr; Subject &rarr; Chapter—so you reach the exact
      topic within seconds.
    </p>
    <ul>
      <li>
        <strong>Zero Login Friction:</strong> Read notes, download PDFs, and attempt MCQ tests directly
        without creating a student account.
      </li>
      <li>
        <strong>Fast Full-Text Search:</strong> Search across chapters, sample papers, and quizzes instantly
        using keyboard-friendly lookup.
      </li>
      <li>
        <strong>Distraction-Free Reading:</strong> Clean light and dark reading modes engineered for long
        study sessions on desktop and mobile devices.
      </li>
    </ul>

    <h2>Have a Resource Request or Correction?</h2>
    <p>
      Our catalog grows continuously based on student and teacher feedback. If you notice a missing
      chapter, outdated paper, or typographical issue, let our editorial team know and we will
      review and update the page promptly.
    </p>

    <div class="not-prose mt-6 flex flex-wrap items-center gap-3">
      <a
        href={resolvePublicPath("/#taxonomy")}
        class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-white transition-colors"
      >
        <span>Browse Study Catalog</span>
        <ArrowRightIcon class="size-4" aria-hidden="true" />
      </a>

      <a
        href={resolvePublicPath("/contact")}
        class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100
            dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <span>Contact Editorial Team</span>
      </a>
    </div>
  </article>
</div>
