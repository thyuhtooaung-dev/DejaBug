"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  CornerDownLeft,
  Eye,
  Loader2,
  Square,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "@/components/shared/code-block";
import { Button } from "@/components/ui/button";
import { fetchBug, fetchBugs, streamRagAsk } from "@/lib/api";
import { formatBugId } from "@/lib/format";
import { popElement, revealStagger, slideInRows } from "@/lib/motion";
import {
  clearRagHistory,
  loadRagHistory,
  saveRagHistoryEntry,
} from "@/lib/storage";
import {
  FRAMEWORKS,
  type Framework,
  type PublicBug,
  type RagCitation,
  type RagHistoryEntry,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { OverviewStrip } from "./overview-strip";

const QUICK_PROMPTS = [
  "ERR_MODULE_NOT_FOUND relative import typescript",
  "NestJS မှာ import လုပ်ရင် .js extension မထည့်မိလို့ error တက်တယ်",
];

type StreamStatus = "idle" | "streaming" | "done" | "error";

function linkifyBugCitations(markdown: string): string {
  return markdown.replace(/\[BUG-(\d+)\]/g, "[BUG-$1](/bugs/$1)");
}

export function RagAskPanel() {
  const [query, setQuery] = useState("");
  const [framework, setFramework] = useState<Framework | "all">("all");
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [answer, setAnswer] = useState("");
  const [citations, setCitations] = useState<RagCitation[]>([]);
  const [grounded, setGrounded] = useState<boolean | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [bugs, setBugs] = useState<PublicBug[]>([]);
  const [bugsLoading, setBugsLoading] = useState(true);
  const [bugsOffline, setBugsOffline] = useState(false);
  const [history, setHistory] = useState<RagHistoryEntry[]>([]);

  const [previewBug, setPreviewBug] = useState<PublicBug | null>(null);
  const [previewScore, setPreviewScore] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const citationsRef = useRef<HTMLDivElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    revealStagger(rootRef.current, "[data-reveal]");
    setHistory(loadRagHistory());

    let active = true;
    fetchBugs()
      .then((data) => {
        if (active) {
          setBugs(data);
          setBugsOffline(false);
        }
      })
      .catch(() => {
        if (active) setBugsOffline(true);
      })
      .finally(() => {
        if (active) setBugsLoading(false);
      });

    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (citations.length > 0) {
      slideInRows(citationsRef.current, "[data-row]");
    }
  }, [citations]);

  async function openEvidencePreview(cite: RagCitation) {
    setPreviewScore(cite.score);
    setPreviewLoading(true);
    try {
      const full = await fetchBug(cite.id);
      setPreviewBug(full);
    } catch {
      setPreviewBug(null);
    } finally {
      setPreviewLoading(false);
    }
  }

  function restoreHistoryEntry(entry: RagHistoryEntry) {
    abortRef.current?.abort();
    setQuery(entry.query);
    setFramework(entry.framework);
    setAnswer(entry.answer);
    setCitations(entry.citations);
    setGrounded(entry.grounded);
    setLatencyMs(entry.latencyMs);
    setError(null);
    setStatus("done");
    requestAnimationFrame(() => popElement(outputRef.current));
  }

  function handleClearHistory() {
    clearRagHistory();
    setHistory([]);
  }

  async function runQuery(textToAsk: string) {
    const trimmed = textToAsk.trim();
    if (trimmed.length < 2) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("streaming");
    setAnswer("");
    setCitations([]);
    setGrounded(null);
    setLatencyMs(null);
    setError(null);

    requestAnimationFrame(() => popElement(outputRef.current));

    let accumulatedAnswer = "";
    let latestCitations: RagCitation[] = [];

    try {
      await streamRagAsk({
        query: trimmed,
        framework: framework === "all" ? undefined : framework,
        signal: controller.signal,
        handlers: {
          onCitations: (items) => {
            latestCitations = items;
            setCitations(items);
            setGrounded(items.length > 0);
          },
          onToken: (delta) => {
            accumulatedAnswer += delta;
            setAnswer(accumulatedAnswer);
          },
          onDone: (payload) => {
            setGrounded(payload.grounded);
            setLatencyMs(payload.latencyMs);
            setStatus("done");
            const nextHistory = saveRagHistoryEntry({
              id: `${Date.now()}`,
              query: trimmed,
              framework,
              answer: accumulatedAnswer,
              citations: latestCitations,
              grounded: payload.grounded,
              latencyMs: payload.latencyMs,
              createdAt: new Date().toISOString(),
            });
            setHistory(nextHistory);
          },
          onError: (message) => {
            setError(message);
            setStatus("error");
          },
        },
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStatus("done");
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the assistant service.",
      );
      setStatus("error");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("done");
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    void runQuery(query);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void runQuery(query);
    }
  }

  const isStreaming = status === "streaming";
  const showOutput =
    status !== "idle" || answer.length > 0 || citations.length > 0 || error;

  return (
    <div ref={rootRef} className="space-y-6">
      <header
        data-reveal
        className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4"
      >
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
            Ask your knowledge base
          </h1>
          <p className="text-sm text-muted-foreground">
            Paste an error log or ask a question in English or Burmese.
          </p>
        </div>

        {showOutput ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              abortRef.current?.abort();
              setStatus("idle");
              setAnswer("");
              setCitations([]);
              setGrounded(null);
              setError(null);
            }}
            className="h-7 rounded-[4px] text-xs"
          >
            Overview
          </Button>
        ) : null}
      </header>

      <form
        data-reveal
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-[6px] border border-border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/40 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setFramework("all")}
              className={cn(
                "rounded-[3px] px-2.5 py-0.5 text-xs transition-colors",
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
                  "rounded-[3px] px-2.5 py-0.5 text-xs capitalize transition-colors",
                  framework === fw
                    ? "bg-primary font-medium text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {fw}
              </button>
            ))}
          </div>

          <span className="hidden text-[11px] text-muted-foreground sm:inline">
            Ctrl + Enter
          </span>
        </div>

        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={4}
          placeholder="Paste a stack trace or describe the issue..."
          className="w-full resize-y bg-transparent px-4 py-3 font-mono text-[13px] leading-relaxed text-foreground placeholder:font-sans placeholder:text-muted-foreground focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-secondary/20 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  setQuery(sample);
                  void runQuery(sample);
                }}
                className="max-w-[240px] truncate rounded-[3px] border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-40"
              >
                {sample}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {isStreaming ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleStop}
                className="h-7 rounded-[4px] text-xs"
              >
                <Square className="mr-1.5 h-3 w-3 fill-current" />
                Stop
              </Button>
            ) : null}
            <Button
              type="submit"
              size="sm"
              disabled={isStreaming || query.trim().length < 2}
              className="h-7 rounded-[4px] text-xs"
            >
              {isStreaming ? (
                <>
                  <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                  Searching
                </>
              ) : (
                <>
                  Search
                  <CornerDownLeft className="ml-1.5 h-3 w-3" />
                </>
              )}
            </Button>
          </div>
        </div>
      </form>

      {showOutput ? (
        <div
          ref={outputRef}
          className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]"
        >
          <section className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    status === "streaming"
                      ? "animate-pulse bg-primary"
                      : status === "error"
                        ? "bg-destructive"
                        : grounded === true
                          ? "bg-verified"
                          : "bg-primary",
                  )}
                />
                <span className="font-medium text-foreground">
                  {status === "streaming"
                    ? grounded === null
                      ? "Searching saved fixes..."
                      : "Writing answer..."
                    : status === "error"
                      ? "Request failed"
                      : grounded === true
                        ? "Answer"
                        : "No matching bug found"}
                </span>
              </div>
              {latencyMs !== null ? (
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {(latencyMs / 1000).toFixed(2)}s
                </span>
              ) : null}
            </div>

            <div className="min-h-[140px] p-4 text-sm leading-relaxed">
              {error ? (
                <div className="flex items-start gap-2.5 rounded-[4px] border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : answer ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children }) => (
                      <h1 className="mb-2 text-base font-semibold">
                        {children}
                      </h1>
                    ),
                    h2: ({ children }) => (
                      <h2 className="mb-2 mt-4 text-sm font-semibold">
                        {children}
                      </h2>
                    ),
                    p: ({ children }) => (
                      <p className="mb-3 leading-relaxed text-foreground/95 last:mb-0">
                        {children}
                      </p>
                    ),
                    a: ({ href, children }) => {
                      const isBugLink = href?.startsWith("/bugs/");
                      if (isBugLink && href) {
                        return (
                          <Link
                            href={href}
                            className="inline-flex items-center rounded-[3px] border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary transition-colors hover:bg-primary/20"
                          >
                            {children}
                          </Link>
                        );
                      }
                      return (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline"
                        >
                          {children}
                        </a>
                      );
                    },
                    ul: ({ children }) => (
                      <ul className="mb-3 list-disc space-y-1 pl-5">
                        {children}
                      </ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="mb-3 list-decimal space-y-1 pl-5">
                        {children}
                      </ol>
                    ),
                    code: ({ className, children }) =>
                      className ? (
                        <code className="block overflow-x-auto rounded-[4px] border border-border bg-[#0d1117] p-3 font-mono text-xs leading-relaxed">
                          {children}
                        </code>
                      ) : (
                        <code className="rounded-[3px] border border-border bg-background px-1 py-0.5 font-mono text-[12px] text-primary">
                          {children}
                        </code>
                      ),
                    pre: ({ children }) => (
                      <pre className="my-2.5">{children}</pre>
                    ),
                  }}
                >
                  {linkifyBugCitations(answer)}
                </ReactMarkdown>
              ) : isStreaming ? (
                <p className="text-xs text-muted-foreground">
                  Waiting for response...
                </p>
              ) : null}
            </div>
          </section>

          <aside className="space-y-4">
            <div className="overflow-hidden rounded-[6px] border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-3.5 py-2 text-xs">
                <span className="font-medium text-muted-foreground">
                  Sources
                </span>
                <span className="font-mono text-[11px] tabular-nums text-foreground">
                  {citations.length}
                </span>
              </div>

              <div ref={citationsRef} className="divide-y divide-border">
                {citations.length === 0 ? (
                  <p className="p-3.5 text-xs leading-relaxed text-muted-foreground">
                    {status === "streaming" && grounded === null
                      ? "Looking for related records..."
                      : "No close matches found."}
                  </p>
                ) : (
                  citations.map((cite) => {
                    const pct = Math.max(
                      0,
                      Math.min(100, Math.round(cite.score * 100)),
                    );
                    return (
                      <div
                        key={cite.id}
                        data-row
                        className="p-3 transition-colors hover:bg-secondary/35"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="font-semibold text-primary">
                            {formatBugId(cite.id)}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {pct}%
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-medium text-foreground">
                          {cite.title}
                        </p>
                        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-border">
                          <div
                            className="h-full bg-primary transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px]">
                          <button
                            type="button"
                            onClick={() => openEvidencePreview(cite)}
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                          >
                            <Eye className="h-3 w-3" />
                            Preview
                          </button>
                          <Link
                            href={`/bugs/${cite.id}`}
                            className="inline-flex items-center gap-0.5 text-primary hover:underline"
                          >
                            Open
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {history.length > 0 ? (
              <div className="overflow-hidden rounded-[6px] border border-border bg-card">
                <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-3.5 py-2 text-xs">
                  <span className="font-medium text-muted-foreground">
                    History
                  </span>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear
                  </button>
                </div>
                <div className="max-h-52 divide-y divide-border overflow-y-auto">
                  {history.slice(0, 8).map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => restoreHistoryEntry(entry)}
                      className="block w-full px-3 py-2 text-left text-xs transition-colors hover:bg-secondary/45"
                    >
                      <p className="truncate text-foreground">{entry.query}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {entry.citations.length} source
                        {entry.citations.length === 1 ? "" : "s"}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      ) : (
        <div data-reveal>
          <OverviewStrip
            bugs={bugs}
            loading={bugsLoading}
            offline={bugsOffline}
            history={history}
            onSelectHistory={restoreHistoryEntry}
          />
        </div>
      )}

      {/* Evidence Preview Drawer */}
      {previewLoading || previewBug ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Evidence preview"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <button
            type="button"
            aria-label="Close evidence preview"
            onClick={() => {
              setPreviewBug(null);
              setPreviewLoading(false);
            }}
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-background shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2 text-xs">
                {previewBug ? (
                  <>
                    <span className="font-mono font-semibold text-primary">
                      {formatBugId(previewBug.id)}
                    </span>
                    {previewScore !== null ? (
                      <span className="rounded-[3px] bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {Math.round(previewScore * 100)}% match
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-muted-foreground">Loading...</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewBug(null);
                  setPreviewLoading(false);
                }}
                aria-label="Close preview"
                className="rounded-[4px] p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {previewLoading ? (
              <div className="flex flex-1 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : previewBug ? (
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {previewBug.title}
                  </h2>
                  <p className="mt-1 text-xs capitalize text-muted-foreground">
                    {previewBug.framework}
                    {previewBug.project ? ` · ${previewBug.project}` : ""}
                  </p>
                </div>

                <div className="rounded-[6px] border border-border bg-card p-3.5">
                  <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                    Root Cause
                  </p>
                  <p className="text-xs leading-relaxed text-foreground">
                    {previewBug.rootCause}
                  </p>
                </div>

                <div className="rounded-[6px] border border-primary/30 bg-primary/[0.04] p-3.5">
                  <p className="mb-1 text-[11px] font-medium text-primary">
                    Burmese Explanation
                  </p>
                  <p className="text-xs leading-relaxed text-foreground">
                    {previewBug.explanationMy}
                  </p>
                </div>

                <CodeBlock
                  label="Solution"
                  content={previewBug.solution}
                  framework={previewBug.framework}
                  maxHeightClass="max-h-64"
                />

                <Link
                  href={`/bugs/${previewBug.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  Open full record
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
