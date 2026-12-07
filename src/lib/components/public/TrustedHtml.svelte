<script lang="ts">
  interface Props {
    html: string;
    compact?: boolean;
    class?: string;
  }

  let { html, compact = false, class: className = "" }: Props = $props();

  const baseClass = $derived(
    compact
      ? "prose prose-sm prose-slate max-w-none dark:prose-invert prose-a:text-brand-600 dark:prose-a:text-brand-400 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0"
      : "prose prose-slate max-w-none dark:prose-invert prose-headings:font-display prose-headings:scroll-mt-24 prose-a:text-brand-600 dark:prose-a:text-brand-400 prose-img:rounded-2xl prose-pre:rounded-xl prose-table:block prose-table:overflow-x-auto"
  );
</script>

{#if html.trim().length > 0}
  <div class={className ? `${baseClass} ${className}` : baseClass}>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html html}
  </div>
{/if}
