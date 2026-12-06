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
  import { Switch } from "#lib/components/ui/switch/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";
  import RichTextEditor from "#lib/components/admin/RichTextEditor.svelte";
  import type { PublishStatus, ResourceType } from "#lib/server/db/schema/content.ts";
  import type { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
  import { buildResourcePath, slugify } from "#lib/utils/slug.ts";

  type TaxonomyTree = ReturnType<typeof getTaxonomyTree>;

  export interface PdfAssetOption {
    id: string;
    fileName: string;
    sizeBytes: number;
    pageCount: number | null;
  }

  export interface PublicImageOption {
    objectKey: string;
    fileName: string;
    altText: string;
    previewUrl: string;
    publicUrl: string;
  }

  export interface ResourceEditorInitial {
    id: string;
    boardId: string;
    gradeId: string;
    subjectId: string;
    chapterId: string | null;
    resourceType: ResourceType;
    slug: string;
    title: string;
    description: string;
    academicYear: string | null;
    hasSolutions: boolean;
    bodyJson: string;
    pdfAssetId: string;
    solutionAssetId: string | null;
    previewImageKey: string | null;
    seoTitle: string;
    seoDescription: string;
    status: PublishStatus;
  }

  let {
    mode,
    tree,
    pdfAssets,
    publicImages,
    initial,
    action = "",
    savedBanner = false
  }: {
    mode: "create" | "edit";
    tree: TaxonomyTree;
    pdfAssets: PdfAssetOption[];
    publicImages: PublicImageOption[];
    initial?: ResourceEditorInitial;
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
      resourceType: initial?.resourceType ?? "sample-papers",
      title: initial?.title ?? "",
      slug: initial?.slug ?? "",
      description: initial?.description ?? "",
      academicYear: initial?.academicYear ?? "",
      hasSolutions: initial?.hasSolutions ?? false,
      bodyJson: initial?.bodyJson ?? '{"type":"doc","content":[{"type":"paragraph"}]}',
      pdfAssetId: initial?.pdfAssetId ?? pdfAssets[0]?.id ?? "",
      solutionAssetId: initial?.solutionAssetId ?? "",
      previewImageKey: initial?.previewImageKey ?? "",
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
  let resourceType = $state<ResourceType>(seed.resourceType);
  let title = $state(seed.title);
  let slug = $state(seed.slug);
  let description = $state(seed.description);
  let academicYear = $state(seed.academicYear);
  let hasSolutions = $state(seed.hasSolutions);
  let bodyJson = $state(seed.bodyJson);
  let pdfAssetId = $state(seed.pdfAssetId);
  let solutionAssetId = $state(seed.solutionAssetId);
  let previewImageKey = $state(seed.previewImageKey);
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

  const selectedPreviewImage = $derived(
    publicImages.find((img) => img.objectKey === previewImageKey) ?? null
  );

  const previewPath = $derived(
    buildResourcePath({
      boardSlug: selectedBoard?.slug ?? "board",
      gradeSlug: selectedGrade?.slug ?? "class",
      subjectSlug: selectedSubject?.slug ?? "subject",
      resourceType,
      slug: slug || "resource-slug"
    })
  );

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatPdfOption(asset: PdfAssetOption): string {
    const pages = asset.pageCount ? `, ${asset.pageCount}p` : "";
    return `${asset.fileName} (${formatBytes(asset.sizeBytes)}${pages})`;
  }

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

  function handleSolutionAssetChange() {
    if (solutionAssetId) {
      hasSolutions = true;
    }
  }

  function parseFailure(payload: unknown): {
    message: string;
    fields: Record<string, string[] | undefined>;
  } {
    if (typeof payload !== "object" || payload === null) {
      return { message: "Unable to save resource", fields: {} };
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
        href={resolve("/(admin)/admin/resources")}
        aria-label="Back to PDF resources"
      >
        <ArrowLeftIcon />
      </Button>
      <div class="flex flex-col gap-0.5">
        <h1 class="text-2xl font-bold tracking-tight">
          {mode === "create" ? "New PDF Resource" : "Edit PDF Resource"}
        </h1>
        <p class="text-sm text-muted-foreground">
          {previewPath}
        </p>
      </div>
    </div>

    {#if mode === "edit"}
      <Button type="button" variant="destructive" size="sm" onclick={() => (deleteOpen = true)}>
        <Trash2Icon data-icon="inline-start" />
        Delete Resource
      </Button>
    {/if}
  </div>

  {#if savedBanner}
    <Alert.Root>
      <CircleCheckIcon />
      <Alert.Title>PDF resource created</Alert.Title>
      <Alert.Description>
        Saved successfully. You can continue editing or publish it when ready.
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
          toast.success("PDF resource saved");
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
    <input type="hidden" name="bodyJson" value={bodyJson} />
    <input type="hidden" name="hasSolutions" value={String(hasSolutions)} />

    <div class="flex flex-col gap-6 lg:col-span-2">
      <Card.Root>
        <Card.Header>
          <Card.Title>Resource Details</Card.Title>
        </Card.Header>
        <Card.Content>
          <Field.Group>
            <Field.Field>
              <Field.Label for="res-title">Title</Field.Label>
              <Input
                id="res-title"
                name="title"
                maxlength={220}
                bind:value={title}
                oninput={handleTitleInput}
                placeholder="CBSE Class 10 Science Sample Paper 2026 with Marking Scheme"
                required
              />
              {#if fieldErrors.title?.[0]}
                <Field.Error>{fieldErrors.title[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="res-slug">URL Slug</Field.Label>
              <Input
                id="res-slug"
                name="slug"
                maxlength={160}
                bind:value={slug}
                oninput={() => {
                  slugTouched = true;
                }}
                placeholder="cbse-class-10-science-sample-paper-2026"
                required
              />
              {#if fieldErrors.slug?.[0]}
                <Field.Error>{fieldErrors.slug[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="res-year">Academic Year (optional)</Field.Label>
              <Input
                id="res-year"
                name="academicYear"
                placeholder="2025-26"
                bind:value={academicYear}
              />
              <Field.Description>Format: 2026 or 2025-26.</Field.Description>
              {#if fieldErrors.academicYear?.[0]}
                <Field.Error>{fieldErrors.academicYear[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="res-description">Description</Field.Label>
              <Textarea
                id="res-description"
                name="description"
                rows={3}
                maxlength={2000}
                bind:value={description}
                placeholder="Concise summary of the worksheet, question paper, or textbook..."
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
          <Card.Title>PDF Attachments</Card.Title>
          <Card.Description>
            Link private R2 PDF files delivered through expiring 60-second download URLs.
          </Card.Description>
        </Card.Header>
        <Card.Content class="flex flex-col gap-4">
          {#if pdfAssets.length === 0}
            <Alert.Root>
              <CircleAlertIcon />
              <Alert.Title>No PDFs uploaded yet</Alert.Title>
              <Alert.Description>
                Upload a PDF in the
                <a class="underline" href={resolve("/(admin)/admin/media")}>Media Library</a>
                before publishing a PDF resource.
              </Alert.Description>
            </Alert.Root>
          {/if}

          <Field.Group>
            <Field.Field>
              <Field.Label for="res-pdf-asset">Primary PDF File</Field.Label>
              <select
                id="res-pdf-asset"
                name="pdfAssetId"
                class={SELECT_CLASS}
                bind:value={pdfAssetId}
                required
              >
                {#if pdfAssets.length === 0}
                  <option value="">No PDF files available</option>
                {:else}
                  {#each pdfAssets as asset (asset.id)}
                    <option value={asset.id}>{formatPdfOption(asset)}</option>
                  {/each}
                {/if}
              </select>
              {#if fieldErrors.pdfAssetId?.[0]}
                <Field.Error>{fieldErrors.pdfAssetId[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="res-solution-asset">
                Solution / Answer Key PDF (optional)
              </Field.Label>
              <select
                id="res-solution-asset"
                name="solutionAssetId"
                class={SELECT_CLASS}
                bind:value={solutionAssetId}
                onchange={handleSolutionAssetChange}
              >
                <option value="">None</option>
                {#each pdfAssets as asset (asset.id)}
                  <option value={asset.id}>{formatPdfOption(asset)}</option>
                {/each}
              </select>
              {#if fieldErrors.solutionAssetId?.[0]}
                <Field.Error>{fieldErrors.solutionAssetId[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field orientation="horizontal">
              <Switch id="res-has-solutions" bind:checked={hasSolutions} />
              <Field.Label for="res-has-solutions" class="font-normal">
                Includes solved answers / marking scheme
              </Field.Label>
            </Field.Field>
          </Field.Group>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>Study Overview &amp; Instructions (Optional)</Card.Title>
          <Card.Description>
            Rich-text notes, exam pattern breakdown, or KaTeX formulas displayed on the download
            page.
          </Card.Description>
        </Card.Header>
        <Card.Content>
          <RichTextEditor
            bind:value={bodyJson}
            {publicImages}
            minHeightClass="min-h-48"
            placeholder="Optional overview, syllabus instructions, or key formulas..."
          />
          {#if fieldErrors.bodyJson?.[0]}
            <Field.Error>{fieldErrors.bodyJson[0]}</Field.Error>
          {/if}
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
              <Field.Label for="res-status">Status</Field.Label>
              <select id="res-status" name="status" class={SELECT_CLASS} bind:value={status}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="res-type">Resource Type</Field.Label>
              <select
                id="res-type"
                name="resourceType"
                class={SELECT_CLASS}
                bind:value={resourceType}
              >
                <option value="worksheets">Worksheets</option>
                <option value="sample-papers">Sample Papers</option>
                <option value="previous-year-papers">Previous Year Papers</option>
                <option value="books">Books / Solutions PDF</option>
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="res-board">Board</Field.Label>
              <select
                id="res-board"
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
              <Field.Label for="res-grade">Class / Grade</Field.Label>
              <select
                id="res-grade"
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
              <Field.Label for="res-subject">Subject</Field.Label>
              <select
                id="res-subject"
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
              <Field.Label for="res-chapter">Chapter (optional)</Field.Label>
              <select id="res-chapter" name="chapterId" class={SELECT_CLASS} bind:value={chapterId}>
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
          <Button type="submit" class="w-full" disabled={submitting || pdfAssets.length === 0}>
            {#if submitting}
              <Spinner data-icon="inline-start" />
              Saving...
            {:else}
              <SaveIcon data-icon="inline-start" />
              {mode === "create" ? "Create PDF Resource" : "Save Changes"}
            {/if}
          </Button>
        </Card.Footer>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>Preview Image</Card.Title>
          <Card.Description>Optional cover thumbnail from the Media Library.</Card.Description>
        </Card.Header>
        <Card.Content class="flex flex-col gap-3">
          <select name="previewImageKey" class={SELECT_CLASS} bind:value={previewImageKey}>
            <option value="">None</option>
            {#each publicImages as img (img.objectKey)}
              <option value={img.objectKey}>{img.fileName}</option>
            {/each}
          </select>
          {#if selectedPreviewImage}
            <img
              src={selectedPreviewImage.previewUrl}
              alt={selectedPreviewImage.altText || selectedPreviewImage.fileName}
              class="h-36 w-full rounded-md border object-cover"
            />
          {/if}
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>SEO &amp; Search Preview</Card.Title>
        </Card.Header>
        <Card.Content class="flex flex-col gap-4">
          <Field.Group>
            <Field.Field>
              <Field.Label for="res-seo-title">SEO Title ({seoTitle.length}/120)</Field.Label>
              <Input
                id="res-seo-title"
                name="seoTitle"
                maxlength={120}
                bind:value={seoTitle}
                placeholder={title || "Custom title tag..."}
              />
            </Field.Field>

            <Field.Field>
              <Field.Label for="res-seo-desc">
                SEO Description ({seoDescription.length}/320)
              </Field.Label>
              <Textarea
                id="res-seo-desc"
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
              {seoTitle.trim() || title.trim() || "PDF Resource Title"}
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
        <AlertDialog.Title>Delete PDF Resource</AlertDialog.Title>
        <AlertDialog.Description>
          Are you sure you want to delete <strong>{title}</strong>? The underlying PDF files stay in
          the Media Library unless deleted separately.
        </AlertDialog.Description>
      </AlertDialog.Header>
      <form
        method="POST"
        action="?/delete"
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
