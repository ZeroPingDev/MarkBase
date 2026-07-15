import { useCallback } from "react";
import {
  Archive,
  FilePlus,
  FolderPlus,
  Moon,
  Search,
  Sun,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FileTree } from "@/features/file-tree/FileTree";
import { useNotes } from "@/hooks/useNotes";
import { cn } from "@/lib/utils";
import type { SidebarView } from "@/types";
import type { EditorMode } from "@/types";
import type { Theme } from "@/hooks/useTheme";

interface SidebarProps {
  onOpenNote: (path: string, mode?: EditorMode) => void;
  onOpenSearch: () => void;
  theme: Theme;
  onToggleTheme: () => void;
}

const VIEW_TABS: { id: SidebarView; label: string; icon: typeof Archive }[] = [
  { id: "notes", label: "Notes", icon: FilePlus },
  { id: "archive", label: "Archive", icon: Archive },
  { id: "trash", label: "Trash", icon: Trash2 },
];

export function Sidebar({
  onOpenNote,
  onOpenSearch,
  theme,
  onToggleTheme,
}: SidebarProps) {
  const {
    sidebarView,
    setSidebarView,
    createNote,
    createFolder,
    deleteSelected,
    emptyTrash,
    selectedPaths,
  } = useNotes();

  const handleNewNote = useCallback(async () => {
    const path = await createNote();
    if (path) {
      onOpenNote(path, "rich");
    }
  }, [createNote, onOpenNote]);

  return (
    <aside className="flex h-full w-[240px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-1 px-3 py-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={() => void handleNewNote()}>
              <FilePlus className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>New note</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={() => void createFolder()}>
              <FolderPlus className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>New folder</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void deleteSelected()}
              disabled={selectedPaths.size === 0}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {sidebarView === "trash" ? "Delete permanently" : "Move to trash"}
          </TooltipContent>
        </Tooltip>

        <div className="flex-1" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={onOpenSearch}>
              <Search className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Search (Ctrl+K)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={onToggleTheme}>
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>Toggle theme</TooltipContent>
        </Tooltip>
      </div>

      <div className="flex gap-1 px-3 pb-2">
        {VIEW_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSidebarView(id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-xs transition-colors",
              sidebarView === id
                ? "bg-sidebar-accent text-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/50",
            )}
          >
            <Icon className="h-3 w-3" />
            {label}
          </button>
        ))}
      </div>

      <Separator />

      <FileTree onOpenNote={onOpenNote} />

      {sidebarView === "trash" && (
        <div className="border-t border-sidebar-border p-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => void emptyTrash()}
          >
            Empty trash
          </Button>
        </div>
      )}
    </aside>
  );
}
