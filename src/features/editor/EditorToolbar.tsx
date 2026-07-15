import {
  Check,
  FolderOpen,
  ImagePlus,
  LoaderCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { EditorMode, SaveStatus } from "@/types";

interface EditorToolbarProps {
  editorMode: EditorMode;
  saveStatus: SaveStatus;
  onModeChange: (mode: EditorMode) => void;
  onSave: () => void;
  onReveal: () => void;
  onInsertImage: () => void;
  onClose: () => void;
}

export function EditorToolbar({
  editorMode,
  saveStatus,
  onModeChange,
  onSave,
  onReveal,
  onInsertImage,
  onClose,
}: EditorToolbarProps) {
  const saveLabel =
    saveStatus === "saving"
      ? "Saving..."
      : saveStatus === "unsaved"
        ? "Unsaved Changes"
        : "Saved";

  return (
    <div className="flex items-center gap-1 border-b border-border px-4 py-2">
      <div className="flex rounded-md bg-muted/50 p-1">
        {([
          ["preview", "Preview"],
          ["rich", "Rich Text"],
          ["markdown", "Markdown"],
        ] as const).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => onModeChange(mode)}
            className={cn(
              "rounded-sm px-3 py-1 text-xs font-medium transition-colors",
              editorMode === mode
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" onClick={onInsertImage}>
            <ImagePlus className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Insert image</TooltipContent>
      </Tooltip>

      <div className="flex-1" />

      <button
        type="button"
        onClick={saveStatus === "unsaved" ? onSave : undefined}
        disabled={saveStatus === "saving"}
        className={cn(
          "mr-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors",
          saveStatus === "unsaved"
            ? "text-foreground hover:bg-accent"
            : "cursor-default text-muted-foreground",
        )}
        title={saveStatus === "unsaved" ? "Save (Ctrl+S)" : saveLabel}
      >
        {saveStatus === "saving" ? (
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Check className="h-3.5 w-3.5" />
        )}
        {saveLabel}
      </button>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" onClick={onReveal}>
            <FolderOpen className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Reveal in file manager</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Close note</TooltipContent>
      </Tooltip>
    </div>
  );
}
