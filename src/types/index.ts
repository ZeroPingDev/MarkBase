export interface NoteMeta {
  id: string;
  created: string;
  updated: string;
  archived: boolean;
  trashed: boolean;
}

export interface Note {
  path: string;
  relativePath: string;
  name: string;
  title: string;
  meta: NoteMeta;
  content: string;
  raw: string;
}

export interface TreeNode {
  id: string;
  name: string;
  path: string;
  relativePath: string;
  kind: "folder" | "note";
  modified?: string;
  children?: TreeNode[];
}

export type SidebarView = "notes" | "archive" | "trash";

export type EditorMode = "preview" | "rich" | "markdown";

export type SaveStatus = "saved" | "saving" | "unsaved";

export interface SearchResult {
  path: string;
  relativePath: string;
  title: string;
  snippet: string;
  score: number;
}

export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  modified: string | null;
}
