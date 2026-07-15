import { useCallback, useState } from "react";
import { FileTreeItem, useFileTreeSelection } from "@/features/file-tree/FileTreeItem";
import {
  flattenVisibleTree,
  useExpandedFolders,
  useTreeSelection,
} from "@/features/file-tree/treeUtils";
import { useNotes } from "@/hooks/useNotes";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TreeNode } from "@/types";

interface FileTreeProps {
  onOpenNote: (path: string) => void;
}

export function FileTree({ onOpenNote }: FileTreeProps) {
  const { tree, setSelectedPaths } = useNotes();
  const defaultExpanded = useExpandedFolders(tree);
  const [expanded, setExpanded] = useState<Set<string>>(defaultExpanded);
  const lastClickedRef = useFileTreeSelection();

  const flatNodes = flattenVisibleTree(tree, expanded);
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
