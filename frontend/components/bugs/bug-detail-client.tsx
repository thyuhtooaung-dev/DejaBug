"use client";

import { ArrowLeft, Check, Copy, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteBug, fetchBug } from "@/lib/api";
import { revealStagger } from "@/lib/motion";
import type { PublicBug } from "@/lib/types";

function CodePane({ label, content }: { label: string; content: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      toast.error("Clipboard unavailable.");
    }
  }

  return (
    <section className="overflow-hidden rounded-[6px] border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-3.5 py-2 text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-verified" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground">
        {content}
      </pre>
    </section>
  );
}

export function BugDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [bug, setBug] = useState<PublicBug | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchBug(id)
      .then((data) => {
        if (active) setBug(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load bug.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (bug) {
      revealStagger(rootRef.current, "[data-reveal]");
    }
  }, [bug]);

  async function handleDelete() {
    if (!bug) return;
    setDeleting(true);
    try {
      await deleteBug(bug.id);
      toast.success(`Deleted BUG-${String(bug.id).padStart(2, "0")}`);
      router.push("/bugs");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete bug.");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-44 animate-pulse rounded bg-secondary/40" />
        <div className="h-64 animate-pulse rounded-[6px] border border-border bg-secondary/20" />
      </div>
    );
  }

  if (error || !bug) {
    return (
      <div className="space-y-4">
        <Link
          href="/bugs"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Index
        </Link>
        <div className="rounded-[6px] border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive">
          {error ?? "Record not found."}
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-5">
      <div
        data-reveal
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <Link
          href="/bugs"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Index
        </Link>

        <Button
          variant="destructive"
          size="sm"
          disabled={deleting}
          onClick={handleDelete}
          className="h-7 rounded-[4px] text-xs"
        >
          <Trash2 className="mr-1.5 h-3 w-3" />
          {deleting ? "Deleting..." : "Delete"}
        </Button>
      </div>

      <header data-reveal className="space-y-3 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-semibold text-primary">
            BUG-{String(bug.id).padStart(2, "0")}
          </span>
          <span className="text-border">/</span>
          <span className="rounded-[3px] border border-border bg-card px-1.5 py-0.5 capitalize text-secondary-foreground">
            {bug.framework}
          </span>
          {bug.project ? (
            <>
              <span className="text-border">/</span>
              <span className="text-muted-foreground">{bug.project}</span>
            </>
          ) : null}
          <span className="text-border">/</span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {new Date(bug.createdAt).toISOString().slice(0, 10)}
          </span>
        </div>

        <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
          {bug.title}
        </h1>

        <div className="flex flex-wrap gap-1.5">
          {bug.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-[3px] bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      </header>

      <div data-reveal className="grid gap-4 md:grid-cols-2">
        <section className="rounded-[6px] border border-border bg-card p-4">
          <h2 className="mb-2 text-xs font-medium text-muted-foreground">
            Root Cause
          </h2>
          <p className="text-sm leading-relaxed text-foreground">
            {bug.rootCause}
          </p>
        </section>

        <section className="rounded-[6px] border border-primary/30 bg-primary/[0.04] p-4">
          <h2 className="mb-2 text-xs font-medium text-primary">
            Burmese Explanation
          </h2>
          <p className="text-sm leading-relaxed text-foreground">
            {bug.explanationMy}
          </p>
        </section>
      </div>

      <div data-reveal className="space-y-4">
        <CodePane label="Error Log" content={bug.errorLog} />
        <CodePane label="Solution" content={bug.solution} />
      </div>

      {bug.notes ? (
        <section
          data-reveal
          className="rounded-[6px] border border-border bg-card p-4"
        >
          <h2 className="mb-1.5 text-xs font-medium text-muted-foreground">
            Notes
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {bug.notes}
          </p>
        </section>
      ) : null}
    </div>
  );
}
