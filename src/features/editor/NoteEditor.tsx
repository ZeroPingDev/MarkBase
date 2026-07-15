import { useCallback, useEffect, useRef } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  copyImageToAssets,
  revealInExplorer,
  saveClipboardImage,
} from "@/lib/fs";
import { EditorToolbar } from "@/features/editor/EditorToolbar";
import {
  RichView,
  type RichViewHandle,
} from "@/features/editor/RichView";
import {
  SourceView,
  type SourceViewHandle,
} from "@/features/editor/SourceView";
import { Input } from "@/components/ui/input";
import type { Theme } from "@/hooks/useTheme";
import type { EditorMode, Note, SaveStatus } from "@/types";

interface NoteEditorProps {
  note: Note;
  notesRoot: string;
  editorMode: EditorMode;
  saveStatus: SaveStatus;
  theme: Theme;
  onContentChange: (content: string) => void;
  onTitleChange: (title: string) => void;
  onModeChange: (mode: EditorMode) => void;
  onSave: (contentOverride?: string) => Promise<void>;
  onClose: () => void;
}

const IMAGE_FILTERS = [
  {
    name: "Images",
    extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"],
  },
];

export function NoteEditor({
  note,
  notesRoot,
  editorMode,
  saveStatus,
  theme,
  onContentChange,
  onTitleChange,
  onModeChange,
  onSave,
  onClose,
}: NoteEditorProps) {
  const richViewRef = useRef<RichViewHandle>(null);
  const sourceViewRef = useRef<SourceViewHandle>(null);

  const currentContent = useCallback(() => {
    if (editorMode === "rich") {
      return richViewRef.current?.flush() ?? note.content;
    }
    if (editorMode === "markdown") {
      return sourceViewRef.current?.getContent() ?? note.content;
    }
    return note.content;
  }, [editorMode, note.content]);

  const handleSave = useCallback(async () => {
    const content = currentContent();
    onContentChange(content);
    await onSave(content);
  }, [currentContent, onContentChange, onSave]);

  const handleModeChange = useCallback(
    (mode: EditorMode) => {
      if (mode === editorMode) return;
      if (editorMode === "rich") {
        const content = richViewRef.current?.flush();
        if (content !== undefined) onContentChange(content);
      }
      onModeChange(mode);
    },
    [editorMode, onContentChange, onModeChange],
  );

  const handleReveal = useCallback(() => {
    void revealInExplorer(note.path);
  }, [note.path]);

  const handleInsertImage = useCallback(async () => {
    const selected = await open({
      multiple: false,
      filters: IMAGE_FILTERS,
    });
    if (typeof selected !== "string") return;

    const relativeUrl = await copyImageToAssets(
      notesRoot,
      note.path,
      selected,
    );
    if (editorMode === "markdown") {
      sourceViewRef.current?.insertText(`\n\n![image](${relativeUrl})\n`);
      return;
    }
    if (editorMode === "preview") onModeChange("rich");
    richViewRef.current?.insertImage(relativeUrl);
  }, [editorMode, note.path, notesRoot, onModeChange]);

  const handleSourcePaste = useCallback(
    async (event: React.ClipboardEvent) => {
      if (editorMode !== "markdown") return;
      const hasImage = [...event.clipboardData.items].some((item) =>
        item.type.startsWith("image/"),
      );
      if (!hasImage) return;
      event.preventDefault();
      const relativeUrl = await saveClipboardImage(notesRoot, note.path);
      if (relativeUrl) {
        sourceViewRef.current?.insertText(`![pasted](${relativeUrl})`);
      }
    },
    [editorMode, note.path, notesRoot],
  );

  const handleClose = useCallback(async () => {
    if (saveStatus !== "saved") {
      await handleSave();
    }
    onClose();
  }, [handleSave, onClose, saveStatus]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleSave]);

  return (
    <div
      className="flex h-full flex-col bg-background"
      onPaste={handleSourcePaste}
    >
      <EditorToolbar
        editorMode={editorMode}
        saveStatus={saveStatus}
        onModeChange={handleModeChange}
        onSave={() => void handleSave()}
        onReveal={handleReveal}
        onInsertImage={() => void handleInsertImage()}
        onClose={() => void handleClose()}
      />

      <div className="border-b border-border px-6 py-4">
        <Input
          value={note.title}
          readOnly={editorMode === "preview"}
          onChange={(event) => onTitleChange(event.target.value)}
          className="border-none bg-transparent px-0 text-3xl font-semibold shadow-none focus-visible:ring-0"
          placeholder="Untitled"
        />
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          className={
            editorMode === "markdown"
              ? "pointer-events-none absolute inset-0 invisible"
              : "absolute inset-0"
          }
          aria-hidden={editorMode === "markdown"}
        >
          <RichView
            key={note.path}
            ref={richViewRef}
            content={note.content}
            onChange={onContentChange}
            notesRoot={notesRoot}
            notePath={note.path}
            mode={editorMode === "preview" ? "preview" : "rich"}
            active={editorMode !== "markdown"}
            theme={theme}
          />
        </div>
        <div
          className={
            editorMode === "markdown"
              ? "absolute inset-0"
              : "pointer-events-none absolute inset-0 invisible"
          }
          aria-hidden={editorMode !== "markdown"}
        >
          <SourceView
            ref={sourceViewRef}
            content={note.content}
            onChange={onContentChange}
          />
        </div>
      </div>
    </div>
  );
}
