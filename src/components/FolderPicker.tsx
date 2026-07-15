import { FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

interface FolderPickerProps {
  onChoose: () => void;
  error?: string | null;
}

export function FolderPicker({ onChoose, error }: FolderPickerProps) {
  return (
    <div className="flex h-screen flex-col items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight">MarkBase</h1>
        <p className="mb-8 text-sm text-muted-foreground">
          A local-first markdown notes app. Choose a folder on your computer to
          store your notes.
        </p>
        <Button onClick={onChoose} size="lg" className="gap-2">
          <FolderOpen className="h-4 w-4" />
          Choose notes folder
        </Button>
        {error && (
          <p className="mt-4 text-sm text-destructive">{error}</p>
        )}
      </div>
    </div>
  );
}
