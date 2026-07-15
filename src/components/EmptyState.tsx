import { FileText } from "lucide-react";

export function EmptyEditor() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-background text-muted-foreground">
      <FileText className="mb-4 h-12 w-12 opacity-40" />
      <p className="text-sm">Select a note or create a new one</p>
      <p className="mt-1 text-xs opacity-70">
        Ctrl+K to search · Ctrl+S to save
      </p>
    </div>
  );
}
