<script lang="ts">
  import { deserialize, enhance } from "$app/forms";
  import { refreshAll } from "$app/navigation";
  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import CopyIcon from "@lucide/svelte/icons/copy";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import FolderOpenIcon from "@lucide/svelte/icons/folder-open";
  import ImageIcon from "@lucide/svelte/icons/image";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import SearchIcon from "@lucide/svelte/icons/search";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import UploadIcon from "@lucide/svelte/icons/upload";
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
  import type { StorageBucketKind } from "#lib/server/db/schema/media.ts";
  import type { PageProps } from "./$types";

  type MediaAssetListItem = PageProps["data"]["assets"][number];

  const MAX_PDF_BYTES = 50 * 1024 * 1024;
  const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

  interface PresignedResult {
    uploadUrl: string;
    objectKey: string;
    bucket: StorageBucketKind;
    expiresInSeconds: number;
  }

  let { data }: PageProps = $props();

  let searchQuery = $derived(data.filters.q);

  let uploadOpen = $state(false);
  let uploadBucket = $state<StorageBucketKind>("private");
  let selectedFile = $state<File | null>(null);
  let uploadAltText = $state("");
  let uploadPageCount = $state("");
  let uploading = $state(false);
  let uploadStage = $state("");
  let uploadError = $state<string | null>(null);

  let editAltTarget = $state<{ open: boolean; id: string; fileName: string; altText: string }>({
    open: false,
    id: "",
    fileName: "",
    altText: ""
  });
  let savingAlt = $state(false);
  let editAltError = $state<string | null>(null);

  let deleteTarget = $state<{ open: boolean; id: string; fileName: string }>({
    open: false,
    id: "",
    fileName: ""
  });
  let deleting = $state(false);
  let deleteError = $state<string | null>(null);

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function readActionErrorMessage(payload: unknown, fallback: string): string {
    if (
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string" &&
      payload.error.trim().length > 0
    ) {
      return payload.error;
    }
    return fallback;
  }

  function readPresignedPayload(payload: unknown): PresignedResult | null {
    if (typeof payload !== "object" || payload === null || !("presigned" in payload)) {
      return null;
    }
    const candidate = payload.presigned;
    if (typeof candidate !== "object" || candidate === null) return null;
    const obj = candidate as Record<string, unknown>;
    if (
      typeof obj.uploadUrl === "string" &&
      typeof obj.objectKey === "string" &&
      (obj.bucket === "private" || obj.bucket === "public") &&
      typeof obj.expiresInSeconds === "number"
    ) {
      return {
        uploadUrl: obj.uploadUrl,
        objectKey: obj.objectKey,
        bucket: obj.bucket,
        expiresInSeconds: obj.expiresInSeconds
      };
    }
    return null;
  }

  function getImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
    if (typeof Image === "undefined" || typeof URL === "undefined") {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(
          img.naturalWidth > 0 && img.naturalHeight > 0
            ? { width: img.naturalWidth, height: img.naturalHeight }
            : null
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      };
      img.src = objectUrl;
    });
  }

  function openUploadDialog(bucket: StorageBucketKind) {
    uploadBucket = bucket;
    selectedFile = null;
    uploadAltText = "";
    uploadPageCount = "";
    uploadError = null;
    uploadStage = "";
    uploadOpen = true;
  }

  function handleFileChange(event: Event & { currentTarget: HTMLInputElement }) {
    uploadError = null;
    selectedFile = event.currentTarget.files?.[0] ?? null;
  }

  async function handleUploadSubmit(event: SubmitEvent) {
    event.preventDefault();
    uploadError = null;

    if (!selectedFile) {
      uploadError = "Choose a file to upload.";
      return;
    }

    const maxBytes = uploadBucket === "private" ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
    if (selectedFile.size <= 0 || selectedFile.size > maxBytes) {
      uploadError =
        uploadBucket === "private"
          ? "PDF must be between 1 byte and 50 MB."
          : "Image must be between 1 byte and 10 MB.";
      return;
    }

    uploading = true;
    try {
      uploadStage = "Requesting upload URL...";
      const presignFd = new FormData();
      presignFd.set("bucket", uploadBucket);
      presignFd.set("fileName", selectedFile.name);
      presignFd.set("mimeType", selectedFile.type);
      presignFd.set("sizeBytes", String(selectedFile.size));

      const presignRes = await fetch("?/presign", {
        method: "POST",
        body: presignFd
      });
      const presignAction = deserialize(await presignRes.text());
      if (presignAction.type === "failure") {
        uploadError = readActionErrorMessage(presignAction.data, "Failed to prepare upload");
        return;
      }
      if (presignAction.type !== "success") {
        uploadError = "Unexpected response while requesting upload URL";
        return;
      }

      const presigned = readPresignedPayload(presignAction.data);
      if (!presigned) {
        uploadError = "Server returned an invalid upload signature";
        return;
      }

      uploadStage = "Uploading file to R2...";
      const putRes = await fetch(presigned.uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": selectedFile.type
        },
        body: selectedFile
      });
      if (!putRes.ok) {
        uploadError = `R2 upload failed with HTTP ${putRes.status}`;
        return;
      }

      uploadStage = "Verifying & saving metadata...";
      const confirmFd = new FormData();
      confirmFd.set("bucket", presigned.bucket);
      confirmFd.set("objectKey", presigned.objectKey);
      confirmFd.set("fileName", selectedFile.name);
      confirmFd.set("mimeType", selectedFile.type);
      confirmFd.set("altText", uploadAltText.trim());

      if (presigned.bucket === "private" && uploadPageCount.trim()) {
        confirmFd.set("pageCount", uploadPageCount.trim());
      }
      if (presigned.bucket === "public") {
        const dims = await getImageDimensions(selectedFile);
        if (dims) {
          confirmFd.set("width", String(dims.width));
          confirmFd.set("height", String(dims.height));
        }
      }

      const confirmRes = await fetch("?/confirm", {
        method: "POST",
        body: confirmFd
      });
      const confirmAction = deserialize(await confirmRes.text());
      if (confirmAction.type === "failure") {
        uploadError = readActionErrorMessage(confirmAction.data, "Failed to confirm uploaded file");
        return;
      }
      if (confirmAction.type !== "success") {
        uploadError = "Unexpected response while registering uploaded file";
        return;
      }

      uploadOpen = false;
      selectedFile = null;
      toast.success("File uploaded and registered in Media Library");
      await refreshAll();
    } catch (err) {
      uploadError = err instanceof Error ? err.message : "Upload failed unexpectedly";
    } finally {
      uploading = false;
      uploadStage = "";
    }
  }

  async function copyAssetReference(asset: MediaAssetListItem) {
    const value = asset.publicUrl ?? asset.objectKey;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(asset.publicUrl ? "Public image URL copied" : "Private R2 key copied");
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  }

  function openEditAlt(asset: MediaAssetListItem) {
    editAltError = null;
    editAltTarget = {
      open: true,
      id: asset.id,
      fileName: asset.fileName,
      altText: asset.altText
    };
  }

  function openDelete(asset: MediaAssetListItem) {
    deleteError = null;
    deleteTarget = {
      open: true,
      id: asset.id,
      fileName: asset.fileName
    };
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1">
      <h1 class="text-2xl font-bold tracking-tight">Media Library</h1>
      <p class="text-sm text-muted-foreground">
        Upload PDFs to private R2 storage and illustrations to the public CDN bucket.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        disabled={!data.r2Configured}
        onclick={() => openUploadDialog("public")}
      >
        <ImageIcon data-icon="inline-start" />
        Upload Image
      </Button>
      <Button disabled={!data.r2Configured} onclick={() => openUploadDialog("private")}>
        <UploadIcon data-icon="inline-start" />
        Upload PDF
      </Button>
    </div>
  </div>

  {#if !data.r2Configured}
    <Alert.Root>
      <CircleAlertIcon />
      <Alert.Title>Cloudflare R2 credentials not configured</Alert.Title>
      <Alert.Description>
        Set <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY_ID</code>,
        <code>R2_SECRET_ACCESS_KEY</code>, <code>R2_PRIVATE_BUCKET</code>, and
        <code>R2_PUBLIC_BUCKET</code> in your environment before uploading files.
      </Alert.Description>
    </Alert.Root>
  {/if}

  <form method="GET" class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-1 rounded-md border p-1">
      <Button
        type="submit"
        name="bucket"
        value="all"
        size="sm"
        variant={data.filters.bucket === "all" ? "default" : "ghost"}
      >
        All Files
      </Button>
      <Button
        type="submit"
        name="bucket"
        value="private"
        size="sm"
        variant={data.filters.bucket === "private" ? "default" : "ghost"}
      >
        Private PDFs
      </Button>
      <Button
        type="submit"
        name="bucket"
        value="public"
        size="sm"
        variant={data.filters.bucket === "public" ? "default" : "ghost"}
      >
        Public Images
      </Button>
    </div>

    <div class="flex flex-1 items-center gap-2 sm:max-w-sm">
      <Input
        name="q"
        type="search"
        placeholder="Search by file name or alt text..."
        bind:value={searchQuery}
      />
      <Button type="submit" name="bucket" value={data.filters.bucket} variant="outline">
        <SearchIcon data-icon="inline-start" />
        Search
      </Button>
      {#if data.filters.q || data.filters.bucket !== "all"}
        <Button
          type="submit"
          name="bucket"
          value="all"
          variant="ghost"
          onclick={() => {
            searchQuery = "";
          }}
        >
          Reset
        </Button>
      {/if}
    </div>
  </form>

  {#if data.assets.length === 0}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon">
          <FolderOpenIcon />
        </Empty.Media>
        <Empty.Title>No media assets found</Empty.Title>
        <Empty.Description>
          {#if data.filters.q || data.filters.bucket !== "all"}
            Try clearing your search filters or upload a new file.
          {:else}
            Upload a study PDF or public image to populate the media library.
          {/if}
        </Empty.Description>
      </Empty.Header>
    </Empty.Root>
  {:else}
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {#each data.assets as asset (asset.id)}
        <Card.Root class="flex flex-col overflow-hidden">
          <div class="flex h-36 items-center justify-center border-b bg-muted/40">
            {#if asset.bucket === "public" && asset.previewUrl}
              <img
                src={asset.previewUrl}
                alt={asset.altText || asset.fileName}
                class="h-full w-full object-cover"
                loading="lazy"
              />
            {:else}
              <div class="flex flex-col items-center gap-1.5 text-muted-foreground">
                <FileTextIcon class="size-9" />
                <span class="text-xs font-medium uppercase">PDF Document</span>
              </div>
            {/if}
          </div>

          <Card.Header class="gap-1.5 pb-2">
            <div class="flex items-center justify-between gap-2">
              <Badge variant={asset.bucket === "private" ? "secondary" : "outline"}>
                {asset.bucket === "private" ? "Private PDF" : "Public Image"}
              </Badge>
              {#if asset.inUse}
                <Badge variant="default">In Use</Badge>
              {/if}
            </div>
            <Card.Title class="truncate text-sm" title={asset.fileName}>
              {asset.fileName}
            </Card.Title>
            <Card.Description class="text-xs">
              {formatBytes(asset.sizeBytes)}
              {#if asset.pageCount}
                &middot; {asset.pageCount} pages
              {/if}
              {#if asset.width && asset.height}
                &middot; {asset.width}&times;{asset.height}
              {/if}
            </Card.Description>
          </Card.Header>

          <Card.Content class="mt-auto flex flex-col gap-2 pt-0">
            {#if asset.altText}
              <p class="truncate text-xs text-muted-foreground" title={asset.altText}>
                Alt: {asset.altText}
              </p>
            {/if}
            <div class="flex items-center justify-end gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={asset.publicUrl
                  ? `Copy URL for ${asset.fileName}`
                  : `Copy key for ${asset.fileName}`}
                onclick={() => copyAssetReference(asset)}
              >
                <CopyIcon />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Edit alt text for {asset.fileName}"
                onclick={() => openEditAlt(asset)}
              >
                <PencilIcon />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={asset.inUse}
                aria-label="Delete {asset.fileName}"
                onclick={() => openDelete(asset)}
              >
                <Trash2Icon />
              </Button>
            </div>
          </Card.Content>
        </Card.Root>
      {/each}
    </div>

    <div class="flex items-center justify-between border-t pt-4">
      <span class="text-sm text-muted-foreground">Page {data.filters.page}</span>
      <div class="flex items-center gap-2">
        <form method="GET">
          <input type="hidden" name="bucket" value={data.filters.bucket} />
          {#if data.filters.q}
            <input type="hidden" name="q" value={data.filters.q} />
          {/if}
          <input type="hidden" name="page" value={String(Math.max(1, data.filters.page - 1))} />
          <Button type="submit" variant="outline" size="sm" disabled={data.filters.page <= 1}>
            <ChevronLeftIcon data-icon="inline-start" />
            Previous
          </Button>
        </form>

        <form method="GET">
          <input type="hidden" name="bucket" value={data.filters.bucket} />
          {#if data.filters.q}
            <input type="hidden" name="q" value={data.filters.q} />
          {/if}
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

<Dialog.Root bind:open={uploadOpen}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Upload Media to Cloudflare R2</Dialog.Title>
      <Dialog.Description>
        Files upload directly from your browser using a short-lived signed URL.
      </Dialog.Description>
    </Dialog.Header>

    <form onsubmit={handleUploadSubmit} class="flex flex-col gap-4">
      {#if uploadError}
        <Alert.Root variant="destructive">
          <CircleAlertIcon />
          <Alert.Title>Upload error</Alert.Title>
          <Alert.Description>{uploadError}</Alert.Description>
        </Alert.Root>
      {/if}

      <div class="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={uploadBucket === "private" ? "default" : "outline"}
          disabled={uploading}
          onclick={() => {
            uploadBucket = "private";
            selectedFile = null;
            uploadError = null;
          }}
        >
          <FileTextIcon data-icon="inline-start" />
          Private PDF
        </Button>
        <Button
          type="button"
          variant={uploadBucket === "public" ? "default" : "outline"}
          disabled={uploading}
          onclick={() => {
            uploadBucket = "public";
            selectedFile = null;
            uploadError = null;
          }}
        >
          <ImageIcon data-icon="inline-start" />
          Public Image
        </Button>
      </div>

      <Field.Group>
        <Field.Field>
          <Field.Label for="media-upload-file">
            {uploadBucket === "private" ? "PDF File (max 50 MB)" : "Image File (max 10 MB)"}
          </Field.Label>
          <Input
            id="media-upload-file"
            type="file"
            accept={uploadBucket === "private"
              ? "application/pdf"
              : "image/jpeg,image/png,image/webp,image/avif,image/gif"}
            onchange={handleFileChange}
            disabled={uploading}
            required
          />
          {#if selectedFile}
            <Field.Description>
              {selectedFile.name} ({formatBytes(selectedFile.size)})
            </Field.Description>
          {/if}
        </Field.Field>

        {#if uploadBucket === "private"}
          <Field.Field>
            <Field.Label for="media-page-count">Page Count (optional)</Field.Label>
            <Input
              id="media-page-count"
              type="number"
              min={1}
              placeholder="e.g. 24"
              bind:value={uploadPageCount}
              disabled={uploading}
            />
          </Field.Field>
        {/if}

        <Field.Field>
          <Field.Label for="media-upload-alt">
            {uploadBucket === "public" ? "Alt Text (recommended for SEO)" : "Label / Alt Text"}
          </Field.Label>
          <Input
            id="media-upload-alt"
            type="text"
            maxlength={300}
            placeholder="Describe this asset..."
            bind:value={uploadAltText}
            disabled={uploading}
          />
        </Field.Field>
      </Field.Group>

      <Dialog.Footer>
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onclick={() => (uploadOpen = false)}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={uploading || !selectedFile}>
          {#if uploading}
            <Spinner data-icon="inline-start" />
            {uploadStage || "Uploading..."}
          {:else}
            <UploadIcon data-icon="inline-start" />
            Upload
          {/if}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={editAltTarget.open}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Edit Alt Text</Dialog.Title>
      <Dialog.Description class="truncate">{editAltTarget.fileName}</Dialog.Description>
    </Dialog.Header>

    <form
      method="POST"
      action="?/updateAlt"
      use:enhance={() => {
        savingAlt = true;
        editAltError = null;
        return async ({ result, update }) => {
          savingAlt = false;
          if (result.type === "success") {
            editAltTarget.open = false;
            toast.success("Alt text updated");
            await update();
          } else if (result.type === "failure") {
            editAltError = readActionErrorMessage(result.data, "Failed to update alt text");
          } else if (result.type === "error") {
            editAltError = "An unexpected server error occurred";
          }
        };
      }}
      class="flex flex-col gap-4"
    >
      <input type="hidden" name="id" value={editAltTarget.id} />

      {#if editAltError}
        <Alert.Root variant="destructive">
          <CircleAlertIcon />
          <Alert.Title>Unable to save</Alert.Title>
          <Alert.Description>{editAltError}</Alert.Description>
        </Alert.Root>
      {/if}

      <Field.Field>
        <Field.Label for="edit-alt-input">Alt Text</Field.Label>
        <Input
          id="edit-alt-input"
          name="altText"
          maxlength={300}
          bind:value={editAltTarget.altText}
        />
      </Field.Field>

      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={() => (editAltTarget.open = false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={savingAlt}>
          {#if savingAlt}
            <Spinner data-icon="inline-start" />
            Saving...
          {:else}
            Save
          {/if}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<AlertDialog.Root bind:open={deleteTarget.open}>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete Media Asset</AlertDialog.Title>
      <AlertDialog.Description>
        Are you sure you want to permanently delete <strong>{deleteTarget.fileName}</strong> from the
        media library and R2 storage?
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
      action="?/delete"
      use:enhance={() => {
        deleting = true;
        deleteError = null;
        return async ({ result, update }) => {
          deleting = false;
          if (result.type === "success") {
            deleteTarget.open = false;
            toast.success("Media asset deleted");
            await update();
          } else if (result.type === "failure") {
            deleteError = readActionErrorMessage(result.data, "Failed to delete media asset");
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
