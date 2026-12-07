<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import ClockIcon from "@lucide/svelte/icons/clock";
  import DownloadIcon from "@lucide/svelte/icons/download";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import SearchIcon from "@lucide/svelte/icons/search";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import {
    formatCompactNumber,
    formatContentCategory,
    formatFileSize,
    resolvePublicPath
  } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  type SectionFilter = "all" | "articles" | "resources" | "mcq";
  let activeSection = $state<SectionFilter>("all");

  const showArticles = $derived(
    (activeSection === "all" || activeSection === "articles") && data.articles.length > 0
  );
  const showResources = $derived(
    (activeSection === "all" || activeSection === "resources") && data.resources.length > 0
  );
  const showMcqs = $derived(
    (activeSection === "all" || activeSection === "mcq") && data.mcqTests.length > 0
  );

  const visibleCount = $derived.by(() => {
    if (activeSection === "articles") return data.articles.length;
    if (activeSection === "resources") return data.resources.length;
    if (activeSection === "mcq") return data.mcqTests.length;
    return data.articles.length + data.resources.length + data.mcqTests.length;
  });
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />

<div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs items={data.breadcrumbs} />

  <section
    class="from-brand-50/75 shadow-soft dark:from-brand-950/60 rounded-3xl border border-slate-200 bg-gradient-to-br via-white to-slate-50 p-6 sm:p-8 dark:border-slate-800 dark:via-slate-900 dark:to-slate-900"
  >
    <div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
      <div class="max-w-3xl">
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 inline-block rounded-lg px-2.5 py-0.5 text-xs font-semibold"
          >
            {data.board.shortName} &middot; {data.grade.shortName}
          </span>
          {#if data.subject.code}
            <span
              class="inline-block rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              Code {data.subject.code}
            </span>
          {/if}
        </div>

        <h1
          class="font-display mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
        >
          {data.grade.name}
          {data.subject.name}
        </h1>

        {#if data.subject.description}
          <p class="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {data.subject.description}
          </p>
        {:else}
          <p class="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Chapter-wise NCERT solutions, revision notes, printable worksheets, sample papers, and
            online MCQ practice tests for {data.board.shortName}
            {data.grade.name}
            {data.subject.name}.
          </p>
        {/if}
      </div>

      <div class="flex w-full flex-col gap-3 sm:max-w-sm">
        <form method="GET" action={resolvePublicPath("/search")} class="flex items-center gap-2">
          <input type="hidden" name="board" value={data.board.slug} />
          <input type="hidden" name="grade" value={data.grade.slug} />
          <input type="hidden" name="subject" value={data.subject.slug} />
          <div class="relative flex-1">
            <SearchIcon
              class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              name="q"
              type="search"
              placeholder={`Search ${data.subject.name}...`}
              class="focus:border-brand-600 h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            class="bg-brand-600 hover:bg-brand-700 inline-flex h-10 shrink-0 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white transition-colors"
          >
            Search
          </button>
        </form>
      </div>
    </div>

    <div
      class="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/70 pt-5 dark:border-slate-800"
    >
      <div
        class="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 sm:gap-5 dark:text-slate-300"
      >
        <span class="tabular-nums">
          <strong class="font-bold text-slate-900 dark:text-white">{data.chapters.length}</strong>
          chapter{data.chapters.length === 1 ? "" : "s"}
        </span>
        <span>&middot;</span>
        <span class="tabular-nums">
          <strong class="font-bold text-slate-900 dark:text-white">{data.articles.length}</strong>
          study guide{data.articles.length === 1 ? "" : "s"}
        </span>
        <span>&middot;</span>
        <span class="tabular-nums">
          <strong class="font-bold text-slate-900 dark:text-white">{data.resources.length}</strong>
          PDF download{data.resources.length === 1 ? "" : "s"}
        </span>
        <span>&middot;</span>
        <span class="tabular-nums">
          <strong class="font-bold text-slate-900 dark:text-white">{data.mcqTests.length}</strong>
          MCQ test{data.mcqTests.length === 1 ? "" : "s"}
        </span>
      </div>

      <a
        href={resolvePublicPath(data.mcqIndexPath)}
        class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
      >
        <HelpCircleIcon class="size-3.5" aria-hidden="true" />
        <span>Practice {data.subject.name} MCQs</span>
        <ArrowRightIcon class="size-3.5" aria-hidden="true" />
      </a>
    </div>
  </section>

  {#if data.chapters.length > 0}
    <section aria-labelledby="chapters-filter-heading" class="mt-8">
      <div class="mb-3 flex items-center justify-between gap-2">
        <h2
          id="chapters-filter-heading"
          class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
        >
          Filter by Chapter
        </h2>
        {#if data.activeChapter}
          <a
            href={resolvePublicPath(data.subjectPath)}
            class="text-brand-600 dark:text-brand-400 text-xs font-semibold hover:underline"
          >
            Clear chapter filter
          </a>
        {/if}
      </div>

      <div class="flex flex-wrap gap-2">
        <a
          href={resolvePublicPath(data.subjectPath)}
          aria-current={!data.activeChapter ? "page" : undefined}
          class={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            !data.activeChapter
              ? "bg-brand-600 text-white shadow-xs"
              : "hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 border border-slate-200 bg-white text-slate-700 dark:border-slate-800  dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          All Chapters
        </a>

        {#each data.chapters as ch (ch.id)}
          {@const selected = data.activeChapter?.id === ch.id}
          <a
            href={resolvePublicPath(`${data.subjectPath}?chapter=${encodeURIComponent(ch.slug)}`)}
            aria-current={selected ? "page" : undefined}
            class={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              selected
                ? "bg-brand-600 text-white shadow-xs"
                : "hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 border border-slate-200 bg-white text-slate-700  dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            Ch {ch.chapterNumber}: {ch.name}
          </a>
        {/each}
      </div>
    </section>
  {/if}

  <div
    class="mt-8 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4 dark:border-slate-800"
  >
    <button
      type="button"
      onclick={() => {
        activeSection = "all";
      }}
      class={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
        activeSection === "all"
          ? "bg-brand-600 text-white shadow-xs"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      }`}
    >
      All ({data.articles.length + data.resources.length + data.mcqTests.length})
    </button>
    <button
      type="button"
      onclick={() => {
        activeSection = "articles";
      }}
      class={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
        activeSection === "articles"
          ? "bg-brand-600 text-white shadow-xs"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      }`}
    >
      Study Guides ({data.articles.length})
    </button>
    <button
      type="button"
      onclick={() => {
        activeSection = "resources";
      }}
      class={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
        activeSection === "resources"
          ? "bg-brand-600 text-white shadow-xs"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      }`}
    >
      PDF Downloads ({data.resources.length})
    </button>
    <button
      type="button"
      onclick={() => {
        activeSection = "mcq";
      }}
      class={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
        activeSection === "mcq"
          ? "bg-brand-600 text-white shadow-xs"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      }`}
    >
      MCQ Tests ({data.mcqTests.length})
    </button>
  </div>

  {#if visibleCount === 0}
    <div
      class="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"
    >
      <p class="text-sm text-slate-600 dark:text-slate-400">
        {data.activeChapter
          ? `No published materials found for "${data.activeChapter.name}" in this category yet.`
          : "No published materials found in this category yet."}
      </p>
      {#if data.activeChapter}
        <a
          href={resolvePublicPath(data.subjectPath)}
          class="text-brand-600 dark:text-brand-400 mt-3 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
        >
          <span>View all chapters in {data.subject.name}</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      {/if}
    </div>
  {:else}
    <div class="mt-8 space-y-12">
      {#if showArticles}
        <section aria-labelledby="subject-articles-heading">
          <h2
            id="subject-articles-heading"
            class="font-display mb-5 text-xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            NCERT Solutions &amp; Study Guides
          </h2>

          <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {#each data.articles as article (article.id)}
              <article
                class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div class="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-md px-2 py-0.5 font-semibold"
                    >
                      {formatContentCategory(article.articleType)}
                    </span>
                    {#if article.hasMath}
                      <span
                        class="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                      >
                        KaTeX Math
                      </span>
                    {/if}
                  </div>

                  <h3
                    class="font-display mt-3 text-base leading-snug font-bold text-slate-900 dark:text-white"
                  >
                    <a
                      href={resolvePublicPath(article.urlPath)}
                      class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                    >
                      {article.title}
                    </a>
                  </h3>

                  {#if article.chapterName}
                    <p class="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {article.chapterName}
                    </p>
                  {/if}

                  {#if article.summary}
                    <p class="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                      {article.summary}
                    </p>
                  {/if}
                </div>

                <div
                  class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"
                >
                  <span class="inline-flex items-center gap-1">
                    <ClockIcon class="size-3.5" aria-hidden="true" />
                    {article.readingTimeMin} min read
                  </span>
                  <a
                    href={resolvePublicPath(article.urlPath)}
                    class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1 font-semibold"
                  >
                    <BookOpenIcon class="size-3.5" aria-hidden="true" />
                    <span>Read Guide</span>
                  </a>
                </div>
              </article>
            {/each}
          </div>
        </section>
      {/if}

      {#if showResources}
        <section aria-labelledby="subject-resources-heading">
          <h2
            id="subject-resources-heading"
            class="font-display mb-5 text-xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Downloadable PDFs &amp; Sample Papers
          </h2>

          <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {#each data.resources as res (res.id)}
              <article
                class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div class="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-md px-2 py-0.5 font-semibold"
                    >
                      {formatContentCategory(res.resourceType)}
                    </span>
                    {#if res.academicYear}
                      <span
                        class="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {res.academicYear}
                      </span>
                    {/if}
                    {#if res.hasSolutions}
                      <span
                        class="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                      >
                        With Solutions
                      </span>
                    {/if}
                  </div>

                  <h3
                    class="font-display mt-3 text-base leading-snug font-bold text-slate-900 dark:text-white"
                  >
                    <a
                      href={resolvePublicPath(res.urlPath)}
                      class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                    >
                      {res.title}
                    </a>
                  </h3>

                  {#if res.chapterName}
                    <p class="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {res.chapterName}
                    </p>
                  {/if}

                  <div
                    class="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
                  >
                    {#if res.pageCount}
                      <span class="inline-flex items-center gap-1">
                        <FileTextIcon class="size-3.5" aria-hidden="true" />
                        {res.pageCount} pages
                      </span>
                      <span>&bull;</span>
                    {/if}
                    <span>{formatFileSize(res.sizeBytes)}</span>
                    <span>&bull;</span>
                    <span class="tabular-nums">
                      {formatCompactNumber(res.downloadCount)} downloads
                    </span>
                  </div>
                </div>

                <div
                  class="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
                >
                  <a
                    href={resolvePublicPath(res.urlPath)}
                    class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <span>View Details</span>
                  </a>
                  <a
                    href={res.downloadUrl}
                    rel="external"
                    class="bg-brand-600 hover:bg-brand-700 inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors"
                  >
                    <DownloadIcon class="size-3.5" aria-hidden="true" />
                    <span>Download PDF</span>
                  </a>
                </div>
              </article>
            {/each}
          </div>
        </section>
      {/if}

      {#if showMcqs}
        <section aria-labelledby="subject-mcq-heading">
          <div class="mb-5 flex flex-wrap items-end justify-between gap-4">
            <h2
              id="subject-mcq-heading"
              class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Online MCQ Practice Tests
            </h2>
            <a
              href={resolvePublicPath(data.mcqIndexPath)}
              class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1 text-sm font-semibold"
            >
              <span>Open MCQ Test Index</span>
              <ArrowRightIcon class="size-4" aria-hidden="true" />
            </a>
          </div>

          <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {#each data.mcqTests as test (test.id)}
              <article
                class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div class="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-md px-2 py-0.5 font-semibold capitalize"
                    >
                      {test.difficulty}
                    </span>
                    {#if test.hasMath}
                      <span
                        class="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                      >
                        KaTeX Math
                      </span>
                    {/if}
                  </div>

                  <h3
                    class="font-display mt-3 text-base leading-snug font-bold text-slate-900 dark:text-white"
                  >
                    <a
                      href={resolvePublicPath(test.urlPath)}
                      class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                    >
                      {test.title}
                    </a>
                  </h3>

                  {#if test.chapterName}
                    <p class="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {test.chapterName}
                    </p>
                  {/if}

                  {#if test.description}
                    <p class="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                      {test.description}
                    </p>
                  {/if}
                </div>

                <div
                  class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"
                >
                  <span class="tabular-nums">
                    {test.questionCount} Qs
                    {#if test.timeLimitMinutes}
                      &middot; {test.timeLimitMinutes} min
                    {/if}
                  </span>
                  <a
                    href={resolvePublicPath(test.urlPath)}
                    class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1 font-semibold"
                  >
                    <HelpCircleIcon class="size-3.5" aria-hidden="true" />
                    <span>Start Test</span>
                  </a>
                </div>
              </article>
            {/each}
          </div>
        </section>
      {/if}
    </div>
  {/if}

  {#if data.siblingSubjects.length > 0}
    <section
      aria-labelledby="other-subjects-heading"
      class="mt-12 border-t border-slate-200 pt-8 dark:border-slate-800"
    >
      <h2
        id="other-subjects-heading"
        class="text-sm font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
      >
        Other Subjects in {data.grade.shortName}
      </h2>
      <div class="mt-3 flex flex-wrap gap-2">
        {#each data.siblingSubjects as sibling (sibling.id)}
          <a
            href={resolvePublicPath(sibling.urlPath)}
            class="hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:hover:border-brand-700 dark:hover:bg-brand-900/40 dark:hover:text-brand-300 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {sibling.name}
          </a>
        {/each}
      </div>
    </section>
  {/if}
</div>
