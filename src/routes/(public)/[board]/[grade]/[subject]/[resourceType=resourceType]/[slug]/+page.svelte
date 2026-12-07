<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import CalendarIcon from "@lucide/svelte/icons/calendar";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import DownloadIcon from "@lucide/svelte/icons/download";
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import FileCheckIcon from "@lucide/svelte/icons/file-check";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import KatexStyles from "#lib/components/public/KatexStyles.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import TrustedHtml from "#lib/components/public/TrustedHtml.svelte";
  import {
    formatCompactNumber,
    formatContentCategory,
    formatFileSize,
    resolvePublicPath
  } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const categoryLabel = $derived(formatContentCategory(data.resource.resourceType));
  const hasNotes = $derived(data.resource.bodyHtml.trim().length > 0);
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />
<KatexStyles enabled={data.resource.hasMath} />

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
        <FileTextIcon class="size-3.5" aria-hidden="true" />
        <span>{categoryLabel}</span>
      </span>

      <span
        class="inline-block rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
      >
        {data.board.shortName} &middot; {data.grade.shortName} &middot; {data.subject.name}
      </span>

      {#if data.resource.academicYear}
        <span
          class="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <CalendarIcon class="size-3.5" aria-hidden="true" />
          <span>{data.resource.academicYear}</span>
        </span>
      {/if}

      {#if data.resource.hasSolutions}
        <span
          class="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
        >
          <CircleCheckIcon class="size-3.5" aria-hidden="true" />
          <span>With Solutions</span>
        </span>
      {/if}

      {#if data.chapter && data.chapterFilterPath}
        <a
          href={resolvePublicPath(data.chapterFilterPath)}
          class="hover:border-brand-300 hover:text-brand-600 dark:hover:border-brand-700 dark:hover:text-brand-400 inline-block rounded-lg border border-slate-200 bg-white px-2.5 py-1
              font-medium text-slate-600 transition-colors dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          Ch {data.chapter.chapterNumber}: {data.chapter.name}
        </a>
      {/if}
    </div>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      {data.resource.title}
    </h1>

    {#if data.resource.description}
      <p class="mt-3 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
        {data.resource.description}
      </p>
    {/if}
  </header>

  <section
    aria-labelledby="pdf-download-heading"
    class="shadow-soft mt-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
  >
    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center">
      <div>
        <h2
          id="pdf-download-heading"
          class="font-display text-lg font-bold text-slate-900 dark:text-white"
        >
          Printable PDF Document Details
        </h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Verified exam-ready PDF hosted cleanly for instant download and browser preview.
        </p>

        <dl class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div
            class="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">File Size</dt>
            <dd class="mt-1 text-base font-bold text-slate-900 tabular-nums dark:text-white">
              {data.pdfAsset ? formatFileSize(data.pdfAsset.sizeBytes) : "PDF"}
            </dd>
          </div>

          <div
            class="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">Pages</dt>
            <dd class="mt-1 text-base font-bold text-slate-900 tabular-nums dark:text-white">
              {data.pdfAsset?.pageCount ? `${data.pdfAsset.pageCount} pp.` : "PDF"}
            </dd>
          </div>

          <div
            class="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">Downloads</dt>
            <dd class="mt-1 text-base font-bold text-slate-900 tabular-nums dark:text-white">
              {formatCompactNumber(data.resource.downloadCount)}
            </dd>
          </div>

          <div
            class="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <dt class="text-xs font-medium text-slate-500 dark:text-slate-400">Format</dt>
            <dd class="mt-1 text-base font-bold text-slate-900 dark:text-white">PDF</dd>
          </div>
        </dl>

        {#if data.pdfAsset?.fileName}
          <p class="mt-3 truncate text-xs text-slate-500 dark:text-slate-400">
            File: <span class="font-medium text-slate-700 dark:text-slate-300">
              {data.pdfAsset.fileName}
            </span>
          </p>
        {/if}
      </div>

      <div class="flex flex-col gap-3">
        <a
          href={data.primaryDownloadUrl}
          rel="external"
          class="bg-brand-600 hover:bg-brand-700 shadow-glow inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold text-white transition-colors"
        >
          <DownloadIcon class="size-4" aria-hidden="true" />
          <span>Download PDF</span>
        </a>

        <a
          href={data.inlinePreviewUrl}
          target="_blank"
          rel="external noopener noreferrer"
          class="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 transition-colors
              hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ExternalLinkIcon class="size-4" aria-hidden="true" />
          <span>Preview in Browser</span>
        </a>

        {#if data.solutionDownloadUrl}
          <a
            href={data.solutionDownloadUrl}
            rel="external"
            class="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700 transition-colors
                hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
          >
            <FileCheckIcon class="size-4" aria-hidden="true" />
            <span>
              Download Answer Key / Solutions
              {#if data.solutionAsset}
                ({formatFileSize(data.solutionAsset.sizeBytes)})
              {/if}
            </span>
          </a>
        {/if}
      </div>
    </div>
  </section>

  {#if hasNotes}
    <section
      aria-labelledby="resource-overview-heading"
      class="shadow-soft mt-8 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 lg:p-10 dark:border-slate-800 dark:bg-slate-900"
    >
      <h2
        id="resource-overview-heading"
        class="font-display mb-5 text-xl font-bold tracking-tight text-slate-900 dark:text-white"
      >
        Overview &amp; Instructions
      </h2>
      <TrustedHtml html={data.resource.bodyHtml} />
    </section>
  {/if}

  {#if data.relatedResources.length > 0}
    <section
      aria-labelledby="related-resources-heading"
      class="mt-12 border-t border-slate-200 pt-8 dark:border-slate-800"
    >
      <div class="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h2
          id="related-resources-heading"
          class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
        >
          More {data.subject.name} PDFs
        </h2>
        <a
          href={resolvePublicPath(data.subjectPath)}
          class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <span>All {data.subject.name} Materials</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      </div>

      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {#each data.relatedResources as item (item.id)}
          <article
            class="shadow-soft hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors
                dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span
                  class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-md px-2 py-0.5 font-semibold"
                >
                  {formatContentCategory(item.resourceType)}
                </span>
                {#if item.academicYear}
                  <span
                    class="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {item.academicYear}
                  </span>
                {/if}
                {#if item.hasSolutions}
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
                  href={resolvePublicPath(item.urlPath)}
                  class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  {item.title}
                </a>
              </h3>

              {#if item.description}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              {/if}
            </div>

            <div
              class="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
            >
              <a
                href={resolvePublicPath(item.urlPath)}
                class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700
                    transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <span>Details</span>
              </a>
              <a
                href={item.downloadUrl}
                rel="external"
                class="bg-brand-600 hover:bg-brand-700 inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors"
              >
                <DownloadIcon class="size-3.5" aria-hidden="true" />
                <span>Download</span>
              </a>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {:else}
    <div class="mt-8">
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
