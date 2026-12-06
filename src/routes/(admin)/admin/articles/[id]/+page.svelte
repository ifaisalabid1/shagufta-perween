<script lang="ts">
  import ArticleEditorForm from "#lib/components/admin/ArticleEditorForm.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<ArticleEditorForm
  mode="edit"
  action="?/save"
  tree={data.tree}
  publicImages={data.publicImages}
  initial={data.article}
  savedBanner={data.saved}
/>
