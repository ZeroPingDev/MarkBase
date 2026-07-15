import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  buildTree,
  collectAllNotes,
  createDirectory,
  deleteItem,
  ensureSpecialFolders,
  importPath,
  isNotePath,
  joinPath,
  noteExtension,
  pathExists,
  readTextFile,
  relativePath,
  renameItem,
  stripNoteExtension,
  writeTextFile,
} from "@/lib/fs";
import {
  createDefaultMeta,
  extractTitle,
  parseFrontmatter,
  serializeFrontmatter,
  titleToFilename,
  touchMeta,
} from "@/lib/frontmatter";
import { getNotesRoot, setNotesRoot as persistNotesRoot } from "@/lib/settings";
import type { Note, SearchResult, SidebarView, TreeNode } from "@/types";
import { buildSnippet, stripMarkdownForSearch } from "@/lib/markdown";

interface NotesContextValue {
  notesRoot: string | null;
  tree: TreeNode[];
  sidebarView: SidebarView;
  setSidebarView: (view: SidebarView) => void;
  selectedPaths: Set<string>;
  setSelectedPaths: React.Dispatch<React.SetStateAction<Set<string>>>;
  activeNotePath: string | null;
  setActiveNotePath: (path: string | null) => void;
  loading: boolean;
  initError: string | null;
  chooseNotesRoot: () => Promise<void>;
  refreshTree: () => Promise<void>;
  createNote: (folderPath?: string) => Promise<string | null>;
  createFolder: (parentPath?: string) => Promise<void>;
  renameNode: (nodePath: string, newName: string, kind: "folder" | "note") => Promise<void>;
  deleteSelected: () => Promise<void>;
  moveToTrash: (paths: string[]) => Promise<void>;
  moveToArchive: (paths: string[]) => Promise<void>;
  restoreFromSpecial: (paths: string[]) => Promise<void>;
  emptyTrash: () => Promise<void>;
  importFiles: (paths: string[], isDir: boolean) => Promise<void>;
  searchNotes: (query: string) => Promise<SearchResult[]>;
  getNote: (path: string) => Promise<Note>;
  saveNote: (note: Note) => Promise<Note>;
  updateSearchCache: (path: string, title: string, content: string) => void;
}

const NotesContext = createContext<NotesContextValue | null>(null);

async function uniquePath(dir: string, filename: string): Promise<string> {
  let candidate = await joinPath(dir, filename);
  let n = 1;
  const extension = noteExtension(filename);
  const stem = stripNoteExtension(filename);
  while (await pathExists(candidate)) {
    candidate = await joinPath(dir, `${stem}-${n}${extension}`);
    n += 1;
  }
  return candidate;
}

