<script lang="ts">
  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import SearchIcon from "@lucide/svelte/icons/search";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { formatContentCategory, resolvePublicPath } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  let query = $derived(data.filters.q);
  let selectedType = $derived(data.filters.type);
  let selectedBoard = $derived(data.filters.board);
  let selectedGrade = $derived(data.filters.grade);

  const availableGrades = $derived.by(() => {
    if (selectedBoard) {
      return data.taxonomy.find((b) => b.slug === selectedBoard)?.grades ?? [];
    }
    const unique: Array<{ slug: string; name: string; shortName: string }> = [];
    for (const board of data.taxonomy) {
      for (const grade of board.grades) {
        if (!unique.some((entry) => entry.slug === grade.slug)) {
          unique.push(grade);
        }
      }
    }
    return unique;
  });

  const hasAnyFilter = $derived(
    Boolean(data.filters.q) ||
      data.filters.type !== "all" ||
      Boolean(data.filters.board) ||
      Boolean(data.filters.grade) ||
      Boolean(data.filters.subject)
  );
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />

<div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs
    items={[
      { name: "Home", path: "/" },
      { name: "Search", path: "/search" }
    ]}
  />

  <div class="mb-6">
    <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
      Search Study Materials
    </h1>
    <p class="mt-1 text-sm text-slate-600">
      Find chapters, NCERT solutions, revision notes, PDF sample papers, and MCQ practice tests.
    </p>
  </div>

  <form
    method="GET"
    action={resolvePublicPath("/search")}
    class="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
  >
    <div class="flex flex-col gap-3 sm:flex-row">
      <div class="relative flex-1">
        <SearchIcon
          class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          name="q"
          type="search"
          bind:value={query}
          placeholder="Search topics, chapters, sample papers..."
          class="h-11 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2
              focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>
      <button
        type="submit"
        class="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
      >
        Search
      </button>
    </div>

    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      <div>
        <label for="filter-type" class="block text-xs font-medium text-slate-600">
          Content Type
        </label>
        <select
          id="filter-type"
          name="type"
          bind:value={selectedType}
          class="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
        >
          <option value="all">All Types</option>
          <option value="article">Articles &amp; NCERT Solutions</option>
          <option value="resource">PDF Papers &amp; Worksheets</option>
          <option value="mcq">MCQ Practice Tests</option>
          <option value="subject">Subjects</option>
        </select>
      </div>

      <div>
        <label for="filter-board" class="block text-xs font-medium text-slate-600">Board</label>
        <select
          id="filter-board"
          name="board"
          bind:value={selectedBoard}
          class="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
        >
          <option value="">All Boards</option>
          {#each data.taxonomy as board (board.slug)}
            <option value={board.slug}>{board.shortName}</option>
          {/each}
        </select>
      </div>

      <div>
        <label for="filter-grade" class="block text-xs font-medium text-slate-600">
          Class / Grade
        </label>
        <select
          id="filter-grade"
          name="grade"
          bind:value={selectedGrade}
          class="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
        >
          <option value="">All Classes</option>
          {#each availableGrades as grade (grade.slug)}
            <option value={grade.slug}>{grade.shortName}</option>
          {/each}
        </select>
      </div>
    </div>

    {#if hasAnyFilter}
      <div class="mt-3 flex justify-end">
        <a
          href={resolvePublicPath("/search")}
          class="text-xs font-medium text-slate-600 hover:text-emerald-700 hover:underline"
        >
          Reset search &amp; filters
        </a>
      </div>
    {/if}
  </form>

  <div class="mt-8">
    {#if !data.filters.q}
      <div class="rounded-xl border border-slate-200 bg-white p-6 text-center sm:p-8">
        <h2 class="text-base font-semibold text-slate-900">Enter a keyword to search</h2>
        <p class="mt-1 text-sm text-slate-600">
          Try searching for a chapter name, subject, formula topic, or exam year.
        </p>

        {#if data.taxonomy.length > 0}
          <div class="mt-5 flex flex-wrap items-center justify-center gap-2">
            {#each data.taxonomy as board (board.slug)}
              <a
                href={resolvePublicPath(`/${board.slug}`)}
                class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50
                    hover:text-emerald-800"
              >
                Browse {board.name}
              </a>
            {/each}
          </div>
        {/if}
      </div>
    {:else if data.items.length === 0}
      <div class="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 class="text-base font-semibold text-slate-900">
          No results found for "{data.filters.q}"
        </h2>
        <p class="mt-1 text-sm text-slate-600">
          Try simpler keywords or clear board/class filters to broaden your search.
        </p>
      </div>
    {:else}
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p>
          Showing <strong class="text-slate-900">{data.items.length}</strong> of
          <strong class="text-slate-900">{data.total}</strong> result{data.total === 1 ? "" : "s"}
          for "<strong class="text-slate-900">{data.filters.q}</strong>"
        </p>
        <span class="text-xs text-slate-500">Page {data.page} of {data.totalPages}</span>
      </div>

      <div class="flex flex-col gap-4">
        {#each data.items as item (`${item.entityType}-${item.entityId}`)}
          <article
            class="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-300"
          >
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                {formatContentCategory(item.entityType)}
              </span>
              <span class="font-mono text-slate-500 uppercase">
                {item.boardSlug} / {item.gradeSlug} / {item.subjectSlug}
              </span>
            </div>

            <h2 class="mt-2 text-lg font-bold text-slate-900">
              <a
                href={resolvePublicPath(item.urlPath)}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                {item.title}
              </a>
            </h2>

            {#if item.snippetTokens.length > 0}
              <p class="mt-1.5 text-sm leading-relaxed text-slate-600">
                {#each item.snippetTokens as token, idx (idx)}
                  {#if token.highlighted}
                    <mark class="rounded bg-amber-100 px-0.5 font-medium text-slate-900">
                      {token.text}
                    </mark>
                  {:else}
                    {token.text}
                  {/if}
                {/each}
              </p>
            {/if}
          </article>
        {/each}
      </div>

      {#if data.totalPages > 1}
        <div class="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
          <form method="GET" action={resolvePublicPath("/search")}>
            <input type="hidden" name="q" value={data.filters.q} />
            <input type="hidden" name="type" value={data.filters.type} />
            <input type="hidden" name="board" value={data.filters.board} />
            <input type="hidden" name="grade" value={data.filters.grade} />
            <input type="hidden" name="subject" value={data.filters.subject} />
            <input type="hidden" name="page" value={String(Math.max(1, data.page - 1))} />
            <button
              type="submit"
              disabled={data.page <= 1}
              class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50
                  disabled:pointer-events-none disabled:opacity-45"
            >
              <ChevronLeftIcon class="size-4" aria-hidden="true" />
              Previous
            </button>
          </form>

          <span class="text-sm text-slate-600">Page {data.page} of {data.totalPages}</span>

          <form method="GET" action={resolvePublicPath("/search")}>
            <input type="hidden" name="q" value={data.filters.q} />
            <input type="hidden" name="type" value={data.filters.type} />
            <input type="hidden" name="board" value={data.filters.board} />
            <input type="hidden" name="grade" value={data.filters.grade} />
            <input type="hidden" name="subject" value={data.filters.subject} />
            <input
              type="hidden"
              name="page"
              value={String(Math.min(data.totalPages, data.page + 1))}
            />
            <button
              type="submit"
              disabled={data.page >= data.totalPages}
              class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50
                  disabled:pointer-events-none disabled:opacity-45"
            >
              Next
              <ChevronRightIcon class="size-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      {/if}
    {/if}
  </div>
</div>
