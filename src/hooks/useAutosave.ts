import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";

interface UseAutosaveOptions {
  isDirty: boolean;
  onSave: () => Promise<void>;
  idleMs?: number;
}

export function useAutosave({
  isDirty,
  onSave,
}: UseAutosaveOptions) {
  const savingRef = useRef(false);

  const save = useCallback(async () => {
    if (!isDirty || savingRef.current) return;
    savingRef.current = true;
    try {
      await onSave();
    } catch (err) {
      toast.error("Failed to save note", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      savingRef.current = false;
    }
  }, [isDirty, onSave]);


  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [save]);

  return { save };
}
