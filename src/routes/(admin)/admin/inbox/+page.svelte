<script lang="ts">
  import { enhance } from "$app/forms";
  import { refreshAll } from "$app/navigation";
  import CheckIcon from "@lucide/svelte/icons/check";
  import CheckCheckIcon from "@lucide/svelte/icons/check-check";
  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import EyeIcon from "@lucide/svelte/icons/eye";
  import MailIcon from "@lucide/svelte/icons/mail";
  import MailOpenIcon from "@lucide/svelte/icons/mail-open";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";
  import * as Alert from "#lib/components/ui/alert/index.js";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import type { ContactMessageStatus } from "#lib/server/db/schema/seo.ts";
  import type { PageProps } from "./$types";

  type MessageRow = PageProps["data"]["messages"][number];
  type StatusFilter = ContactMessageStatus | "all";

  const STATUS_VARIANTS: Record<ContactMessageStatus, "default" | "secondary" | "outline"> = {
    new: "default",
    read: "secondary",
    replied: "outline"
  };

  const STATUS_LABELS: Record<StatusFilter, string> = {
    all: "All",
    new: "New",
    read: "Read",
    replied: "Replied"
  };

  const STATUS_OPTIONS: StatusFilter[] = ["all", "new", "read", "replied"];

  let { data }: PageProps = $props();

  let viewerOpen = $state(false);
  let activeMessage = $state<MessageRow | null>(null);
  let updatingStatus = $state(false);
  let viewerError = $state<string | null>(null);

  let deleteTarget = $state<{ open: boolean; id: string; subject: string }>({
    open: false,
    id: "",
    subject: ""
  });
  let deleting = $state(false);
  let deleteError = $state<string | null>(null);

  function openMessage(msg: MessageRow) {
    viewerError = null;
    activeMessage = msg;
    viewerOpen = true;
  }

  function openDelete(msg: MessageRow) {
    deleteError = null;
    deleteTarget = {
      open: true,
      id: msg.id,
      subject: msg.subject
    };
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
    return "Request failed. Please try again.";
  }

  function formatDateTime(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime())
      ? "-"
      : date.toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        });
  }

  function buildMailtoHref(msg: MessageRow): string {
    return `mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`;
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1">
      <h1 class="text-2xl font-bold tracking-tight">Contact Inbox</h1>
      <p class="text-sm text-muted-foreground">
        Review student and parent inquiries submitted through the public contact form.
      </p>
    </div>
  </div>

  <div class="flex flex-wrap items-center gap-2">
    {#each STATUS_OPTIONS as option (option)}
      <form method="GET">
        <input type="hidden" name="status" value={option} />
        <Button
          type="submit"
          variant={data.filters.status === option ? "default" : "outline"}
          size="sm"
        >
          <span>{STATUS_LABELS[option]}</span>
          <Badge
            variant={data.filters.status === option ? "secondary" : "outline"}
            class="ml-1.5 tabular-nums"
          >
            {data.counts[option]}
          </Badge>
        </Button>
      </form>
    {/each}
  </div>

  {#if data.messages.length === 0}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon">
          <MailOpenIcon />
        </Empty.Media>
        <Empty.Title>No messages in this view</Empty.Title>
        <Empty.Description>
          {#if data.filters.status === "all"}
            Submissions from the public contact page will appear here.
          {:else}
            There are currently no messages marked "{STATUS_LABELS[data.filters.status]}".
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
              <Table.Head>Status</Table.Head>
              <Table.Head>Sender</Table.Head>
              <Table.Head>Subject</Table.Head>
              <Table.Head>Received</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each data.messages as msg (msg.id)}
              <Table.Row>
                <Table.Cell>
                  <Badge variant={STATUS_VARIANTS[msg.status]} class="capitalize">
                    {msg.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  <div class="flex flex-col gap-0.5">
                    <span class="font-medium">{msg.name}</span>
                    <span class="text-xs text-muted-foreground">{msg.email}</span>
                  </div>
                </Table.Cell>
                <Table.Cell class="max-w-96">
                  <div class="flex flex-col gap-0.5">
                    <span class="truncate font-medium">{msg.subject}</span>
                    <span class="truncate text-xs text-muted-foreground">{msg.message}</span>
                  </div>
                </Table.Cell>
                <Table.Cell class="text-xs whitespace-nowrap text-muted-foreground">
                  {formatDateTime(msg.createdAt)}
                </Table.Cell>
                <Table.Cell class="text-right">
                  <div class="flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="View message from {msg.name}"
                      onclick={() => openMessage(msg)}
                    >
                      <EyeIcon />
                    </Button>
                    {#if data.canDelete}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Delete message {msg.subject}"
                        onclick={() => openDelete(msg)}
                      >
                        <Trash2Icon />
                      </Button>
                    {/if}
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
        Page {data.page} of {data.totalPages} ({data.total} message{data.total === 1 ? "" : "s"})
      </span>
      <div class="flex items-center gap-2">
        <form method="GET">
          <input type="hidden" name="status" value={data.filters.status} />
          <input type="hidden" name="page" value={String(Math.max(1, data.page - 1))} />
          <Button type="submit" variant="outline" size="sm" disabled={data.page <= 1}>
            <ChevronLeftIcon data-icon="inline-start" />
            Previous
          </Button>
        </form>

        <form method="GET">
          <input type="hidden" name="status" value={data.filters.status} />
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

<Dialog.Root bind:open={viewerOpen}>
  <Dialog.Content class="sm:max-w-xl">
    {#if activeMessage}
      <Dialog.Header>
        <div class="flex items-center gap-2">
          <Badge variant={STATUS_VARIANTS[activeMessage.status]} class="capitalize">
            {activeMessage.status}
          </Badge>
          <span class="text-xs text-muted-foreground">
            {formatDateTime(activeMessage.createdAt)}
          </span>
        </div>
        <Dialog.Title class="pt-1">{activeMessage.subject}</Dialog.Title>
        <Dialog.Description>
          From <strong>{activeMessage.name}</strong> ({activeMessage.email})
        </Dialog.Description>
      </Dialog.Header>

      {#if viewerError}
        <Alert.Root variant="destructive">
          <CircleAlertIcon />
          <Alert.Title>Error</Alert.Title>
          <Alert.Description>{viewerError}</Alert.Description>
        </Alert.Root>
      {/if}

      <div
        class="max-h-72 overflow-y-auto rounded-md border bg-muted/30 p-4 text-sm whitespace-pre-wrap"
      >
        {activeMessage.message}
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
        <a
          href={buildMailtoHref(activeMessage)}
          rel="external"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          <ExternalLinkIcon class="size-3.5" />
          Reply via Email
        </a>

        <div class="flex flex-wrap items-center gap-2">
          {#if activeMessage.status !== "new"}
            <form
              method="POST"
              action="?/updateStatus"
              use:enhance={() => {
                updatingStatus = true;
                viewerError = null;
                return async ({ result }) => {
                  updatingStatus = false;
                  if (result.type === "success" && activeMessage) {
                    activeMessage = { ...activeMessage, status: "new" };
                    toast.success("Marked as New");
                    await refreshAll();
                  } else if (result.type === "failure") {
                    viewerError = readFailureMessage(result.data);
                  } else if (result.type === "error") {
                    viewerError = "An unexpected server error occurred";
                  }
                };
              }}
            >
              <input type="hidden" name="id" value={activeMessage.id} />
              <input type="hidden" name="status" value="new" />
              <Button type="submit" variant="outline" size="sm" disabled={updatingStatus}>
                <MailIcon data-icon="inline-start" />
                Mark New
              </Button>
            </form>
          {/if}

          {#if activeMessage.status !== "read"}
            <form
              method="POST"
              action="?/updateStatus"
              use:enhance={() => {
                updatingStatus = true;
                viewerError = null;
                return async ({ result }) => {
                  updatingStatus = false;
                  if (result.type === "success" && activeMessage) {
                    activeMessage = { ...activeMessage, status: "read" };
                    toast.success("Marked as Read");
                    await refreshAll();
                  } else if (result.type === "failure") {
                    viewerError = readFailureMessage(result.data);
                  } else if (result.type === "error") {
                    viewerError = "An unexpected server error occurred";
                  }
                };
              }}
            >
              <input type="hidden" name="id" value={activeMessage.id} />
              <input type="hidden" name="status" value="read" />
              <Button type="submit" variant="outline" size="sm" disabled={updatingStatus}>
                <CheckIcon data-icon="inline-start" />
                Mark Read
              </Button>
            </form>
          {/if}

          {#if activeMessage.status !== "replied"}
            <form
              method="POST"
              action="?/updateStatus"
              use:enhance={() => {
                updatingStatus = true;
                viewerError = null;
                return async ({ result }) => {
                  updatingStatus = false;
                  if (result.type === "success" && activeMessage) {
                    activeMessage = { ...activeMessage, status: "replied" };
                    toast.success("Marked as Replied");
                    await refreshAll();
                  } else if (result.type === "failure") {
                    viewerError = readFailureMessage(result.data);
                  } else if (result.type === "error") {
                    viewerError = "An unexpected server error occurred";
                  }
                };
              }}
            >
              <input type="hidden" name="id" value={activeMessage.id} />
              <input type="hidden" name="status" value="replied" />
              <Button type="submit" size="sm" disabled={updatingStatus}>
                <CheckCheckIcon data-icon="inline-start" />
                Mark Replied
              </Button>
            </form>
          {/if}
        </div>
      </div>
    {/if}
  </Dialog.Content>
</Dialog.Root>

{#if data.canDelete}
  <AlertDialog.Root bind:open={deleteTarget.open}>
    <AlertDialog.Content>
      <AlertDialog.Header>
        <AlertDialog.Title>Delete Contact Message</AlertDialog.Title>
        <AlertDialog.Description>
          Permanently remove the message <strong>{deleteTarget.subject}</strong>? This action cannot
          be undone.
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
              if (activeMessage?.id === deleteTarget.id) {
                viewerOpen = false;
                activeMessage = null;
              }
              toast.success("Contact message deleted");
              await refreshAll();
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
{/if}
