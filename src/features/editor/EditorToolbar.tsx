import {
  FolderOpen,
  ImagePlus,
  Save,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { EditorMode } from "@/types";

interface EditorToolbarProps {
  editorMode: EditorMode;
  isDirty: boolean;
  onToggleMode: () => void;
  onSave: () => void;
  onReveal: () => void;
  onInsertImage: () => void;
  onClose: () => void;
}

export function EditorToolbar({
  editorMode,
  isDirty,
  onToggleMode,
  onSave,
  onReveal,
  onInsertImage,
  onClose,
}: EditorToolbarProps) {
  return (
    <div className="flex items-center gap-1 border-b border-border px-4 py-2">
      <div className="flex bg-muted/50 p-1 rounded-md">
        <button
          onClick={editorMode === "source" ? onToggleMode : undefined}
          className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors ${
            editorMode === "rich"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Rich Text
        </button>
        <button
          onClick={editorMode === "rich" ? onToggleMode : undefined}
          className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors ${
            editorMode === "source"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Markdown
        </button>
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" onClick={onInsertImage}>
            <ImagePlus className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Insert image</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" onClick={onSave}>
            <Save className={`h-4 w-4 ${isDirty ? "text-primary" : ""}`} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Save (Ctrl+S)</TooltipContent>
      </Tooltip>

      <div className="flex-1" />

      {isDirty && (
        <span className="mr-2 text-xs text-muted-foreground">Unsaved changes</span>
      )}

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
