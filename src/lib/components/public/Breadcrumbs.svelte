<script lang="ts">
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import { resolvePublicPath } from "#lib/utils/paths.ts";

  interface BreadcrumbItem {
    name: string;
    path: string;
  }

  interface Props {
    items: BreadcrumbItem[];
  }

  let { items }: Props = $props();
</script>

{#if items.length > 0}
  <nav aria-label="Breadcrumb" class="mb-6">
    <ol class="flex flex-wrap items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
      {#each items as item, idx (`${item.path}-${idx}`)}
        {@const isLast = idx === items.length - 1}
        <li class="flex items-center gap-1.5">
          {#if idx > 0}
            <ChevronRightIcon
              class="size-3.5 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
          {/if}
          {#if isLast}
            <span class="font-medium text-slate-900 dark:text-white" aria-current="page">
              {item.name}
            </span>
          {:else}
            <a
              href={resolvePublicPath(item.path)}
              class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors hover:underline"
            >
              {item.name}
            </a>
          {/if}
        </li>
      {/each}
    </ol>
  </nav>
{/if}
