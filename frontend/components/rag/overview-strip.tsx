"use client";

import { ArrowUpRight, Clock } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatBugId, formatShortDate } from "@/lib/format";
import type { PublicBug, RagHistoryEntry } from "@/lib/types";

interface OverviewStripProps {
  bugs: PublicBug[];
  loading: boolean;
  offline: boolean;
  history: RagHistoryEntry[];
  onSelectHistory: (entry: RagHistoryEntry) => void;
}

const HEATMAP_WEEKS = 12;

export function OverviewStrip({
  bugs,
  loading,
  offline,
  history,
  onSelectHistory,
}: OverviewStripProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const stats = useMemo(() => {
    const countsByFramework = new Map<string, number>();
    const countsByDay = new Map<string, number>();
    const tagSet = new Set<string>();
    const weekAgo = nowMs !== null ? nowMs - 7 * 86_400_000 : null;
    let lastWeek = 0;

    for (const bug of bugs) {
      countsByFramework.set(
        bug.framework,
        (countsByFramework.get(bug.framework) ?? 0) + 1,
      );
      const dayKey = bug.createdAt.slice(0, 10);
      countsByDay.set(dayKey, (countsByDay.get(dayKey) ?? 0) + 1);
      for (const t of bug.tags) tagSet.add(t);
      if (weekAgo !== null && new Date(bug.createdAt).getTime() >= weekAgo) {
        lastWeek += 1;
      }
    }

    const sortedFrameworks = [...countsByFramework.entries()].sort(
      (a, b) => b[1] - a[1],
    );

    const cells: { date: string; count: number }[] = [];
    if (nowMs !== null) {
      const totalDays = HEATMAP_WEEKS * 7;
      for (let i = totalDays - 1; i >= 0; i -= 1) {
        const d = new Date(nowMs - i * 86_400_000);
        const key = d.toISOString().slice(0, 10);
        cells.push({ date: key, count: countsByDay.get(key) ?? 0 });
      }
    }

    return {
      total: bugs.length,
      topFramework: sortedFrameworks[0]?.[0] ?? "—",
      lastWeek,
      uniqueTags: tagSet.size,
      sortedFrameworks,
      maxFrameworkCount: sortedFrameworks[0]?.[1] ?? 1,
      cells,
    };
  }, [bugs, nowMs]);

  return (
    <div className="space-y-4">
      {/* KPI Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Saved Bugs", value: offline ? "—" : stats.total },
          { label: "Last 7 Days", value: offline ? "—" : stats.lastWeek },
          {
            label: "Top Stack",
            value: offline ? "—" : stats.topFramework,
            capitalize: true,
          },
          { label: "Unique Tags", value: offline ? "—" : stats.uniqueTags },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-[6px] border border-border bg-card px-4 py-3"
          >
            <p className="text-[11px] text-muted-foreground">{metric.label}</p>
            <p
              className={`mt-1 font-mono text-lg font-semibold tabular-nums text-foreground ${metric.capitalize ? "capitalize" : ""}`}
            >
              {loading ? "…" : metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Heatmap + Framework Breakdown */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="rounded-[6px] border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-medium text-foreground">
              Activity (Last {HEATMAP_WEEKS} weeks)
            </h2>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span>Less</span>
              <span className="h-2.5 w-2.5 rounded-[2px] bg-secondary" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-primary/35" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-primary/70" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-primary" />
              <span>More</span>
            </div>
          </div>

          <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
            {stats.cells.map((cell) => {
              const intensity =
                cell.count === 0
                  ? "bg-secondary"
                  : cell.count === 1
                    ? "bg-primary/40"
                    : cell.count === 2
                      ? "bg-primary/70"
                      : "bg-primary";
              return (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.count} bug${cell.count === 1 ? "" : "s"}`}
                  className={`h-3 w-3 rounded-[2px] transition-colors ${intensity}`}
                />
              );
            })}
          </div>
        </section>

        <section className="rounded-[6px] border border-border bg-card p-4">
          <h2 className="mb-3 text-xs font-medium text-foreground">
            Stack Distribution
          </h2>
          {offline ? (
            <p className="text-xs text-muted-foreground">
              Start Docker &amp; API to load metrics.
            </p>
          ) : stats.sortedFrameworks.length === 0 ? (
            <p className="text-xs text-muted-foreground">No bugs logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.sortedFrameworks.slice(0, 5).map(([fw, count]) => (
                <div key={fw} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="capitalize text-foreground">{fw}</span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      {count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{
                        width: `${(count / stats.maxFrameworkCount) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Fixes + Recent Queries */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-[6px] border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2 text-xs">
            <span className="font-medium text-muted-foreground">
              Recent Fixes
            </span>
            <Link
              href="/bugs"
              className="text-[11px] text-primary hover:underline"
            >
              View all
            </Link>
          </div>
          {bugs.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground">
              {offline
                ? "Database offline — run Docker and the API server."
                : "Log your first bug fix to populate your index."}
            </p>
          ) : (
            <div className="divide-y divide-border">
              {bugs.slice(0, 4).map((bug) => (
                <Link
                  key={bug.id}
                  href={`/bugs/${bug.id}`}
                  className="group flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/45"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        {formatBugId(bug.id)}
                      </span>
                      <span className="truncate text-xs font-medium text-foreground">
                        {bug.title}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {bug.framework} · {formatShortDate(bug.createdAt)}
                    </p>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-[6px] border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2 text-xs">
            <span className="font-medium text-muted-foreground">
              Recent Queries
            </span>
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          {history.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground">
              Queries you ask will appear here for quick replay.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {history.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectHistory(item)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary/45"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {item.query}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {item.citations.length} source
                      {item.citations.length === 1 ? "" : "s"} ·{" "}
                      {formatShortDate(item.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${item.grounded ? "bg-verified" : "bg-primary"}`}
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
