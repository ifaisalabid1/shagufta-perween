<script lang="ts">
  import { buildPageTitle, safeJsonLd, type SeoMeta } from "#lib/utils/seo.ts";

  interface Props {
    meta: SeoMeta;
    siteName?: string;
  }

  let { meta, siteName }: Props = $props();

  const fullTitle = $derived(buildPageTitle(meta.title));
  const twitterCard = $derived(meta.ogImage ? "summary_large_image" : "summary");
  const jsonLdScripts = $derived.by(() => {
    if (!meta.jsonLd) return [];
    const list = Array.isArray(meta.jsonLd) ? meta.jsonLd : [meta.jsonLd];
    return list.map((entry) => safeJsonLd(entry));
  });
</script>

<svelte:head>
  <title>{fullTitle}</title>
  <meta name="description" content={meta.description} />
  <link rel="canonical" href={meta.canonical} />

  {#if meta.robots}
    <meta name="robots" content={meta.robots} />
  {/if}

  <meta property="og:type" content={meta.ogType ?? "website"} />
  <meta property="og:title" content={fullTitle} />
  <meta property="og:description" content={meta.description} />
  <meta property="og:url" content={meta.canonical} />
  {#if siteName}
    <meta property="og:site_name" content={siteName} />
  {/if}
  {#if meta.ogImage}
    <meta property="og:image" content={meta.ogImage} />
  {/if}

  <meta name="twitter:card" content={twitterCard} />
  <meta name="twitter:title" content={fullTitle} />
  <meta name="twitter:description" content={meta.description} />
  {#if meta.ogImage}
    <meta name="twitter:image" content={meta.ogImage} />
  {/if}

  {#each jsonLdScripts as scriptJson, idx (idx)}
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html `<script type="application/ld+json">${scriptJson}</${"script"}>`}
  {/each}
</svelte:head>
