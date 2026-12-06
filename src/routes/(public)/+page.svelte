<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import ClockIcon from "@lucide/svelte/icons/clock";
  import DownloadIcon from "@lucide/svelte/icons/download";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import LayersIcon from "@lucide/svelte/icons/layers";
  import SearchIcon from "@lucide/svelte/icons/search";
  import SparklesIcon from "@lucide/svelte/icons/sparkles";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { formatContentCategory, resolvePublicPath } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const quickChips = [
    { label: "NCERT Solutions", href: "/search?type=article" },
    { label: "Sample Papers PDF", href: "/search?type=resource" },
    { label: "Online MCQ Tests", href: "/search?type=mcq" },
    { label: "Browse Subjects", href: "/search?type=subject" }
  ];
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />

<section
  class="border-b border-slate-200/80 bg-gradient-to-b from-emerald-50/75 via-white to-white"
>
  <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
    <div class="mx-auto max-w-3xl text-center">
      <div
        class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
      >
        <SparklesIcon class="size-3.5" aria-hidden="true" />
        <span>Free Board Exam Study Portal &middot; No Login Required</span>
      </div>

      <h1 class="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
        NCERT Solutions, Revision Notes, PDF Papers &amp; MCQ Tests
      </h1>

      <p class="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
        Organized by education board, class, subject, and chapter — find solved exercises, printable
        worksheets, previous year papers, and interactive quizzes in seconds.
      </p>

      <form
        method="GET"
        action={resolvePublicPath("/search")}
        class="mx-auto mt-7 flex max-w-2xl flex-col gap-2.5 sm:flex-row"
      >
        <label for="hero-search-q" class="sr-only">Search chapters, solutions, PDFs, or MCQs</label>
        <div class="relative flex-1">
          <SearchIcon
            class="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="hero-search-q"
            name="q"
            type="search"
            placeholder="Search e.g. Real Numbers, Class 10 Science, Sample Paper..."
            class="h-12 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-emerald-600
                focus:ring-4 focus:ring-emerald-600/15 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          class="inline-flex h-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800"
        >
          Search Resources
        </button>
      </form>

      <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
        {#each quickChips as chip (chip.href)}
          <a
            href={resolvePublicPath(chip.href)}
            class="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50
                hover:text-emerald-800"
          >
            {chip.label}
          </a>
        {/each}
      </div>

      <dl
        class="mx-auto mt-9 grid max-w-2xl grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-white/80 p-4 sm:grid-cols-4"
      >
        <div class="flex flex-col items-center">
          <dt class="text-xs font-medium text-slate-500">Classes</dt>
          <dd class="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">{data.stats.grades}</dd>
        </div>
        <div class="flex flex-col items-center">
          <dt class="text-xs font-medium text-slate-500">Study Guides</dt>
          <dd class="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
            {data.stats.articles}
          </dd>
        </div>
        <div class="flex flex-col items-center">
          <dt class="text-xs font-medium text-slate-500">Free PDFs</dt>
          <dd class="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
            {data.stats.resources}
          </dd>
        </div>
        <div class="flex flex-col items-center">
          <dt class="text-xs font-medium text-slate-500">MCQ Tests</dt>
          <dd class="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
            {data.stats.mcqTests}
          </dd>
        </div>
      </dl>
    </div>
  </div>
</section>

<div class="mx-auto flex max-w-7xl flex-col gap-14 px-4 pt-12 sm:px-6 lg:px-8">
  <section aria-labelledby="boards-heading">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 id="boards-heading" class="text-2xl font-bold tracking-tight text-slate-900">
          Browse by Education Board &amp; Class
        </h2>
        <p class="mt-1 text-sm text-slate-600">
          Select your board and class to open subject-wise notes, PDF papers, and practice tests.
        </p>
      </div>
    </div>

    {#if data.taxonomy.length === 0}
      <div class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
        <p class="text-sm text-slate-600">
          Published boards and classes will appear here as soon as editorial content goes live.
        </p>
      </div>
    {:else}
      <div class="grid gap-6 md:grid-cols-2">
        {#each data.taxonomy as board (board.id)}
          <article
            class="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
          >
            <div>
              <div class="flex items-start justify-between gap-3">
                <div>
                  <span
                    class="inline-block rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
                  >
                    {board.shortName}
                  </span>
                  <h3 class="mt-2 text-xl font-bold text-slate-900">
                    <a
                      href={resolvePublicPath(board.urlPath)}
                      class="transition-colors hover:text-emerald-700"
                    >
                      {board.name}
                    </a>
                  </h3>
                </div>
                <span class="text-xs font-medium text-slate-500 tabular-nums">
                  {board.subjectCount} subject{board.subjectCount === 1 ? "" : "s"}
                </span>
              </div>

              {#if board.description}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600">{board.description}</p>
              {/if}

              {#if board.grades.length > 0}
                <div class="mt-5 flex flex-wrap gap-2">
                  {#each board.grades as grade (grade.id)}
                    <a
                      href={resolvePublicPath(grade.urlPath)}
                      class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition-colors
                          hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      <span>{grade.shortName}</span>
                      <span class="text-xs text-slate-500 tabular-nums">
                        ({grade.subjectCount})
                      </span>
                    </a>
                  {/each}
                </div>
              {/if}
            </div>

            <div class="mt-5 border-t border-slate-100 pt-4">
              <a
                href={resolvePublicPath(board.urlPath)}
                class="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <span>Explore {board.shortName} classes</span>
                <ArrowRightIcon class="size-4" aria-hidden="true" />
              </a>
            </div>
          </article>
        {/each}
      </div>
    {/if}
  </section>

  {#if data.latestArticles.length > 0}
    <section aria-labelledby="articles-heading">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="articles-heading" class="text-2xl font-bold tracking-tight text-slate-900">
            Latest NCERT Solutions &amp; Study Notes
          </h2>
          <p class="mt-1 text-sm text-slate-600">
            Step-by-step solved exercises, syllabus breakdowns, and concise revision guides.
          </p>
        </div>
        <a
          href={resolvePublicPath("/search?type=article")}
          class="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <span>View all study guides</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      </div>

      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {#each data.latestArticles as article (article.id)}
          <article
            class="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-300"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span class="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                  {formatContentCategory(article.articleType)}
                </span>
                <span class="text-slate-500">
                  {article.boardName} &middot; {article.gradeName} &middot; {article.subjectName}
                </span>
              </div>
              <h3 class="mt-3 text-base leading-snug font-bold text-slate-900">
                <a
                  href={resolvePublicPath(article.urlPath)}
                  class="transition-colors hover:text-emerald-700"
                >
                  {article.title}
                </a>
              </h3>
              {#if article.summary}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600">{article.summary}</p>
              {/if}
            </div>

            <div
              class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500"
            >
              <span class="inline-flex items-center gap-1">
                <ClockIcon class="size-3.5" aria-hidden="true" />
                {article.readingTimeMin} min read
              </span>
              <span class="inline-flex items-center gap-1 font-medium text-emerald-700">
                <BookOpenIcon class="size-3.5" aria-hidden="true" />
                Read Guide
              </span>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {/if}

  {#if data.latestResources.length > 0}
    <section aria-labelledby="resources-heading">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="resources-heading" class="text-2xl font-bold tracking-tight text-slate-900">
            Free PDF Sample Papers &amp; Worksheets
          </h2>
          <p class="mt-1 text-sm text-slate-600">
            Direct high-speed PDF downloads of practice worksheets, model papers, and question
            banks.
          </p>
        </div>
        <a
          href={resolvePublicPath("/search?type=resource")}
          class="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <span>View all PDFs</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      </div>

      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {#each data.latestResources as res (res.id)}
          <article
            class="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-300"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span class="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                  {formatContentCategory(res.resourceType)}
                </span>
                {#if res.academicYear}
                  <span class="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    {res.academicYear}
                  </span>
                {/if}
                {#if res.hasSolutions}
                  <span class="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                    With Solutions
                  </span>
                {/if}
              </div>

              <h3 class="mt-3 text-base leading-snug font-bold text-slate-900">
                <a
                  href={resolvePublicPath(res.urlPath)}
                  class="transition-colors hover:text-emerald-700"
                >
                  {res.title}
                </a>
              </h3>
              <p class="mt-1 text-xs font-medium text-slate-500">
                {res.boardName} &middot; {res.gradeName} &middot; {res.subjectName}
              </p>
              {#if res.description}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600">{res.description}</p>
              {/if}
            </div>

            <div
              class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500"
            >
              <span class="inline-flex items-center gap-1 tabular-nums">
                <DownloadIcon class="size-3.5" aria-hidden="true" />
                {res.downloadCount} download{res.downloadCount === 1 ? "" : "s"}
              </span>
              <span class="inline-flex items-center gap-1 font-medium text-emerald-700">
                <FileTextIcon class="size-3.5" aria-hidden="true" />
                Open PDF Page
              </span>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {/if}

  {#if data.latestMcqTests.length > 0}
    <section aria-labelledby="mcq-heading">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="mcq-heading" class="text-2xl font-bold tracking-tight text-slate-900">
            Interactive Online MCQ Practice Tests
          </h2>
          <p class="mt-1 text-sm text-slate-600">
            Instant server-side scoring with step-by-step explanations and score breakdowns.
          </p>
        </div>
        <a
          href={resolvePublicPath("/search?type=mcq")}
          class="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <span>View all MCQ tests</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      </div>

      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {#each data.latestMcqTests as test (test.id)}
          <article
            class="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-300"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span
                  class="rounded-md bg-sky-50 px-2 py-0.5 font-semibold text-sky-800 capitalize"
                >
                  {test.difficulty}
                </span>
                <span class="text-slate-500">
                  {test.boardName} &middot; {test.gradeName} &middot; {test.subjectName}
                </span>
              </div>
              <h3 class="mt-3 text-base leading-snug font-bold text-slate-900">
                <a
                  href={resolvePublicPath(test.urlPath)}
                  class="transition-colors hover:text-emerald-700"
                >
                  {test.title}
                </a>
              </h3>
              {#if test.description}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600">{test.description}</p>
              {/if}
            </div>

            <div
              class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500"
            >
              <span class="tabular-nums">
                {test.questionCount} Qs
                {#if test.timeLimitMinutes}
                  &middot; {test.timeLimitMinutes} min
                {/if}
              </span>
              <span class="inline-flex items-center gap-1 font-medium text-emerald-700">
                <HelpCircleIcon class="size-3.5" aria-hidden="true" />
                Start Quiz
              </span>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {/if}

  <section
    aria-labelledby="highlights-heading"
    class="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8"
  >
    <h2 id="highlights-heading" class="text-xl font-bold text-slate-900">
      Built for focused board exam preparation
    </h2>
    <div class="mt-6 grid gap-6 md:grid-cols-3">
      <div class="flex items-start gap-3">
        <span
          class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800"
        >
          <LayersIcon class="size-5" aria-hidden="true" />
        </span>
        <div>
          <h3 class="font-semibold text-slate-900">Syllabus-Aligned Hierarchy</h3>
          <p class="mt-1 text-sm text-slate-600">
            Navigate cleanly from board to class, subject, and chapter without cluttered popups.
          </p>
        </div>
      </div>

      <div class="flex items-start gap-3">
        <span
          class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800"
        >
          <DownloadIcon class="size-5" aria-hidden="true" />
        </span>
        <div>
          <h3 class="font-semibold text-slate-900">Instant PDF Downloads</h3>
          <p class="mt-1 text-sm text-slate-600">
            Download sample papers, worksheets, and textbooks directly with optional answer keys.
          </p>
        </div>
      </div>

      <div class="flex items-start gap-3">
        <span
          class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800"
        >
          <CircleCheckIcon class="size-5" aria-hidden="true" />
        </span>
        <div>
          <h3 class="font-semibold text-slate-900">Verified Math &amp; MCQ Practice</h3>
          <p class="mt-1 text-sm text-slate-600">
            Crisp KaTeX formulas for science and maths alongside instant online MCQ grading.
          </p>
        </div>
      </div>
    </div>
  </section>
</div>
