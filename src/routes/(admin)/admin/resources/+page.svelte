<script lang="ts">
  import { enhance } from "$app/forms";
  import { resolve } from "$app/paths";
  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import SearchIcon from "@lucide/svelte/icons/search";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";
  import * as Alert from "#lib/components/ui/alert/index.js";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import type { PublishStatus, ResourceType } from "#lib/server/db/schema/content.ts";
  import type { PageProps } from "./$types";

  const SELECT_CLASS =
    "h-9 rounded-md border border-input bg-background px-2.5 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

  const TYPE_LABELS: Record<ResourceType, string> = {
    worksheets: "Worksheets",
    "sample-papers": "Sample Papers",
    "previous-year-papers": "Previous Year Papers",
    books: "Books"
  };

  const STATUS_VARIANTS: Record<PublishStatus, "default" | "secondary" | "outline"> = {
    published: "default",
    draft: "secondary",
    archived: "outline"
  };

  let { data }: PageProps = $props();

  let searchQuery = $derived(data.filters.q);
  let filterType = $derived(data.filters.resourceType);
  let filterStatus = $derived(data.filters.status);
  let filterBoardId = $derived(data.filters.boardId);

  let deleteTarget = $state<{ open: boolean; id: string; title: string }>({
    open: false,
    id: "",
    title: ""
  });
  let deleting = $state(false);
  let deleteError = $state<string | null>(null);

  const hasFilters = $derived(
    Boolean(data.filters.q) ||
      data.filters.resourceType !== "all" ||
      data.filters.status !== "all" ||
      data.filters.boardId !== "all"
  );

  function openDelete(id: string, title: string) {
    deleteError = null;
    deleteTarget = { open: true, id, title };
  }

  function readFailureMessage(payload: unknown): string {
    if (
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
    ) {
      return payload.error;
    }
    return "Failed to delete resource";
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1">
      <h1 class="text-2xl font-bold tracking-tight">PDF Resources</h1>
      <p class="text-sm text-muted-foreground">
        Manage worksheets, sample papers, previous year papers, and textbooks.
      </p>
    </div>

    <Button href={resolve("/(admin)/admin/resources/new")}>
      <PlusIcon data-icon="inline-start" />
      New PDF Resource
    </Button>
  </div>

  <Card.Root>
    <Card.Content class="pt-6">
      <form method="GET" class="flex flex-wrap items-center gap-3">
        <Input
          name="q"
          type="search"
          placeholder="Search title or slug..."
          class="min-w-48 flex-1"
          bind:value={searchQuery}
        />
        <select name="resourceType" class={SELECT_CLASS} bind:value={filterType}>
          <option value="all">All Types</option>
          <option value="worksheets">Worksheets</option>
          <option value="sample-papers">Sample Papers</option>
          <option value="previous-year-papers">Previous Year Papers</option>
          <option value="books">Books</option>
        </select>
        <select name="status" class={SELECT_CLASS} bind:value={filterStatus}>
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select name="boardId" class={SELECT_CLASS} bind:value={filterBoardId}>
          <option value="all">All Boards</option>
          {#each data.boards as board (board.id)}
            <option value={board.id}>{board.shortName}</option>
          {/each}
        </select>
        <Button type="submit" variant="outline">
          <SearchIcon data-icon="inline-start" />
          Filter
        </Button>
        {#if hasFilters}
          <Button type="button" variant="ghost" href={resolve("/(admin)/admin/resources")}>
            Reset
          </Button>
        {/if}
      </form>
    </Card.Content>
  </Card.Root>

  {#if data.resources.length === 0}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon">
          <FileTextIcon />
        </Empty.Media>
        <Empty.Title>No PDF resources found</Empty.Title>
        <Empty.Description>
          {#if hasFilters}
            Try adjusting your filters or create a new resource.
          {:else}
            Link an uploaded PDF from the Media Library to publish your first study sheet or paper.
          {/if}
        </Empty.Description>
      </Empty.Header>
    </Empty.Root>
  {:else}
    <Card.Root>
      <Card.Content class="p-0">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Title</Table.Head>
              <Table.Head>Taxonomy</Table.Head>
              <Table.Head>Type &amp; Year</Table.Head>
              <Table.Head>Status</Table.Head>
              <Table.Head class="text-right">Downloads</Table.Head>
              <Table.Head class="text-right">Updated</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each data.resources as item (item.id)}
              <Table.Row>
                <Table.Cell class="max-w-72">
                  <div class="flex flex-col gap-0.5">
                    <span class="truncate font-medium">{item.title}</span>
                    <span class="truncate text-xs text-muted-foreground">/{item.slug}</span>
                  </div>
                </Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground">
                  {item.boardName} &middot; {item.gradeName} &middot; {item.subjectName}
                  {#if item.chapterName}
                    <div class="truncate">{item.chapterName}</div>
                  {/if}
                </Table.Cell>
                <Table.Cell>
                  <div class="flex flex-wrap items-center gap-1">
                    <Badge variant="outline">{TYPE_LABELS[item.resourceType]}</Badge>
                    {#if item.academicYear}
                      <Badge variant="secondary">{item.academicYear}</Badge>
                    {/if}
                    {#if item.hasSolutions}
                      <Badge variant="secondary">Solutions</Badge>
                    {/if}
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <Badge variant={STATUS_VARIANTS[item.status]}>{item.status}</Badge>
                </Table.Cell>
                <Table.Cell class="text-right tabular-nums">{item.downloadCount}</Table.Cell>
                <Table.Cell class="text-right text-xs text-muted-foreground">
                  {item.updatedAt.toLocaleDateString()}
                </Table.Cell>
                <Table.Cell class="text-right">
                  <div class="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      href={resolve("/(admin)/admin/resources/[id]", { id: item.id })}
                      aria-label="Edit {item.title}"
                    >
                      <PencilIcon />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete {item.title}"
                      onclick={() => openDelete(item.id, item.title)}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </Table.Cell>
              </Table.Row>
            {/each}
          </Table.Body>
        </Table.Root>
      </Card.Content>
    </Card.Root>

    <div class="flex items-center justify-between">
      <span class="text-sm text-muted-foreground">Page {data.filters.page}</span>
      <div class="flex items-center gap-2">
        <form method="GET">
          <input type="hidden" name="q" value={data.filters.q} />
          <input type="hidden" name="resourceType" value={data.filters.resourceType} />
          <input type="hidden" name="status" value={data.filters.status} />
          <input type="hidden" name="boardId" value={data.filters.boardId} />
          <input type="hidden" name="page" value={String(Math.max(1, data.filters.page - 1))} />
          <Button type="submit" variant="outline" size="sm" disabled={data.filters.page <= 1}>
            <ChevronLeftIcon data-icon="inline-start" />
            Previous
          </Button>
        </form>

        <form method="GET">
          <input type="hidden" name="q" value={data.filters.q} />
          <input type="hidden" name="resourceType" value={data.filters.resourceType} />
          <input type="hidden" name="status" value={data.filters.status} />
          <input type="hidden" name="boardId" value={data.filters.boardId} />
          <input type="hidden" name="page" value={String(data.filters.page + 1)} />
          <Button type="submit" variant="outline" size="sm" disabled={!data.hasNextPage}>
            Next
            <ChevronRightIcon data-icon="inline-end" />
          </Button>
        </form>
      </div>
    </div>
  {/if}
</div>

<AlertDialog.Root bind:open={deleteTarget.open}>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete PDF Resource</AlertDialog.Title>
      <AlertDialog.Description>
        Are you sure you want to delete <strong>{deleteTarget.title}</strong>?
      </AlertDialog.Description>
    </AlertDialog.Header>

    {#if deleteError}
      <Alert.Root variant="destructive">
        <CircleAlertIcon />
        <Alert.Title>Error</Alert.Title>
        <Alert.Description>{deleteError}</Alert.Description>
      </Alert.Root>
    {/if}

    <form
      method="POST"
      action="?/delete"
      use:enhance={() => {
        deleting = true;
        deleteError = null;
        return async ({ result, update }) => {
          deleting = false;
          if (result.type === "success") {
            deleteTarget.open = false;
            toast.success("Resource deleted");
            await update();
          } else if (result.type === "failure") {
            deleteError = readFailureMessage(result.data);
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
