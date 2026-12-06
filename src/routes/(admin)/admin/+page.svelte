<script lang="ts">
  import { enhance } from "$app/forms";
  import { resolve } from "$app/paths";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import DownloadIcon from "@lucide/svelte/icons/download";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import FolderTreeIcon from "@lucide/svelte/icons/folder-tree";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import MailIcon from "@lucide/svelte/icons/mail";
  import RefreshCwIcon from "@lucide/svelte/icons/refresh-cw";
  import { toast } from "svelte-sonner";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let rebuilding = $state(false);

  $effect(() => {
    if (form?.rebuilt) {
      toast.success(`Search index rebuilt (${form.rebuilt.total} entries)`);
    } else if (form && "error" in form && typeof form.error === "string") {
      toast.error(form.error);
    }
  });

  const maxDailyDownloads = $derived(
    Math.max(1, ...data.stats.recentDownloads.map((item) => item.count))
  );
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1">
      <h1 class="text-2xl font-bold tracking-tight">Dashboard</h1>
      <p class="text-sm text-muted-foreground">
        Welcome back, {data.user.name}. Overview of published study content and traffic.
      </p>
    </div>

    <form
      method="POST"
      action="?/rebuildSearch"
      use:enhance={() => {
        rebuilding = true;
        return async ({ update }) => {
          await update();
          rebuilding = false;
        };
      }}
    >
      <Button type="submit" variant="outline" disabled={rebuilding}>
        {#if rebuilding}
          <Spinner data-icon="inline-start" />
          Rebuilding Index...
        {:else}
          <RefreshCwIcon data-icon="inline-start" />
          Rebuild Search Index
        {/if}
      </Button>
    </form>
  </div>

  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between pb-2">
        <Card.Title class="text-sm font-medium">Study Articles</Card.Title>
        <BookOpenIcon class="size-4 text-muted-foreground" />
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold tabular-nums">
          {data.stats.articles.published}
          <span class="text-sm font-normal text-muted-foreground">
            / {data.stats.articles.total}
          </span>
        </div>
        <p class="text-xs text-muted-foreground">
          {data.stats.articles.drafts} drafts &middot; {data.stats.articles.views} total views
        </p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between pb-2">
        <Card.Title class="text-sm font-medium">PDF Resources</Card.Title>
        <FileTextIcon class="size-4 text-muted-foreground" />
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold tabular-nums">
          {data.stats.resources.published}
          <span class="text-sm font-normal text-muted-foreground">
            / {data.stats.resources.total}
          </span>
        </div>
        <p class="text-xs text-muted-foreground">
          {data.stats.resources.drafts} drafts &middot; {data.stats.resources.downloads} downloads
        </p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between pb-2">
        <Card.Title class="text-sm font-medium">MCQ Practice Tests</Card.Title>
        <HelpCircleIcon class="size-4 text-muted-foreground" />
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold tabular-nums">{data.stats.mcqTests.published}</div>
        <p class="text-xs text-muted-foreground">
          {data.stats.mcqTests.total} total &middot; {data.stats.mcqTests.attempts} attempts
        </p>
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header class="flex flex-row items-center justify-between pb-2">
        <Card.Title class="text-sm font-medium">Unread Inbox</Card.Title>
        <MailIcon class="size-4 text-muted-foreground" />
      </Card.Header>
      <Card.Content>
        <div class="text-2xl font-bold tabular-nums">{data.stats.unreadMessages}</div>
        <p class="text-xs text-muted-foreground">New contact inquiries awaiting review</p>
      </Card.Content>
    </Card.Root>
  </div>

  <Card.Root>
    <Card.Header>
      <Card.Title>Quick Actions</Card.Title>
      <Card.Description>Jump directly to an editorial module.</Card.Description>
    </Card.Header>
    <Card.Content class="flex flex-wrap gap-3">
      <Button href={resolve("/(admin)/admin/articles")}>
        <BookOpenIcon data-icon="inline-start" />
        Manage Articles
      </Button>
      <Button variant="outline" href={resolve("/(admin)/admin/resources")}>
        <FileTextIcon data-icon="inline-start" />
        Manage PDFs
      </Button>
      <Button variant="outline" href={resolve("/(admin)/admin/mcq")}>
        <HelpCircleIcon data-icon="inline-start" />
        Manage MCQ Tests
      </Button>
      <Button variant="outline" href={resolve("/(admin)/admin/taxonomy")}>
        <FolderTreeIcon data-icon="inline-start" />
        Manage Taxonomy
      </Button>
    </Card.Content>
  </Card.Root>

  <div class="grid gap-6 lg:grid-cols-2">
    <Card.Root>
      <Card.Header>
        <Card.Title>Last 7 Days Downloads</Card.Title>
        <Card.Description>Daily signed PDF download events.</Card.Description>
      </Card.Header>
      <Card.Content>
        {#if data.stats.recentDownloads.length === 0}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <DownloadIcon />
              </Empty.Media>
              <Empty.Title>No downloads recorded yet</Empty.Title>
              <Empty.Description>
                Download activity will appear here as visitors access published PDFs.
              </Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else}
          <div class="flex flex-col gap-3">
            {#each data.stats.recentDownloads as dayRow (dayRow.day)}
              <div class="flex flex-col gap-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-medium">{dayRow.day}</span>
                  <span class="text-muted-foreground tabular-nums">{dayRow.count}</span>
                </div>
                <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    class="h-full rounded-full bg-primary"
                    style="width: {Math.round((dayRow.count / maxDailyDownloads) * 100)}%"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </Card.Content>
    </Card.Root>

    <Card.Root>
      <Card.Header>
        <Card.Title>Top Downloaded PDFs</Card.Title>
        <Card.Description>Most popular study sheets and papers.</Card.Description>
      </Card.Header>
      <Card.Content>
        {#if data.stats.topResources.length === 0}
          <Empty.Root class="border">
            <Empty.Header>
              <Empty.Media variant="icon">
                <FileTextIcon />
              </Empty.Media>
              <Empty.Title>No PDF resources yet</Empty.Title>
              <Empty.Description>
                Upload a PDF and publish a resource to track download rankings.
              </Empty.Description>
            </Empty.Header>
          </Empty.Root>
        {:else}
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.Head>Title</Table.Head>
                <Table.Head>Type</Table.Head>
                <Table.Head class="text-right">Downloads</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#each data.stats.topResources as item (item.id)}
                <Table.Row>
                  <Table.Cell class="max-w-56 truncate font-medium">{item.title}</Table.Cell>
                  <Table.Cell>
                    <Badge variant="outline">{item.resourceType}</Badge>
                  </Table.Cell>
                  <Table.Cell class="text-right tabular-nums">{item.downloadCount}</Table.Cell>
                </Table.Row>
              {/each}
            </Table.Body>
          </Table.Root>
        {/if}
      </Card.Content>
    </Card.Root>
  </div>
</div>
