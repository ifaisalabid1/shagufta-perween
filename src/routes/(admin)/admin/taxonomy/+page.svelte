<script lang="ts">
  import { enhance } from "$app/forms";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import FolderTreeIcon from "@lucide/svelte/icons/folder-tree";
  import GraduationCapIcon from "@lucide/svelte/icons/graduation-cap";
  import LayersIcon from "@lucide/svelte/icons/layers";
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
  import { Switch } from "#lib/components/ui/switch/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";
  import { slugify } from "#lib/utils/slug.ts";
  import type { PageProps } from "./$types";

  type TaxonomyKind = "board" | "grade" | "subject" | "chapter";
  type BoardNode = PageProps["data"]["tree"][number];
  type GradeNode = BoardNode["grades"][number];
  type SubjectNode = GradeNode["subjects"][number];
  type ChapterNode = SubjectNode["chapters"][number];

  interface EditorState {
    open: boolean;
    kind: TaxonomyKind;
    mode: "create" | "edit";
    id: string;
    parentId: string;
    name: string;
    slug: string;
    shortName: string;
    code: string;
    chapterNumber: number;
    description: string;
    seoTitle: string;
    seoDescription: string;
    sortOrder: number;
    isPublished: boolean;
  }

  interface DeleteState {
    open: boolean;
    kind: TaxonomyKind;
    id: string;
    name: string;
  }

  let { data }: PageProps = $props();

  let selectedBoardId = $state<string | null>(null);
  let selectedGradeId = $state<string | null>(null);
  let selectedSubjectId = $state<string | null>(null);

  const selectedBoard = $derived(
    data.tree.find((board) => board.id === selectedBoardId) ?? data.tree[0] ?? null
  );
  const gradeList = $derived(selectedBoard?.grades ?? []);
  const selectedGrade = $derived(
    gradeList.find((grade) => grade.id === selectedGradeId) ?? gradeList[0] ?? null
  );
  const subjectList = $derived(selectedGrade?.subjects ?? []);
  const selectedSubject = $derived(
    subjectList.find((subject) => subject.id === selectedSubjectId) ?? subjectList[0] ?? null
  );
  const chapterList = $derived(selectedSubject?.chapters ?? []);

  let editor = $state<EditorState>({
    open: false,
    kind: "board",
    mode: "create",
    id: "",
    parentId: "",
    name: "",
    slug: "",
    shortName: "",
    code: "",
    chapterNumber: 1,
    description: "",
    seoTitle: "",
    seoDescription: "",
    sortOrder: 0,
    isPublished: false
  });

  let slugTouched = $state(false);
  let submitting = $state(false);
  let dialogError = $state<string | null>(null);
  let fieldErrors = $state<Record<string, string[] | undefined>>({});

  let deleteTarget = $state<DeleteState>({
    open: false,
    kind: "board",
    id: "",
    name: ""
  });
  let deleting = $state(false);
  let deleteError = $state<string | null>(null);

  const KIND_LABEL: Record<TaxonomyKind, string> = {
    board: "Board",
    grade: "Class / Grade",
    subject: "Subject",
    chapter: "Chapter"
  };

  const CREATE_ACTION: Record<TaxonomyKind, string> = {
    board: "?/createBoard",
    grade: "?/createGrade",
    subject: "?/createSubject",
    chapter: "?/createChapter"
  };

  const UPDATE_ACTION: Record<TaxonomyKind, string> = {
    board: "?/updateBoard",
    grade: "?/updateGrade",
    subject: "?/updateSubject",
    chapter: "?/updateChapter"
  };

  const DELETE_ACTION: Record<TaxonomyKind, string> = {
    board: "?/deleteBoard",
    grade: "?/deleteGrade",
    subject: "?/deleteSubject",
    chapter: "?/deleteChapter"
  };

  const editorAction = $derived(
    editor.mode === "create" ? CREATE_ACTION[editor.kind] : UPDATE_ACTION[editor.kind]
  );

  function resetDialogErrors() {
    dialogError = null;
    fieldErrors = {};
  }

  function openCreate(kind: TaxonomyKind, parentId: string, nextOrder: number) {
    resetDialogErrors();
    slugTouched = false;
    editor = {
      open: true,
      kind,
      mode: "create",
      id: "",
      parentId,
      name: "",
      slug: "",
      shortName: "",
      code: "",
      chapterNumber: nextOrder + 1,
      description: "",
      seoTitle: "",
      seoDescription: "",
      sortOrder: nextOrder,
      isPublished: false
    };
  }

  function openEditBoard(board: BoardNode) {
    resetDialogErrors();
    slugTouched = true;
    editor = {
      open: true,
      kind: "board",
      mode: "edit",
      id: board.id,
      parentId: "",
      name: board.name,
      slug: board.slug,
      shortName: board.shortName,
      code: "",
      chapterNumber: 1,
      description: board.description,
      seoTitle: board.seoTitle,
      seoDescription: board.seoDescription,
      sortOrder: board.sortOrder,
      isPublished: board.isPublished
    };
  }

  function openEditGrade(grade: GradeNode) {
    resetDialogErrors();
    slugTouched = true;
    editor = {
      open: true,
      kind: "grade",
      mode: "edit",
      id: grade.id,
      parentId: grade.boardId,
      name: grade.name,
      slug: grade.slug,
      shortName: grade.shortName,
      code: "",
      chapterNumber: 1,
      description: grade.description,
      seoTitle: grade.seoTitle,
      seoDescription: grade.seoDescription,
      sortOrder: grade.sortOrder,
      isPublished: grade.isPublished
    };
  }

  function openEditSubject(subject: SubjectNode) {
    resetDialogErrors();
    slugTouched = true;
    editor = {
      open: true,
      kind: "subject",
      mode: "edit",
      id: subject.id,
      parentId: subject.gradeId,
      name: subject.name,
      slug: subject.slug,
      shortName: "",
      code: subject.code,
      chapterNumber: 1,
      description: subject.description,
      seoTitle: subject.seoTitle,
      seoDescription: subject.seoDescription,
      sortOrder: subject.sortOrder,
      isPublished: subject.isPublished
    };
  }

  function openEditChapter(chapter: ChapterNode) {
    resetDialogErrors();
    slugTouched = true;
    editor = {
      open: true,
      kind: "chapter",
      mode: "edit",
      id: chapter.id,
      parentId: chapter.subjectId,
      name: chapter.name,
      slug: chapter.slug,
      shortName: "",
      code: "",
      chapterNumber: chapter.chapterNumber,
      description: chapter.description,
      seoTitle: chapter.seoTitle,
      seoDescription: chapter.seoDescription,
      sortOrder: chapter.sortOrder,
      isPublished: chapter.isPublished
    };
  }

  function openDelete(kind: TaxonomyKind, id: string, name: string) {
    deleteError = null;
    deleteTarget = { open: true, kind, id, name };
  }

  function handleNameInput() {
    if (editor.mode === "create" && !slugTouched) {
      editor.slug = slugify(editor.name);
    }
  }

  function readFailurePayload(payload: unknown): {
    message: string;
    fields: Record<string, string[] | undefined>;
  } {
    if (typeof payload !== "object" || payload === null) {
      return { message: "Request failed", fields: {} };
    }
    const obj = payload as Record<string, unknown>;
    const message =
      typeof obj.error === "string" && obj.error.trim() ? obj.error : "Validation failed";
    const rawFields = obj.fieldErrors;
    const fields: Record<string, string[] | undefined> = {};
    if (typeof rawFields === "object" && rawFields !== null) {
      for (const [key, val] of Object.entries(rawFields)) {
        if (Array.isArray(val)) {
          fields[key] = val.filter((item): item is string => typeof item === "string");
        }
      }
    }
    return { message, fields };
  }

  function applySelectionHints(payload: unknown) {
    if (typeof payload !== "object" || payload === null) return;
    const obj = payload as Record<string, unknown>;
    if (typeof obj.selectedBoardId === "string") {
      selectedBoardId = obj.selectedBoardId;
    }
    if (typeof obj.selectedGradeId === "string") {
      selectedGradeId = obj.selectedGradeId;
    }
    if (typeof obj.selectedSubjectId === "string") {
      selectedSubjectId = obj.selectedSubjectId;
    }
  }

  function readSuccessMessage(payload: unknown, fallback: string): string {
    if (
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
    ) {
      return payload.message;
    }
    return fallback;
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1">
      <h1 class="text-2xl font-bold tracking-tight">Taxonomy Manager</h1>
      <p class="text-sm text-muted-foreground">
        Organize Boards, Classes, Subjects, and Chapters. Selecting a parent reveals its child
        levels.
      </p>
    </div>

    <Button onclick={() => openCreate("board", "", data.tree.length)}>
      <PlusIcon data-icon="inline-start" />
      Add Board
    </Button>
  </div>

  <div class="grid gap-4 lg:grid-cols-2">
    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between gap-2">
        <div class="flex flex-col gap-1">
          <Card.Title class="flex items-center gap-2 text-base">
            <FolderTreeIcon class="size-4 text-muted-foreground" />
            Boards ({data.tree.length})
          </Card.Title>
          <Card.Description>Top-level educational boards (e.g., CBSE, ICSE).</Card.Description>
        </div>
        <Button
          size="sm"
          variant="outline"
          onclick={() => openCreate("board", "", data.tree.length)}
        >
          <PlusIcon data-icon="inline-start" />
          Add
        </Button>
      </Card.Header>
      <Card.Content>
        {#if data.tree.length === 0}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <FolderTreeIcon />
              </Empty.Media>
              <Empty.Title>No boards configured</Empty.Title>
              <Empty.Description>Create your first educational board to begin.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else}
          <div class="flex flex-col gap-2">
            {#each data.tree as board (board.id)}
              {@const isSelected = selectedBoard?.id === board.id}
              <div
                class="flex items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors {isSelected
                  ? 'border-primary bg-muted/60'
                  : 'border-border hover:bg-muted/30'}"
              >
                <button
                  type="button"
                  class="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left"
                  onclick={() => {
                    selectedBoardId = board.id;
                    selectedGradeId = null;
                    selectedSubjectId = null;
                  }}
                >
                  <span class="truncate font-medium">{board.shortName} &mdash; {board.name}</span>
                  <span class="text-xs text-muted-foreground">
                    /{board.slug} &middot; {board.grades.length} classes
                  </span>
                </button>
                <div class="flex shrink-0 items-center gap-1">
                  <Badge variant={board.isPublished ? "default" : "secondary"}>
                    {board.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit {board.name}"
                    onclick={() => openEditBoard(board)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete {board.name}"
                    onclick={() => openDelete("board", board.id, board.name)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between gap-2">
        <div class="flex flex-col gap-1">
          <Card.Title class="flex items-center gap-2 text-base">
            <GraduationCapIcon class="size-4 text-muted-foreground" />
            Classes / Grades ({gradeList.length})
          </Card.Title>
          <Card.Description>
            {selectedBoard ? `In ${selectedBoard.shortName}` : "Select a board first"}
          </Card.Description>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!selectedBoard}
          onclick={() => {
            if (selectedBoard) openCreate("grade", selectedBoard.id, gradeList.length);
          }}
        >
          <PlusIcon data-icon="inline-start" />
          Add
        </Button>
      </Card.Header>
      <Card.Content>
        {#if !selectedBoard}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <GraduationCapIcon />
              </Empty.Media>
              <Empty.Title>No board selected</Empty.Title>
              <Empty.Description>Select or create a board to manage classes.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else if gradeList.length === 0}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <GraduationCapIcon />
              </Empty.Media>
              <Empty.Title>No classes in {selectedBoard.shortName}</Empty.Title>
              <Empty.Description>Add a class or grade level under this board.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else}
          <div class="flex flex-col gap-2">
            {#each gradeList as grade (grade.id)}
              {@const isSelected = selectedGrade?.id === grade.id}
              <div
                class="flex items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors {isSelected
                  ? 'border-primary bg-muted/60'
                  : 'border-border hover:bg-muted/30'}"
              >
                <button
                  type="button"
                  class="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left"
                  onclick={() => {
                    selectedGradeId = grade.id;
                    selectedSubjectId = null;
                  }}
                >
                  <span class="truncate font-medium">{grade.name}</span>
                  <span class="text-xs text-muted-foreground">
                    /{selectedBoard.slug}/{grade.slug} &middot; {grade.subjects.length} subjects
                  </span>
                </button>
                <div class="flex shrink-0 items-center gap-1">
                  <Badge variant={grade.isPublished ? "default" : "secondary"}>
                    {grade.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit {grade.name}"
                    onclick={() => openEditGrade(grade)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete {grade.name}"
                    onclick={() => openDelete("grade", grade.id, grade.name)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between gap-2">
        <div class="flex flex-col gap-1">
          <Card.Title class="flex items-center gap-2 text-base">
            <BookOpenIcon class="size-4 text-muted-foreground" />
            Subjects ({subjectList.length})
          </Card.Title>
          <Card.Description>
            {selectedBoard && selectedGrade
              ? `In ${selectedBoard.shortName} · ${selectedGrade.name}`
              : "Select a class first"}
          </Card.Description>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!selectedGrade}
          onclick={() => {
            if (selectedGrade) openCreate("subject", selectedGrade.id, subjectList.length);
          }}
        >
          <PlusIcon data-icon="inline-start" />
          Add
        </Button>
      </Card.Header>
      <Card.Content>
        {#if !selectedGrade}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <BookOpenIcon />
              </Empty.Media>
              <Empty.Title>No class selected</Empty.Title>
              <Empty.Description>Select or create a class to manage subjects.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else if subjectList.length === 0}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <BookOpenIcon />
              </Empty.Media>
              <Empty.Title>No subjects in {selectedGrade.name}</Empty.Title>
              <Empty.Description>Add a subject to organize chapters and content.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else}
          <div class="flex flex-col gap-2">
            {#each subjectList as subject (subject.id)}
              {@const isSelected = selectedSubject?.id === subject.id}
              <div
                class="flex items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors {isSelected
                  ? 'border-primary bg-muted/60'
                  : 'border-border hover:bg-muted/30'}"
              >
                <button
                  type="button"
                  class="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left"
                  onclick={() => {
                    selectedSubjectId = subject.id;
                  }}
                >
                  <span class="truncate font-medium">
                    {subject.name}
                    {#if subject.code}
                      <span class="text-xs font-normal text-muted-foreground">
                        ({subject.code})
                      </span>
                    {/if}
                  </span>
                  <span class="text-xs text-muted-foreground">
                    /{subject.slug} &middot; {subject.chapters.length} chapters
                  </span>
                </button>
                <div class="flex shrink-0 items-center gap-1">
                  <Badge variant={subject.isPublished ? "default" : "secondary"}>
                    {subject.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit {subject.name}"
                    onclick={() => openEditSubject(subject)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete {subject.name}"
                    onclick={() => openDelete("subject", subject.id, subject.name)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between gap-2">
        <div class="flex flex-col gap-1">
          <Card.Title class="flex items-center gap-2 text-base">
            <LayersIcon class="size-4 text-muted-foreground" />
            Chapters ({chapterList.length})
          </Card.Title>
          <Card.Description>
            {selectedGrade && selectedSubject
              ? `In ${selectedGrade.name} · ${selectedSubject.name}`
              : "Select a subject first"}
          </Card.Description>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!selectedSubject}
          onclick={() => {
            if (selectedSubject) openCreate("chapter", selectedSubject.id, chapterList.length);
          }}
        >
          <PlusIcon data-icon="inline-start" />
          Add
        </Button>
      </Card.Header>
      <Card.Content>
        {#if !selectedSubject}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <LayersIcon />
              </Empty.Media>
              <Empty.Title>No subject selected</Empty.Title>
              <Empty.Description>Select or create a subject to manage chapters.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else if chapterList.length === 0}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <LayersIcon />
              </Empty.Media>
              <Empty.Title>No chapters in {selectedSubject.name}</Empty.Title>
              <Empty.Description>Add chapters to structure study material.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else}
          <div class="flex flex-col gap-2">
            {#each chapterList as chapter (chapter.id)}
              <div class="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
                <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span class="truncate font-medium">
                    Ch. {chapter.chapterNumber}: {chapter.name}
                  </span>
                  <span class="text-xs text-muted-foreground">/{chapter.slug}</span>
                </div>
                <div class="flex shrink-0 items-center gap-1">
                  <Badge variant={chapter.isPublished ? "default" : "secondary"}>
                    {chapter.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit {chapter.name}"
                    onclick={() => openEditChapter(chapter)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete {chapter.name}"
                    onclick={() => openDelete("chapter", chapter.id, chapter.name)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </Card.Content>
    </Card.Root>
  </div>
</div>

<Dialog.Root bind:open={editor.open}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>
        {editor.mode === "create" ? "Create" : "Edit"}
        {KIND_LABEL[editor.kind]}
      </Dialog.Title>
      <Dialog.Description>
        Configure slug, display metadata, and publishing status.
      </Dialog.Description>
    </Dialog.Header>

    <form
      method="POST"
      action={editorAction}
      use:enhance={() => {
        submitting = true;
        resetDialogErrors();
        return async ({ result, update }) => {
          submitting = false;
          if (result.type === "success") {
            applySelectionHints(result.data);
            editor.open = false;
            toast.success(readSuccessMessage(result.data, `${KIND_LABEL[editor.kind]} saved`));
            await update();
          } else if (result.type === "failure") {
            const parsed = readFailurePayload(result.data);
            dialogError = parsed.message;
            fieldErrors = parsed.fields;
          } else if (result.type === "error") {
            dialogError = "An unexpected server error occurred";
          }
        };
      }}
      class="flex flex-col gap-4"
    >
      {#if editor.mode === "edit"}
        <input type="hidden" name="id" value={editor.id} />
      {/if}
      {#if editor.kind === "grade"}
        <input type="hidden" name="boardId" value={editor.parentId} />
      {:else if editor.kind === "subject"}
        <input type="hidden" name="gradeId" value={editor.parentId} />
      {:else if editor.kind === "chapter"}
        <input type="hidden" name="subjectId" value={editor.parentId} />
      {/if}
      <input type="hidden" name="isPublished" value={String(editor.isPublished)} />

      {#if dialogError}
        <Alert.Root variant="destructive">
          <CircleAlertIcon />
          <Alert.Title>Unable to save</Alert.Title>
          <Alert.Description>{dialogError}</Alert.Description>
        </Alert.Root>
      {/if}

      <Field.Group>
        <Field.Field>
          <Field.Label for="tax-name">Name</Field.Label>
          <Input
            id="tax-name"
            name="name"
            bind:value={editor.name}
            oninput={handleNameInput}
            required
          />
          {#if fieldErrors.name?.[0]}
            <Field.Error>{fieldErrors.name[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Field.Field>
          <Field.Label for="tax-slug">URL Slug</Field.Label>
          <Input
            id="tax-slug"
            name="slug"
            bind:value={editor.slug}
            oninput={() => {
              slugTouched = true;
            }}
            required
          />
          <Field.Description>
            Lowercase letters, numbers, and single hyphens only.
          </Field.Description>
          {#if fieldErrors.slug?.[0]}
            <Field.Error>{fieldErrors.slug[0]}</Field.Error>
          {/if}
        </Field.Field>

        {#if editor.kind === "board" || editor.kind === "grade"}
          <Field.Field>
            <Field.Label for="tax-short-name">Short Name</Field.Label>
            <Input
              id="tax-short-name"
              name="shortName"
              placeholder={editor.kind === "board" ? "CBSE" : "Class 10"}
              bind:value={editor.shortName}
              required
            />
            {#if fieldErrors.shortName?.[0]}
              <Field.Error>{fieldErrors.shortName[0]}</Field.Error>
            {/if}
          </Field.Field>
        {/if}

        {#if editor.kind === "subject"}
          <Field.Field>
            <Field.Label for="tax-code">Subject Code (optional)</Field.Label>
            <Input id="tax-code" name="code" placeholder="041" bind:value={editor.code} />
            {#if fieldErrors.code?.[0]}
              <Field.Error>{fieldErrors.code[0]}</Field.Error>
            {/if}
          </Field.Field>
        {/if}

        {#if editor.kind === "chapter"}
          <Field.Field>
            <Field.Label for="tax-chapter-num">Chapter Number</Field.Label>
            <Input
              id="tax-chapter-num"
              name="chapterNumber"
              type="number"
              min={1}
              max={999}
              bind:value={editor.chapterNumber}
              required
            />
            {#if fieldErrors.chapterNumber?.[0]}
              <Field.Error>{fieldErrors.chapterNumber[0]}</Field.Error>
            {/if}
          </Field.Field>
        {/if}

        <Field.Field>
          <Field.Label for="tax-sort-order">Sort Order</Field.Label>
          <Input
            id="tax-sort-order"
            name="sortOrder"
            type="number"
            min={0}
            bind:value={editor.sortOrder}
            required
          />
          {#if fieldErrors.sortOrder?.[0]}
            <Field.Error>{fieldErrors.sortOrder[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Field.Field>
          <Field.Label for="tax-description">Description</Field.Label>
          <Textarea
            id="tax-description"
            name="description"
            rows={3}
            bind:value={editor.description}
          />
          {#if fieldErrors.description?.[0]}
            <Field.Error>{fieldErrors.description[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Field.Field>
          <Field.Label for="tax-seo-title">SEO Title</Field.Label>
          <Input id="tax-seo-title" name="seoTitle" bind:value={editor.seoTitle} />
          {#if fieldErrors.seoTitle?.[0]}
            <Field.Error>{fieldErrors.seoTitle[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Field.Field>
          <Field.Label for="tax-seo-description">SEO Meta Description</Field.Label>
          <Textarea
            id="tax-seo-description"
            name="seoDescription"
            rows={2}
            bind:value={editor.seoDescription}
          />
          {#if fieldErrors.seoDescription?.[0]}
            <Field.Error>{fieldErrors.seoDescription[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Field.Field orientation="horizontal">
          <Switch id="tax-published" bind:checked={editor.isPublished} />
          <Field.Label for="tax-published" class="font-normal">
            Published on public portal
          </Field.Label>
        </Field.Field>
      </Field.Group>

      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={() => (editor.open = false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {#if submitting}
            <Spinner data-icon="inline-start" />
            Saving...
          {:else}
            {editor.mode === "create" ? "Create" : "Save Changes"}
          {/if}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<AlertDialog.Root bind:open={deleteTarget.open}>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete {KIND_LABEL[deleteTarget.kind]}</AlertDialog.Title>
      <AlertDialog.Description>
        Are you sure you want to delete <strong>{deleteTarget.name}</strong>? Any child taxonomy
        levels and linked content under this item will also be deleted.
      </AlertDialog.Description>
    </AlertDialog.Header>

    {#if deleteError}
      <Alert.Root variant="destructive">
        <CircleAlertIcon />
        <Alert.Title>Cannot delete</Alert.Title>
        <Alert.Description>{deleteError}</Alert.Description>
      </Alert.Root>
    {/if}

    <form
      method="POST"
      action={DELETE_ACTION[deleteTarget.kind]}
      use:enhance={() => {
        deleting = true;
        deleteError = null;
        return async ({ result, update }) => {
          deleting = false;
          if (result.type === "success") {
            deleteTarget.open = false;
            toast.success(readSuccessMessage(result.data, "Item deleted"));
            await update();
          } else if (result.type === "failure") {
            deleteError = readFailurePayload(result.data).message;
          } else if (result.type === "error") {
            deleteError = "An unexpected server error occurred";
          }
        };
      }}
    >
      <input type="hidden" name="id" value={deleteTarget.id} />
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
