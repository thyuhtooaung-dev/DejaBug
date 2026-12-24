"use client";

import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { streamRagAsk } from "@/lib/api";
import { FRAMEWORKS, type Framework, type RagCitation } from "@/lib/types";
import { cn } from "@/lib/utils";

const EXAMPLE_QUERIES = [
  "ERR_MODULE_NOT_FOUND relative import typescript",
  "NestJS မှာ import လုပ်ရင် .js extension မထည့်မိလို့ error တက်တယ်",
  "how to bake chocolate chip cookies",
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

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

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
        err instanceof Error ? err.message : "Failed to connect to RAG stream.",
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
  const hasOutput =
    status !== "idle" || answer.length > 0 || citations.length > 0 || error;

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3 py-1 text-xs font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
          Local Hybrid RAG · SSE Streaming
        </div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Ask your past bug fixes
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Paste an error log or ask a question in English or Burmese. DejaBug
          retrieves matching fixes with{" "}
          <span className="font-mono text-xs text-foreground">pgvector</span> +
          keyword boost and streams a grounded answer with source citations.
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted-foreground">
            Filter:
          </span>
          <button
            type="button"
            onClick={() => setFramework("all")}
            className={cn(
              "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
              framework === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground",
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
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {fw}
            </button>
          ))}
        </div>

        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={4}
          placeholder="Paste a stack trace or ask in English / Burmese... (Ctrl+Enter to send)"
          className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 font-mono text-sm leading-relaxed text-foreground placeholder:font-sans placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {EXAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  setQuery(sample);
                  void runQuery(sample);
                }}
                className="max-w-[230px] truncate rounded-md border border-border/80 bg-muted/40 px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground disabled:opacity-50"
                title={sample}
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
              >
                <Square className="mr-1.5 h-3.5 w-3.5 fill-current" />
                Stop
              </Button>
            ) : null}
            <Button
              type="submit"
              size="sm"
              disabled={isStreaming || query.trim().length < 2}
            >
              {isStreaming ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Streaming
                </>
              ) : (
                <>
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  Ask RAG
                </>
              )}
            </Button>
          </div>
        </div>
      </form>

      {hasOutput ? (
        <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <div className="flex items-center gap-2">
              {status === "streaming" ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  {citations.length === 0 && grounded === null
                    ? "Searching pgvector..."
                    : "Generating grounded response..."}
                </span>
              ) : grounded === true ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Grounded ({citations.length} source
                  {citations.length === 1 ? "" : "s"})
                </span>
              ) : grounded === false ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  No matching past bug
                </span>
              ) : null}
            </div>

            {latencyMs !== null ? (
              <span className="font-mono text-xs text-muted-foreground">
                {(latencyMs / 1000).toFixed(2)}s
              </span>
            ) : null}
          </div>

          {citations.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Source Citations
              </p>
              <div className="flex flex-wrap gap-2">
                {citations.map((cite) => (
                  <Link
                    key={cite.id}
                    href={`/bugs/${cite.id}`}
                    className="group inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs transition-colors hover:border-primary/50 hover:bg-secondary/50"
                  >
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono font-semibold text-primary">
                      BUG-{cite.id}
                    </span>
                    <span className="max-w-[260px] truncate font-medium text-foreground">
                      {cite.title}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {Math.round(cite.score * 100)}%
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="min-h-[60px] space-y-3 text-sm leading-relaxed text-foreground">
            {answer ? (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ children }) => (
                    <h1 className="text-lg font-semibold">{children}</h1>
                  ),
                  h2: ({ children }) => (
                    <h2 className="text-base font-semibold">{children}</h2>
                  ),
                  h3: ({ children }) => (
                    <h3 className="text-sm font-semibold">{children}</h3>
                  ),
                  p: ({ children }) => (
                    <p className="leading-relaxed">{children}</p>
                  ),
                  ul: ({ children }) => (
                    <ul className="list-disc space-y-1 pl-5">{children}</ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="list-decimal space-y-1 pl-5">{children}</ol>
                  ),
                  code: ({ className, children }) => {
                    const isBlock = Boolean(className);
                    if (isBlock) {
                      return (
                        <code className="block overflow-x-auto rounded-lg border border-border bg-muted/60 p-3 font-mono text-xs leading-relaxed">
                          {children}
                        </code>
                      );
                    }
                    return (
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                        {children}
                      </code>
                    );
                  },
                  pre: ({ children }) => <pre className="my-2">{children}</pre>,
                }}
              >
                {answer}
              </ReactMarkdown>
            ) : isStreaming ? (
              <p className="animate-pulse text-xs text-muted-foreground">
                Waiting for first token from Ollama...
              </p>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
