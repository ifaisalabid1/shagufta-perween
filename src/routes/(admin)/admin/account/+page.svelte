<script lang="ts">
  import { enhance } from "$app/forms";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import KeyRoundIcon from "@lucide/svelte/icons/key-round";
  import { toast } from "svelte-sonner";
  import * as Alert from "#lib/components/ui/alert/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let submitting = $state(false);
</script>

<svelte:head>
  <title>Account settings</title>
</svelte:head>

<div class="flex flex-col gap-6">
  <div class="flex flex-col gap-1">
    <h1 class="text-2xl font-bold tracking-tight">Account</h1>
    <p class="text-sm text-muted-foreground">
      Signed in as <strong>{data.account.name}</strong> ({data.account.email})
      <Badge variant="secondary" class="ml-1 capitalize">{data.account.role}</Badge>
    </p>
  </div>

  <Card.Root class="w-full max-w-lg">
    <Card.Header>
      <div class="flex items-center gap-2 text-muted-foreground">
        <KeyRoundIcon class="size-5" />
        <span class="text-xs font-medium tracking-wider uppercase">Security</span>
      </div>
      <Card.Title class="text-xl">Change password</Card.Title>
      <Card.Description>
        If you signed in with a temporary password from an invite email, replace it now. Changing
        your password signs you out on every other device.
      </Card.Description>
    </Card.Header>

    <Card.Content class="flex flex-col gap-5">
      {#if form?.error}
        <Alert.Root variant="destructive">
          <CircleAlertIcon />
          <Alert.Title>Password not changed</Alert.Title>
          <Alert.Description>{form.error}</Alert.Description>
        </Alert.Root>
      {/if}

      <form
        method="POST"
        action="?/changePassword"
        class="flex flex-col gap-4"
        use:enhance={() => {
          submitting = true;
          return async ({ result, update }) => {
            submitting = false;
            if (result.type === "success") {
              toast.success("Password changed");
            }
            await update({ reset: result.type === "success" });
          };
        }}
      >
        <Field.Group>
          <Field.Field>
            <Field.Label for="current-password">Current password</Field.Label>
            <Input
              id="current-password"
              name="currentPassword"
              type="password"
              autocomplete="current-password"
              required
            />
          </Field.Field>
          <Field.Field>
            <Field.Label for="new-password">New password</Field.Label>
            <Input
              id="new-password"
              name="newPassword"
              type="password"
              autocomplete="new-password"
              minlength={12}
              maxlength={128}
              required
            />
            <Field.Description>At least 12 characters. A passphrase works well.</Field.Description>
          </Field.Field>
          <Field.Field>
            <Field.Label for="confirm-password">Confirm new password</Field.Label>
            <Input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autocomplete="new-password"
              minlength={12}
              maxlength={128}
              required
            />
          </Field.Field>
        </Field.Group>

        <Button type="submit" disabled={submitting} class="self-start">
          {#if submitting}
            <Spinner data-icon="inline-start" />
            Saving...
          {:else}
            Change password
          {/if}
        </Button>
      </form>
    </Card.Content>
  </Card.Root>
</div>
