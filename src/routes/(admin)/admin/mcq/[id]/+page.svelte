<script lang="ts">
  import McqQuestionBuilder from "#lib/components/admin/McqQuestionBuilder.svelte";
  import McqTestEditorForm from "#lib/components/admin/McqTestEditorForm.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<div class="flex flex-col gap-8">
  <McqTestEditorForm
    mode="edit"
    action="?/saveTest"
    tree={data.tree}
    initial={data.test}
    savedBanner={data.saved}
  />

  <McqQuestionBuilder questions={data.questions} publicImages={data.publicImages} />
</div>
