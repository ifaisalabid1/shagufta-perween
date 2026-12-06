<script lang="ts">
  import McqTestEditorForm from "#lib/components/admin/McqTestEditorForm.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<McqTestEditorForm mode="create" tree={data.tree} />
