import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { BlockNoteEditor } from "@blocknote/core";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import {
  copyImageToAssets,
  deleteItem,
  joinPath,
  resolveNoteImageUrl,
  writeBytesFile,
} from "@/lib/fs";
import type { Theme } from "@/hooks/useTheme";
import type { EditorMode } from "@/types";

interface RichViewProps {
  content: string;
  onChange: (content: string) => void;
  notesRoot: string;
  notePath: string;
  mode: Extract<EditorMode, "preview" | "rich">;
  active: boolean;
  theme: Theme;
}

export interface RichViewHandle {
  flush: () => string;
  insertImage: (url: string) => void;
}

const markdownParser = BlockNoteEditor.create();

export const RichView = forwardRef<RichViewHandle, RichViewProps>(
  function RichView(
    { content, onChange, notesRoot, notePath, mode, active, theme },
    ref,
  ) {
    const [initialContent] = useState(() =>
      markdownParser.tryParseMarkdownToBlocks(content),
    );
    const emitTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
      undefined,
    );
    const syncingRef = useRef(false);
    const latestMarkdownRef = useRef(content);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const editor = useCreateBlockNote(
      {
        initialContent,
        resolveFileUrl: (url) =>
          resolveNoteImageUrl(notesRoot, notePath, url),
        uploadFile: async (file: File) => {
          const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
          const safeName = file.name.replace(/[<>:"/\\|?*]/g, "_") || "image.png";
          const tempPath = await joinPath(
            notesRoot,
            ".assets",
            `_tmp_${crypto.randomUUID()}_${safeName}`,
          );
          await writeBytesFile(tempPath, bytes);
          try {
            return await copyImageToAssets(notesRoot, notePath, tempPath);
          } finally {
            try {
              await deleteItem(tempPath, false);
            } catch {
              // Temporary image cleanup is best effort.
            }
          }
        },
      },
      [notePath, notesRoot],
    );

    const flush = useCallback(() => {
      window.clearTimeout(emitTimerRef.current);
      emitTimerRef.current = undefined;
      const markdown = editor.blocksToMarkdownLossy(editor.document);
      latestMarkdownRef.current = markdown;
      onChangeRef.current(markdown);
      return markdown;
    }, [editor]);

    const scheduleChange = useCallback(() => {
      if (syncingRef.current) return;
      window.clearTimeout(emitTimerRef.current);
      emitTimerRef.current = window.setTimeout(flush, 180);
    }, [flush]);

    useImperativeHandle(
      ref,
      () => ({
        flush,
        insertImage: (url: string) => {
          const lastBlock = editor.document[editor.document.length - 1];
          if (!lastBlock) return;
          editor.insertBlocks(
            [{ type: "image", props: { url } }],
            lastBlock,
            "after",
          );
          flush();
        },
      }),
      [editor, flush],
    );

    useLayoutEffect(() => {
      if (!active || content === latestMarkdownRef.current) return;
      syncingRef.current = true;
      editor.replaceBlocks(
        editor.document,
        markdownParser.tryParseMarkdownToBlocks(content),
      );
      latestMarkdownRef.current = content;
      syncingRef.current = false;
    }, [active, content, editor]);

    useEffect(
      () => () => {
        window.clearTimeout(emitTimerRef.current);
      },
      [],
    );

    return (
      <div
        className="markbase-blocknote h-full overflow-auto bg-background"
        onBlurCapture={() => {
          if (emitTimerRef.current !== undefined) flush();
        }}
      >
        <div className="w-full px-6 py-4 pb-32">
          <BlockNoteView
            editor={editor}
            editable={mode === "rich"}
            theme={theme}
            onChange={scheduleChange}
          />
        </div>
      </div>
    );
  },
);
