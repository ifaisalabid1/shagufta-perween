<script lang="ts">
  import katexCssUrl from "katex/dist/katex.min.css?url";

  interface Props {
    enabled: boolean;
  }

  let { enabled }: Props = $props();
</script>

<svelte:head>
  {#if enabled}
    <link rel="stylesheet" href={katexCssUrl} />
  {/if}
</svelte:head>
