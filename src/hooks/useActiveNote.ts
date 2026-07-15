import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { extractTitle } from "@/lib/frontmatter";
import { useNotes } from "@/hooks/useNotes";
import type { EditorMode, Note, SaveStatus } from "@/types";

export function useActiveNote() {
  const {
    activeNotePath,
    setActiveNotePath,
    getNote,
    saveNote,
    updateSearchCache,
  } = useNotes();

  const [note, setNote] = useState<Note | null>(null);
  const [editorMode, setEditorModeState] = useState<EditorMode>("preview");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [loading, setLoading] = useState(false);
  const noteRef = useRef<Note | null>(null);
  const loadingPathRef = useRef<string | null>(null);
  const requestedModeRef = useRef<EditorMode>("preview");
  const changeVersionRef = useRef(0);
  const saveStatusRef = useRef<SaveStatus>("saved");
  const inFlightSaveRef = useRef<Promise<void> | null>(null);

  noteRef.current = note;
  saveStatusRef.current = saveStatus;

  const updateSaveStatus = useCallback((status: SaveStatus) => {
    saveStatusRef.current = status;
    setSaveStatus(status);
  }, []);

  const persist = useCallback(async () => {
    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
    }

    const current = noteRef.current;
    if (!current) return;
    if (saveStatusRef.current === "saved") return;
    const content = current.content;
    const filename = current.path.split(/[/\\]/).pop() ?? "note.mdx";
    const title = extractTitle(content, filename);
    const toSave = { ...current, content, title };
    const version = changeVersionRef.current;

    updateSaveStatus("saving");
    const savePromise = (async () => {
      try {
        const saved = await saveNote(toSave);
        updateSearchCache(current.path, title, content);
        setNote((latest) => {
          if (!latest || latest.path !== current.path) return latest;
          if (changeVersionRef.current !== version) return latest;
          return { ...latest, meta: saved.meta, raw: saved.raw };
        });
        updateSaveStatus(
          noteRef.current?.path === current.path &&
            changeVersionRef.current === version
            ? "saved"
            : "unsaved",
        );
      } catch (err) {
        updateSaveStatus("unsaved");
        toast.error("Failed to save note", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
        throw err;
      }
    })();
    inFlightSaveRef.current = savePromise;
    try {
      await savePromise;
    } finally {
      if (inFlightSaveRef.current === savePromise) {
        inFlightSaveRef.current = null;
      }
    }
  }, [saveNote, updateSaveStatus, updateSearchCache]);

  const loadNote = useCallback(
    async (path: string) => {
      setLoading(true);
      loadingPathRef.current = path;
      try {
        const loaded = await getNote(path);
        if (loadingPathRef.current !== path) return;
        setNote(loaded);
        setEditorModeState(requestedModeRef.current);
        updateSaveStatus("saved");
        changeVersionRef.current = 0;
      } catch (err) {
        toast.error("Failed to open note", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        if (loadingPathRef.current === path) setLoading(false);
      }
    },
    [getNote, updateSaveStatus],
  );

  useEffect(() => {
    if (!activeNotePath) {
      loadingPathRef.current = null;
      setLoading(false);
      setNote(null);
      updateSaveStatus("saved");
      return;
    }
    void loadNote(activeNotePath);
  }, [activeNotePath, loadNote, updateSaveStatus]);

  const switchNote = useCallback(
    async (path: string | null, mode: EditorMode = "preview") => {
      if (saveStatusRef.current !== "saved" && noteRef.current) {
        try {
          await persist();
        } catch {
          return;
        }
      }
      requestedModeRef.current = mode;
      if (path === activeNotePath) {
        setEditorModeState(mode);
        return;
      }
      setActiveNotePath(path);
    },
    [activeNotePath, persist, setActiveNotePath],
  );

  const updateContent = useCallback((content: string) => {
    const current = noteRef.current;
    if (!current || current.content === content) return;
    const filename = current.path.split(/[/\\]/).pop() ?? "note.mdx";
    const title = extractTitle(content, filename);
    const updated = { ...current, content, title };
    noteRef.current = updated;
    setNote(updated);
    changeVersionRef.current += 1;
    updateSaveStatus("unsaved");
  }, [updateSaveStatus]);

  const updateTitle = useCallback((title: string) => {
    const current = noteRef.current;
    if (!current || current.title === title) return;
    const lines = current.content.split("\n");
    const headingIdx = lines.findIndex((line) => /^#\s+/.test(line));
    if (headingIdx >= 0) {
      lines[headingIdx] = `# ${title}`;
    } else {
      lines.unshift(`# ${title}`, "");
    }
    const updated = { ...current, title, content: lines.join("\n") };
    noteRef.current = updated;
    setNote(updated);
    changeVersionRef.current += 1;
    updateSaveStatus("unsaved");
  }, [updateSaveStatus]);

  const setEditorMode = useCallback((mode: EditorMode) => {
    requestedModeRef.current = mode;
    setEditorModeState(mode);
  }, []);

  return {
    note,
    editorMode,
    saveStatus,
    loading,
    updateContent,
    updateTitle,
    setEditorMode,
    save: persist,
    switchNote,
  };
}
