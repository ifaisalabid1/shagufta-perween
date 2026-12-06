<script lang="ts" module>
  export interface EditorPublicImage {
    objectKey: string;
    fileName: string;
    altText: string;
    previewUrl: string;
    publicUrl: string;
  }
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { Editor, type JSONContent } from "@tiptap/core";
  import { Mathematics } from "@tiptap/extension-mathematics";
  import { Placeholder } from "@tiptap/extensions";
  import katex from "katex";
  import "katex/dist/katex.min.css";
  import BoldIcon from "@lucide/svelte/icons/bold";
  import CodeIcon from "@lucide/svelte/icons/code";
  import Heading2Icon from "@lucide/svelte/icons/heading-2";
  import Heading3Icon from "@lucide/svelte/icons/heading-3";
  import ImageIcon from "@lucide/svelte/icons/image";
  import ItalicIcon from "@lucide/svelte/icons/italic";
  import LinkIcon from "@lucide/svelte/icons/link";
  import ListIcon from "@lucide/svelte/icons/list";
  import ListOrderedIcon from "@lucide/svelte/icons/list-ordered";
  import QuoteIcon from "@lucide/svelte/icons/quote";
  import RadicalIcon from "@lucide/svelte/icons/radical";
  import RedoIcon from "@lucide/svelte/icons/redo";
  import SigmaIcon from "@lucide/svelte/icons/sigma";
  import StrikethroughIcon from "@lucide/svelte/icons/strikethrough";
  import TableIcon from "@lucide/svelte/icons/table";
  import TextAlignCenterIcon from "@lucide/svelte/icons/text-align-center";
  import TextAlignEndIcon from "@lucide/svelte/icons/text-align-end";
  import TextAlignStartIcon from "@lucide/svelte/icons/text-align-start";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import UndoIcon from "@lucide/svelte/icons/undo";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Separator } from "#lib/components/ui/separator/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";
  import { getBaseRichTextExtensions } from "#lib/editor/extensions.ts";

  const EMPTY_DOC = '{"type":"doc","content":[{"type":"paragraph"}]}';

  let {
    value = $bindable(EMPTY_DOC),
    placeholder = "Write study content here...",
    publicImages = [],
    minHeightClass = "min-h-72"
  }: {
    value?: string;
    placeholder?: string;
    publicImages?: EditorPublicImage[];
    minHeightClass?: string;
  } = $props();

  let editorElement = $state<HTMLDivElement | null>(null);
  let editor = $state.raw<Editor | null>(null);
  let txVersion = $state(0);

  let linkOpen = $state(false);
  let linkUrl = $state("");

  let imageOpen = $state(false);
  let imageSrc = $state("");
  let imageAlt = $state("");

  let mathOpen = $state(false);
  let mathMode = $state<"inline" | "block">("inline");
  let mathLatex = $state("");
  let mathEditPos = $state<number | null>(null);
  let mathPreviewEl = $state<HTMLDivElement | null>(null);

  function parseDocJson(raw: string): JSONContent {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        (parsed as { type?: unknown }).type === "doc"
      ) {
        return parsed;
      }
    } catch {
      // Fallback to a blank paragraph doc
    }
    return { type: "doc", content: [{ type: "paragraph" }] };
  }

  function isActive(
    name: string | Record<string, unknown>,
    attrs?: Record<string, unknown>
  ): boolean {
    void txVersion;
    if (!editor) return false;
    if (typeof name === "string") {
      return editor.isActive(name, attrs);
    }
    return editor.isActive(name);
  }

  function openLinkDialog() {
    if (!editor) return;
    const prevHref: unknown = editor.getAttributes("link").href;
    linkUrl = typeof prevHref === "string" ? prevHref : "https://";
    linkOpen = true;
  }

  function applyLink(event: SubmitEvent) {
    event.preventDefault();
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
    }
    linkOpen = false;
  }

  function removeLink() {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    linkOpen = false;
  }

  function openImageDialog() {
    imageSrc = "";
    imageAlt = "";
    imageOpen = true;
  }

  function insertImage(event: SubmitEvent) {
    event.preventDefault();
    if (!editor) return;
    const src = imageSrc.trim();
    if (!src) return;
    editor.chain().focus().setImage({ src, alt: imageAlt.trim() }).run();
    imageOpen = false;
  }

  function openInsertMath(mode: "inline" | "block") {
    mathMode = mode;
    mathLatex = "";
    mathEditPos = null;
    mathOpen = true;
  }

  function openEditMath(mode: "inline" | "block", latex: string, pos: number) {
    mathMode = mode;
    mathLatex = latex;
    mathEditPos = pos;
    mathOpen = true;
  }

  function saveMath(event: SubmitEvent) {
    event.preventDefault();
    if (!editor) return;
    const latex = mathLatex.trim();
    if (!latex) return;

    if (mathEditPos !== null) {
      if (mathMode === "inline") {
        editor.chain().focus().updateInlineMath({ latex, pos: mathEditPos }).run();
      } else {
        editor.chain().focus().updateBlockMath({ latex, pos: mathEditPos }).run();
      }
    } else if (mathMode === "inline") {
      editor.chain().focus().insertInlineMath({ latex }).run();
    } else {
      editor.chain().focus().insertBlockMath({ latex }).run();
    }
    mathOpen = false;
  }

  function deleteCurrentMath() {
    if (!editor || mathEditPos === null) return;
    if (mathMode === "inline") {
      editor.chain().focus().deleteInlineMath({ pos: mathEditPos }).run();
    } else {
      editor.chain().focus().deleteBlockMath({ pos: mathEditPos }).run();
    }
    mathOpen = false;
  }

  $effect(() => {
    if (!mathOpen || !mathPreviewEl) return;
    katex.render(mathLatex.trim() || "\\text{Equation preview}", mathPreviewEl, {
      throwOnError: false,
      displayMode: mathMode === "block"
    });
  });

  onMount(() => {
    if (!editorElement) return;

    const extensions = [
      ...getBaseRichTextExtensions().filter((ext) => ext.name !== "Mathematics"),
      Mathematics.configure({
        katexOptions: {
          throwOnError: false
        },
        inlineOptions: {
          onClick: (node, pos) => {
            openEditMath("inline", String(node.attrs.latex ?? ""), pos);
          }
        },
        blockOptions: {
          onClick: (node, pos) => {
            openEditMath("block", String(node.attrs.latex ?? ""), pos);
          }
        }
      }),
      Placeholder.configure({
        placeholder
      })
    ];

    const instance = new Editor({
      element: editorElement,
      extensions,
      content: parseDocJson(value),
      editorProps: {
        attributes: {
          class: `prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none ${minHeightClass}`
        }
      },
      onTransaction: () => {
        txVersion += 1;
      },
      onUpdate: ({ editor: ed }) => {
        value = JSON.stringify(ed.getJSON());
      }
    });

    editor = instance;

    return () => {
      instance.destroy();
      editor = null;
    };
  });