async function uniqueFolderPath(parent: string, name: string): Promise<string> {
  let candidate = await joinPath(parent, name);
  let n = 1;
  while (await pathExists(candidate)) {
    candidate = await joinPath(parent, `${name}-${n}`);
    n += 1;
  }
  return candidate;
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notesRoot, setNotesRootState] = useState<string | null>(null);
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [sidebarView, setSidebarView] = useState<SidebarView>("notes");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [activeNotePath, setActiveNotePath] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const searchCache = useRef(
    new Map<string, { title: string; content: string; relativePath: string }>(),
  );

  const refreshTree = useCallback(async () => {
    if (!notesRoot) return;
    let target = notesRoot;
    if (sidebarView === "archive") target = await joinPath(notesRoot, ".archive");
    if (sidebarView === "trash") target = await joinPath(notesRoot, ".trash");
    
    const built = await buildTree(notesRoot, target, sidebarView);
    setTree(built);

    const searchTree =
      sidebarView === "notes"
        ? built
        : await buildTree(notesRoot, notesRoot, "notes");
    const allNotes = await collectAllNotes(notesRoot, searchTree);
    const currentPaths = new Set(allNotes.map((node) => node.path));
    for (const cachedPath of searchCache.current.keys()) {
      if (!currentPaths.has(cachedPath)) searchCache.current.delete(cachedPath);
    }
    await Promise.all(
      allNotes.map(async (node) => {
        if (searchCache.current.has(node.path)) return;
        try {
          const raw = await readTextFile(node.path);
          const { content } = parseFrontmatter(raw);
          searchCache.current.set(node.path, {
            title: extractTitle(content, node.name),
            content,
            relativePath: node.relativePath,
          });
        } catch {
          // Unreadable files are omitted from search.
        }
      }),
    );
  }, [notesRoot, sidebarView]);

  const initRoot = useCallback(async (root: string) => {
    await ensureSpecialFolders(root);
    setNotesRootState(root);
    await persistNotesRoot(root);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const stored = await getNotesRoot();
        if (stored && (await pathExists(stored))) {
          await initRoot(stored);
        }
      } catch (err) {
        setInitError(err instanceof Error ? err.message : "Failed to load settings");
      } finally {
        setLoading(false);
      }
    })();
  }, [initRoot]);

  useEffect(() => {
    if (notesRoot) {
      void refreshTree();
    }
  }, [notesRoot, sidebarView, refreshTree]);

  const chooseNotesRoot = useCallback(async () => {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const selected = await open({
      directory: true,
      multiple: false,
      title: "Choose notes folder",
    });
    if (typeof selected === "string") {
      setLoading(true);
      try {
        await initRoot(selected);
        setInitError(null);
      } catch (err) {
        toast.error("Failed to open notes folder", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        setLoading(false);
      }
    }
  }, [initRoot]);

  const createNote = useCallback(
    async (folderPath?: string): Promise<string | null> => {
      if (!notesRoot) return null;
      const dir = folderPath ?? notesRoot;
      const filePath = await uniquePath(dir, "Untitled.mdx");
      const meta = createDefaultMeta();
      const content = "# Untitled\n";
      await writeTextFile(filePath, serializeFrontmatter(meta, content));
      searchCache.current.set(filePath, {
        title: "Untitled",
        content,
        relativePath: relativePath(notesRoot, filePath),
      });
      await refreshTree();
      return filePath;
    },
    [notesRoot, refreshTree],
  );

  const createFolder = useCallback(
    async (parentPath?: string) => {
      if (!notesRoot) return;
      const parent = parentPath ?? notesRoot;
      const folderPath = await uniqueFolderPath(parent, "New Folder");
      await createDirectory(folderPath);
      await refreshTree();
    },
    [notesRoot, refreshTree],
  );

  const renameNode = useCallback(
    async (nodePath: string, newName: string, kind: "folder" | "note") => {
      if (!notesRoot) return;
      const parent = nodePath.replace(/[/\\][^/\\]+$/, "");
      const extension = noteExtension(nodePath);
      const safeName =
        kind === "note"
          ? titleToFilename(newName, extension)
          : newName.replace(/[<>:"/\\|?*]/g, "");
      const target = await joinPath(parent, safeName);
      if (await pathExists(target)) {
        toast.error("A file or folder with that name already exists");
        return;
      }
      await renameItem(nodePath, target);
      if (activeNotePath === nodePath) {
        setActiveNotePath(target);
      }
      searchCache.current.delete(nodePath);
      await refreshTree();
    },
    [notesRoot, activeNotePath, refreshTree],
  );

  const moveToSpecial = useCallback(
    async (paths: string[], special: ".trash" | ".archive") => {
      if (!notesRoot) return;
      const destRoot = await joinPath(notesRoot, special);
      for (const src of paths) {
        const name = src.split(/[/\\]/).pop() ?? "note.mdx";
        let dest = await joinPath(destRoot, name);
        let n = 1;
        while (await pathExists(dest)) {
          const stem = isNotePath(name) ? stripNoteExtension(name) : name;
          const ext = isNotePath(name) ? noteExtension(name) : "";
          dest = await joinPath(destRoot, `${stem}-${n}${ext}`);
          n += 1;
        }
        try {
          if (isNotePath(name)) {
            const raw = await readTextFile(src);
            const { meta, content } = parseFrontmatter(raw);
            const updated = {
              ...meta,
              trashed: special === ".trash",
              archived: special === ".archive",
              updated: new Date().toISOString(),
            };
            await writeTextFile(dest, serializeFrontmatter(updated, content));
            await deleteItem(src, false);
          } else {
            await renameItem(src, dest);
          }
          searchCache.current.delete(src);
          if (activeNotePath === src) setActiveNotePath(null);
        } catch (err) {
          toast.error(`Failed to move ${name}`, {
            description: err instanceof Error ? err.message : "Unknown error",
          });
        }
      }
      setSelectedPaths(new Set());
      await refreshTree();
    },
    [notesRoot, activeNotePath, refreshTree],
  );

  const moveToTrash = useCallback(
    (paths: string[]) => moveToSpecial(paths, ".trash"),
    [moveToSpecial],
  );

  const moveToArchive = useCallback(
    (paths: string[]) => moveToSpecial(paths, ".archive"),
    [moveToSpecial],
  );

  const restoreFromSpecial = useCallback(
    async (paths: string[]) => {
      if (!notesRoot) return;
      for (const src of paths) {
        const name = src.split(/[/\\]/).pop() ?? "note.mdx";
        let dest = await joinPath(notesRoot, name);
        let n = 1;
        while (await pathExists(dest)) {
          const stem = isNotePath(name) ? stripNoteExtension(name) : name;
          const extension = isNotePath(name) ? noteExtension(name) : "";
          dest = await joinPath(notesRoot, `${stem}-${n}${extension}`);
          n += 1;
        }
        try {
          if (isNotePath(name)) {
            const raw = await readTextFile(src);
            const { meta, content } = parseFrontmatter(raw);
            const updated = {
              ...meta,
              trashed: false,
              archived: false,
              updated: new Date().toISOString(),
            };
            await writeTextFile(dest, serializeFrontmatter(updated, content));
            await deleteItem(src, false);
          } else {
            await renameItem(src, dest);
          }
          if (activeNotePath === src) setActiveNotePath(dest);
        } catch (err) {
          toast.error("Failed to restore note", {
            description: err instanceof Error ? err.message : "Unknown error",
          });
        }
      }
      setSelectedPaths(new Set());
      await refreshTree();
    },
    [notesRoot, activeNotePath, refreshTree],
  );

  const deleteSelected = useCallback(async () => {
    if (!notesRoot || selectedPaths.size === 0) return;

    if (sidebarView === "trash") {
      for (const p of selectedPaths) {
        await deleteItem(p, true);
        searchCache.current.delete(p);
        if (activeNotePath === p) setActiveNotePath(null);
      }
    } else if (sidebarView === "notes") {
      await moveToTrash([...selectedPaths]);
      return;
    } else {
      for (const p of selectedPaths) {
        await deleteItem(p, true);
        searchCache.current.delete(p);
        if (activeNotePath === p) setActiveNotePath(null);
      }
    }
    setSelectedPaths(new Set());
    await refreshTree();
  }, [notesRoot, selectedPaths, sidebarView, activeNotePath, moveToTrash, refreshTree]);

  const emptyTrash = useCallback(async () => {
    if (!notesRoot) return;
    const trashPath = await joinPath(notesRoot, ".trash");
    if (await pathExists(trashPath)) {
      await deleteItem(trashPath, true);
      await createDirectory(trashPath);
    }
    setActiveNotePath(null);
    setSelectedPaths(new Set());
    await refreshTree();
    toast.success("Trash emptied");
  }, [notesRoot, refreshTree]);

  const importFiles = useCallback(
    async (paths: string[], isDir: boolean) => {
      if (!notesRoot) return;
      let totalFiles = 0;
      let totalFolders = 0;
      for (const p of paths) {
        const result = await importPath(p, notesRoot, isDir);
        totalFiles += result.files;
        totalFolders += result.folders;
      }
      await refreshTree();
      toast.success(`Imported ${totalFiles} note(s) and ${totalFolders} folder(s)`);
    },
    [notesRoot, refreshTree],
  );

  const getNote = useCallback(
    async (path: string): Promise<Note> => {
      const raw = await readTextFile(path);
      const { meta, content } = parseFrontmatter(raw);
      const filename = path.split(/[/\\]/).pop() ?? "note.mdx";
      const title = extractTitle(content, filename);
      const rel = notesRoot ? relativePath(notesRoot, path) : path;
      searchCache.current.set(path, { title, content, relativePath: rel });
      return { path, relativePath: rel, name: filename, title, meta, content, raw };
    },
    [notesRoot],
  );

  const saveNote = useCallback(
    async (note: Note): Promise<Note> => {
      const updatedMeta = touchMeta(note.meta);
      const raw = serializeFrontmatter(updatedMeta, note.content);
      await writeTextFile(note.path, raw);
      searchCache.current.set(note.path, {
        title: note.title,
        content: note.content,
        relativePath: note.relativePath,
      });
      return { ...note, meta: updatedMeta, raw };
    },
    [],
  );

  const updateSearchCache = useCallback(
    (path: string, title: string, content: string) => {
      const entry = searchCache.current.get(path);
      if (entry) {
        searchCache.current.set(path, { ...entry, title, content });
      }
    },
    [],
  );

  const searchNotes = useCallback(async (query: string): Promise<SearchResult[]> => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const results: SearchResult[] = [];
    for (const [path, entry] of searchCache.current) {
      const titleMatch = entry.title.toLowerCase().includes(q);
      const plain = stripMarkdownForSearch(entry.content);
      const contentMatch = plain.toLowerCase().includes(q);
      if (!titleMatch && !contentMatch) continue;

      let score = 0;
      if (entry.title.toLowerCase().includes(q)) score += 10;
      if (contentMatch) score += 5;

      results.push({
        path,
        relativePath: entry.relativePath,
        title: entry.title,
        snippet: buildSnippet(plain, query),
        score,
      });
    }
    return results.sort((a, b) => b.score - a.score);
  }, []);

  const value = useMemo(
    () => ({
      notesRoot,
      tree,
      sidebarView,
      setSidebarView,
      selectedPaths,
      setSelectedPaths,
      activeNotePath,
      setActiveNotePath,
      loading,
      initError,
      chooseNotesRoot,
      refreshTree,
      createNote,
      createFolder,
      renameNode,
      deleteSelected,
      moveToTrash,
      moveToArchive,
      restoreFromSpecial,
      emptyTrash,
      importFiles,
      searchNotes,
      getNote,
      saveNote,
      updateSearchCache,
    }),
    [
      notesRoot,
      tree,
      sidebarView,
      selectedPaths,
      activeNotePath,
      loading,
      initError,
      chooseNotesRoot,
      refreshTree,
      createNote,
      createFolder,
      renameNode,
      deleteSelected,
      moveToTrash,
      moveToArchive,
      restoreFromSpecial,
      emptyTrash,
      importFiles,
      searchNotes,
      getNote,
      saveNote,
      updateSearchCache,
    ],
  );

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useNotes(): NotesContextValue {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error("useNotes must be used within NotesProvider");
  return ctx;
}
