<script lang="ts">
  import { untrack } from "svelte";
  import { applyAction, enhance } from "$app/forms";
  import { resolve } from "$app/paths";
  import ArrowDownIcon from "@lucide/svelte/icons/arrow-down";
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import ArrowUpIcon from "@lucide/svelte/icons/arrow-up";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import PlusIcon from "@lucide/svelte/icons/plus";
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
  import RichTextEditor from "#lib/components/admin/RichTextEditor.svelte";
  import type { ArticleType, FaqItem, PublishStatus } from "#lib/server/db/schema/content.ts";
  import type { getTaxonomyTree } from "#lib/server/repositories/taxonomy.repo.ts";
  import { buildArticlePath, slugify } from "#lib/utils/slug.ts";

  type TaxonomyTree = ReturnType<typeof getTaxonomyTree>;

  export interface PublicImageOption {
    objectKey: string;
    fileName: string;
    altText: string;
    previewUrl: string;
    publicUrl: string;
  }

  export interface ArticleEditorInitial {
    id: string;
    boardId: string;
    gradeId: string;
    subjectId: string;
    chapterId: string | null;
    articleType: ArticleType;
    slug: string;
    title: string;
    summary: string;
    bodyJson: string;
    faqJson: FaqItem[];
    coverImageKey: string | null;
    seoTitle: string;
    seoDescription: string;
    status: PublishStatus;
  }

  let {
    mode,
    tree,
    publicImages,
    initial,
    action = "",
    savedBanner = false
  }: {
    mode: "create" | "edit";
    tree: TaxonomyTree;
    publicImages: PublicImageOption[];
    initial?: ArticleEditorInitial;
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
      articleType: initial?.articleType ?? "ncert-solutions",
      title: initial?.title ?? "",
      slug: initial?.slug ?? "",
      summary: initial?.summary ?? "",
      bodyJson: initial?.bodyJson ?? '{"type":"doc","content":[{"type":"paragraph"}]}',
      faqs: initial?.faqJson ? initial.faqJson.map((item) => ({ ...item })) : [],
      coverImageKey: initial?.coverImageKey ?? "",
      seoTitle: initial?.seoTitle ?? "",
      seoDescription: initial?.seoDescription ?? "",
      status: initial?.status ?? "draft"
    };
  });

  let boardId = $state(seed.boardId);
  let gradeId = $state(seed.gradeId);
  let subjectId = $state(seed.subjectId);
  let chapterId = $state(seed.chapterId);
  let articleType = $state<ArticleType>(seed.articleType);
  let title = $state(seed.title);
  let slug = $state(seed.slug);
  let summary = $state(seed.summary);
  let bodyJson = $state(seed.bodyJson);
  let faqs = $state<FaqItem[]>(seed.faqs);
  let coverImageKey = $state(seed.coverImageKey);
  let seoTitle = $state(seed.seoTitle);
  let seoDescription = $state(seed.seoDescription);
  let status = $state<PublishStatus>(seed.status);

  let slugTouched = $state(untrack(() => mode === "edit"));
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

  const selectedCoverImage = $derived(
    publicImages.find((img) => img.objectKey === coverImageKey) ?? null
  );

  const previewPath = $derived(
    buildArticlePath({
      boardSlug: selectedBoard?.slug ?? "board",
      gradeSlug: selectedGrade?.slug ?? "class",
      subjectSlug: selectedSubject?.slug ?? "subject",
      articleType,
      slug: slug || "article-slug"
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

  function addFaq() {
    faqs = [...faqs, { question: "", answer: "" }];
  }

  function removeFaq(index: number) {
    faqs = faqs.filter((_, idx) => idx !== index);
  }

  function moveFaq(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= faqs.length) return;
    const next = [...faqs];
    const currentItem = next[index];
    const swapItem = next[target];
    if (!currentItem || !swapItem) return;
    next[index] = swapItem;
    next[target] = currentItem;
    faqs = next;
  }

  function parseFailure(payload: unknown): {
    message: string;
    fields: Record<string, string[] | undefined>;
  } {
    if (typeof payload !== "object" || payload === null) {
      return { message: "Unable to save article", fields: {} };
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
        href={resolve("/(admin)/admin/articles")}
        aria-label="Back to articles"
      >
        <ArrowLeftIcon />
      </Button>
      <div class="flex flex-col gap-0.5">
        <h1 class="text-2xl font-bold tracking-tight">
          {mode === "create" ? "New Study Article" : "Edit Study Article"}
        </h1>
        <p class="text-sm text-muted-foreground">
          {previewPath}
        </p>
      </div>
    </div>

    {#if mode === "edit"}
      <Button type="button" variant="destructive" size="sm" onclick={() => (deleteOpen = true)}>
        <Trash2Icon data-icon="inline-start" />
        Delete Article
      </Button>
    {/if}
  </div>

  {#if savedBanner}
    <Alert.Root>
      <CircleCheckIcon />
      <Alert.Title>Article created</Alert.Title>
      <Alert.Description>
        Saved successfully. You can continue editing content or switch status to Published below.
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
          toast.success("Article saved");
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
    <input type="hidden" name="faqJson" value={JSON.stringify(faqs)} />

    <div class="flex flex-col gap-6 lg:col-span-2">
      <Card.Root>
        <Card.Header>
          <Card.Title>Content Details</Card.Title>
        </Card.Header>
        <Card.Content>
          <Field.Group>
            <Field.Field>
              <Field.Label for="article-title">Title</Field.Label>
              <Input
                id="article-title"
                name="title"
                maxlength={220}
                bind:value={title}
                oninput={handleTitleInput}
                placeholder="NCERT Solutions for Class 10 Science Chapter 1"
                required
              />
              {#if fieldErrors.title?.[0]}
                <Field.Error>{fieldErrors.title[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="article-slug">URL Slug</Field.Label>
              <Input
                id="article-slug"
                name="slug"
                maxlength={160}
                bind:value={slug}
                oninput={() => {
                  slugTouched = true;
                }}
                placeholder="chapter-1-chemical-reactions-and-equations"
                required
              />
              {#if fieldErrors.slug?.[0]}
                <Field.Error>{fieldErrors.slug[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label for="article-summary">Short Summary</Field.Label>
              <Textarea
                id="article-summary"
                name="summary"
                rows={3}
                maxlength={600}
                bind:value={summary}
                placeholder="Brief overview displayed on subject hub cards and search snippets..."
              />
              {#if fieldErrors.summary?.[0]}
                <Field.Error>{fieldErrors.summary[0]}</Field.Error>
              {/if}
            </Field.Field>

            <Field.Field>
              <Field.Label>Article Body (Rich Text &amp; KaTeX Equations)</Field.Label>
              <RichTextEditor bind:value={bodyJson} {publicImages} />
              {#if fieldErrors.bodyJson?.[0]}
                <Field.Error>{fieldErrors.bodyJson[0]}</Field.Error>
              {/if}
            </Field.Field>
          </Field.Group>
        </Card.Content>
      </Card.Root>

      <Card.Root>
        <Card.Header class="flex flex-row items-center justify-between gap-2">
          <div>
            <Card.Title>Frequently Asked Questions (FAQPage Schema)</Card.Title>
            <Card.Description>
              Optional Q&amp;A items rendered with Google FAQ rich results.
            </Card.Description>
          </div>
          <Button type="button" variant="outline" size="sm" onclick={addFaq}>
            <PlusIcon data-icon="inline-start" />
            Add FAQ
          </Button>
        </Card.Header>
        <Card.Content class="flex flex-col gap-4">
          {#if faqs.length === 0}
            <p class="text-sm text-muted-foreground">No FAQ items added yet.</p>
          {:else}
            {#each faqs as faq, index (index)}
              <div class="flex flex-col gap-3 rounded-md border p-4">
                <div class="flex items-center justify-between gap-2">
                  <span
                    class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                  >
                    Question #{index + 1}
                  </span>
                  <div class="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      disabled={index === 0}
                      aria-label="Move FAQ up"
                      onclick={() => moveFaq(index, -1)}
                    >
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      disabled={index === faqs.length - 1}
                      aria-label="Move FAQ down"
                      onclick={() => moveFaq(index, 1)}
                    >
                      <ArrowDownIcon />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Remove FAQ"
                      onclick={() => removeFaq(index)}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </div>
                <Input
                  placeholder="Question (e.g., What is a balanced chemical equation?)"
                  maxlength={300}
                  bind:value={faq.question}
                  required
                />
                <Textarea
                  rows={2}
                  maxlength={2000}
                  placeholder="Answer..."
                  bind:value={faq.answer}
                  required
                />
              </div>
            {/each}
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
              <Field.Label for="article-status">Status</Field.Label>
              <select id="article-status" name="status" class={SELECT_CLASS} bind:value={status}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="article-type">Category</Field.Label>
              <select
                id="article-type"
                name="articleType"
                class={SELECT_CLASS}
                bind:value={articleType}
              >
                <option value="ncert-solutions">NCERT Solutions</option>
                <option value="revision-notes">Revision Notes</option>
                <option value="syllabus">Syllabus</option>
              </select>
            </Field.Field>

            <Field.Field>
              <Field.Label for="article-board">Board</Field.Label>
              <select
                id="article-board"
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
              <Field.Label for="article-grade">Class / Grade</Field.Label>
              <select
                id="article-grade"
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
              <Field.Label for="article-subject">Subject</Field.Label>
              <select
                id="article-subject"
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
              <Field.Label for="article-chapter">Chapter (optional)</Field.Label>
              <select
                id="article-chapter"
                name="chapterId"
                class={SELECT_CLASS}
                bind:value={chapterId}
              >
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
              {mode === "create" ? "Create Article" : "Save Changes"}
            {/if}
          </Button>
        </Card.Footer>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>Cover Image</Card.Title>
          <Card.Description>
            Select an uploaded public image for cards &amp; Open Graph.
          </Card.Description>
        </Card.Header>
        <Card.Content class="flex flex-col gap-3">
          <select name="coverImageKey" class={SELECT_CLASS} bind:value={coverImageKey}>
            <option value="">None</option>
            {#each publicImages as img (img.objectKey)}
              <option value={img.objectKey}>{img.fileName}</option>
            {/each}
          </select>
          {#if selectedCoverImage}
            <img
              src={selectedCoverImage.previewUrl}
              alt={selectedCoverImage.altText || selectedCoverImage.fileName}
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
              <Field.Label for="article-seo-title">SEO Title ({seoTitle.length}/120)</Field.Label>
              <Input
                id="article-seo-title"
                name="seoTitle"
                maxlength={120}
                bind:value={seoTitle}
                placeholder={title || "Custom title tag..."}
              />
            </Field.Field>

            <Field.Field>
              <Field.Label for="article-seo-desc">
                SEO Description ({seoDescription.length}/320)
              </Field.Label>
              <Textarea
                id="article-seo-desc"
                name="seoDescription"
                rows={3}
                maxlength={320}
                bind:value={seoDescription}
                placeholder={summary || "Meta description for Google results..."}
              />
            </Field.Field>
          </Field.Group>

          <div class="rounded-md border bg-muted/30 p-3 text-xs">
            <div class="truncate text-muted-foreground">{previewPath}</div>
            <div class="mt-0.5 truncate text-sm font-medium text-primary">
              {seoTitle.trim() || title.trim() || "Article Title"}
            </div>
            <p class="mt-1 line-clamp-2 text-muted-foreground">
              {seoDescription.trim() || summary.trim() || "Meta description preview..."}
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
        <AlertDialog.Title>Delete Study Article</AlertDialog.Title>
        <AlertDialog.Description>
          Are you sure you want to permanently delete <strong>{title}</strong>? It will also be
          removed from site search.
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
