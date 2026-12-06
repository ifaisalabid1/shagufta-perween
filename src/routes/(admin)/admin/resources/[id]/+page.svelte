<script lang="ts">
  import ResourceEditorForm from "#lib/components/admin/ResourceEditorForm.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<ResourceEditorForm
  mode="edit"
  action="?/save"
  tree={data.tree}
  pdfAssets={data.pdfAssets}
  publicImages={data.publicImages}
  initial={data.resource}
  savedBanner={data.saved}
/>
