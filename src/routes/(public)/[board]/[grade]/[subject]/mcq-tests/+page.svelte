<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import SigmaIcon from "@lucide/svelte/icons/sigma";
  import TargetIcon from "@lucide/svelte/icons/target";
  import TimerIcon from "@lucide/svelte/icons/timer";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import type { McqDifficulty } from "#lib/server/db/schema/mcq.ts";
  import { formatCompactNumber, resolvePublicPath } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  type DifficultyFilter = "all" | McqDifficulty;
  let activeDifficulty = $state<DifficultyFilter>("all");

  const DIFFICULTY_BADGE_CLASSES: Record<McqDifficulty, string> = {
    easy: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    medium: "bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    hard: "bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
  };

  const counts = $derived({
    all: data.mcqTests.length,
    easy: data.mcqTests.filter((t) => t.difficulty === "easy").length,
    medium: data.mcqTests.filter((t) => t.difficulty === "medium").length,
    hard: data.mcqTests.filter((t) => t.difficulty === "hard").length
  });

  const filteredTests = $derived(
    activeDifficulty === "all"
      ? data.mcqTests
      : data.mcqTests.filter((test) => test.difficulty === activeDifficulty)
  );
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
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span
            class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 inline-block rounded-lg px-2.5 py-1 font-semibold"
          >
            {data.board.shortName} &middot; {data.grade.shortName} &middot; {data.subject.name}
          </span>
          {#if data.activeChapter}
            <span
              class="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              Ch {data.activeChapter.chapterNumber}: {data.activeChapter.name}
            </span>
          {/if}
        </div>

        <h1
          class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
        >
          {data.grade.name}
          {data.subject.name} MCQ Practice Tests
        </h1>

        <p class="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          Interactive chapter-wise online quizzes with instant answer checking, score breakdowns,
          and detailed solution explanations.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <div
          class="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-center dark:border-slate-800 dark:bg-slate-900"
        >
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Practice Tests</p>
          <p
            class="font-display text-lg font-extrabold text-slate-900 tabular-nums dark:text-white"
          >
            {data.mcqTests.length}
          </p>
        </div>

        <div
          class="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-center dark:border-slate-800 dark:bg-slate-900"
        >
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Questions</p>
          <p
            class="font-display text-lg font-extrabold text-slate-900 tabular-nums dark:text-white"
          >
            {data.totalQuestions}
          </p>
        </div>

        <a
          href={resolvePublicPath(data.subjectPath)}
          class="hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 inline-flex items-center gap-1.5 rounded-2xl border border-slate-200
              bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeftIcon class="size-3.5" aria-hidden="true" />
          <span>Subject Hub</span>
        </a>
      </div>
    </div>
  </section>

  {#if data.chapters.length > 0}
    <section aria-labelledby="mcq-chapter-filter-heading" class="mt-6">
      <h2
        id="mcq-chapter-filter-heading"
        class="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
      >
        Filter by Chapter
      </h2>
      <div class="mt-2.5 flex flex-wrap gap-2">
        <a
          href={resolvePublicPath(data.mcqListPath)}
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
            href={resolvePublicPath(`${data.mcqListPath}?chapter=${encodeURIComponent(ch.slug)}`)}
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
    class="mt-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4 dark:border-slate-800"
  >
    {#each [{ key: "all", label: `All (${counts.all})` }, { key: "easy", label: `Easy (${counts.easy})` }, { key: "medium", label: `Medium (${counts.medium})` }, { key: "hard", label: `Hard (${counts.hard})` }] as tab (tab.key)}
      <button
        type="button"
        onclick={() => {
          activeDifficulty = tab.key as DifficultyFilter;
        }}
        class={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
          activeDifficulty === tab.key
            ? "bg-brand-600 text-white shadow-xs"
            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        }`}
      >
        {tab.label}
      </button>
    {/each}
  </div>

  {#if filteredTests.length === 0}
    <div
      class="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"
    >
      <p class="text-sm text-slate-600 dark:text-slate-400">
        No published MCQ practice tests match the selected filter right now.
      </p>
      <div class="mt-4 flex flex-wrap items-center justify-center gap-3">
        {#if activeDifficulty !== "all"}
          <button
            type="button"
            onclick={() => {
              activeDifficulty = "all";
            }}
            class="bg-brand-600 hover:bg-brand-700 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors"
          >
            Show All Difficulty Levels
          </button>
        {/if}
        {#if data.activeChapter}
          <a
            href={resolvePublicPath(data.mcqListPath)}
            class="hover:border-brand-300 hover:text-brand-600 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>View All Chapters</span>
            <ArrowRightIcon class="size-3.5" aria-hidden="true" />
          </a>
        {/if}
      </div>
    </div>
  {:else}
    <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {#each filteredTests as test (test.id)}
        <article
          class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span
                class={`rounded-md px-2 py-0.5 font-semibold capitalize ${DIFFICULTY_BADGE_CLASSES[test.difficulty]}`}
              >
                {test.difficulty}
              </span>

              {#if test.hasMath}
                <span
                  class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium"
                >
                  <SigmaIcon class="size-3" aria-hidden="true" />
                  <span>KaTeX</span>
                </span>
              {/if}
            </div>

            <h2
              class="font-display mt-3 text-base leading-snug font-bold text-slate-900 dark:text-white"
            >
              <a
                href={resolvePublicPath(test.urlPath)}
                class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
              >
                {test.title}
              </a>
            </h2>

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

            <div
              class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400"
            >
              <span class="inline-flex items-center gap-1 tabular-nums">
                <HelpCircleIcon class="size-3.5" aria-hidden="true" />
                <span>{test.questionCount} Qs</span>
              </span>

              <span class="inline-flex items-center gap-1 tabular-nums">
                <TimerIcon class="size-3.5" aria-hidden="true" />
                <span>{test.timeLimitMinutes ? `${test.timeLimitMinutes} min` : "Untimed"}</span>
              </span>

              <span class="inline-flex items-center gap-1 tabular-nums">
                <TargetIcon class="size-3.5" aria-hidden="true" />
                <span>Pass {test.passPercentage}%</span>
              </span>
            </div>
          </div>

          <div
            class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <span class="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {formatCompactNumber(test.attemptCount)} attempts
            </span>

            <a
              href={resolvePublicPath(test.urlPath)}
              class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors"
            >
              <span>Start Quiz</span>
              <ArrowRightIcon class="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</div>
