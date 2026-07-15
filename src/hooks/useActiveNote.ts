import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { extractTitle } from "@/lib/frontmatter";
import { getEditorMode, setEditorMode } from "@/lib/settings";
import { useAutosave } from "@/hooks/useAutosave";
import { useNotes } from "@/hooks/useNotes";
import type { EditorMode, Note } from "@/types";

export function useActiveNote() {
  const {
    activeNotePath,
    setActiveNotePath,
    getNote,
    saveNote,
    updateSearchCache,
  } = useNotes();

  const [note, setNote] = useState<Note | null>(null);
  const [editorMode, setEditorModeState] = useState<EditorMode>("rich");
  const [isDirty, setIsDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const noteRef = useRef<Note | null>(null);
  const loadingPathRef = useRef<string | null>(null);

  noteRef.current = note;

  const persist = useCallback(async () => {
    const current = noteRef.current;
    if (!current) return;
    const filename = current.path.split(/[/\\]/).pop() ?? "note.mdx";
    const title = extractTitle(current.content, filename);
    const toSave = { ...current, title, meta: current.meta };
    await saveNote(toSave);
    setNote(toSave);
    updateSearchCache(current.path, title, current.content);
    setIsDirty(false);
    toast.success("Saved", { duration: 1500 });
  }, [saveNote, updateSearchCache]);

  useAutosave({ isDirty, onSave: persist });

  const loadNote = useCallback(
    async (path: string) => {
      setLoading(true);
      loadingPathRef.current = path;
      try {
        const loaded = await getNote(path);
        if (loadingPathRef.current !== path) return;
        setNote(loaded);
        setEditorModeState(getEditorMode(loaded.meta.id));
        setIsDirty(false);
      } catch (err) {
        toast.error("Failed to open note", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        if (loadingPathRef.current === path) setLoading(false);
      }
    },
    [getNote],
  );

  useEffect(() => {
    if (!activeNotePath) {
      setNote(null);
      setIsDirty(false);
      return;
    }
    void loadNote(activeNotePath);
  }, [activeNotePath, loadNote]);

  const switchNote = useCallback(
    async (path: string | null) => {
      if (isDirty && noteRef.current) {
        try {
          await persist();
        } catch {
          /* autosave hook already toasts */
        }
      }
      setActiveNotePath(path);
    },
    [isDirty, persist, setActiveNotePath],
  );

  const updateContent = useCallback((content: string) => {
    setNote((prev) => {
      if (!prev) return prev;
      const filename = prev.path.split(/[/\\]/).pop() ?? "note.mdx";
      const title = extractTitle(content, filename);
      return { ...prev, content, title };
    });
    setIsDirty(true);
  }, []);

  const updateTitle = useCallback((title: string) => {
    setNote((prev) => {
      if (!prev) return prev;
      const lines = prev.content.split("\n");
      const headingIdx = lines.findIndex((l) => /^#\s+/.test(l));
      if (headingIdx >= 0) {
        lines[headingIdx] = `# ${title}`;
      } else {
        lines.unshift(`# ${title}`, "");
      }
      return { ...prev, title, content: lines.join("\n") };
    });
    setIsDirty(true);
  }, []);

  const toggleEditorMode = useCallback(() => {
    setEditorModeState((mode) => {
      const next = mode === "rich" ? "source" : "rich";
      if (noteRef.current) {
        setEditorMode(noteRef.current.meta.id, next);
      }
      return next;
    });
  }, []);

  return {
    note,
    editorMode,
    isDirty,
    loading,
    updateContent,
    updateTitle,
    toggleEditorMode,
    save: persist,
    switchNote,
  };
}
