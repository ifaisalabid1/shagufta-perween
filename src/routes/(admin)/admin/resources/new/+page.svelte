<script lang="ts">
  import ResourceEditorForm from "#lib/components/admin/ResourceEditorForm.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<ResourceEditorForm
  mode="create"
  tree={data.tree}
  pdfAssets={data.pdfAssets}
  publicImages={data.publicImages}
/>
