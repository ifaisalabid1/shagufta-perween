<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import SearchIcon from "@lucide/svelte/icons/search";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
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
          {data.board.shortName}
        </span>
        <h1
          class="font-display mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
        >
          {data.board.name}
        </h1>
        {#if data.board.description}
          <p class="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {data.board.description}
          </p>
        {:else}
          <p class="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Select your class below to browse chapter-wise solutions, revision notes, downloadable
            PDF sample papers, and online MCQ quizzes for {data.board.shortName}.
          </p>
        {/if}
      </div>

      <form
        method="GET"
        action={resolvePublicPath("/search")}
        class="flex w-full max-w-sm items-center gap-2"
      >
        <input type="hidden" name="board" value={data.board.slug} />
        <div class="relative flex-1">
          <SearchIcon
            class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            name="q"
            type="search"
            placeholder={`Search in ${data.board.shortName}...`}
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
  </section>

  <section aria-labelledby="classes-heading" class="mt-10">
    <h2
      id="classes-heading"
      class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
    >
      Classes &amp; Subjects in {data.board.shortName}
    </h2>

    {#if data.grades.length === 0}
      <div
        class="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900"
      >
        <p class="text-sm text-slate-600 dark:text-slate-400">
          No published classes are available for {data.board.name} yet.
        </p>
      </div>
    {:else}
      <div class="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {#each data.grades as grade (grade.id)}
          <article
            class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-all
                dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-display text-xl font-bold text-slate-900 dark:text-white">
                  <a
                    href={resolvePublicPath(grade.urlPath)}
                    class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                  >
                    {grade.name}
                  </a>
                </h3>
                <span
                  class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300"
                >
                  {grade.subjects.length} subject{grade.subjects.length === 1 ? "" : "s"}
                </span>
              </div>

              {#if grade.description}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {grade.description}
                </p>
              {/if}

              <div
                class="mt-3 flex flex-wrap gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400"
              >
                <span>{grade.articleCount} guides</span>
                <span>&middot;</span>
                <span>{grade.resourceCount} PDFs</span>
                <span>&middot;</span>
                <span>{grade.mcqCount} MCQ tests</span>
              </div>

              {#if grade.subjects.length > 0}
                <div class="mt-4 flex flex-wrap gap-1.5">
                  {#each grade.subjects.slice(0, 6) as subject (subject.id)}
                    <a
                      href={resolvePublicPath(subject.urlPath)}
                      class="hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:hover:border-brand-700 dark:hover:bg-brand-900/40 dark:hover:text-brand-300 rounded-lg
                          border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {subject.name}
                    </a>
                  {/each}
                </div>
              {/if}
            </div>

            <div class="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <a
                href={resolvePublicPath(grade.urlPath)}
                class="text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 inline-flex items-center gap-1.5 text-sm font-semibold"
              >
                <span>Open {grade.shortName}</span>
                <ArrowRightIcon class="size-4" aria-hidden="true" />
              </a>
            </div>
          </article>
        {/each}
      </div>
    {/if}
  </section>

  {#if data.otherBoards.length > 0}
    <section
      aria-labelledby="other-boards-heading"
      class="mt-12 border-t border-slate-200 pt-8 dark:border-slate-800"
    >
      <h2
        id="other-boards-heading"
        class="text-sm font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
      >
        Explore Other Boards
      </h2>
      <div class="mt-3 flex flex-wrap gap-2">
        {#each data.otherBoards as other (other.id)}
          <a
            href={resolvePublicPath(other.urlPath)}
            class="hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:hover:border-brand-700 dark:hover:bg-brand-900/40 dark:hover:text-brand-300 rounded-xl border
                border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {other.name}
          </a>
        {/each}
      </div>
    </section>
  {/if}
</div>
