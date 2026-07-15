import { useRef, useState } from "react";
import {
  Archive,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { cn, formatDate } from "@/lib/utils";
import { useNotes } from "@/hooks/useNotes";
import { RenameDialog } from "@/components/RenameDialog";
import type { EditorMode, TreeNode } from "@/types";

interface FileTreeItemProps {
  node: TreeNode;
  depth: number;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  onSelect: (node: TreeNode, e: React.MouseEvent) => void;
  onOpenNote: (path: string, mode?: EditorMode) => void;
}

export function FileTreeItem({
  node,
  depth,
  expanded,
  onToggle,
  onSelect,
  onOpenNote,
}: FileTreeItemProps) {
  const {
    sidebarView,
    activeNotePath,
    selectedPaths,
    createNote,
    createFolder,
    renameNode,
    moveToTrash,
    moveToArchive,
    restoreFromSpecial,
  } = useNotes();
  const [renameOpen, setRenameOpen] = useState(false);
  const isFolder = node.kind === "folder";
  const isExpanded = isFolder && expanded.has(node.path);
  const isActive = node.kind === "note" && node.path === activeNotePath;
  const isSelected = selectedPaths.has(node.path);

  const handleClick = (e: React.MouseEvent) => {
    onSelect(node, e);
    if (node.kind === "note") {
      onOpenNote(node.path);
    } else {
      onToggle(node.path);
    }
  };

  const handleDoubleClick = () => {
    if (node.kind === "note") {
      onOpenNote(node.path);
    }
  };

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <button
            type="button"
            onClick={handleClick}
            onDoubleClick={handleDoubleClick}
            className={cn(
              "flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
              isActive && "bg-sidebar-accent",
              isSelected && !isActive && "bg-sidebar-accent/60",
              !isActive && !isSelected && "hover:bg-sidebar-accent/40",
            )}
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
          >
            {isFolder ? (
              <>
                <ChevronRight
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
                    isExpanded && "rotate-90",
                  )}
                />
                {isExpanded ? (
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <Folder className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
              </>
            ) : (
              <>
                <span className="w-3.5 shrink-0" />
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </>
            )}
            <span className="min-w-0 flex-1 truncate">{node.name}</span>
            {node.modified && (
              <span className="shrink-0 text-[10px] text-muted-foreground">
                {formatDate(node.modified)}
              </span>
            )}
          </button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          {isFolder && sidebarView === "notes" && (
            <>
              <ContextMenuItem
                onClick={() =>
                  void createNote(node.path).then((path) => {
                    if (path) onOpenNote(path, "rich");
                  })
                }
              >
                New note here
              </ContextMenuItem>
              <ContextMenuItem onClick={() => void createFolder(node.path)}>
                New subfolder
              </ContextMenuItem>
              <ContextMenuSeparator />
            </>
          )}
          <ContextMenuItem onClick={() => setRenameOpen(true)}>Rename</ContextMenuItem>
          {sidebarView === "notes" && (
            <>
              <ContextMenuItem onClick={() => void moveToArchive([node.path])}>
                <Archive className="mr-2 h-4 w-4" /> Archive
              </ContextMenuItem>
              <ContextMenuItem onClick={() => void moveToTrash([node.path])}>
                <Trash2 className="mr-2 h-4 w-4" /> Move to trash
              </ContextMenuItem>
            </>
          )}
          {(sidebarView === "archive" || sidebarView === "trash") && (
            <ContextMenuItem onClick={() => void restoreFromSpecial([node.path])}>
              <RotateCcw className="mr-2 h-4 w-4" /> Restore
            </ContextMenuItem>
          )}
        </ContextMenuContent>
      </ContextMenu>

      <RenameDialog
        open={renameOpen}
        initialName={node.name}
        kind={node.kind}
        onConfirm={(name) => void renameNode(node.path, name, node.kind)}
        onOpenChange={setRenameOpen}
      />

      {isFolder && isExpanded && node.children?.map((child) => (
        <FileTreeItem
          key={child.path}
          node={child}
          depth={depth + 1}
          expanded={expanded}
          onToggle={onToggle}
          onSelect={onSelect}
          onOpenNote={onOpenNote}
        />
      ))}
    </>
  );
}

export function useFileTreeSelection() {
  const lastClickedRef = useRef<string | null>(null);
  return lastClickedRef;
}
