import { useCallback, useEffect, useState } from "react";
import { BlockNoteEditor } from "@blocknote/core";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { copyImageToAssets } from "@/lib/fs";

interface RichViewProps {
  content: string;
  onChange: (content: string) => void;
  notesRoot: string;
  notePath: string;
}

export function RichView({ content, onChange, notesRoot, notePath }: RichViewProps) {
  const [initialContent, setInitialContent] = useState<any[] | null>(null);
  const [loadingPath, setLoadingPath] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      // Don't reload if the path hasn't changed
      if (loadingPath === notePath) return;
      setLoadingPath(notePath);
      setInitialContent(null);
      
      const tempEditor = BlockNoteEditor.create();
      const blocks = await tempEditor.tryParseMarkdownToBlocks(content);
      
      if (mounted) {
        setInitialContent(blocks);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [notePath, content, loadingPath]);

  if (!initialContent) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        Loading editor...
      </div>
    );
  }

  return (
    <InnerRichView
      initialContent={initialContent}
      onChange={onChange}
      notesRoot={notesRoot}
      notePath={notePath}
    />
  );
}

function InnerRichView({
  initialContent,
  onChange,
  notesRoot,
  notePath,
}: {
  initialContent: any[];
  onChange: (content: string) => void;
  notesRoot: string;
  notePath: string;
}) {
  const editor = useCreateBlockNote({
    initialContent,
    uploadFile: async (file: File) => {
      const arrayBuffer = await file.arrayBuffer();
      const bytes = Array.from(new Uint8Array(arrayBuffer));
      const tempName = file.name || "upload.png";
      const { joinPath, writeBytesFile, deleteItem } = await import("@/lib/fs");
      const tempPath = await joinPath(notesRoot, ".assets", `_tmp_${tempName}`);
      await writeBytesFile(tempPath, bytes);
      const rel = await copyImageToAssets(notesRoot, notePath, tempPath);
      try {
        await deleteItem(tempPath, false);
      } catch {
        /* best effort */
      }
      return rel;
    },
  });

  const handlePaste = useCallback(
    async (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          // BlockNote natively handles image pastes if configured, but just in case:
          // e.preventDefault();
          // const rel = await saveClipboardImage(notesRoot, notePath);
          // if (rel) {
          //   editor.insertBlocks([{ type: "image", props: { url: rel } }], editor.getTextCursorPosition().block, "after");
          // }
          // return;
        }
      }
    },
    [editor, notesRoot, notePath],
  );

  return (
    <div className="h-full overflow-auto" onPaste={handlePaste}>
      <div className="mx-auto max-w-[720px] px-6 py-4 pb-32">
        <BlockNoteView
          editor={editor}
          theme="dark"
          onChange={async () => {
            const markdown = await editor.blocksToMarkdownLossy(editor.document);
            onChange(markdown);
          }}
        />
      </div>
    </div>
  );
}
