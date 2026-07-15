import { useCallback, useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Toaster } from "sonner";
import { Sidebar } from "@/components/Sidebar";
import { FolderPicker } from "@/components/FolderPicker";
import { EmptyEditor } from "@/components/EmptyState";
import { NoteEditor } from "@/features/editor/NoteEditor";
import { SearchPalette } from "@/features/search/SearchPalette";
import { NotesProvider, useNotes } from "@/hooks/useNotes";
import { useActiveNote } from "@/hooks/useActiveNote";
import { useTheme } from "@/hooks/useTheme";
import { TooltipProvider } from "@/components/ui/tooltip";

function AppContent() {
  const { notesRoot, loading, initError, chooseNotesRoot, importFiles, setActiveNotePath } =
    useNotes();
  const {
    note,
    editorMode,
    isDirty,
    loading: noteLoading,
    updateContent,
    updateTitle,
    toggleEditorMode,
    save,
    switchNote,
  } = useActiveNote();
  const [searchOpen, setSearchOpen] = useState(false);

  useTheme();

  const handleOpenNote = useCallback(
    (path: string) => {
      void switchNote(path);
    },
    [switchNote],
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (!notesRoot) return;

    let unlisten: (() => void) | undefined;

    void getCurrentWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type === "drop") {
          const paths = event.payload.paths;
          if (paths.length === 0) return;
          for (const p of paths) {
            const isDir = !p.toLowerCase().endsWith(".mdx");
            void importFiles([p], isDir);
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      });

    return () => {
      unlisten?.();
    };
  }, [notesRoot, importFiles]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!notesRoot) {
    return (
      <FolderPicker onChoose={() => void chooseNotesRoot()} error={initError} />
    );
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        onOpenNote={handleOpenNote}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <main className="min-w-0 flex-1">
        {note && !noteLoading ? (
          <NoteEditor
            note={note}
            notesRoot={notesRoot}
            editorMode={editorMode}
            isDirty={isDirty}
            onContentChange={updateContent}
            onTitleChange={updateTitle}
            onToggleMode={toggleEditorMode}
            onSave={save}
            onClose={() => void switchNote(null)}
          />
        ) : noteLoading ? (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            Opening note…
          </div>
        ) : (
          <EmptyEditor />
        )}
      </main>

      <SearchPalette
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onSelectNote={(path) => {
          setActiveNotePath(path);
          handleOpenNote(path);
        }}
      />

      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{ className: "bg-popover text-popover-foreground border-border" }}
      />
    </div>
  );
}

export default function App() {
  return (
    <NotesProvider>
      <TooltipProvider delayDuration={300}>
        <AppContent />
      </TooltipProvider>
    </NotesProvider>
  );
}
