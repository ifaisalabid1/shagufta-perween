import type { Extensions } from "@tiptap/core";
import { Image } from "@tiptap/extension-image";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
import { StarterKit } from "@tiptap/starter-kit";

export function getBaseRichTextExtensions(): Extensions {
  return [
    StarterKit.configure({
      link: {
        openOnClick: false,
        HTMLAttributes: {
          rel: "noopener noreferrer"
        }
      }
    }),
    Image.configure({
      inline: false,
      allowBase64: false
    }),
    Table.configure({
      resizable: false
    }),
    TableRow,
    TableHeader,
    TableCell,
    TextAlign.configure({
      types: ["heading", "paragraph"]
    }),
    Mathematics.configure({
      katexOptions: {
        throwOnError: false
      }
    })
  ];
}
