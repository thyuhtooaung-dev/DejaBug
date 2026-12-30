"use client";

import { ArrowUpRight, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OfflineState } from "@/components/shared/offline-state";
import { Button } from "@/components/ui/button";
import { fetchBugs } from "@/lib/api";
import { formatBugId, formatShortDate } from "@/lib/format";
import { revealStagger, slideInRows } from "@/lib/motion";
import { FRAMEWORKS, type Framework, type PublicBug } from "@/lib/types";
import { cn } from "@/lib/utils";

export function BugsListClient() {
  const [bugs, setBugs] = useState<PublicBug[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [framework, setFramework] = useState<Framework | "all">("all");
  const [filterText, setFilterText] = useState("");

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBugs();
      setBugs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bugs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    revealStagger(rootRef.current, "[data-reveal]");
    void load();
  }, [load]);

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

  useEffect(() => {
    if (!loading && filtered.length > 0) {
      slideInRows(tableRef.current, "[data-row]");
    }
  }, [loading, filtered.length]);

  return (
    <div ref={rootRef} className="space-y-6">
      <header
        data-reveal
        className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4"
      >
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
            Index
          </h1>
          <p className="text-sm text-muted-foreground">
            {bugs.length} saved bug fix{bugs.length === 1 ? "" : "es"}
          </p>
        </div>

        <Link href="/bugs/new">
          <Button size="sm" className="h-8 rounded-[4px] text-xs">
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Log Bug
          </Button>
        </Link>
      </header>

      <div
        data-reveal
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search bugs..."
            className="h-8 w-full rounded-[4px] border border-input bg-card pl-8 pr-3 text-xs placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setFramework("all")}
            className={cn(
              "rounded-[3px] px-2.5 py-1 text-xs transition-colors",
              framework === "all"
                ? "bg-primary font-medium text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            All
          </button>
          {FRAMEWORKS.map((fw) => (
            <button
              key={fw}
              type="button"
              onClick={() => setFramework(fw)}
              className={cn(
                "rounded-[3px] px-2.5 py-1 text-xs capitalize transition-colors",
                framework === fw
                  ? "bg-primary font-medium text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {fw}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div data-reveal>
          <OfflineState message={error} onRetry={() => void load()} />
        </div>
      ) : (
        <div
          data-reveal
          ref={tableRef}
          className="overflow-hidden rounded-[6px] border border-border bg-card"
        >
          <div className="hidden grid-cols-[84px_minmax(0,1fr)_96px_150px_96px_28px] items-center gap-3 border-b border-border bg-secondary/40 px-4 py-2 text-[11px] font-medium text-muted-foreground md:grid">
            <span>ID</span>
            <span>Title</span>
            <span>Stack</span>
            <span>Tags</span>
            <span>Date</span>
            <span />
          </div>

          {loading ? (
            <div className="divide-y divide-border">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse bg-secondary/20" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              No matching bugs found.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((bug) => (
                <Link
                  key={bug.id}
                  data-row
                  href={`/bugs/${bug.id}`}
                  className="group grid grid-cols-1 gap-2 px-4 py-3 transition-colors hover:bg-secondary/45 md:grid-cols-[84px_minmax(0,1fr)_96px_150px_96px_28px] md:items-center md:gap-3"
                >
                  <span className="font-mono text-xs font-semibold tabular-nums text-primary">
                    {formatBugId(bug.id)}
                  </span>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {bug.title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {bug.rootCause}
                    </p>
                  </div>

                  <span className="w-fit rounded-[3px] border border-border bg-background px-1.5 py-0.5 text-[11px] capitalize text-secondary-foreground">
                    {bug.framework}
                  </span>

                  <div className="flex flex-wrap gap-1 overflow-hidden">
                    {bug.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-[3px] bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                    {bug.tags.length > 2 ? (
                      <span className="text-[10px] text-muted-foreground">
                        +{bug.tags.length - 2}
                      </span>
                    ) : null}
                  </div>

                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {formatShortDate(bug.createdAt)}
                  </span>

                  <ArrowUpRight className="hidden h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary md:block" />
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
