<script lang="ts">
  import { enhance } from "$app/forms";
  import { refreshAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import RouteIcon from "@lucide/svelte/icons/route";
  import SearchIcon from "@lucide/svelte/icons/search";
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
  import * as Table from "#lib/components/ui/table/index.js";
  import type { PageProps } from "./$types";

  type RedirectRow = PageProps["data"]["items"][number];

  interface EditorState {
    open: boolean;
    mode: "create" | "edit";
    fromPath: string;
    toPath: string;
    statusCode: "301" | "302";
  }

  const SELECT_CLASS =
    "h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

  let { data }: PageProps = $props();

  let searchQuery = $derived(data.filters.q);

  let editor = $state<EditorState>({
    open: false,
    mode: "create",
    fromPath: "",
    toPath: "",
    statusCode: "301"
  });
  let saving = $state(false);
  let formError = $state<string | null>(null);
  let fieldErrors = $state<Record<string, string[] | undefined>>({});

  let deleteTarget = $state<{ open: boolean; id: string; fromPath: string }>({
    open: false,
    id: "",
    fromPath: ""
  });
  let deleting = $state(false);
  let deleteError = $state<string | null>(null);

  function openCreate() {
    formError = null;
    fieldErrors = {};
    editor = {
      open: true,
      mode: "create",
      fromPath: "",
      toPath: "",
      statusCode: "301"
    };
  }

  function openEdit(item: RedirectRow) {
    formError = null;
    fieldErrors = {};
    editor = {
      open: true,
      mode: "edit",
      fromPath: item.fromPath,
      toPath: item.toPath,
      statusCode: item.statusCode === 302 ? "302" : "301"
    };
  }

  function openDelete(item: RedirectRow) {
    deleteError = null;
    deleteTarget = {
      open: true,
      id: item.id,
      fromPath: item.fromPath
    };
  }

  function readFailurePayload(payload: unknown): {
    error: string;
    fieldErrors: Record<string, string[] | undefined>;
  } {
    if (typeof payload === "object" && payload !== null) {
      const record = payload as Record<string, unknown>;
      return {
        error:
          typeof record.error === "string"
            ? record.error
            : "Request failed. Please verify the inputs.",
        fieldErrors:
          typeof record.fieldErrors === "object" && record.fieldErrors !== null
            ? (record.fieldErrors as Record<string, string[] | undefined>)
            : {}
      };
    }
    return {
      error: "Request failed. Please try again.",
      fieldErrors: {}
    };
  }

  function formatDate(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime())
      ? "-"
      : date.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        });
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1">
      <h1 class="text-2xl font-bold tracking-tight">URL Redirects</h1>
      <p class="text-sm text-muted-foreground">
        Manage 301 and 302 redirect rules to preserve SEO equity when URLs change.
      </p>
    </div>

    <Button type="button" onclick={openCreate}>
      <PlusIcon data-icon="inline-start" />
      Add Redirect
    </Button>
  </div>

  <Card.Root>
    <Card.Content class="pt-6">
      <form method="GET" class="flex flex-wrap items-center gap-3">
        <Input
          name="q"
          type="search"
          placeholder="Search source or target path..."
          class="min-w-56 flex-1"
          bind:value={searchQuery}
        />
        <Button type="submit" variant="outline">
          <SearchIcon data-icon="inline-start" />
          Search
        </Button>
        {#if data.filters.q}
          <Button type="button" variant="ghost" href={resolve("/(admin)/admin/redirects")}>
            Clear
          </Button>
        {/if}
      </form>
    </Card.Content>
  </Card.Root>

  {#if data.items.length === 0}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon">
          <RouteIcon />
        </Empty.Media>
        <Empty.Title>No redirect rules found</Empty.Title>
        <Empty.Description>
          {#if data.filters.q}
            No rules match "{data.filters.q}". Clear the search or add a new rule.
          {:else}
            Add manual redirects or update published slugs to generate automatic 301 rules.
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
              <Table.Head>Source Path</Table.Head>
              <Table.Head>Target Path</Table.Head>
              <Table.Head>Status</Table.Head>
              <Table.Head class="text-right">Hits</Table.Head>
              <Table.Head>Created</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each data.items as item (item.id)}
              <Table.Row>
                <Table.Cell class="max-w-64 font-mono text-xs">
                  <span class="block truncate font-medium text-foreground" title={item.fromPath}>
                    {item.fromPath}
                  </span>
                </Table.Cell>
                <Table.Cell class="max-w-64 font-mono text-xs">
                  <div class="flex items-center gap-1.5 text-muted-foreground">
                    <ArrowRightIcon class="size-3.5 shrink-0" />
                    <span class="truncate" title={item.toPath}>{item.toPath}</span>
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <Badge variant={item.statusCode === 301 ? "default" : "secondary"}>
                    {item.statusCode}
                    {item.statusCode === 301 ? "Permanent" : "Temporary"}
                  </Badge>
                </Table.Cell>
                <Table.Cell class="text-right tabular-nums">{item.hitCount}</Table.Cell>
                <Table.Cell class="text-xs text-muted-foreground">
                  {formatDate(item.createdAt)}
                </Table.Cell>
                <Table.Cell class="text-right">
                  <div class="flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Edit redirect {item.fromPath}"
                      onclick={() => openEdit(item)}
                    >
                      <PencilIcon />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete redirect {item.fromPath}"
                      onclick={() => openDelete(item)}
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

    <div class="flex flex-wrap items-center justify-between gap-3">
      <span class="text-sm text-muted-foreground">
        Page {data.page} of {data.totalPages} ({data.total} rule{data.total === 1 ? "" : "s"})
      </span>
      <div class="flex items-center gap-2">
        <form method="GET">
          <input type="hidden" name="q" value={data.filters.q} />
          <input type="hidden" name="page" value={String(Math.max(1, data.page - 1))} />
          <Button type="submit" variant="outline" size="sm" disabled={data.page <= 1}>
            <ChevronLeftIcon data-icon="inline-start" />
            Previous
          </Button>
        </form>

        <form method="GET">
          <input type="hidden" name="q" value={data.filters.q} />
          <input
            type="hidden"
            name="page"
            value={String(Math.min(data.totalPages, data.page + 1))}
          />
          <Button type="submit" variant="outline" size="sm" disabled={data.page >= data.totalPages}>
            Next
            <ChevronRightIcon data-icon="inline-end" />
          </Button>
        </form>
      </div>
    </div>
  {/if}
</div>

<Dialog.Root bind:open={editor.open}>
  <Dialog.Content class="sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>
        {editor.mode === "edit" ? "Edit Redirect Rule" : "Add Redirect Rule"}
      </Dialog.Title>
      <Dialog.Description>
        Redirect incoming internal paths without trailing slashes or protocol-relative URLs.
      </Dialog.Description>
    </Dialog.Header>

    {#if formError}
      <Alert.Root variant="destructive">
        <CircleAlertIcon />
        <Alert.Title>Error</Alert.Title>
        <Alert.Description>{formError}</Alert.Description>
      </Alert.Root>
    {/if}

    <form
      method="POST"
      action="?/upsert"
      class="flex flex-col gap-4"
      use:enhance={() => {
        saving = true;
        formError = null;
        fieldErrors = {};
        return async ({ result }) => {
          saving = false;
          if (result.type === "success") {
            const wasEdit = editor.mode === "edit";
            editor.open = false;
            toast.success(wasEdit ? "Redirect rule updated" : "Redirect rule created");
            await refreshAll();
          } else if (result.type === "failure") {
            const parsed = readFailurePayload(result.data);
            formError = parsed.error;
            fieldErrors = parsed.fieldErrors;
          } else if (result.type === "error") {
            formError = "An unexpected server error occurred";
          }
        };
      }}
    >
      <Field.Field>
        <Field.Label for="redirect-from">Source Path</Field.Label>
        <Input
          id="redirect-from"
          name="fromPath"
          bind:value={editor.fromPath}
          readonly={editor.mode === "edit"}
          class={editor.mode === "edit" ? "bg-muted font-mono text-muted-foreground" : "font-mono"}
          placeholder="/cbse/class-10/maths/old-slug"
          required
        />
        {#if editor.mode === "edit"}
          <p class="text-xs text-muted-foreground">
            Source path is locked while editing. Create a new rule to redirect a different source
            path.
          </p>
        {/if}
        {#if fieldErrors.fromPath?.[0]}
          <Field.Error>{fieldErrors.fromPath[0]}</Field.Error>
        {/if}
      </Field.Field>

      <Field.Field>
        <Field.Label for="redirect-to">Target Path</Field.Label>
        <Input
          id="redirect-to"
          name="toPath"
          bind:value={editor.toPath}
          class="font-mono"
          placeholder="/cbse/class-10/mathematics/new-slug"
          required
        />
        {#if fieldErrors.toPath?.[0]}
          <Field.Error>{fieldErrors.toPath[0]}</Field.Error>
        {/if}
      </Field.Field>

      <Field.Field>
        <Field.Label for="redirect-status">HTTP Status Code</Field.Label>
        <select
          id="redirect-status"
          name="statusCode"
          class={SELECT_CLASS}
          bind:value={editor.statusCode}
        >
          <option value="301">301 — Permanent Redirect (SEO)</option>
          <option value="302">302 — Temporary Redirect</option>
        </select>
        {#if fieldErrors.statusCode?.[0]}
          <Field.Error>{fieldErrors.statusCode[0]}</Field.Error>
        {/if}
      </Field.Field>

      <Dialog.Footer>
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onclick={() => {
            editor.open = false;
          }}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {#if saving}
            <Spinner data-icon="inline-start" />
            Saving...
          {:else}
            {editor.mode === "edit" ? "Save Changes" : "Create Redirect"}
          {/if}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<AlertDialog.Root bind:open={deleteTarget.open}>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete Redirect Rule</AlertDialog.Title>
      <AlertDialog.Description>
        Remove the redirect rule for <code class="font-mono">{deleteTarget.fromPath}</code>?
        Visitors requesting this path will no longer be redirected.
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
        return async ({ result }) => {
          deleting = false;
          if (result.type === "success") {
            deleteTarget.open = false;
            toast.success("Redirect rule deleted");
            await refreshAll();
          } else if (result.type === "failure") {
            deleteError = readFailurePayload(result.data).error;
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
