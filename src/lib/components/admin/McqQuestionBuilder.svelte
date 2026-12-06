<script lang="ts">
  import { enhance } from "$app/forms";
  import ArrowDownIcon from "@lucide/svelte/icons/arrow-down";
  import ArrowUpIcon from "@lucide/svelte/icons/arrow-up";
  import CheckCircle2Icon from "@lucide/svelte/icons/check-circle-2";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";
  import * as Alert from "#lib/components/ui/alert/index.js";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import RichTextEditor from "#lib/components/admin/RichTextEditor.svelte";
  import type { McqOption } from "#lib/server/db/schema/mcq.ts";

  const EMPTY_DOC = '{"type":"doc","content":[{"type":"paragraph"}]}';
  const LABELS = ["A", "B", "C", "D", "E", "F"] as const;

  export interface PublicImageOption {
    objectKey: string;
    fileName: string;
    altText: string;
    previewUrl: string;
    publicUrl: string;
  }

  export interface McqQuestionItem {
    id: string;
    sortOrder: number;
    questionJson: string;
    optionsJson: McqOption[];
    explanationJson: string;
    hasMath: boolean;
    marks: number;
  }

  interface OptionDraft {
    id: string;
    label: string;
    text: string;
    isCorrect: boolean;
  }

  interface DocNode {
    type?: unknown;
    text?: unknown;
    attrs?: { latex?: unknown };
    content?: DocNode[];
  }

  let {
    questions,
    publicImages
  }: {
    questions: McqQuestionItem[];
    publicImages: PublicImageOption[];
  } = $props();

  let modalOpen = $state(false);
  let modalMode = $state<"create" | "edit">("create");
  let modalKey = $state(0);
  let editingId = $state("");
  let sortOrder = $state(0);
  let marks = $state(1);
  let questionJson = $state(EMPTY_DOC);
  let explanationJson = $state(EMPTY_DOC);
  let optionDrafts = $state<OptionDraft[]>([]);
  let saving = $state(false);
  let modalError = $state<string | null>(null);

  let deleteTarget = $state<{ open: boolean; id: string; number: number }>({
    open: false,
    id: "",
    number: 1
  });
  let deleting = $state(false);

  function extractDocPreview(rawJson: string): string {
    try {
      const doc = JSON.parse(rawJson) as DocNode;
      const parts: string[] = [];

      function walk(node: DocNode) {
        if (typeof node.text === "string") {
          parts.push(node.text);
        }
        if (node.type === "inlineMath" && typeof node.attrs?.latex === "string") {
          parts.push(` $${node.attrs.latex}$ `);
        }
        if (node.type === "blockMath" && typeof node.attrs?.latex === "string") {
          parts.push(` $$${node.attrs.latex}$$ `);
        }
        if (Array.isArray(node.content)) {
          for (const child of node.content) {
            walk(child);
          }
          if (node.type === "paragraph" || node.type === "heading" || node.type === "listItem") {
            parts.push(" ");
          }
        }
      }

      walk(doc);
      return parts.join("").replace(/\s+/g, " ").trim();
    } catch {
      return "";
    }
  }

  function optionHtmlToEditableText(html: string): string {
    if (typeof DOMParser === "undefined") {
      return html
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    const parsed = new DOMParser().parseFromString(html, "text/html");
    for (const block of parsed.querySelectorAll(".katex-display")) {
      const tex =
        block.querySelector('annotation[encoding="application/x-tex"]')?.textContent ?? "";
      block.replaceWith(parsed.createTextNode(tex ? `$$${tex}$$` : ""));
    }
    for (const inline of parsed.querySelectorAll(".katex")) {
      const tex =
        inline.querySelector('annotation[encoding="application/x-tex"]')?.textContent ?? "";
      inline.replaceWith(parsed.createTextNode(tex ? `$${tex}$` : ""));
    }
    return (parsed.body.textContent ?? "").replace(/\s+/g, " ").trim();
  }

  function openCreateQuestion() {
    modalMode = "create";
    editingId = "";
    sortOrder = questions.length + 1;
    marks = 1;
    questionJson = EMPTY_DOC;
    explanationJson = EMPTY_DOC;
    optionDrafts = [
      { id: crypto.randomUUID(), label: "A", text: "", isCorrect: true },
      { id: crypto.randomUUID(), label: "B", text: "", isCorrect: false },
      { id: crypto.randomUUID(), label: "C", text: "", isCorrect: false },
      { id: crypto.randomUUID(), label: "D", text: "", isCorrect: false }
    ];
    modalError = null;
    modalKey += 1;
    modalOpen = true;
  }

  function openEditQuestion(item: McqQuestionItem) {
    modalMode = "edit";
    editingId = item.id;
    sortOrder = item.sortOrder;
    marks = item.marks;
    questionJson = item.questionJson || EMPTY_DOC;
    explanationJson = item.explanationJson || EMPTY_DOC;
    optionDrafts = item.optionsJson.map((opt) => ({
      id: opt.id,
      label: opt.label,
      text: optionHtmlToEditableText(opt.html),
      isCorrect: opt.isCorrect
    }));
    modalError = null;
    modalKey += 1;
    modalOpen = true;
  }

  function setCorrectOption(index: number) {
    optionDrafts = optionDrafts.map((opt, idx) => ({
      ...opt,
      isCorrect: idx === index
    }));
  }

  function addOption() {
    if (optionDrafts.length >= 6) return;
    const nextLabel = LABELS[optionDrafts.length] ?? String(optionDrafts.length + 1);
    optionDrafts = [
      ...optionDrafts,
      { id: crypto.randomUUID(), label: nextLabel, text: "", isCorrect: false }
    ];
  }

  function removeOption(index: number) {
    if (optionDrafts.length <= 2) return;
    const next = optionDrafts.filter((_, idx) => idx !== index);
    if (!next.some((opt) => opt.isCorrect) && next[0]) {
      next[0] = { ...next[0], isCorrect: true };
    }
    optionDrafts = next;
  }

  function buildSwappedIds(index: number, delta: -1 | 1): string {
    const target = index + delta;
    const ids = questions.map((q) => q.id);
    if (target < 0 || target >= ids.length) return JSON.stringify(ids);
    const currentId = ids[index];
    const swapId = ids[target];
    if (currentId && swapId) {
      ids[index] = swapId;
      ids[target] = currentId;
    }
    return JSON.stringify(ids);
  }

  function readFailureError(payload: unknown, fallback: string): string {
    if (
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
    ) {
      return payload.error;
    }
    return fallback;
  }
</script>

<Card.Root>
  <Card.Header class="flex flex-row flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1">
      <Card.Title>Questions ({questions.length})</Card.Title>
      <Card.Description>
        Add multiple-choice questions with rich text, tables, images, and KaTeX formulas (use <code>
          $...$
        </code> inside option fields for inline math).
      </Card.Description>
    </div>

    <Button type="button" onclick={openCreateQuestion}>
      <PlusIcon data-icon="inline-start" />
      Add Question
    </Button>
  </Card.Header>

  <Card.Content>
    {#if questions.length === 0}
      <Empty.Root class="border">
        <Empty.Header>
          <Empty.Media variant="icon">
            <HelpCircleIcon />
          </Empty.Media>
          <Empty.Title>No questions added yet</Empty.Title>
          <Empty.Description>
            Add at least one question before publishing this MCQ practice test.
          </Empty.Description>
        </Empty.Header>
      </Empty.Root>
    {:else}
      <div class="flex flex-col gap-4">
        {#each questions as question, index (question.id)}
          {@const promptPreview = extractDocPreview(question.questionJson)}
          {@const explanationPreview = extractDocPreview(question.explanationJson)}
          <div class="flex flex-col gap-3 rounded-lg border p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <Badge variant="default">Q{index + 1}</Badge>
                <Badge variant="outline">
                  {question.marks}
                  {question.marks === 1 ? "mark" : "marks"}
                </Badge>
                {#if question.hasMath}
                  <Badge variant="secondary">KaTeX</Badge>
                {/if}
              </div>

              <div class="flex items-center gap-1">
                <form method="POST" action="?/reorderQuestions" use:enhance>
                  <input type="hidden" name="questionIds" value={buildSwappedIds(index, -1)} />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="icon-xs"
                    disabled={index === 0}
                    aria-label="Move question {index + 1} up"
                  >
                    <ArrowUpIcon />
                  </Button>
                </form>

                <form method="POST" action="?/reorderQuestions" use:enhance>
                  <input type="hidden" name="questionIds" value={buildSwappedIds(index, 1)} />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="icon-xs"
                    disabled={index === questions.length - 1}
                    aria-label="Move question {index + 1} down"
                  >
                    <ArrowDownIcon />
                  </Button>
                </form>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Edit question {index + 1}"
                  onclick={() => openEditQuestion(question)}
                >
                  <PencilIcon />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Delete question {index + 1}"
                  onclick={() => {
                    deleteTarget = { open: true, id: question.id, number: index + 1 };
                  }}
                >
                  <Trash2Icon />
                </Button>
              </div>
            </div>

            <p class="text-sm font-medium">{promptPreview || "(No question text)"}</p>

            <div class="grid gap-2 sm:grid-cols-2">
              {#each question.optionsJson as option (option.id)}
                <div
                  class="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm {option.isCorrect
                    ? 'border-primary bg-primary/5 font-medium'
                    : 'border-border'}"
                >
                  <Badge variant={option.isCorrect ? "default" : "outline"}>{option.label}</Badge>
                  <span class="min-w-0 flex-1 truncate">
                    {optionHtmlToEditableText(option.html)}
                  </span>
                  {#if option.isCorrect}
                    <CheckCircle2Icon class="size-4 shrink-0 text-primary" />
                  {/if}
                </div>
              {/each}
            </div>

            {#if explanationPreview}
              <p class="text-xs text-muted-foreground">
                <strong>Explanation:</strong>
                {explanationPreview}
              </p>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </Card.Content>
</Card.Root>

<Dialog.Root bind:open={modalOpen}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
    <Dialog.Header>
      <Dialog.Title>{modalMode === "create" ? "Add Question" : "Edit Question"}</Dialog.Title>
      <Dialog.Description>
        Provide the question prompt, 2 to 6 options (select 1 correct answer), and an optional
        explanation.
      </Dialog.Description>
    </Dialog.Header>

    <form
      method="POST"
      action={modalMode === "create" ? "?/createQuestion" : "?/updateQuestion"}
      use:enhance={() => {
        saving = true;
        modalError = null;
        return async ({ result, update }) => {
          saving = false;
          if (result.type === "success") {
            modalOpen = false;
            toast.success(modalMode === "create" ? "Question added" : "Question updated");
            await update();
          } else if (result.type === "failure") {
            modalError = readFailureError(result.data, "Unable to save question");
          } else if (result.type === "error") {
            modalError = "An unexpected server error occurred";
          }
        };
      }}
      class="flex flex-col gap-5"
    >
      {#if modalMode === "edit"}
        <input type="hidden" name="questionId" value={editingId} />
      {/if}
      <input type="hidden" name="sortOrder" value={String(sortOrder)} />
      <input type="hidden" name="questionJson" value={questionJson} />
      <input type="hidden" name="explanationJson" value={explanationJson} />
      <input type="hidden" name="options" value={JSON.stringify(optionDrafts)} />

      {#if modalError}
        <Alert.Root variant="destructive">
          <CircleAlertIcon />
          <Alert.Title>Unable to save question</Alert.Title>
          <Alert.Description>{modalError}</Alert.Description>
        </Alert.Root>
      {/if}

      <div class="grid gap-4 sm:grid-cols-2">
        <Field.Field>
          <Field.Label for="q-marks">Marks</Field.Label>
          <Input
            id="q-marks"
            name="marks"
            type="number"
            min={1}
            max={20}
            bind:value={marks}
            required
          />
        </Field.Field>
        <Field.Field>
          <Field.Label for="q-order">Order Position</Field.Label>
          <Input id="q-order" type="number" min={0} bind:value={sortOrder} required />
        </Field.Field>
      </div>

      {#key modalKey}
        <Field.Field>
          <Field.Label>Question Prompt</Field.Label>
          <RichTextEditor
            bind:value={questionJson}
            {publicImages}
            minHeightClass="min-h-32"
            placeholder="Write the question prompt..."
          />
        </Field.Field>

        <div class="flex flex-col gap-3">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium">
              Answer Options (click Correct to mark right answer)
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={optionDrafts.length >= 6}
              onclick={addOption}
            >
              <PlusIcon data-icon="inline-start" />
              Add Option
            </Button>
          </div>

          <div class="flex flex-col gap-2">
            {#each optionDrafts as opt, idx (opt.id)}
              <div class="flex items-center gap-2">
                <Input
                  class="w-16 text-center font-medium"
                  maxlength={20}
                  aria-label="Option label"
                  bind:value={opt.label}
                  required
                />
                <Input
                  class="flex-1"
                  maxlength={1500}
                  placeholder="Option text (supports $inline$ KaTeX math)"
                  aria-label="Option {opt.label} text"
                  bind:value={opt.text}
                  required
                />
                <Button
                  type="button"
                  size="sm"
                  variant={opt.isCorrect ? "default" : "outline"}
                  onclick={() => setCorrectOption(idx)}
                >
                  {opt.isCorrect ? "Correct" : "Mark Correct"}
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  disabled={optionDrafts.length <= 2}
                  aria-label="Remove option {opt.label}"
                  onclick={() => removeOption(idx)}
                >
                  <Trash2Icon />
                </Button>
              </div>
            {/each}
          </div>
        </div>

        <Field.Field>
          <Field.Label>Solution Explanation (Optional)</Field.Label>
          <RichTextEditor
            bind:value={explanationJson}
            {publicImages}
            minHeightClass="min-h-24"
            placeholder="Step-by-step explanation shown after quiz submission..."
          />
        </Field.Field>
      {/key}

      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={() => (modalOpen = false)}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {#if saving}
            <Spinner data-icon="inline-start" />
            Saving...
          {:else}
            {modalMode === "create" ? "Add Question" : "Save Question"}
          {/if}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<AlertDialog.Root bind:open={deleteTarget.open}>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete Question #{deleteTarget.number}</AlertDialog.Title>
      <AlertDialog.Description>
        Are you sure you want to remove Question #{deleteTarget.number} from this test?
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/deleteQuestion"
      use:enhance={() => {
        deleting = true;
        return async ({ result, update }) => {
          deleting = false;
          if (result.type === "success") {
            deleteTarget.open = false;
            toast.success("Question deleted");
            await update();
          } else {
            toast.error("Failed to delete question");
          }
        };
      }}
    >
      <input type="hidden" name="questionId" value={deleteTarget.id} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button" disabled={deleting}>Cancel</AlertDialog.Cancel>
        <Button type="submit" variant="destructive" disabled={deleting}>
          {#if deleting}
            <Spinner data-icon="inline-start" />
            Deleting...
          {:else}
            Delete
          {/if}
        </Button>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
