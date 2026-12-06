<script lang="ts">
  import { enhance } from "$app/forms";
  import CheckIcon from "@lucide/svelte/icons/check";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import CopyIcon from "@lucide/svelte/icons/copy";
  import ShieldAlertIcon from "@lucide/svelte/icons/shield-alert";
  import { PinInput, REGEXP_ONLY_DIGITS } from "bits-ui";
  import { toast } from "svelte-sonner";
  import * as Alert from "#lib/components/ui/alert/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import * as InputOTP from "#lib/components/ui/input-otp/index.js";
  import { Separator } from "#lib/components/ui/separator/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let submitting = $state(false);
  let otpCode = $state("");
  let copiedSecret = $state(false);
  let qrDataUrl = $state<string | null>(null);
  let manualSecret = $state("");
  let backupCodes = $state<string[]>([]);

  $effect(() => {
    if (form?.qrDataUrl) {
      qrDataUrl = form.qrDataUrl;
      manualSecret = form.manualSecret ?? "";
      backupCodes = form.backupCodes ?? [];
    }
  });

  async function copyText(text: string, label: string): Promise<void> {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  }
</script>

<Card.Root class="w-full max-w-lg">
  <Card.Header>
    <div class="flex items-center gap-2 text-muted-foreground">
      <ShieldAlertIcon class="size-5" />
      <span class="text-xs font-medium tracking-wider uppercase">Required Security Setup</span>
    </div>
    <Card.Title class="text-xl">Enable Authenticator 2FA</Card.Title>
    <Card.Description>
      Signed in as <strong>{data.user.name}</strong> ({data.user.email}). Two-factor authentication
      is mandatory before accessing the editorial CMS.
    </Card.Description>
  </Card.Header>

  <Card.Content class="flex flex-col gap-5">
    {#if form?.error}
      <Alert.Root variant="destructive">
        <CircleAlertIcon />
        <Alert.Title>Setup error</Alert.Title>
        <Alert.Description>{form.error}</Alert.Description>
      </Alert.Root>
    {/if}

    {#if !qrDataUrl}
      <form
        method="POST"
        action="?/generate"
        use:enhance={() => {
          submitting = true;
          return async ({ update }) => {
            await update();
            submitting = false;
          };
        }}
        class="flex flex-col gap-4"
      >
        <Field.Group>
          <Field.Field>
            <Field.Label for="setup-password">Confirm your current password</Field.Label>
            <Input
              id="setup-password"
              name="password"
              type="password"
              autocomplete="current-password"
              required
            />
            <Field.Description>
              Your password is required to generate your authenticator secret and recovery codes.
            </Field.Description>
          </Field.Field>
        </Field.Group>

        <Button type="submit" class="w-full" disabled={submitting}>
          {#if submitting}
            <Spinner data-icon="inline-start" />
            Generating QR Code...
          {:else}
            Generate Authenticator QR Code
          {/if}
        </Button>
      </form>
    {:else}
      <div class="flex flex-col gap-4">
        <div class="flex flex-col items-center gap-3 rounded-lg border bg-muted/30 p-4">
          <img
            src={qrDataUrl}
            alt="Authenticator setup QR code"
            class="size-52 rounded-md border bg-background p-2"
          />
          <p class="text-center text-xs text-muted-foreground">
            Scan with Google Authenticator, 1Password, Authy, or Proton Pass.
          </p>

          {#if manualSecret}
            <div
              class="flex w-full items-center justify-between gap-2 rounded-md border bg-background px-3 py-2"
            >
              <code class="truncate text-xs font-medium">{manualSecret}</code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onclick={async () => {
                  await copyText(manualSecret, "Setup key");
                  copiedSecret = true;
                }}
              >
                {#if copiedSecret}
                  <CheckIcon data-icon="inline-start" />
                  Copied
                {:else}
                  <CopyIcon data-icon="inline-start" />
                  Copy Key
                {/if}
              </Button>
            </div>
          {/if}
        </div>

        {#if backupCodes.length > 0}
          <div class="flex flex-col gap-2 rounded-lg border p-4">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-medium">Save your recovery backup codes</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onclick={() => copyText(backupCodes.join("\n"), "Backup codes")}
              >
                <CopyIcon data-icon="inline-start" />
                Copy All
              </Button>
            </div>
            <p class="text-xs text-muted-foreground">
              Store these one-time codes safely in your password manager before finishing.
            </p>
            <div class="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
              {#each backupCodes as code (code)}
                <Badge variant="secondary" class="justify-center font-mono text-xs">
                  {code}
                </Badge>
              {/each}
            </div>
          </div>
        {/if}

        <Separator />

        <form
          method="POST"
          action="?/confirm"
          use:enhance={() => {
            submitting = true;
            return async ({ update }) => {
              await update();
              submitting = false;
            };
          }}
          class="flex flex-col gap-4"
        >
          <Field.Group>
            <Field.Field>
              <Field.Label for="confirm-totp">Enter 6-digit code to activate 2FA</Field.Label>
              <input type="hidden" name="code" value={otpCode} />
              <InputOTP.Root
                id="confirm-totp"
                maxlength={6}
                pattern={REGEXP_ONLY_DIGITS}
                bind:value={otpCode}
              >
                {#snippet children({ cells }: { cells: Array<PinInput.CellProps["cell"]> })}
                  <InputOTP.Group>
                    {#each cells.slice(0, 3) as cell (cell)}
                      <InputOTP.Slot {cell} />
                    {/each}
                  </InputOTP.Group>
                  <InputOTP.Separator />
                  <InputOTP.Group>
                    {#each cells.slice(3, 6) as cell (cell)}
                      <InputOTP.Slot {cell} />
                    {/each}
                  </InputOTP.Group>
                {/snippet}
              </InputOTP.Root>
            </Field.Field>
          </Field.Group>

          <Button type="submit" class="w-full" disabled={submitting || otpCode.length !== 6}>
            {#if submitting}
              <Spinner data-icon="inline-start" />
              Activating 2FA...
            {:else}
              Verify &amp; Enter Dashboard
            {/if}
          </Button>
        </form>
      </div>
    {/if}
  </Card.Content>
</Card.Root>
