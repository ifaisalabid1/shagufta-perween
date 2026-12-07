<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import CalendarIcon from "@lucide/svelte/icons/calendar";
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import ClockIcon from "@lucide/svelte/icons/clock";
  import EyeIcon from "@lucide/svelte/icons/eye";
  import ListIcon from "@lucide/svelte/icons/list";
  import SigmaIcon from "@lucide/svelte/icons/sigma";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import KatexStyles from "#lib/components/public/KatexStyles.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import TrustedHtml from "#lib/components/public/TrustedHtml.svelte";
  import {
    formatCompactNumber,
    formatContentCategory,
    resolvePublicPath
  } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const categoryLabel = $derived(formatContentCategory(data.article.articleType));
  const hasToc = $derived(data.article.tocJson.length > 0);
  const displayDate = $derived(data.article.updatedAt ?? data.article.publishedAt);

  function formatDate(value: Date | string | null): string | null {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
  }
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />
<KatexStyles enabled={data.article.hasMath} />

<div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs items={data.breadcrumbs} />

  <header
    class="from-brand-50/75 shadow-soft dark:from-brand-950/60 rounded-3xl border border-slate-200 bg-gradient-to-br via-white to-slate-50 p-6 sm:p-8 dark:border-slate-800
        dark:via-slate-900 dark:to-slate-900"
  >
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <span
        class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold"
      >
        <BookOpenIcon class="size-3.5" aria-hidden="true" />
        <span>{categoryLabel}</span>
      </span>

      <span
        class="inline-block rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
      >
        {data.board.shortName} &middot; {data.grade.shortName} &middot; {data.subject.name}
      </span>

      {#if data.chapter && data.chapterFilterPath}
        <a
          href={resolvePublicPath(data.chapterFilterPath)}
          class="hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 inline-block rounded-lg border border-slate-200 bg-white px-2.5 py-1
              font-medium text-slate-600 transition-colors dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          Ch {data.chapter.chapterNumber}: {data.chapter.name}
        </a>
      {/if}

      {#if data.article.hasMath}
        <span
          class="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-medium text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
        >
          <SigmaIcon class="size-3.5" aria-hidden="true" />
          <span>KaTeX Formulas</span>
        </span>
      {/if}
    </div>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      {data.article.title}
    </h1>

    {#if data.article.summary}
      <p class="mt-3 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
        {data.article.summary}
      </p>
    {/if}

    <div
      class="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200/80 pt-4 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400"
    >
      <span class="inline-flex items-center gap-1.5">
        <ClockIcon class="size-3.5" aria-hidden="true" />
        <span>{data.article.readingTimeMin} min read</span>
      </span>

      <span class="inline-flex items-center gap-1.5 tabular-nums">
        <EyeIcon class="size-3.5" aria-hidden="true" />
        <span>{formatCompactNumber(data.article.viewCount)} views</span>
      </span>

      {#if formatDate(displayDate)}
        <span class="inline-flex items-center gap-1.5">
          <CalendarIcon class="size-3.5" aria-hidden="true" />
          <span>Updated {formatDate(displayDate)}</span>
        </span>
      {/if}
    </div>
  </header>

  {#if data.coverImage}
    <figure
      class="shadow-soft mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <img
        src={data.coverImage.src}
        srcset={data.coverImage.srcset}
        sizes={data.coverImage.sizes}
        alt={data.article.title}
        loading="eager"
        decoding="async"
        class="max-h-[420px] w-full object-cover"
      />
    </figure>
  {/if}

  <div
    class={`mt-8 ${hasToc ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]" : "mx-auto max-w-4xl"}`}
  >
    <div class="min-w-0 space-y-8">
      {#if hasToc}
        <details
          class="shadow-soft rounded-2xl border border-slate-200 bg-white p-4 lg:hidden dark:border-slate-800 dark:bg-slate-900"
        >
          <summary
            class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-900 dark:text-white"
          >
            <span class="inline-flex items-center gap-2">
              <ListIcon class="text-brand-600 dark:text-brand-400 size-4" aria-hidden="true" />
              <span>Table of Contents ({data.article.tocJson.length})</span>
            </span>
            <ChevronDownIcon class="size-4 text-slate-400" aria-hidden="true" />
          </summary>

          <nav
            aria-label="Table of contents"
            class="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800"
          >
            <ul class="space-y-1.5 text-sm">
              {#each data.article.tocJson as item (item.id)}
                <li class={item.level === 3 ? "pl-4" : ""}>
                  <a
                    href={`#${item.id}`}
                    class="hover:text-brand-600 dark:hover:text-brand-400 block rounded-lg px-2 py-1 text-slate-600 transition-colors dark:text-slate-300"
                  >
                    {item.text}
                  </a>
                </li>
              {/each}
            </ul>
          </nav>
        </details>
      {/if}

      <article
        class="shadow-soft rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 lg:p-10 dark:border-slate-800 dark:bg-slate-900"
      >
        <TrustedHtml html={data.article.bodyHtml} />
      </article>

      {#if data.article.faqJson.length > 0}
        <section
          aria-labelledby="article-faq-heading"
          class="shadow-soft rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2
            id="article-faq-heading"
            class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Frequently Asked Questions
          </h2>

          <div class="mt-5 space-y-3">
            {#each data.article.faqJson as faq, idx (idx)}
              <details
                class="group rounded-2xl border border-slate-200 bg-slate-50/70 p-4 open:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:open:bg-slate-900"
              >
                <summary
                  class="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 dark:text-white"
                >
                  <span>{faq.question}</span>
                  <ChevronDownIcon
                    class="size-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p class="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {faq.answer}
                </p>
              </details>
            {/each}
          </div>
        </section>
      {/if}
    </div>

    {#if hasToc}
      <aside class="hidden lg:block">
        <div class="sticky top-24 space-y-5">
          <div
            class="shadow-soft rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2
              class="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
            >
              <ListIcon class="text-brand-600 dark:text-brand-400 size-3.5" aria-hidden="true" />
              <span>On This Page</span>
            </h2>

            <nav aria-label="Table of contents" class="mt-3 max-h-[60vh] overflow-y-auto">
              <ul class="space-y-1 text-xs">
                {#each data.article.tocJson as item (item.id)}
                  <li class={item.level === 3 ? "pl-3" : ""}>
                    <a
                      href={`#${item.id}`}
                      class="hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60 dark:hover:text-brand-300 block rounded-lg px-2.5 py-1.5 leading-snug text-slate-600
                          transition-colors dark:text-slate-300"
                    >
                      {item.text}
                    </a>
                  </li>
                {/each}
              </ul>
            </nav>
          </div>

          <div
            class="shadow-soft rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {data.board.shortName} &middot; {data.grade.shortName}
            </p>
            <p class="font-display mt-1 text-sm font-bold text-slate-900 dark:text-white">
              {data.subject.name}
            </p>
            <a
              href={resolvePublicPath(data.subjectPath)}
              class="text-brand-600 hover:text-brand-700 dark:text-brand-400 mt-3 inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <ArrowLeftIcon class="size-3.5" aria-hidden="true" />
              <span>All {data.subject.name} Materials</span>
            </a>
          </div>
        </div>
      </aside>
    {/if}
  </div>

  {#if data.relatedArticles.length > 0}
    <section
      aria-labelledby="related-articles-heading"
      class="mt-12 border-t border-slate-200 pt-8 dark:border-slate-800"
    >
      <div class="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h2
          id="related-articles-heading"
          class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
        >
          More {data.subject.name} Study Guides
        </h2>
        <a
          href={resolvePublicPath(data.subjectPath)}
          class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <span>Explore {data.subject.name}</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      </div>

      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {#each data.relatedArticles as item (item.id)}
          <article
            class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors
                dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span
                  class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-md px-2 py-0.5 font-semibold"
                >
                  {formatContentCategory(item.articleType)}
                </span>
                {#if item.hasMath}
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
                  href={resolvePublicPath(item.urlPath)}
                  class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  {item.title}
                </a>
              </h3>

              {#if item.summary}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {item.summary}
                </p>
              {/if}
            </div>

            <div
              class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"
            >
              <span class="inline-flex items-center gap-1">
                <ClockIcon class="size-3.5" aria-hidden="true" />
                <span>{item.readingTimeMin} min read</span>
              </span>
              <a
                href={resolvePublicPath(item.urlPath)}
                class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1 font-semibold"
              >
                <span>Read Guide</span>
                <ArrowRightIcon class="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {:else if !hasToc}
    <div class="mx-auto mt-8 max-w-4xl">
      <a
        href={resolvePublicPath(data.subjectPath)}
        class="hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 inline-flex items-center gap-2 rounded-xl border border-slate-200
            bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
      >
        <ArrowLeftIcon class="size-4" aria-hidden="true" />
        <span>Back to {data.grade.shortName} {data.subject.name}</span>
      </a>
    </div>
  {/if}
</div>
