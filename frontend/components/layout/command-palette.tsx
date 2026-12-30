"use client";

import { Command } from "cmdk";
import { BookOpen, Database, Plus, Search, SearchCode, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchBugs } from "@/lib/api";
import { formatBugId } from "@/lib/format";
import type { PublicBug } from "@/lib/types";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const [bugs, setBugs] = useState<PublicBug[]>([]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      } else if (event.key === "Escape" && open) {
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchBugs()
      .then((data) => {
        if (active) setBugs(data);
      })
      .catch(() => {
        if (active) setBugs([]);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  function navigate(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]"
    >
      <button
        type="button"
        aria-label="Close command palette"
        onClick={() => onOpenChange(false)}
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
      />
      <Command className="relative z-10 w-full max-w-lg overflow-hidden rounded-[8px] border border-border bg-popover shadow-2xl">
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Command.Input
            autoFocus
            placeholder="Search bugs or jump to a page..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close command palette"
            className="rounded-[3px] p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <Command.List className="max-h-[340px] overflow-y-auto p-1.5">
          <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
            No matching results.
          </Command.Empty>

          <Command.Group
            heading="Navigate"
            className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
          >
            <Command.Item
              onSelect={() => navigate("/")}
              className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-xs text-foreground aria-selected:bg-accent"
            >
              <SearchCode className="h-3.5 w-3.5 text-primary" />
              <span>Ask Knowledge Base</span>
            </Command.Item>
            <Command.Item
              onSelect={() => navigate("/bugs")}
              className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-xs text-foreground aria-selected:bg-accent"
            >
              <Database className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Browse Index</span>
            </Command.Item>
            <Command.Item
              onSelect={() => navigate("/bugs/new")}
              className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-xs text-foreground aria-selected:bg-accent"
            >
              <Plus className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Log a New Bug</span>
            </Command.Item>
            <Command.Item
              onSelect={() => navigate("/relearn")}
              className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-xs text-foreground aria-selected:bg-accent"
            >
              <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Start Relearn Session</span>
            </Command.Item>
          </Command.Group>

          {bugs.length > 0 ? (
            <Command.Group
              heading="Saved Bugs"
              className="mt-1 border-t border-border pt-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              {bugs.slice(0, 12).map((bug) => (
                <Command.Item
                  key={bug.id}
                  value={`${formatBugId(bug.id)} ${bug.title} ${bug.framework} ${bug.tags.join(" ")}`}
                  onSelect={() => navigate(`/bugs/${bug.id}`)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-[4px] px-2.5 py-2 text-xs text-foreground aria-selected:bg-accent"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-primary">
                      {formatBugId(bug.id)}
                    </span>
                    <span className="truncate">{bug.title}</span>
                  </div>
                  <span className="shrink-0 text-[10px] capitalize text-muted-foreground">
                    {bug.framework}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          ) : null}
        </Command.List>
      </Command>
    </div>
  );
}
