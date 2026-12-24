"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  CornerDownLeft,
  Loader2,
  Square,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { streamRagAsk } from "@/lib/api";
import { popElement, revealStagger, slideInRows } from "@/lib/motion";
import { FRAMEWORKS, type Framework, type RagCitation } from "@/lib/types";
import { cn } from "@/lib/utils";

const QUICK_PROMPTS = [
  "ERR_MODULE_NOT_FOUND relative import typescript",
  "NestJS မှာ import လုပ်ရင် .js extension မထည့်မိလို့ error တက်တယ်",
];

type StreamStatus = "idle" | "streaming" | "done" | "error";

export function RagAskPanel() {
  const [query, setQuery] = useState("");
  const [framework, setFramework] = useState<Framework | "all">("all");
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [answer, setAnswer] = useState("");
  const [citations, setCitations] = useState<RagCitation[]>([]);
  const [grounded, setGrounded] = useState<boolean | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const citationsRef = useRef<HTMLDivElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    revealStagger(rootRef.current, "[data-reveal]");
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (citations.length > 0) {
      slideInRows(citationsRef.current, "[data-row]");
    }
  }, [citations]);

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

    try {
      await streamRagAsk({
        query: trimmed,
        framework: framework === "all" ? undefined : framework,
        signal: controller.signal,
        handlers: {
          onCitations: (items) => {
            setCitations(items);
            setGrounded(items.length > 0);
          },
          onToken: (delta) => {
            setAnswer((prev) => prev + delta);
          },
          onDone: (payload) => {
            setGrounded(payload.grounded);
            setLatencyMs(payload.latencyMs);
            setStatus("done");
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
      <header data-reveal className="space-y-1 border-b border-border pb-4">
        <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
          Ask your knowledge base
        </h1>
        <p className="text-sm text-muted-foreground">
          Paste an error log or ask a question in English or Burmese.
        </p>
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
          rows={5}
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
          className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_270px]"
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
                        <code className="block overflow-x-auto rounded-[4px] border border-border bg-background p-3 font-mono text-xs leading-relaxed">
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
                  {answer}
                </ReactMarkdown>
              ) : isStreaming ? (
                <p className="text-xs text-muted-foreground">
                  Waiting for response...
                </p>
              ) : null}
            </div>
          </section>

          <aside className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-3.5 py-2 text-xs">
              <span className="font-medium text-muted-foreground">Sources</span>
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
                    <Link
                      key={cite.id}
                      data-row
                      href={`/bugs/${cite.id}`}
                      className="group block p-3 transition-colors hover:bg-secondary/50"
                    >
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="font-semibold text-primary">
                          BUG-{String(cite.id).padStart(2, "0")}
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
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="capitalize">{cite.framework}</span>
                        <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
