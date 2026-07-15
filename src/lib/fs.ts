import { invoke } from "@tauri-apps/api/core";
import type { FileEntry, TreeNode } from "@/types";

export const HIDDEN_FOLDERS = new Set([".trash", ".archive", ".assets"]);

export async function readTextFile(path: string): Promise<string> {
  return invoke<string>("read_text_file", { path });
}

export async function writeTextFile(
  path: string,
  content: string,
): Promise<void> {
  await invoke("write_text_file", { path, content });
}

export async function listDir(path: string): Promise<FileEntry[]> {
  return invoke<FileEntry[]>("list_dir", { path });
}

export async function createDirectory(path: string): Promise<void> {
  await invoke("create_directory", { path });
}

export async function renameItem(from: string, to: string): Promise<void> {
  await invoke("rename_item", { from, to });
}

export async function deleteItem(
  path: string,
  recursive = false,
): Promise<void> {
  await invoke("delete_item", { path, recursive });
}

export async function copyFile(from: string, to: string): Promise<void> {
  await invoke("copy_file", { from, to });
}

export async function pathExists(path: string): Promise<boolean> {
  return invoke<boolean>("path_exists", { path });
}

export async function writeBytesFile(
  path: string,
  bytes: number[],
): Promise<void> {
  await invoke("write_bytes_file", { path, bytes });
}

export async function copyImageToAssets(
  notesRoot: string,
  notePath: string,
  sourcePath: string,
): Promise<string> {
  return invoke<string>("copy_image_to_assets", {
    notesRoot,
    notePath,
    sourcePath,
  });
}

export async function saveClipboardImage(
  notesRoot: string,
  notePath: string,
): Promise<string | null> {
  return invoke<string | null>("save_clipboard_image", {
    notesRoot,
    notePath,
  });
}

export async function revealInExplorer(path: string): Promise<void> {
  await invoke("reveal_in_explorer", { path });
}

export async function joinPath(...parts: string[]): Promise<string> {
  return invoke<string>("join_path", { parts });
}

export async function ensureSpecialFolders(root: string): Promise<void> {
  await createDirectory(await joinPath(root, ".trash"));
  await createDirectory(await joinPath(root, ".archive"));
  await createDirectory(await joinPath(root, ".assets"));
}

export function relativePath(root: string, fullPath: string): string {
  const normalizedRoot = root.replace(/\\/g, "/").replace(/\/$/, "");
  const normalizedFull = fullPath.replace(/\\/g, "/");
  if (normalizedFull.startsWith(normalizedRoot + "/")) {
    return normalizedFull.slice(normalizedRoot.length + 1);
  }
  return normalizedFull;
}

export async function buildTree(
  root: string,
  dirPath: string,
  view: "notes" | "archive" | "trash" = "notes",
): Promise<TreeNode[]> {
  if (!(await pathExists(dirPath))) return [];

  const entries = await listDir(dirPath);
  const nodes: TreeNode[] = [];

  for (const entry of entries.sort((a: FileEntry, b: FileEntry) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  })) {
    if (view === "notes" && entry.isDir && HIDDEN_FOLDERS.has(entry.name)) {
      continue;
    }

    const rel = relativePath(root, entry.path);

    if (entry.isDir) {
      const children = await buildTree(root, entry.path, view);
      nodes.push({
        id: entry.path,
        name: entry.name,
        path: entry.path,
        relativePath: rel,
        kind: "folder",
        modified: entry.modified ?? undefined,
        children,
      });
    } else if (entry.name.toLowerCase().endsWith(".mdx")) {
      nodes.push({
        id: entry.path,
        name: entry.name.replace(/\.mdx$/i, ""),
        path: entry.path,
        relativePath: rel,
        kind: "note",
        modified: entry.modified ?? undefined,
      });
    }
  }

  return nodes;
}

export async function collectAllNotes(
  root: string,
  nodes: TreeNode[],
): Promise<TreeNode[]> {
  const notes: TreeNode[] = [];
  for (const node of nodes) {
    if (node.kind === "note") {
      notes.push(node);
    } else if (node.children) {
      notes.push(...(await collectAllNotes(root, node.children)));
    }
  }
  return notes;
}

export async function importPath(
  sourcePath: string,
  destDir: string,
  isDir: boolean,
): Promise<{ files: number; folders: number }> {
  return invoke("import_path", { sourcePath, destDir, isDir });
}
