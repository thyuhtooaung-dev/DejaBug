"use client";

import { ArrowUpRight, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { fetchBugs } from "@/lib/api";
import { FRAMEWORKS, type Framework, type PublicBug } from "@/lib/types";
import { cn } from "@/lib/utils";

export function BugsListClient() {
  const [bugs, setBugs] = useState<PublicBug[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [framework, setFramework] = useState<Framework | "all">("all");
  const [filterText, setFilterText] = useState("");

  useEffect(() => {
    let active = true;
    fetchBugs()
      .then((data) => {
        if (active) setBugs(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load bugs.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return bugs.filter((bug) => {
      if (framework !== "all" && bug.framework !== framework) return false;
      if (!q) return true;
      return (
        bug.title.toLowerCase().includes(q) ||
        bug.rootCause.toLowerCase().includes(q) ||
        bug.errorLog.toLowerCase().includes(q) ||
        bug.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [bugs, framework, filterText]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Knowledge Base
          </h1>
          <p className="text-sm text-muted-foreground">
            {bugs.length} saved bug fix{bugs.length === 1 ? "" : "es"} indexed
            in PostgreSQL + pgvector
          </p>
        </div>
        <Link href="/bugs/new">
          <Button size="sm">
            <Plus className="mr-1.5 h-4 w-4" />
            Log Bug
          </Button>
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter title, tags, or error..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFramework("all")}
            className={cn(
              "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
              framework === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            all
          </button>
          {FRAMEWORKS.map((fw) => (
            <button
              key={fw}
              type="button"
              onClick={() => setFramework(fw)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                framework === fw
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {fw}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-border bg-muted/40"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No matching bug entries yet.
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((bug) => (
            <Link
              key={bug.id}
              href={`/bugs/${bug.id}`}
              className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                      BUG-{bug.id}
                    </span>
                    <span className="rounded bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                      {bug.framework}
                    </span>
                    {bug.project ? (
                      <span className="text-xs text-muted-foreground">
                        {bug.project}
                      </span>
                    ) : null}
                  </div>
                  <h2 className="font-semibold text-foreground">{bug.title}</h2>
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {bug.rootCause}
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {bug.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
