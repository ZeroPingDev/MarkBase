import { useCallback } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  copyImageToAssets,
  revealInExplorer,
  saveClipboardImage,
} from "@/lib/fs";
import { EditorToolbar } from "@/features/editor/EditorToolbar";
import { RichView } from "@/features/editor/RichView";
import { SourceView } from "@/features/editor/SourceView";
import { Input } from "@/components/ui/input";
import type { Note } from "@/types";
import type { EditorMode } from "@/types";

interface NoteEditorProps {
  note: Note;
  notesRoot: string;
  editorMode: EditorMode;
  isDirty: boolean;
  onContentChange: (content: string) => void;
  onTitleChange: (title: string) => void;
  onToggleMode: () => void;
  onSave: () => void;
  onClose: () => void;
}

export function NoteEditor({
  note,
  notesRoot,
  editorMode,
  isDirty,
  onContentChange,
  onTitleChange,
  onToggleMode,
  onSave,
  onClose,
}: NoteEditorProps) {
  const handleReveal = useCallback(() => {
    void revealInExplorer(note.path);
  }, [note.path]);

  const handleInsertImage = useCallback(async () => {
    if (editorMode === "source") {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "Images",
            extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"],
          },
        ],
      });
      if (typeof selected === "string") {
        const rel = await copyImageToAssets(notesRoot, note.path, selected);
        onContentChange(`${note.content}\n\n![image](${rel})\n`);
      }
    } else {
      const rel = await saveClipboardImage(notesRoot, note.path);
      if (rel) {
        onContentChange(`${note.content}\n\n![image](${rel})\n`);
      } else {
        const selected = await open({
          multiple: false,
          filters: [
            {
              name: "Images",
              extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"],
            },
          ],
        });
        if (typeof selected === "string") {
          const path = await copyImageToAssets(notesRoot, note.path, selected);
          onContentChange(`${note.content}\n\n![image](${path})\n`);
        }
      }
    }
  }, [editorMode, notesRoot, note.path, note.content, onContentChange]);

  const handleSourcePaste = useCallback(
    async (e: React.ClipboardEvent) => {
      if (editorMode !== "source") return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          const rel = await saveClipboardImage(notesRoot, note.path);
          if (rel) {
            onContentChange(`${note.content}\n\n![pasted](${rel})\n`);
          }
          return;
        }
      }
    },
    [editorMode, notesRoot, note.path, note.content, onContentChange],
  );

  return (
    <div
      className="flex h-full flex-col bg-background"
      onPaste={handleSourcePaste}
    >
      <EditorToolbar
        editorMode={editorMode}
        isDirty={isDirty}
        onToggleMode={onToggleMode}
        onSave={onSave}
        onReveal={handleReveal}
        onInsertImage={() => void handleInsertImage()}
        onClose={onClose}
      />

      <div className="border-b border-border px-6 py-4">
        <Input
          value={note.title}
          onChange={(e) => onTitleChange(e.target.value)}
          className="border-none bg-transparent px-0 text-3xl font-semibold shadow-none focus-visible:ring-0"
          placeholder="Untitled"
        />
      </div>

      <div className="min-h-0 flex-1">
        {editorMode === "rich" ? (
          <RichView
            content={note.content}
            onChange={onContentChange}
            notesRoot={notesRoot}
            notePath={note.path}
          />
        ) : (
          <div className="mx-auto h-full max-w-7xl">
            <SourceView content={note.content} onChange={onContentChange} />
          </div>
        )}
      </div>
    </div>
  );
}
