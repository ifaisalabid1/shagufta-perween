<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import AwardIcon from "@lucide/svelte/icons/award";
  import CheckIcon from "@lucide/svelte/icons/check";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import CircleXIcon from "@lucide/svelte/icons/circle-x";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import RotateCcwIcon from "@lucide/svelte/icons/rotate-ccw";
  import SigmaIcon from "@lucide/svelte/icons/sigma";
  import TargetIcon from "@lucide/svelte/icons/target";
  import TimerIcon from "@lucide/svelte/icons/timer";
  import TrophyIcon from "@lucide/svelte/icons/trophy";
  import { enhance } from "$app/forms";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import KatexStyles from "#lib/components/public/KatexStyles.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import TrustedHtml from "#lib/components/public/TrustedHtml.svelte";
  import type { McqDifficulty } from "#lib/server/db/schema/mcq.ts";
  import type { GradedQuestionResult } from "#lib/server/repositories/mcq.repo.ts";
  import { formatCompactNumber, resolvePublicPath } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  const DIFFICULTY_BADGE_CLASSES: Record<McqDifficulty, string> = {
    easy: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    medium: "bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    hard: "bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
  };

  let trackedTestId = $state("");
  let selectedAnswers = $state<Record<string, string>>({});
  let isSubmitting = $state(false);
  let isRetaking = $state(false);
  let attemptKey = $state(0);
  let remainingSeconds = $state<number | null>(null);
  let timedOut = $state(false);
  let quizFormEl = $state<HTMLFormElement | null>(null);

  const activeResult = $derived(
    isRetaking ? null : form && "graded" in form && form.graded ? form.result : null
  );

  const formError = $derived(
    !isRetaking && form && "error" in form && form.error ? form.error : null
  );

  const resultByQuestionId = $derived.by(() => {
    const lookup: Record<string, GradedQuestionResult> = {};
    if (activeResult) {
      for (const item of activeResult.results) {
        lookup[item.questionId] = item;
      }
    }
    return lookup;
  });

  const answeredCount = $derived(
    data.questions.filter((question) => Boolean(selectedAnswers[question.id])).length
  );

  const progressPct = $derived(
    data.questions.length > 0 ? Math.round((answeredCount / data.questions.length) * 100) : 0
  );

  const chapterFilterPath = $derived(
    data.chapter ? `${data.mcqListPath}?chapter=${encodeURIComponent(data.chapter.slug)}` : null
  );

  $effect(() => {
    if (trackedTestId !== data.test.id) {
      trackedTestId = data.test.id;
      selectedAnswers = {};
      isRetaking = false;
      timedOut = false;
      attemptKey = 0;
    }
  });

  $effect(() => {
    const limitMinutes = data.test.timeLimitMinutes;
    const initialSeconds = attemptKey >= 0 && limitMinutes ? limitMinutes * 60 : null;

    if (!initialSeconds || activeResult || data.questions.length === 0) {
      remainingSeconds = null;
      return;
    }

    let current = initialSeconds;
    remainingSeconds = current;

    const timerId = setInterval(() => {
      current -= 1;
      remainingSeconds = Math.max(0, current);
      if (current <= 0) {
        clearInterval(timerId);
        timedOut = true;
        if (!isSubmitting) {
          quizFormEl?.requestSubmit();
        }
      }
    }, 1000);

    return () => {
      clearInterval(timerId);
    };
  });

  function formatClock(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function handleRetake() {
    selectedAnswers = {};
    isRetaking = true;
    timedOut = false;
    attemptKey += 1;
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />
<KatexStyles enabled={data.test.hasMath} />

<div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs items={data.breadcrumbs} />

  <header
    class="from-brand-50/75 shadow-soft dark:from-brand-950/60 rounded-3xl border border-slate-200 bg-gradient-to-br via-white to-slate-50 p-6 sm:p-8 dark:border-slate-800
        dark:via-slate-900 dark:to-slate-900"
  >
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <span
        class={`inline-block rounded-lg px-2.5 py-1 font-semibold capitalize ${DIFFICULTY_BADGE_CLASSES[data.test.difficulty]}`}
      >
        {data.test.difficulty} Level
      </span>

      <span
        class="inline-block rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
      >
        {data.board.shortName} &middot; {data.grade.shortName} &middot; {data.subject.name}
      </span>

      {#if data.chapter && chapterFilterPath}
        <a
          href={resolvePublicPath(chapterFilterPath)}
          class="hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 inline-block rounded-lg border border-slate-200 bg-white px-2.5 py-1
              font-medium text-slate-600 transition-colors dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          Ch {data.chapter.chapterNumber}: {data.chapter.name}
        </a>
      {/if}

      {#if data.test.hasMath}
        <span
          class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium"
        >
          <SigmaIcon class="size-3.5" aria-hidden="true" />
          <span>KaTeX Equations</span>
        </span>
      {/if}
    </div>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      {data.test.title}
    </h1>

    {#if data.test.description}
      <p class="mt-3 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
        {data.test.description}
      </p>
    {/if}

    <div
      class="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200/80 pt-4 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400"
    >
      <span class="inline-flex items-center gap-1.5 tabular-nums">
        <HelpCircleIcon class="size-3.5" aria-hidden="true" />
        <span>{data.questions.length} Questions</span>
      </span>

      <span class="inline-flex items-center gap-1.5 tabular-nums">
        <AwardIcon class="size-3.5" aria-hidden="true" />
        <span>{data.totalMarks} Total Marks</span>
      </span>

      <span class="inline-flex items-center gap-1.5 tabular-nums">
        <TimerIcon class="size-3.5" aria-hidden="true" />
        <span>
          {data.test.timeLimitMinutes ? `${data.test.timeLimitMinutes} minutes` : "No time limit"}
        </span>
      </span>

      <span class="inline-flex items-center gap-1.5 tabular-nums">
        <TargetIcon class="size-3.5" aria-hidden="true" />
        <span>Pass: {data.test.passPercentage}%</span>
      </span>

      <span class="tabular-nums">
        {formatCompactNumber(data.test.attemptCount + (activeResult ? 1 : 0))} attempts
      </span>
    </div>
  </header>

  {#if data.questions.length > 0}
    <div
      class="shadow-soft sticky top-20 z-20 mt-6 rounded-2xl border border-slate-200 bg-white/95 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div
          class="flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <span class="tabular-nums">
            {#if activeResult}
              Completed: {activeResult.answeredCount} / {activeResult.totalQuestions} answered
            {:else}
              Answered: {answeredCount} / {data.questions.length} ({progressPct}%)
            {/if}
          </span>
        </div>

        {#if remainingSeconds !== null && !activeResult}
          <div
            class={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold tabular-nums ${
              remainingSeconds <= 60
                ? "bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
                : "bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300"
            }`}
            aria-live="polite"
          >
            <TimerIcon class="size-3.5" aria-hidden="true" />
            <span>Time Left: {formatClock(remainingSeconds)}</span>
          </div>
        {/if}
      </div>

      <div class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          class="bg-brand-600 h-full rounded-full transition-all duration-300"
          style={`width: ${activeResult ? 100 : progressPct}%`}
        ></div>
      </div>
    </div>
  {/if}

  {#if formError}
    <div
      role="alert"
      class="mt-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <CircleAlertIcon class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{formError}</p>
    </div>
  {/if}

  {#if activeResult}
    <section
      aria-labelledby="mcq-result-heading"
      class={`shadow-soft mt-6 rounded-3xl border p-6 sm:p-8 ${
        activeResult.passed
          ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/40"
          : "border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/40"
      }`}
    >
      <div class="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <div class="inline-flex items-center gap-2">
            {#if activeResult.passed}
              <TrophyIcon
                class="size-6 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span
                class="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200"
              >
                Passed Quiz (Target {data.test.passPercentage}%)
              </span>
            {:else}
              <CircleAlertIcon
                class="size-6 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span
                class="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-900/70 dark:text-amber-200"
              >
                Needs Practice (Pass {data.test.passPercentage}%)
              </span>
            {/if}
          </div>

          <h2
            id="mcq-result-heading"
            class="font-display mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white"
          >
            Your Score: {activeResult.score} / {activeResult.totalMarks} ({activeResult.percentage}%)
          </h2>

          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {activeResult.correctCount} of {activeResult.totalQuestions} questions correct ({activeResult.answeredCount}
            answered).
            {#if timedOut}
              <span> Time expired — your selected answers were submitted automatically.</span>
            {/if}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onclick={handleRetake}
            class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            <RotateCcwIcon class="size-4" aria-hidden="true" />
            <span>Retake Test</span>
          </button>

          <a
            href={resolvePublicPath(data.mcqListPath)}
            class="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50
                dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>More MCQ Tests</span>
            <ArrowRightIcon class="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  {/if}

  {#if data.questions.length === 0}
    <div
      class="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"
    >
      <p class="text-sm text-slate-600 dark:text-slate-400">
        Questions for this MCQ test are currently being added. Please check back soon.
      </p>
      <a
        href={resolvePublicPath(data.mcqListPath)}
        class="text-brand-600 dark:text-brand-400 mt-4 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
      >
        <ArrowLeftIcon class="size-4" aria-hidden="true" />
        <span>Back to {data.subject.name} MCQ Tests</span>
      </a>
    </div>
  {:else}
    <form
      method="POST"
      action="?/submit"
      bind:this={quizFormEl}
      use:enhance={() => {
        isSubmitting = true;
        isRetaking = false;
        return async ({ update }) => {
          isSubmitting = false;
          await update({ reset: false });
        };
      }}
      class="mt-6 space-y-6"
    >
      {#each data.questions as question, idx (question.id)}
        {@const graded = resultByQuestionId[question.id]}
        {@const chosenId = graded
          ? graded.selectedOptionId
          : (selectedAnswers[question.id] ?? null)}

        <fieldset
          class={`shadow-soft rounded-3xl border bg-white p-5 sm:p-7 dark:bg-slate-900 ${
            graded
              ? graded.isCorrect
                ? "border-emerald-200 dark:border-emerald-900/60"
                : "border-rose-200 dark:border-rose-900/60"
              : "border-slate-200 dark:border-slate-800"
          }`}
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <legend
              class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-lg px-2.5 py-1 text-xs font-bold"
            >
              Question {idx + 1} of {data.questions.length}
            </legend>

            <div class="flex items-center gap-2 text-xs">
              {#if graded}
                {#if graded.isCorrect}
                  <span
                    class="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                  >
                    <CircleCheckIcon class="size-3.5" aria-hidden="true" />
                    <span>Correct (+{graded.marksEarned})</span>
                  </span>
                {:else if graded.selectedOptionId}
                  <span
                    class="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
                  >
                    <CircleXIcon class="size-3.5" aria-hidden="true" />
                    <span>Incorrect (0/{graded.marks})</span>
                  </span>
                {:else}
                  <span
                    class="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                  >
                    <CircleAlertIcon class="size-3.5" aria-hidden="true" />
                    <span>Unanswered (0/{graded.marks})</span>
                  </span>
                {/if}
              {:else}
                <span class="font-medium text-slate-500 tabular-nums dark:text-slate-400">
                  {question.marks}
                  {question.marks === 1 ? "mark" : "marks"}
                </span>
              {/if}
            </div>
          </div>

          <div class="mt-4 text-slate-900 dark:text-slate-100">
            <TrustedHtml html={question.questionHtml} compact />
          </div>

          <div class="mt-5 space-y-2.5">
            {#each question.options as opt (opt.id)}
              {@const isSelected = chosenId === opt.id}
              {@const isCorrectOption = graded ? graded.correctOptionId === opt.id : false}
              {@const isWrongChosen = graded ? isSelected && !isCorrectOption : false}

              <label
                class={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                  isCorrectOption
                    ? "border-emerald-400 bg-emerald-50/80 dark:border-emerald-700 dark:bg-emerald-950/40"
                    : isWrongChosen
                      ? "border-rose-400 bg-rose-50/80 dark:border-rose-700 dark:bg-rose-950/40"
                      : isSelected
                        ? "border-brand-500 bg-brand-50/60 dark:border-brand-600 dark:bg-brand-950/40"
                        : "hover:border-brand-300 border-slate-200 bg-slate-50/50 hover:bg-white dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700  dark:hover:bg-slate-900"
                }`}
              >
                <input
                  type="radio"
                  name={`q_${question.id}`}
                  value={opt.id}
                  checked={selectedAnswers[question.id] === opt.id}
                  disabled={Boolean(activeResult) || isSubmitting}
                  onchange={() => {
                    selectedAnswers[question.id] = opt.id;
                  }}
                  class="text-brand-600 focus:ring-brand-500 mt-1 size-4 shrink-0 border-slate-300"
                />

                <span
                  class={`flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    isCorrectOption
                      ? "bg-emerald-600 text-white"
                      : isWrongChosen
                        ? "bg-rose-600 text-white"
                        : isSelected
                          ? "bg-brand-600 text-white"
                          : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {opt.label}
                </span>

                <div class="min-w-0 flex-1 text-sm text-slate-800 dark:text-slate-200">
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                  {@html opt.html}
                </div>

                {#if isCorrectOption}
                  <span
                    class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckIcon class="size-4" aria-hidden="true" />
                    <span class="hidden sm:inline">Correct</span>
                  </span>
                {:else if isWrongChosen}
                  <span
                    class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    <CircleXIcon class="size-4" aria-hidden="true" />
                    <span class="hidden sm:inline">Your Pick</span>
                  </span>
                {/if}
              </label>
            {/each}
          </div>

          {#if graded && graded.explanationHtml.trim().length > 0}
            <div
              class="mt-5 rounded-2xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <p
                class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
              >
                Explanation
              </p>
              <div class="mt-2">
                <TrustedHtml html={graded.explanationHtml} compact />
              </div>
            </div>
          {/if}
        </fieldset>
      {/each}

      {#if !activeResult}
        <div
          class="shadow-soft flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <p class="text-sm text-slate-600 dark:text-slate-300">
            You have answered <span class="font-bold text-slate-900 tabular-nums dark:text-white">
              {answeredCount}
            </span>
            of <span class="font-bold tabular-nums">{data.questions.length}</span> questions.
          </p>

          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={answeredCount === 0 || isSubmitting}
              onclick={() => {
                selectedAnswers = {};
              }}
              class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed
                  disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Clear Answers
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              class="bg-brand-600 hover:bg-brand-700 shadow-glow rounded-2xl px-6 py-2.5 text-sm font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Grading Answers..." : "Submit Answers"}
            </button>
          </div>
        </div>
      {/if}
    </form>
  {/if}

  <div class="mt-8 flex flex-wrap items-center justify-between gap-4">
    <a
      href={resolvePublicPath(data.mcqListPath)}
      class="hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
    >
      <ArrowLeftIcon class="size-4" aria-hidden="true" />
      <span>All {data.subject.name} MCQ Tests</span>
    </a>

    <a
      href={resolvePublicPath(data.subjectPath)}
      class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1.5 text-sm font-semibold"
    >
      <span>Explore {data.subject.name} Hub</span>
      <ArrowRightIcon class="size-4" aria-hidden="true" />
    </a>
  </div>
</div>
