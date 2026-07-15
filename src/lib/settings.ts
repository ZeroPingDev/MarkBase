import { load } from "@tauri-apps/plugin-store";

const STORE_FILE = "settings.json";
const NOTES_ROOT_KEY = "notesRoot";

let storePromise: ReturnType<typeof load> | null = null;

async function getStore() {
  if (!storePromise) {
    storePromise = load(STORE_FILE);
  }
  return storePromise;
}

export async function getNotesRoot(): Promise<string | null> {
  const store = await getStore();
  const value = await store.get<string>(NOTES_ROOT_KEY);
  return value ?? null;
}

export async function setNotesRoot(path: string): Promise<void> {
  const store = await getStore();
  await store.set(NOTES_ROOT_KEY, path);
  await store.save();
}

export function getEditorMode(noteId: string): "rich" | "source" {
  const stored = localStorage.getItem(`markbase-editor-mode-${noteId}`);
  return stored === "source" ? "source" : "rich";
}

export function setEditorMode(noteId: string, mode: "rich" | "source"): void {
  localStorage.setItem(`markbase-editor-mode-${noteId}`, mode);
}
