"use client";

import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteBug, fetchBug } from "@/lib/api";
import type { PublicBug } from "@/lib/types";

export function BugDetailClient({ id }: { id: number }) {
  const router = useRouter();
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

  async function handleDelete() {
    if (!bug) return;
    setDeleting(true);
    try {
      await deleteBug(bug.id);
      toast.success(`Deleted BUG-${bug.id}`);
      router.push("/bugs");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete bug.");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded bg-muted/40" />
        <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/40" />
      </div>
    );
  }

  if (error || !bug) {
    return (
      <div className="space-y-4">
        <Link
          href="/bugs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Knowledge Base
        </Link>
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error ?? "Bug not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bugs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Knowledge Base
        </Link>

        <Button
          variant="destructive"
          size="sm"
          disabled={deleting}
          onClick={handleDelete}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          {deleting ? "Deleting..." : "Delete"}
        </Button>
      </div>

      <article className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-sm">
        <header className="space-y-3 border-b border-border/70 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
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
          <h1 className="text-2xl font-semibold tracking-tight">{bug.title}</h1>
          <div className="flex flex-wrap gap-1.5">
            {bug.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-muted-foreground"
              >
                #{tag}
              </span>
            ))}
          </div>
        </header>

        <section className="space-y-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Root Cause
          </h2>
          <p className="text-sm leading-relaxed text-foreground">
            {bug.rootCause}
          </p>
        </section>

        <section className="space-y-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Burmese Explanation
          </h2>
          <p className="text-sm leading-relaxed text-foreground">
            {bug.explanationMy}
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Error Log
          </h2>
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-xs leading-relaxed">
            {bug.errorLog}
          </pre>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Solution
          </h2>
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-xs leading-relaxed">
            {bug.solution}
          </pre>
        </section>

        {bug.notes ? (
          <section className="space-y-1.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Notes
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {bug.notes}
            </p>
          </section>
        ) : null}
      </article>
    </div>
  );
}
