<script lang="ts">
  import { enhance } from "$app/forms";
  import { refreshAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import BanIcon from "@lucide/svelte/icons/ban";
  import CheckIcon from "@lucide/svelte/icons/check";
  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import CopyIcon from "@lucide/svelte/icons/copy";
  import RotateCcwIcon from "@lucide/svelte/icons/rotate-ccw";
  import SearchIcon from "@lucide/svelte/icons/search";
  import ShieldIcon from "@lucide/svelte/icons/shield";
  import ShieldAlertIcon from "@lucide/svelte/icons/shield-alert";
  import ShieldCheckIcon from "@lucide/svelte/icons/shield-check";
  import UserPlusIcon from "@lucide/svelte/icons/user-plus";
  import UsersIcon from "@lucide/svelte/icons/users";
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
  import type { UserRole } from "#lib/server/db/schema/auth.ts";
  import type { PageProps } from "./$types";

  type MemberRow = PageProps["data"]["users"][number];

  interface InviteResultSummary {
    email: string;
    name: string;
    role: UserRole;
    tempPassword: string;
    emailSent: boolean;
    emailWarning: string | null;
  }

  const SELECT_CLASS =
    "h-9 rounded-md border border-input bg-background px-2.5 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

  let { data }: PageProps = $props();

  let searchQuery = $derived(data.filters.q);
  let filterRole = $derived(data.filters.role);
  let filterStatus = $derived(data.filters.status);

  const hasFilters = $derived(
    Boolean(data.filters.q) || data.filters.role !== "all" || data.filters.status !== "all"
  );

  let inviteOpen = $state(false);
  let inviteName = $state("");
  let inviteEmail = $state("");
  let inviteRole = $state<UserRole>("editor");
  let inviting = $state(false);
  let inviteError = $state<string | null>(null);
  let inviteFieldErrors = $state<Record<string, string[] | undefined>>({});
  let inviteSummary = $state<InviteResultSummary | null>(null);
  let copiedPassword = $state(false);

  let banTarget = $state<{ open: boolean; id: string; name: string; email: string }>({
    open: false,
    id: "",
    name: "",
    email: ""
  });
  let banReason = $state("");
  let banning = $state(false);
  let banError = $state<string | null>(null);

  let busyUserId = $state<string | null>(null);

  function openInviteDialog() {
    inviteName = "";
    inviteEmail = "";
    inviteRole = "editor";
    inviteError = null;
    inviteFieldErrors = {};
    inviteSummary = null;
    copiedPassword = false;
    inviteOpen = true;
  }

  function openBanDialog(member: MemberRow) {
    banError = null;
    banReason = "";
    banTarget = {
      open: true,
      id: member.id,
      name: member.name,
      email: member.email
    };
  }

  async function copyTempPassword() {
    if (!inviteSummary) return;
    try {
      await navigator.clipboard.writeText(inviteSummary.tempPassword);
      copiedPassword = true;
      toast.success("Temporary password copied to clipboard");
    } catch {
      toast.error("Unable to copy automatically — please copy the password manually");
    }
  }

  function readFailurePayload(payload: unknown): {
    error: string;
    fieldErrors: Record<string, string[] | undefined>;
  } {
    if (typeof payload === "object" && payload !== null) {
      const record = payload as Record<string, unknown>;
      return {
        error: typeof record.error === "string" ? record.error : "Action failed",
        fieldErrors:
          typeof record.fieldErrors === "object" && record.fieldErrors !== null
            ? (record.fieldErrors as Record<string, string[] | undefined>)
            : {}
      };
    }
    return { error: "Action failed", fieldErrors: {} };
  }

  function isInviteResult(payload: unknown): payload is {
    invited: true;
    user: { id: string; name: string; email: string; role: UserRole };
    tempPassword: string;
    emailSent: boolean;
    emailWarning: string | null;
  } {
    return (
      typeof payload === "object" &&
      payload !== null &&
      "invited" in payload &&
      payload.invited === true &&
      "tempPassword" in payload &&
      typeof payload.tempPassword === "string"
    );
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
      <h1 class="text-2xl font-bold tracking-tight">Team &amp; Invites</h1>
      <p class="text-sm text-muted-foreground">
        Invite editors or administrators, manage roles, and suspend compromised accounts.
      </p>
    </div>

    <Button type="button" onclick={openInviteDialog}>
      <UserPlusIcon data-icon="inline-start" />
      Invite Member
    </Button>
  </div>

  <Card.Root>
    <Card.Content class="pt-6">
      <form method="GET" class="flex flex-wrap items-center gap-3">
        <Input
          name="q"
          type="search"
          placeholder="Search name or email..."
          class="min-w-48 flex-1"
          bind:value={searchQuery}
        />
        <select name="role" class={SELECT_CLASS} bind:value={filterRole}>
          <option value="all">All Roles</option>
          <option value="admin">Admin</option>
          <option value="editor">Editor</option>
        </select>
        <select name="status" class={SELECT_CLASS} bind:value={filterStatus}>
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="banned">Suspended</option>
        </select>
        <Button type="submit" variant="outline">
          <SearchIcon data-icon="inline-start" />
          Filter
        </Button>
        {#if hasFilters}
          <Button type="button" variant="ghost" href={resolve("/(admin)/admin/users")}>
            Clear
          </Button>
        {/if}
      </form>
    </Card.Content>
  </Card.Root>

  {#if data.users.length === 0}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon">
          <UsersIcon />
        </Empty.Media>
        <Empty.Title>No team members found</Empty.Title>
        <Empty.Description>
          {#if hasFilters}
            Try adjusting your search or role/status filters.
          {:else}
            Invite editorial team members to collaborate on study materials.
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
              <Table.Head>Member</Table.Head>
              <Table.Head>Role</Table.Head>
              <Table.Head>2FA</Table.Head>
              <Table.Head>Status</Table.Head>
              <Table.Head>Joined</Table.Head>
              <Table.Head class="text-right">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each data.users as member (member.id)}
              {@const isSelf = member.id === data.currentUserId}
              {@const nextRole = member.role === "admin" ? "editor" : "admin"}
              <Table.Row>
                <Table.Cell>
                  <div class="flex flex-col gap-0.5">
                    <div class="flex items-center gap-1.5">
                      <span class="font-medium">{member.name}</span>
                      {#if isSelf}
                        <Badge variant="outline" class="text-[10px]">You</Badge>
                      {/if}
                    </div>
                    <span class="text-xs text-muted-foreground">{member.email}</span>
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <Badge
                    variant={member.role === "admin" ? "default" : "secondary"}
                    class="capitalize"
                  >
                    {member.role ?? "editor"}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  {#if member.twoFactorEnabled}
                    <Badge variant="outline" class="gap-1">
                      <ShieldCheckIcon class="size-3" />
                      Enrolled
                    </Badge>
                  {:else}
                    <Badge variant="secondary" class="gap-1">
                      <ShieldAlertIcon class="size-3" />
                      Pending
                    </Badge>
                  {/if}
                </Table.Cell>
                <Table.Cell>
                  {#if member.banned}
                    <div class="flex flex-col gap-0.5">
                      <Badge variant="destructive">Suspended</Badge>
                      {#if member.banReason}
                        <span
                          class="max-w-44 truncate text-xs text-muted-foreground"
                          title={member.banReason}
                        >
                          {member.banReason}
                        </span>
                      {/if}
                    </div>
                  {:else}
                    <Badge variant="secondary">Active</Badge>
                  {/if}
                </Table.Cell>
                <Table.Cell class="text-xs whitespace-nowrap text-muted-foreground">
                  {formatDate(member.createdAt)}
                </Table.Cell>
                <Table.Cell class="text-right">
                  <div class="flex items-center justify-end gap-2">
                    <form
                      method="POST"
                      action="?/setRole"
                      use:enhance={() => {
                        busyUserId = member.id;
                        return async ({ result }) => {
                          busyUserId = null;
                          if (result.type === "success") {
                            toast.success(`Role updated to ${nextRole}`);
                            await refreshAll();
                          } else if (result.type === "failure") {
                            toast.error(readFailurePayload(result.data).error);
                          } else if (result.type === "error") {
                            toast.error("Failed to update role");
                          }
                        };
                      }}
                    >
                      <input type="hidden" name="userId" value={member.id} />
                      <input type="hidden" name="role" value={nextRole} />
                      <Button
                        type="submit"
                        variant="outline"
                        size="sm"
                        disabled={isSelf || busyUserId === member.id}
                      >
                        <ShieldIcon data-icon="inline-start" />
                        Make {nextRole === "admin" ? "Admin" : "Editor"}
                      </Button>
                    </form>

                    {#if member.banned}
                      <form
                        method="POST"
                        action="?/toggleBan"
                        use:enhance={() => {
                          busyUserId = member.id;
                          return async ({ result }) => {
                            busyUserId = null;
                            if (result.type === "success") {
                              toast.success(`${member.name} has been reactivated`);
                              await refreshAll();
                            } else if (result.type === "failure") {
                              toast.error(readFailurePayload(result.data).error);
                            } else if (result.type === "error") {
                              toast.error("Failed to reactivate account");
                            }
                          };
                        }}
                      >
                        <input type="hidden" name="userId" value={member.id} />
                        <input type="hidden" name="action" value="unban" />
                        <Button
                          type="submit"
                          variant="outline"
                          size="sm"
                          disabled={isSelf || busyUserId === member.id}
                        >
                          <RotateCcwIcon data-icon="inline-start" />
                          Reactivate
                        </Button>
                      </form>
                    {:else}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSelf || busyUserId === member.id}
                        onclick={() => openBanDialog(member)}
                      >
                        <BanIcon data-icon="inline-start" />
                        Suspend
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
        Page {data.page} of {data.totalPages} ({data.total} member{data.total === 1 ? "" : "s"})
      </span>
      <div class="flex items-center gap-2">
        <form method="GET">
          <input type="hidden" name="q" value={data.filters.q} />
          <input type="hidden" name="role" value={data.filters.role} />
          <input type="hidden" name="status" value={data.filters.status} />
          <input type="hidden" name="page" value={String(Math.max(1, data.page - 1))} />
          <Button type="submit" variant="outline" size="sm" disabled={data.page <= 1}>
            <ChevronLeftIcon data-icon="inline-start" />
            Previous
          </Button>
        </form>

        <form method="GET">
          <input type="hidden" name="q" value={data.filters.q} />
          <input type="hidden" name="role" value={data.filters.role} />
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

<Dialog.Root bind:open={inviteOpen}>
  <Dialog.Content class="sm:max-w-lg">
    {#if inviteSummary}
      <Dialog.Header>
        <Dialog.Title>Team Member Invited</Dialog.Title>
        <Dialog.Description>
          This temporary password is displayed once. The user will be required to enroll TOTP 2FA on
          first login.
        </Dialog.Description>
      </Dialog.Header>

      <div class="flex flex-col gap-3">
        {#if inviteSummary.emailSent}
          <Alert.Root>
            <CircleCheckIcon />
            <Alert.Title>Invite email sent</Alert.Title>
            <Alert.Description>
              An onboarding email was dispatched to <strong>{inviteSummary.email}</strong>.
            </Alert.Description>
          </Alert.Root>
        {:else if inviteSummary.emailWarning}
          <Alert.Root variant="destructive">
            <CircleAlertIcon />
            <Alert.Title>Email delivery warning</Alert.Title>
            <Alert.Description>{inviteSummary.emailWarning}</Alert.Description>
          </Alert.Root>
        {/if}

        <div class="flex flex-col gap-2 rounded-md border bg-muted/40 p-4 text-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-muted-foreground">Member</span>
            <span class="font-medium">{inviteSummary.name} ({inviteSummary.role})</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-muted-foreground">Email</span>
            <span class="font-mono text-xs">{inviteSummary.email}</span>
          </div>
          <div class="flex items-center justify-between gap-2 pt-1">
            <span class="text-muted-foreground">Temporary Password</span>
            <div class="flex items-center gap-2">
              <code class="rounded border bg-background px-2 py-1 font-mono text-xs">
                {inviteSummary.tempPassword}
              </code>
              <Button type="button" variant="outline" size="sm" onclick={copyTempPassword}>
                {#if copiedPassword}
                  <CheckIcon data-icon="inline-start" />
                  Copied
                {:else}
                  <CopyIcon data-icon="inline-start" />
                  Copy
                {/if}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={openInviteDialog}>Invite Another</Button>
        <Button
          type="button"
          onclick={() => {
            inviteOpen = false;
          }}
        >
          Done
        </Button>
      </Dialog.Footer>
    {:else}
      <Dialog.Header>
        <Dialog.Title>Invite Team Member</Dialog.Title>
        <Dialog.Description>
          Create an editor or administrator account with a strong temporary password.
        </Dialog.Description>
      </Dialog.Header>

      {#if inviteError}
        <Alert.Root variant="destructive">
          <CircleAlertIcon />
          <Alert.Title>Error</Alert.Title>
          <Alert.Description>{inviteError}</Alert.Description>
        </Alert.Root>
      {/if}

      <form
        method="POST"
        action="?/invite"
        class="flex flex-col gap-4"
        use:enhance={() => {
          inviting = true;
          inviteError = null;
          inviteFieldErrors = {};
          return async ({ result }) => {
            inviting = false;
            if (result.type === "success" && isInviteResult(result.data)) {
              inviteSummary = {
                name: result.data.user.name,
                email: result.data.user.email,
                role: result.data.user.role,
                tempPassword: result.data.tempPassword,
                emailSent: result.data.emailSent,
                emailWarning: result.data.emailWarning
              };
              toast.success(`Invited ${result.data.user.email}`);
              await refreshAll();
            } else if (result.type === "failure") {
              const parsed = readFailurePayload(result.data);
              inviteError = parsed.error;
              inviteFieldErrors = parsed.fieldErrors;
            } else if (result.type === "error") {
              inviteError = "An unexpected server error occurred";
            }
          };
        }}
      >
        <Field.Field>
          <Field.Label for="invite-name">Full Name</Field.Label>
          <Input
            id="invite-name"
            name="name"
            bind:value={inviteName}
            placeholder="Shagufta Perween"
            required
          />
          {#if inviteFieldErrors.name?.[0]}
            <Field.Error>{inviteFieldErrors.name[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Field.Field>
          <Field.Label for="invite-email">Email Address</Field.Label>
          <Input
            id="invite-email"
            name="email"
            type="email"
            bind:value={inviteEmail}
            placeholder="editor@example.com"
            required
          />
          {#if inviteFieldErrors.email?.[0]}
            <Field.Error>{inviteFieldErrors.email[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Field.Field>
          <Field.Label for="invite-role">Role</Field.Label>
          <select
            id="invite-role"
            name="role"
            class={`${SELECT_CLASS} w-full`}
            bind:value={inviteRole}
          >
            <option value="editor">
              Editor — Manage taxonomy, articles, PDFs, MCQs &amp; inbox
            </option>
            <option value="admin">
              Admin — Full access including redirects &amp; team management
            </option>
          </select>
          {#if inviteFieldErrors.role?.[0]}
            <Field.Error>{inviteFieldErrors.role[0]}</Field.Error>
          {/if}
        </Field.Field>

        <Dialog.Footer>
          <Button
            type="button"
            variant="outline"
            disabled={inviting}
            onclick={() => {
              inviteOpen = false;
            }}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={inviting}>
            {#if inviting}
              <Spinner data-icon="inline-start" />
              Creating...
            {:else}
              Create &amp; Send Invite
            {/if}
          </Button>
        </Dialog.Footer>
      </form>
    {/if}
  </Dialog.Content>
</Dialog.Root>

<AlertDialog.Root bind:open={banTarget.open}>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Suspend Account</AlertDialog.Title>
      <AlertDialog.Description>
        Suspend <strong>{banTarget.name}</strong> ({banTarget.email}) and revoke all active
        sessions? They can be reactivated later.
      </AlertDialog.Description>
    </AlertDialog.Header>

    {#if banError}
      <Alert.Root variant="destructive">
        <CircleAlertIcon />
        <Alert.Title>Error</Alert.Title>
        <Alert.Description>{banError}</Alert.Description>
      </Alert.Root>
    {/if}

    <form
      method="POST"
      action="?/toggleBan"
      class="flex flex-col gap-4"
      use:enhance={() => {
        banning = true;
        banError = null;
        return async ({ result }) => {
          banning = false;
          if (result.type === "success") {
            banTarget.open = false;
            toast.success(`${banTarget.name} suspended`);
            await refreshAll();
          } else if (result.type === "failure") {
            banError = readFailurePayload(result.data).error;
          } else if (result.type === "error") {
            banError = "An unexpected server error occurred";
          }
        };
      }}
    >
      <input type="hidden" name="userId" value={banTarget.id} />
      <input type="hidden" name="action" value="ban" />

      <Field.Field>
        <Field.Label for="ban-reason">Reason (optional)</Field.Label>
        <Input
          id="ban-reason"
          name="banReason"
          bind:value={banReason}
          placeholder="e.g. Offboarded editorial contributor"
        />
      </Field.Field>

      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button" disabled={banning}>Cancel</AlertDialog.Cancel>
        <Button type="submit" variant="destructive" disabled={banning}>
          {#if banning}
            <Spinner data-icon="inline-start" />
            Suspending...
          {:else}
            Suspend Member
          {/if}
        </Button>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
