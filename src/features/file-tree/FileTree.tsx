import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileTreeItem, useFileTreeSelection } from "@/features/file-tree/FileTreeItem";
import {
  flattenVisibleTree,
  useExpandedFolders,
  useTreeSelection,
} from "@/features/file-tree/treeUtils";
import { useNotes } from "@/hooks/useNotes";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { EditorMode, TreeNode } from "@/types";

interface FileTreeProps {
  onOpenNote: (path: string, mode?: EditorMode) => void;
}

export function FileTree({ onOpenNote }: FileTreeProps) {
  const { tree, activeNotePath, setSelectedPaths } = useNotes();
  const defaultExpanded = useExpandedFolders(tree);
  const [expanded, setExpanded] = useState<Set<string>>(defaultExpanded);
  const initializedRef = useRef(false);
  const lastClickedRef = useFileTreeSelection();

  const flatNodes = useMemo(
    () => flattenVisibleTree(tree, expanded),
    [expanded, tree],
  );
  const { handleSelect } = useTreeSelection(
    flatNodes,
    setSelectedPaths,
    lastClickedRef,
  );

  const handleToggle = useCallback((path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  useEffect(() => {
    if (initializedRef.current || tree.length === 0) return;
    initializedRef.current = true;
    setExpanded(defaultExpanded);
  }, [defaultExpanded, tree.length]);

  useEffect(() => {
    if (!activeNotePath) return;
    setExpanded((previous) => {
      const next = new Set(previous);
      const walk = (nodes: TreeNode[], ancestors: string[]): boolean => {
        for (const node of nodes) {
          if (node.path === activeNotePath) {
            ancestors.forEach((path) => next.add(path));
            return true;
          }
          if (
            node.kind === "folder" &&
            node.children &&
            walk(node.children, [...ancestors, node.path])
          ) {
            return true;
          }
        }
        return false;
      };
      walk(tree, []);
      return next.size === previous.size ? previous : next;
    });
  }, [activeNotePath, tree]);

  const renderNode = (node: TreeNode, depth: number) => (
    <FileTreeItem
      key={node.path}
      node={node}
      depth={depth}
      expanded={expanded}
      onToggle={handleToggle}
      onSelect={handleSelect}
      onOpenNote={onOpenNote}
    />
  );

  if (tree.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-sm text-muted-foreground">
        No notes yet. Create one with the + button.
      </div>
    );
  }

  return (
    <ScrollArea className="flex-1">
      <div className="space-y-0.5 p-2">
        {tree.map((node) => renderNode(node, 0))}
      </div>
    </ScrollArea>
  );
}