</script>

<div class="tiptap-shell overflow-hidden rounded-md border border-input bg-background shadow-xs">
  <div class="flex flex-wrap items-center gap-1 border-b bg-muted/40 p-1.5">
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("heading", { level: 2 }) ? "secondary" : "ghost"}
      aria-label="Heading 2"
      title="Heading 2"
      onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
    >
      <Heading2Icon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("heading", { level: 3 }) ? "secondary" : "ghost"}
      aria-label="Heading 3"
      title="Heading 3"
      onclick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
    >
      <Heading3Icon />
    </Button>

    <Separator orientation="vertical" class="mx-0.5 h-5" />

    <Button
      type="button"
      size="icon-sm"
      variant={isActive("bold") ? "secondary" : "ghost"}
      aria-label="Bold"
      title="Bold"
      onclick={() => editor?.chain().focus().toggleBold().run()}
    >
      <BoldIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("italic") ? "secondary" : "ghost"}
      aria-label="Italic"
      title="Italic"
      onclick={() => editor?.chain().focus().toggleItalic().run()}
    >
      <ItalicIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("strike") ? "secondary" : "ghost"}
      aria-label="Strikethrough"
      title="Strikethrough"
      onclick={() => editor?.chain().focus().toggleStrike().run()}
    >
      <StrikethroughIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("code") ? "secondary" : "ghost"}
      aria-label="Inline Code"
      title="Inline Code"
      onclick={() => editor?.chain().focus().toggleCode().run()}
    >
      <CodeIcon />
    </Button>

    <Separator orientation="vertical" class="mx-0.5 h-5" />

    <Button
      type="button"
      size="icon-sm"
      variant={isActive("bulletList") ? "secondary" : "ghost"}
      aria-label="Bullet List"
      title="Bullet List"
      onclick={() => editor?.chain().focus().toggleBulletList().run()}
    >
      <ListIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("orderedList") ? "secondary" : "ghost"}
      aria-label="Ordered List"
      title="Ordered List"
      onclick={() => editor?.chain().focus().toggleOrderedList().run()}
    >
      <ListOrderedIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("blockquote") ? "secondary" : "ghost"}
      aria-label="Blockquote"
      title="Blockquote"
      onclick={() => editor?.chain().focus().toggleBlockquote().run()}
    >
      <QuoteIcon />
    </Button>

    <Separator orientation="vertical" class="mx-0.5 h-5" />

    <Button
      type="button"
      size="icon-sm"
      variant={isActive({ textAlign: "left" }) ? "secondary" : "ghost"}
      aria-label="Align Left"
      title="Align Left"
      onclick={() => editor?.chain().focus().setTextAlign("left").run()}
    >
      <TextAlignStartIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive({ textAlign: "center" }) ? "secondary" : "ghost"}
      aria-label="Align Center"
      title="Align Center"
      onclick={() => editor?.chain().focus().setTextAlign("center").run()}
    >
      <TextAlignCenterIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive({ textAlign: "right" }) ? "secondary" : "ghost"}
      aria-label="Align Right"
      title="Align Right"
      onclick={() => editor?.chain().focus().setTextAlign("right").run()}
    >
      <TextAlignEndIcon />
    </Button>

    <Separator orientation="vertical" class="mx-0.5 h-5" />

    <Button
      type="button"
      size="icon-sm"
      variant={isActive("link") ? "secondary" : "ghost"}
      aria-label="Insert Link"
      title="Insert Link"
      onclick={openLinkDialog}
    >
      <LinkIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label="Insert Image"
      title="Insert Image"
      onclick={openImageDialog}
    >
      <ImageIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("table") ? "secondary" : "ghost"}
      aria-label="Insert Table"
      title="Insert 3x3 Table"
      onclick={() =>
        editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
    >
      <TableIcon />
    </Button>

    {#if isActive("table")}
      <Button
        type="button"
        size="xs"
        variant="outline"
        onclick={() => editor?.chain().focus().addRowAfter().run()}
      >
        +Row
      </Button>
      <Button
        type="button"
        size="xs"
        variant="outline"
        onclick={() => editor?.chain().focus().addColumnAfter().run()}
      >
        +Col
      </Button>
      <Button
        type="button"
        size="xs"
        variant="destructive"
        onclick={() => editor?.chain().focus().deleteTable().run()}
      >
        Del Table
      </Button>
    {/if}

    <Separator orientation="vertical" class="mx-0.5 h-5" />

    <Button
      type="button"
      size="icon-sm"
      variant={isActive("inlineMath") ? "secondary" : "ghost"}
      aria-label="Insert Inline Math"
      title="Insert Inline Math (LaTeX)"
      onclick={() => openInsertMath("inline")}
    >
      <RadicalIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant={isActive("blockMath") ? "secondary" : "ghost"}
      aria-label="Insert Block Math"
      title="Insert Block Equation (LaTeX)"
      onclick={() => openInsertMath("block")}
    >
      <SigmaIcon />
    </Button>

    <Separator orientation="vertical" class="mx-0.5 h-5" />

    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label="Undo"
      title="Undo"
      onclick={() => editor?.chain().focus().undo().run()}
    >
      <UndoIcon />
    </Button>
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label="Redo"
      title="Redo"
      onclick={() => editor?.chain().focus().redo().run()}
    >
      <RedoIcon />
    </Button>
  </div>

  <div bind:this={editorElement} class="tiptap-content"></div>
</div>

<Dialog.Root bind:open={linkOpen}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Insert or Edit Link</Dialog.Title>
      <Dialog.Description>Enter a destination URL or clear it to unlink text.</Dialog.Description>
    </Dialog.Header>
    <form onsubmit={applyLink} class="flex flex-col gap-4">
      <Field.Field>
        <Field.Label for="tiptap-link-url">URL</Field.Label>
        <Input
          id="tiptap-link-url"
          type="url"
          placeholder="https://example.com"
          bind:value={linkUrl}
        />
      </Field.Field>
      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={removeLink}>Remove Link</Button>
        <Button type="submit">Apply</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={imageOpen}>
  <Dialog.Content class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>Insert Image</Dialog.Title>
      <Dialog.Description>
        Pick a public image from the Media Library or enter an image URL.
      </Dialog.Description>
    </Dialog.Header>
    <form onsubmit={insertImage} class="flex flex-col gap-4">
      {#if publicImages.length > 0}
        <div class="flex flex-col gap-2">
          <span class="text-xs font-medium text-muted-foreground">Public Media Library</span>
          <div class="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto rounded-md border p-2">
            {#each publicImages as img (img.objectKey)}
              <button
                type="button"
                class="flex flex-col overflow-hidden rounded border text-left transition-colors hover:border-primary"
                onclick={() => {
                  imageSrc = img.publicUrl || img.objectKey;
                  imageAlt = img.altText || img.fileName;
                }}
              >
                <img
                  src={img.previewUrl}
                  alt={img.altText || img.fileName}
                  class="h-16 w-full object-cover"
                  loading="lazy"
                />
                <span class="truncate px-1.5 py-1 text-xs">{img.fileName}</span>
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <Field.Group>
        <Field.Field>
          <Field.Label for="tiptap-image-src">Image URL or R2 Key</Field.Label>
          <Input
            id="tiptap-image-src"
            placeholder="https://... or images/2026/..."
            bind:value={imageSrc}
            required
          />
        </Field.Field>
        <Field.Field>
          <Field.Label for="tiptap-image-alt">Alt Text (for SEO &amp; accessibility)</Field.Label>
          <Input
            id="tiptap-image-alt"
            placeholder="Diagram of photosynthesis..."
            bind:value={imageAlt}
          />
        </Field.Field>
      </Field.Group>

      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={() => (imageOpen = false)}>Cancel</Button>
        <Button type="submit" disabled={!imageSrc.trim()}>Insert Image</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={mathOpen}>
  <Dialog.Content class="sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>
        {mathEditPos !== null ? "Edit" : "Insert"}
        {mathMode === "inline" ? "Inline Math" : "Block Equation"}
      </Dialog.Title>
      <Dialog.Description>Write KaTeX-compatible LaTeX syntax.</Dialog.Description>
    </Dialog.Header>
    <form onsubmit={saveMath} class="flex flex-col gap-4">
      <div class="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={mathMode === "inline" ? "default" : "outline"}
          disabled={mathEditPos !== null}
          onclick={() => (mathMode = "inline")}
        >
          Inline ($...$)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mathMode === "block" ? "default" : "outline"}
          disabled={mathEditPos !== null}
          onclick={() => (mathMode = "block")}
        >
          Block ($$...$$)
        </Button>
      </div>

      <Field.Field>
        <Field.Label for="tiptap-math-latex">LaTeX Expression</Field.Label>
        <Textarea
          id="tiptap-math-latex"
          rows={3}
          placeholder={"\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}"}
          bind:value={mathLatex}
          required
        />
      </Field.Field>

      <div class="rounded-md border bg-muted/40 p-3">
        <div class="mb-1 text-xs font-medium text-muted-foreground">Live Preview</div>
        <div bind:this={mathPreviewEl} class="overflow-x-auto py-1 text-center"></div>
      </div>

      <Dialog.Footer class="flex flex-wrap justify-between gap-2">
        {#if mathEditPos !== null}
          <Button type="button" variant="destructive" onclick={deleteCurrentMath}>
            <Trash2Icon data-icon="inline-start" />
            Remove
          </Button>
        {/if}
        <div class="ml-auto flex gap-2">
          <Button type="button" variant="outline" onclick={() => (mathOpen = false)}>Cancel</Button>
          <Button type="submit" disabled={!mathLatex.trim()}>
            {mathEditPos !== null ? "Update Equation" : "Insert Equation"}
          </Button>
        </div>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<style>
  .tiptap-shell :global(.tiptap p.is-editor-empty:first-child::before) {
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
    color: var(--muted-foreground);
  }

  .tiptap-shell :global(.tiptap table) {
    width: 100%;
    border-collapse: collapse;
    margin: 0.75rem 0;
  }

  .tiptap-shell :global(.tiptap th),
  .tiptap-shell :global(.tiptap td) {
    border: 1px solid var(--border);
    padding: 0.4rem 0.6rem;
    vertical-align: top;
  }

  .tiptap-shell :global(.tiptap th) {
    background-color: var(--muted);
    font-weight: 600;
  }

  .tiptap-shell :global(.tiptap-mathematics-render) {
    cursor: pointer;
    border-radius: 0.25rem;
    padding: 0.1rem 0.25rem;
  }

  .tiptap-shell :global(.tiptap-mathematics-render:hover) {
    background-color: var(--muted);
  }
</style>
