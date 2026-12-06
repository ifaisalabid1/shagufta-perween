<script lang="ts">
  import ArticleEditorForm from "#lib/components/admin/ArticleEditorForm.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<ArticleEditorForm mode="create" tree={data.tree} publicImages={data.publicImages} />
