<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import AtomIcon from "@lucide/svelte/icons/atom";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import CpuIcon from "@lucide/svelte/icons/cpu";
  import FlaskConicalIcon from "@lucide/svelte/icons/flask-conical";
  import GlobeIcon from "@lucide/svelte/icons/globe";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import MicroscopeIcon from "@lucide/svelte/icons/microscope";
  import SearchIcon from "@lucide/svelte/icons/search";
  import SigmaIcon from "@lucide/svelte/icons/sigma";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import {
    getSubjectAccentKey,
    resolvePublicPath,
    type SubjectAccentKey
  } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const SUBJECT_ACCENT_CLASSES: Record<SubjectAccentKey, string> = {
    brand: "bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400",
    emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    rose: "bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400",
    sky: "bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400",
    violet: "bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400"
  };

  function getSubjectIconKind(
    name: string
  ): "atom" | "flask" | "sigma" | "microscope" | "globe" | "cpu" | "book" {
    const lower = name.toLowerCase();
    if (lower.includes("comp") || lower.includes("info") || lower.includes("coding")) return "cpu";
    if (
      lower.includes("social") ||
      lower.includes("hist") ||
      lower.includes("geo") ||
      lower.includes("econ")
    ) {
      return "globe";
    }
    if (lower.includes("phys")) return "atom";
    if (lower.includes("chem")) return "flask";
    if (lower.includes("math") || lower.includes("account")) return "sigma";
    if (lower.includes("bio") || lower.includes("science")) return "microscope";
    return "book";
  }
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />

<div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs items={data.breadcrumbs} />

  <section
    class="from-brand-50/75 shadow-soft dark:from-brand-950/60 rounded-3xl border border-slate-200 bg-gradient-to-br via-white to-slate-50 p-6 sm:p-8 dark:border-slate-800
        dark:via-slate-900 dark:to-slate-900"
  >
    <div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
      <div class="max-w-3xl">
        <span
          class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 inline-block rounded-lg px-2.5 py-0.5 text-xs font-semibold"
        >
          {data.board.shortName} &middot; {data.grade.shortName}
        </span>
        <h1
          class="font-display mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
        >
          {data.board.shortName}
          {data.grade.name}
        </h1>
        {#if data.grade.description}
          <p class="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {data.grade.description}
          </p>
        {:else}
          <p class="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Select a subject below to browse chapter-wise NCERT solutions, revision notes,
            downloadable PDF sample papers, worksheets, and interactive MCQ tests for {data.board
              .shortName}
            {data.grade.name}.
          </p>
        {/if}
      </div>

      <form
        method="GET"
        action={resolvePublicPath("/search")}
        class="flex w-full max-w-sm items-center gap-2"
      >
        <input type="hidden" name="board" value={data.board.slug} />
        <input type="hidden" name="grade" value={data.grade.slug} />
        <div class="relative flex-1">
          <SearchIcon
            class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            name="q"
            type="search"
            placeholder={`Search in ${data.grade.shortName}...`}
            class="focus:border-brand-600 h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none
                dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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

    {#if data.siblingGrades.length > 1}
      <div class="mt-6 border-t border-slate-200/70 pt-5 dark:border-slate-800">
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="mr-1 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
          >
            Switch Class:
          </span>
          {#each data.siblingGrades as sibling (sibling.id)}
            <a
              href={resolvePublicPath(sibling.urlPath)}
              aria-current={sibling.isCurrent ? "page" : undefined}
              class={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                sibling.isCurrent
                  ? "bg-brand-600 text-white shadow-xs"
                  : "hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-600 dark:hover:text-brand-400 border border-slate-200 bg-white text-slate-700  dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {sibling.shortName}
            </a>
          {/each}
        </div>
      </div>
    {/if}
  </section>

  <section aria-labelledby="subjects-heading" class="mt-10">
    <h2
      id="subjects-heading"
      class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
    >
      Subjects in {data.board.shortName}
      {data.grade.name}
    </h2>

    {#if data.subjects.length === 0}
      <div
        class="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900"
      >
        <p class="text-sm text-slate-600 dark:text-slate-400">
          No published subjects are available for {data.grade.name} yet.
        </p>
      </div>
    {:else}
      <div class="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {#each data.subjects as subject (subject.id)}
          {@const accentClass = SUBJECT_ACCENT_CLASSES[getSubjectAccentKey(subject.name)]}
          {@const iconKind = getSubjectIconKind(subject.name)}
          <article
            class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-all
                dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div class="flex items-start justify-between gap-3">
                <a href={resolvePublicPath(subject.urlPath)} class="flex items-center gap-3">
                  <div
                    class={`flex size-11 shrink-0 items-center justify-center rounded-xl ${accentClass}`}
                  >
                    {#if iconKind === "atom"}
                      <AtomIcon class="size-5" aria-hidden="true" />
                    {:else if iconKind === "flask"}
                      <FlaskConicalIcon class="size-5" aria-hidden="true" />
                    {:else if iconKind === "sigma"}
                      <SigmaIcon class="size-5" aria-hidden="true" />
                    {:else if iconKind === "microscope"}
                      <MicroscopeIcon class="size-5" aria-hidden="true" />
                    {:else if iconKind === "globe"}
                      <GlobeIcon class="size-5" aria-hidden="true" />
                    {:else if iconKind === "cpu"}
                      <CpuIcon class="size-5" aria-hidden="true" />
                    {:else}
                      <BookOpenIcon class="size-5" aria-hidden="true" />
                    {/if}
                  </div>
                  <div>
                    <h3
                      class="font-display hover:text-brand-600 dark:hover:text-brand-400 text-lg font-bold text-slate-900 transition-colors dark:text-white"
                    >
                      {subject.name}
                    </h3>
                    {#if subject.code}
                      <span class="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Code {subject.code}
                      </span>
                    {/if}
                  </div>
                </a>

                <span
                  class="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300"
                >
                  {subject.chapterCount} ch
                </span>
              </div>

              {#if subject.description}
                <p class="mt-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {subject.description}
                </p>
              {/if}

              <div
                class="mt-4 flex flex-wrap gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400"
              >
                <span>{subject.articleCount} guides</span>
                <span>&middot;</span>
                <span>{subject.resourceCount} PDFs</span>
                <span>&middot;</span>
                <span>{subject.mcqCount} MCQ tests</span>
              </div>
            </div>

            <div
              class="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800"
            >
              <a
                href={resolvePublicPath(subject.urlPath)}
                class="text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 inline-flex items-center gap-1.5 text-sm font-semibold"
              >
                <span>Open Subject</span>
                <ArrowRightIcon class="size-4" aria-hidden="true" />
              </a>

              <a
                href={resolvePublicPath(subject.mcqIndexPath)}
                class="hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-900/40 dark:hover:text-brand-300 inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1
                    text-xs font-semibold text-slate-700 transition-colors dark:bg-slate-800 dark:text-slate-300"
              >
                <HelpCircleIcon class="size-3.5" aria-hidden="true" />
                <span>MCQs</span>
              </a>
            </div>
          </article>
        {/each}
      </div>
    {/if}
  </section>
</div>
