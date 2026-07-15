import { useMemo } from "react";
import type { TreeNode } from "@/types";

export function flattenVisibleTree(
  nodes: TreeNode[],
  expanded: Set<string>,
): TreeNode[] {
  const result: TreeNode[] = [];
  const walk = (list: TreeNode[]) => {
    for (const node of list) {
      result.push(node);
      if (node.kind === "folder" && node.children && expanded.has(node.path)) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return result;
}

export function useTreeSelection(
  flatNodes: TreeNode[],
  setSelectedPaths: React.Dispatch<React.SetStateAction<Set<string>>>,
  lastClickedRef: React.MutableRefObject<string | null>,
) {
  const handleSelect = (
    node: TreeNode,
    e: React.MouseEvent,
  ) => {
    const path = node.path;

    if (e.metaKey || e.ctrlKey) {
      setSelectedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(path)) next.delete(path);
        else next.add(path);
        return next;
      });
      lastClickedRef.current = path;
      return;
    }

    if (e.shiftKey && lastClickedRef.current) {
      const startIdx = flatNodes.findIndex((n) => n.path === lastClickedRef.current);
      const endIdx = flatNodes.findIndex((n) => n.path === path);
      if (startIdx >= 0 && endIdx >= 0) {
        const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
        const range = flatNodes.slice(from, to + 1).map((n) => n.path);
        setSelectedPaths(new Set(range));
        return;
      }
    }

    setSelectedPaths(new Set([path]));
    lastClickedRef.current = path;
  };

  return { handleSelect };
}

export function useExpandedFolders(tree: TreeNode[]) {
  return useMemo(() => {
    const expanded = new Set<string>();
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        if (n.kind === "folder") {
          expanded.add(n.path);
          if (n.children) walk(n.children);
        }
      }
    };
    walk(tree);
    return expanded;
  }, [tree]);
}
