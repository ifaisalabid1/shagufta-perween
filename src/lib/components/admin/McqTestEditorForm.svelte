<script lang="ts">
  import { untrack } from "svelte";
  import { applyAction, enhance } from "$app/forms";
  import { resolve } from "$app/paths";
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import SaveIcon from "@lucide/svelte/icons/save";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";
  import * as Alert from "#lib/components/ui/alert/index.js";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";
  import type { PublishStatus } from "#lib/server/db/schema/content.ts";
  import type { McqDifficulty } from "#lib/server/db/schema/mcq.ts";
  import type { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
  import { buildMcqPath, slugify } from "#lib/utils/slug.ts";

  type TaxonomyTree = ReturnType<typeof getTaxonomyTree>;

  export interface McqTestEditorInitial {
    id: string;
    boardId: string;
    gradeId: string;
    subjectId: string;
    chapterId: string | null;
    slug: string;
    title: string;
    description: string;
    difficulty: McqDifficulty;
    timeLimitMinutes: number | null;
    passPercentage: number;
    seoTitle: string;
    seoDescription: string;
    status: PublishStatus;
  }

  let {
    mode,
    tree,
    initial,
    action = "",
    savedBanner = false
  }: {
    mode: "create" | "edit";
    tree: TaxonomyTree;
    initial?: McqTestEditorInitial;
    action?: string;
    savedBanner?: boolean;
  } = $props();

  const SELECT_CLASS =
    "h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

  const seed = untrack(() => {
    const firstBoard = tree[0] ?? null;
    const firstGrade = firstBoard?.grades[0] ?? null;
    const firstSubject = firstGrade?.subjects[0] ?? null;
    return {
      boardId: initial?.boardId ?? firstBoard?.id ?? "",
      gradeId: initial?.gradeId ?? firstGrade?.id ?? "",
      subjectId: initial?.subjectId ?? firstSubject?.id ?? "",
      chapterId: initial?.chapterId ?? "",
      title: initial?.title ?? "",
      slug: initial?.slug ?? "",
      description: initial?.description ?? "",
      difficulty: initial?.difficulty ?? "medium",
      timeLimitMinutes:
        initial?.timeLimitMinutes !== null && initial?.timeLimitMinutes !== undefined
          ? String(initial.timeLimitMinutes)
          : "",
      passPercentage: initial?.passPercentage ?? 40,
      seoTitle: initial?.seoTitle ?? "",
      seoDescription: initial?.seoDescription ?? "",
      status: initial?.status ?? "draft",
      slugTouched: mode === "edit"
    };
  });

  let boardId = $state(seed.boardId);
  let gradeId = $state(seed.gradeId);
  let subjectId = $state(seed.subjectId);
  let chapterId = $state(seed.chapterId);
  let title = $state(seed.title);
  let slug = $state(seed.slug);
  let description = $state(seed.description);
  let difficulty = $state<McqDifficulty>(seed.difficulty);
  let timeLimitMinutes = $state(seed.timeLimitMinutes);
  let passPercentage = $state(seed.passPercentage);
  let seoTitle = $state(seed.seoTitle);
  let seoDescription = $state(seed.seoDescription);
  let status = $state<PublishStatus>(seed.status);

  let slugTouched = $state(seed.slugTouched);
  let submitting = $state(false);
  let deleting = $state(false);
  let deleteOpen = $state(false);
  let formError = $state<string | null>(null);
  let fieldErrors = $state<Record<string, string[] | undefined>>({});

  const selectedBoard = $derived(tree.find((b) => b.id === boardId) ?? null);
  const availableGrades = $derived(selectedBoard?.grades ?? []);
  const selectedGrade = $derived(availableGrades.find((g) => g.id === gradeId) ?? null);
  const availableSubjects = $derived(selectedGrade?.subjects ?? []);
  const selectedSubject = $derived(availableSubjects.find((s) => s.id === subjectId) ?? null);
  const availableChapters = $derived(selectedSubject?.chapters ?? []);

  const previewPath = $derived(
    buildMcqPath({
      boardSlug: selectedBoard?.slug ?? "board",
      gradeSlug: selectedGrade?.slug ?? "class",
      subjectSlug: selectedSubject?.slug ?? "subject",
      slug: slug || "mcq-test-slug"
    })
  );

  function handleBoardChange() {
    const nextBoard = tree.find((b) => b.id === boardId) ?? null;
    const nextGrade = nextBoard?.grades[0] ?? null;
    const nextSubject = nextGrade?.subjects[0] ?? null;
    gradeId = nextGrade?.id ?? "";
    subjectId = nextSubject?.id ?? "";
    chapterId = "";
  }

  function handleGradeChange() {
    const nextGrade = availableGrades.find((g) => g.id === gradeId) ?? null;
    const nextSubject = nextGrade?.subjects[0] ?? null;
    subjectId = nextSubject?.id ?? "";
    chapterId = "";
  }

  function handleSubjectChange() {
    chapterId = "";
  }

  function handleTitleInput() {
    if (mode === "create" && !slugTouched) {
      slug = slugify(title);
    }
  }

  function parseFailure(payload: unknown): {
    message: string;
    fields: Record<string, string[] | undefined>;
  } {
    if (typeof payload !== "object" || payload === null) {
      return { message: "Unable to save MCQ test", fields: {} };
    }
    const obj = payload as Record<string, unknown>;
    const message =
      typeof obj.error === "string" && obj.error.trim() ? obj.error : "Validation failed";
    const fields: Record<string, string[] | undefined> = {};
    if (typeof obj.fieldErrors === "object" && obj.fieldErrors !== null) {
      for (const [k, v] of Object.entries(obj.fieldErrors)) {
        if (Array.isArray(v)) {
          fields[k] = v.filter((item): item is string => typeof item === "string");
        }
      }
    }
    return { message, fields };
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <Button
        variant="outline"
        size="icon-sm"
        href={resolve("/(admin)/admin/mcq")}
        aria-label="Back to MCQ tests"
      >
        <ArrowLeftIcon />
      </Button>
      <div class="flex flex-col gap-0.5">
        <h1 class="text-2xl font-bold tracking-tight">
          {mode === "create" ? "New MCQ Practice Test" : "Edit MCQ Practice Test"}
        </h1>
        <p class="text-sm text-muted-foreground">
          {previewPath}
        </p>
      </div>
    </div>

    {#if mode === "edit"}
      <Button type="button" variant="destructive" size="sm" onclick={() => (deleteOpen = true)}>
        <Trash2Icon data-icon="inline-start" />
        Delete Test
      </Button>
    {/if}
  </div>

  {#if savedBanner}
    <Alert.Root>
      <CircleCheckIcon />
      <Alert.Title>MCQ test created</Alert.Title>
      <Alert.Description>
        Add your questions below, then switch the test status to Published when ready.
      </Alert.Description>
    </Alert.Root>
  {/if}

  {#if formError}
    <Alert.Root variant="destructive">
      <CircleAlertIcon />
      <Alert.Title>Save failed</Alert.Title>
      <Alert.Description>{formError}</Alert.Description>
    </Alert.Root>
  {/if}

  <form
    method="POST"
    {action}
    use:enhance={() => {
      submitting = true;
      formError = null;
      fieldErrors = {};
      return async ({ result, update }) => {
        submitting = false;
        if (result.type === "redirect") {
          await applyAction(result);
        } else if (result.type === "success") {
          toast.success("MCQ test saved");
          await update({ reset: false });
        } else if (result.type === "failure") {
          const parsed = parseFailure(result.data);
          formError = parsed.message;
          fieldErrors = parsed.fields;
        } else if (result.type === "error") {
          formError = "An unexpected server error occurred";
        }
      };
    }}
    class="grid gap-6 lg:grid-cols-3"
  >
    <div class="flex flex-col gap-6 lg:col-span-2">
      <Card.Root>
        <Card.Header>
          <Card.Title>Test Details</Card.Title>
        </Card.Header>
        <Card.Content>
          <Field.Group>
            <Field.Field>
              <Field.Label for="mcq-title">Title</Field.Label>
              <Input
                id="mcq-title"
                name="title"
                maxlength={220}
                bind:value={title}
                oninput={handleTitleInput}
                placeholder="Class 10 Science Chapter 1 Chemical Reactions MCQ Test"
                required
              />
              {#if fieldErrors.title?.[0]}
                <Field.Error>{fieldErrors.title[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-slug">URL Slug</Field.Label>
              <Input
                id="mcq-slug"
                name="slug"
                maxlength={160}
                bind:value={slug}
                oninput={() => {
                  slugTouched = true;
                }}
                placeholder="chemical-reactions-mcq-test"
                required
              />
              {#if fieldErrors.slug?.[0]}
                <Field.Error>{fieldErrors.slug[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-description">Description</Field.Label>
              <Textarea
                id="mcq-description"
                name="description"
                rows={3}
                maxlength={2000}
                bind:value={description}
                placeholder="Topics covered, marking instructions, or exam relevance..."
              />
              {#if fieldErrors.description?.[0]}
                <Field.Error>{fieldErrors.description[0]}</Field.Error>
              {/if}
            </Field.Field>
          </Field.Group>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>Quiz Settings</Card.Title>
        </Card.Header>
        <Card.Content>
          <div class="grid gap-4 sm:grid-cols-3">
            <Field.Field>
              <Field.Label for="mcq-difficulty">Difficulty</Field.Label>
              <select
                id="mcq-difficulty"
                name="difficulty"
                class={SELECT_CLASS}
                bind:value={difficulty}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-time">Time Limit (minutes)</Field.Label>
              <Input
                id="mcq-time"
                name="timeLimitMinutes"
                type="number"
                min={1}
                max={300}
                placeholder="Untimed"
                bind:value={timeLimitMinutes}
              />
              {#if fieldErrors.timeLimitMinutes?.[0]}
                <Field.Error>{fieldErrors.timeLimitMinutes[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-pass">Pass Percentage (%)</Field.Label>
              <Input
                id="mcq-pass"
                name="passPercentage"
                type="number"
                min={1}
                max={100}
                bind:value={passPercentage}
                required
              />
              {#if fieldErrors.passPercentage?.[0]}
                <Field.Error>{fieldErrors.passPercentage[0]}</Field.Error>
              {/if}
            </Field.Field>
          </div>
        </Card.Content>
      </Card.Root>
    </div>

    <div class="flex flex-col gap-6">
      <Card.Root>
        <Card.Header>
          <Card.Title>Publishing &amp; Classification</Card.Title>
        </Card.Header>
        <Card.Content>
          <Field.Group>
            <Field.Field>
              <Field.Label for="mcq-status">Status</Field.Label>
              <select id="mcq-status" name="status" class={SELECT_CLASS} bind:value={status}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-board">Board</Field.Label>
              <select
                id="mcq-board"
                name="boardId"
                class={SELECT_CLASS}
                bind:value={boardId}
                onchange={handleBoardChange}
                required
              >
                {#if tree.length === 0}
                  <option value="">No boards configured</option>
                {:else}
                  {#each tree as board (board.id)}
                    <option value={board.id}>{board.shortName} &mdash; {board.name}</option>
                  {/each}
                {/if}
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-grade">Class / Grade</Field.Label>
              <select
                id="mcq-grade"
                name="gradeId"
                class={SELECT_CLASS}
                bind:value={gradeId}
                onchange={handleGradeChange}
                required
              >
                {#if availableGrades.length === 0}
                  <option value="">No classes in board</option>
                {:else}
                  {#each availableGrades as grade (grade.id)}
                    <option value={grade.id}>{grade.name}</option>
                  {/each}
                {/if}
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-subject">Subject</Field.Label>
              <select
                id="mcq-subject"
                name="subjectId"
                class={SELECT_CLASS}
                bind:value={subjectId}
                onchange={handleSubjectChange}
                required
              >
                {#if availableSubjects.length === 0}
                  <option value="">No subjects in class</option>
                {:else}
                  {#each availableSubjects as subject (subject.id)}
                    <option value={subject.id}>{subject.name}</option>
                  {/each}
                {/if}
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-chapter">Chapter (optional)</Field.Label>
              <select id="mcq-chapter" name="chapterId" class={SELECT_CLASS} bind:value={chapterId}>
                <option value="">No specific chapter</option>
                {#each availableChapters as chapter (chapter.id)}
                  <option value={chapter.id}>
                    Ch. {chapter.chapterNumber}: {chapter.name}
                  </option>
                {/each}
              </select>
            </Field.Field>
          </Field.Group>
        </Card.Content>
        <Card.Footer>
          <Button type="submit" class="w-full" disabled={submitting}>
            {#if submitting}
              <Spinner data-icon="inline-start" />
              Saving...
            {:else}
              <SaveIcon data-icon="inline-start" />
              {mode === "create" ? "Create Test & Add Questions" : "Save Test Metadata"}
            {/if}
          </Button>
        </Card.Footer>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>SEO &amp; Search Preview</Card.Title>
        </Card.Header>
        <Card.Content class="flex flex-col gap-4">
          <Field.Group>
            <Field.Field>
              <Field.Label for="mcq-seo-title">SEO Title ({seoTitle.length}/120)</Field.Label>
              <Input
                id="mcq-seo-title"
                name="seoTitle"
                maxlength={120}
                bind:value={seoTitle}
                placeholder={title || "Custom title tag..."}
              />
            </Field.Field>

            <Field.Field>
              <Field.Label for="mcq-seo-desc">
                SEO Description ({seoDescription.length}/320)
              </Field.Label>
              <Textarea
                id="mcq-seo-desc"
                name="seoDescription"
                rows={3}
                maxlength={320}
                bind:value={seoDescription}
                placeholder={description || "Meta description for Google results..."}
              />
            </Field.Field>
          </Field.Group>

          <div class="rounded-md border bg-muted/30 p-3 text-xs">
            <div class="truncate text-muted-foreground">{previewPath}</div>
            <div class="mt-0.5 truncate text-sm font-medium text-primary">
              {seoTitle.trim() || title.trim() || "MCQ Test Title"}
            </div>
            <p class="mt-1 line-clamp-2 text-muted-foreground">
              {seoDescription.trim() || description.trim() || "Meta description preview..."}
            </p>
          </div>
        </Card.Content>
      </Card.Root>
    </div>
  </form>
</div>

{#if mode === "edit"}
  <AlertDialog.Root bind:open={deleteOpen}>
    <AlertDialog.Content>
      <AlertDialog.Header>
        <AlertDialog.Title>Delete MCQ Test</AlertDialog.Title>
        <AlertDialog.Description>
          Are you sure you want to permanently delete <strong>{title}</strong> and all of its questions?
        </AlertDialog.Description>
      </AlertDialog.Header>
      <form
        method="POST"
        action="?/deleteTest"
        use:enhance={() => {
          deleting = true;
          return async ({ result }) => {
            deleting = false;
            await applyAction(result);
          };
        }}
      >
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
{/if}
