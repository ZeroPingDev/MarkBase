import { useCallback, useEffect, useState } from "react";
import { FileText } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useNotes } from "@/hooks/useNotes";
import { highlightMatch } from "@/lib/markdown";
import type { SearchResult } from "@/types";

interface SearchPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectNote: (path: string) => void;
}

export function SearchPalette({ open, onOpenChange, onSelectNote }: SearchPaletteProps) {
  const { searchNotes } = useNotes();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      void searchNotes(query).then(setResults);
    }, 150);
    return () => clearTimeout(timer);
  }, [query, open, searchNotes]);

  const handleSelect = useCallback(
    (path: string) => {
      onSelectNote(path);
      onOpenChange(false);
    },
    [onSelectNote, onOpenChange],
  );

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search notes..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {results.length > 0 && (
          <CommandGroup heading="Notes">
            {results.map((result) => (
              <CommandItem
                key={result.path}
                value={result.path}
                onSelect={() => handleSelect(result.path)}
              >
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{result.title}</div>
                  <div
                    className="truncate text-xs text-muted-foreground [&_mark]:rounded [&_mark]:bg-primary/20 [&_mark]:px-0.5"
                    dangerouslySetInnerHTML={{
                      __html: highlightMatch(result.snippet, query),
                    }}
                  />
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
