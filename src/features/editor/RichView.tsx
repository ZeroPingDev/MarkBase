import { useCallback } from "react";
import {
  MDXEditor,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  linkPlugin,
  linkDialogPlugin,
  tablePlugin,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  toolbarPlugin,
  UndoRedo,
  BoldItalicUnderlineToggles,
  ListsToggle,
  BlockTypeSelect,
  CreateLink,
  InsertTable,
  InsertThematicBreak,
  CodeToggle,
  StrikeThroughSupSubToggles,
  InsertCodeBlock,
  imagePlugin,
  type ImageUploadHandler,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import { open } from "@tauri-apps/plugin-dialog";
import { copyImageToAssets, saveClipboardImage } from "@/lib/fs";

interface RichViewProps {
  content: string;
  onChange: (content: string) => void;
  notesRoot: string;
  notePath: string;
}

export function RichView({ content, onChange, notesRoot, notePath }: RichViewProps) {
  const imageUploadHandler: ImageUploadHandler = useCallback(
    async (file: File) => {
      const arrayBuffer = await file.arrayBuffer();
      const bytes = Array.from(new Uint8Array(arrayBuffer));
      const tempName = file.name || "upload.png";
      const { joinPath, writeBytesFile } = await import("@/lib/fs");
      const tempPath = await joinPath(notesRoot, ".assets", `_tmp_${tempName}`);
      await writeBytesFile(tempPath, bytes);
      const rel = await copyImageToAssets(notesRoot, notePath, tempPath);
      const { deleteItem } = await import("@/lib/fs");
      try {
        await deleteItem(tempPath, false);
      } catch {
        /* temp cleanup is best-effort */
      }
      return rel;
    },
    [notesRoot, notePath],
  );

  const handlePaste = useCallback(
    async (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          const rel = await saveClipboardImage(notesRoot, notePath);
          if (rel) {
            onChange(`${content}\n\n![pasted](${rel})\n`);
          }
          return;
        }
      }
    },
    [notesRoot, notePath, content, onChange],
  );

  const handleInsertImage = useCallback(async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"] }],
    });
    if (typeof selected === "string") {
      const rel = await copyImageToAssets(notesRoot, notePath, selected);
      onChange(`${content}\n\n![image](${rel})\n`);
    }
  }, [notesRoot, notePath, content, onChange]);

  return (
    <div className="h-full overflow-auto" onPaste={handlePaste}>
      <div className="mx-auto max-w-[720px] px-6 py-4">
        <MDXEditor
          markdown={content}
          onChange={onChange}
          contentEditableClassName="mdxeditor-root-contenteditable prose prose-invert max-w-none"
          plugins={[
            headingsPlugin(),
            listsPlugin(),
            quotePlugin(),
            thematicBreakPlugin(),
            markdownShortcutPlugin(),
            linkPlugin(),
            linkDialogPlugin(),
            tablePlugin(),
            codeBlockPlugin({ defaultCodeBlockLanguage: "txt" }),
            codeMirrorPlugin({
              codeBlockLanguages: { txt: "Plain", js: "JavaScript", ts: "TypeScript" },
            }),
            diffSourcePlugin({ viewMode: "rich-text" }),
            toolbarPlugin({
              toolbarContents: () => (
                <>
                  <UndoRedo />
                  <BoldItalicUnderlineToggles />
                  <StrikeThroughSupSubToggles />
                  <ListsToggle />
                  <BlockTypeSelect />
                  <CreateLink />
                  <button
                    type="button"
                    className="mdxeditor-toolbar-item"
                    onClick={() => void handleInsertImage()}
                    title="Insert image"
                  >
                    🖼
                  </button>
                  <InsertTable />
                  <InsertThematicBreak />
                  <CodeToggle />
                  <InsertCodeBlock />
                </>
              ),
            }),
            imagePlugin({ imageUploadHandler }),
          ]}
        />
      </div>
    </div>
  );
}
