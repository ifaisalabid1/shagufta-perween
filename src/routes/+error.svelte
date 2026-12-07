<script lang="ts">
  import "./public.css";
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import CompassIcon from "@lucide/svelte/icons/compass";
  import HomeIcon from "@lucide/svelte/icons/home";
  import MailIcon from "@lucide/svelte/icons/mail";
  import SearchIcon from "@lucide/svelte/icons/search";
  import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
  import { page } from "$app/state";
  import { resolvePublicPath } from "#lib/utils/paths.ts";

  const statusCode = $derived(page.status);
  const isNotFound = $derived(statusCode === 404);
  const heading = $derived(
    isNotFound
      ? "Page not found"
      : statusCode >= 500
        ? "Something went wrong"
        : "Unable to load page"
  );
  const description = $derived(
    isNotFound
      ? "The study guide, worksheet, or quiz link you followed may have moved or is not published yet."
      : page.error?.message || "An unexpected error occurred while loading this page."
  );

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    }
  }
</script>

<svelte:head>
  <title>{statusCode} — {heading}</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div
  class="bg-academic-grid flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
>
  <main
    class="shadow-soft w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 dark:border-slate-800 dark:bg-slate-900"
  >
    <div class="flex flex-col items-center text-center">
      <div
        class={`flex size-14 items-center justify-center rounded-2xl ${
          isNotFound
            ? "bg-brand-50 text-brand-600 dark:bg-brand-900/50 dark:text-brand-400"
            : "bg-rose-50 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400"
        }`}
      >
        {#if isNotFound}
          <CompassIcon class="size-7" aria-hidden="true" />
        {:else}
          <TriangleAlertIcon class="size-7" aria-hidden="true" />
        {/if}
      </div>

      <span
        class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 mt-5 inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wider uppercase tabular-nums"
      >
        Error {statusCode}
      </span>

      <h1
        class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
      >
        {heading}
      </h1>

      <p
        class="mt-3 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300"
      >
        {description}
      </p>
    </div>

    <form
      method="GET"
      action={resolvePublicPath("/search")}
      class="mt-7 flex flex-col gap-2 sm:flex-row"
    >
      <div class="relative flex-1">
        <SearchIcon
          class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          name="q"
          type="search"
          placeholder="Search NCERT solutions, PDFs, MCQs..."
          class="focus:ring-brand-600 h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2
              focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
      </div>
      <button
        type="submit"
        class="bg-brand-600 hover:bg-brand-700 inline-flex h-11 items-center justify-center rounded-2xl px-5 text-sm font-semibold text-white transition-colors"
      >
        Search Catalog
      </button>
    </form>

    <div class="mt-7 flex flex-wrap items-center justify-center gap-3">
      <a
        href={resolvePublicPath("/")}
        class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
      >
        <HomeIcon class="size-4" aria-hidden="true" />
        <span>Back to Homepage</span>
      </a>

      <button
        type="button"
        onclick={goBack}
        class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100
            dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <ArrowLeftIcon class="size-4" aria-hidden="true" />
        <span>Go Back</span>
      </button>
    </div>

    <nav
      aria-label="Helpful Study Links"
      class="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-200 pt-6 text-xs font-semibold text-slate-600 dark:border-slate-800
          dark:text-slate-400"
    >
      <a
        href={resolvePublicPath("/search?type=resource")}
        class="hover:text-brand-600 dark:hover:text-brand-400 inline-flex items-center gap-1.5 transition-colors"
      >
        <BookOpenIcon class="size-3.5" aria-hidden="true" />
        <span>PDF Study Materials</span>
      </a>
      <a
        href={resolvePublicPath("/search?type=mcq")}
        class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
      >
        Online MCQ Tests
      </a>
      <a
        href={resolvePublicPath("/contact")}
        class="hover:text-brand-600 dark:hover:text-brand-400 inline-flex items-center gap-1.5 transition-colors"
      >
        <MailIcon class="size-3.5" aria-hidden="true" />
        <span>Report Broken Link</span>
      </a>
    </nav>
  </main>
</div>
