"use client";

import { ArrowLeft, Check, FileText, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CodeBlock } from "@/components/shared/code-block";
import { OfflineState } from "@/components/shared/offline-state";
import { Button } from "@/components/ui/button";
import { deleteBug, fetchBug } from "@/lib/api";
import { buildBugMarkdown, formatBugId, formatShortDate } from "@/lib/format";
import { revealStagger } from "@/lib/motion";
import type { PublicBug } from "@/lib/types";

export function BugDetailClient({ id }: { id: number }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [bug, setBug] = useState<PublicBug | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBug(id);
      setBug(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bug.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (bug) {
      revealStagger(rootRef.current, "[data-reveal]");
    }
  }, [bug]);

  async function handleCopyMarkdown() {
    if (!bug) return;
    try {
      await navigator.clipboard.writeText(buildBugMarkdown(bug));
      setCopiedMd(true);
      toast.success("Copied bug postmortem as Markdown.");
      setTimeout(() => setCopiedMd(false), 1500);
    } catch {
      toast.error("Clipboard unavailable.");
    }
  }

  async function handleDelete() {
    if (!bug) return;
    setDeleting(true);
    try {
      await deleteBug(bug.id);
      toast.success(`Deleted ${formatBugId(bug.id)}`);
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
        <OfflineState
          title="Could not load record"
          message={error ?? "Record not found."}
          onRetry={() => void load()}
        />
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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyMarkdown}
            className="h-7 rounded-[4px] text-xs"
          >
            {copiedMd ? (
              <>
                <Check className="mr-1.5 h-3 w-3 text-verified" />
                Copied MD
              </>
            ) : (
              <>
                <FileText className="mr-1.5 h-3 w-3" />
                Copy Markdown
              </>
            )}
          </Button>

          <Link href={`/bugs/${bug.id}/edit`}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 rounded-[4px] text-xs"
            >
              <Pencil className="mr-1.5 h-3 w-3" />
              Edit
            </Button>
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
      </div>

      <header data-reveal className="space-y-3 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-semibold text-primary">
            {formatBugId(bug.id)}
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
            {formatShortDate(bug.createdAt)}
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
        <CodeBlock label="Error Log" content={bug.errorLog} language="text" />
        <CodeBlock
          label="Solution"
          content={bug.solution}
          framework={bug.framework}
        />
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
