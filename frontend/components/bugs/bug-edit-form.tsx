"use client";

import { ArrowLeft, Loader2, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { OfflineState } from "@/components/shared/offline-state";
import { Button } from "@/components/ui/button";
import { fetchBug, updateBug } from "@/lib/api";
import { formatBugId } from "@/lib/format";
import { revealStagger } from "@/lib/motion";
import { FRAMEWORKS, type Framework } from "@/lib/types";

export function BugEditForm({ id }: { id: number }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [framework, setFramework] = useState<Framework>("other");
  const [project, setProject] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [rootCause, setRootCause] = useState("");
  const [explanationMy, setExplanationMy] = useState("");
  const [errorLog, setErrorLog] = useState("");
  const [solution, setSolution] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const bug = await fetchBug(id);
      setTitle(bug.title);
      setFramework(
        FRAMEWORKS.includes(bug.framework as Framework)
          ? (bug.framework as Framework)
          : "other",
      );
      setProject(bug.project ?? "");
      setTagsText(bug.tags.join(", "));
      setRootCause(bug.rootCause);
      setExplanationMy(bug.explanationMy);
      setErrorLog(bug.errorLog);
      setSolution(bug.solution);
      setNotes(bug.notes ?? "");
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
    if (!loading && !error) {
      revealStagger(rootRef.current, "[data-reveal]");
    }
  }, [loading, error]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const tags = tagsText
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    setSaving(true);
    try {
      await updateBug(id, {
        title: title.trim(),
        framework,
        project: project.trim() ? project.trim() : null,
        tags: tags.length > 0 ? tags : ["general"],
        rootCause: rootCause.trim(),
        explanationMy: explanationMy.trim(),
        errorLog: errorLog.trim(),
        solution: solution.trim(),
        notes: notes.trim() ? notes.trim() : null,
      });
      toast.success(`Updated ${formatBugId(id)} (search index refreshed).`);
      router.push(`/bugs/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update bug.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded bg-secondary/40" />
        <div className="h-80 animate-pulse rounded-[6px] border border-border bg-secondary/20" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          href={`/bugs/${id}`}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to record
        </Link>
        <OfflineState
          title="Could not load record"
          message={error}
          onRetry={() => void load()}
        />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-6">
      <div
        data-reveal
        className="flex items-center justify-between border-b border-border pb-4"
      >
        <div className="space-y-1">
          <Link
            href={`/bugs/${id}`}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {formatBugId(id)}
          </Link>
          <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
            Edit {formatBugId(id)}
          </h1>
        </div>
      </div>

      <form data-reveal onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 rounded-[6px] border border-border bg-card p-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="title" className="text-xs font-medium">
              Title
            </label>
            <input
              id="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-input bg-background px-2.5 text-sm focus:border-primary focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="framework" className="text-xs font-medium">
              Framework
            </label>
            <select
              id="framework"
              value={framework}
              onChange={(e) => setFramework(e.target.value as Framework)}
              className="h-8 w-full rounded-[4px] border border-input bg-background px-2.5 text-xs capitalize focus:border-primary focus:outline-none"
            >
              {FRAMEWORKS.map((fw) => (
                <option key={fw} value={fw}>
                  {fw}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="project" className="text-xs font-medium">
              Project
            </label>
            <input
              id="project"
              value={project}
              onChange={(e) => setProject(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-input bg-background px-2.5 text-xs focus:border-primary focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="tags" className="text-xs font-medium">
              Tags{" "}
              <span className="font-normal text-muted-foreground">
                (comma-separated)
              </span>
            </label>
            <input
              id="tags"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-input bg-background px-2.5 font-mono text-xs focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-4">
            <label htmlFor="rootCause" className="text-xs font-medium">
              Root Cause
            </label>
            <textarea
              id="rootCause"
              rows={4}
              required
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              className="w-full rounded-[4px] border border-input bg-background p-2.5 text-xs leading-relaxed focus:border-primary focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 rounded-[6px] border border-primary/30 bg-primary/[0.03] p-4">
            <label
              htmlFor="explanationMy"
              className="text-xs font-medium text-primary"
            >
              Burmese Explanation
            </label>
            <textarea
              id="explanationMy"
              rows={4}
              required
              value={explanationMy}
              onChange={(e) => setExplanationMy(e.target.value)}
              className="w-full rounded-[4px] border border-input bg-background p-2.5 text-xs leading-relaxed focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="border-b border-border bg-secondary/40 px-3.5 py-2 text-xs font-medium">
              Error Log
            </div>
            <textarea
              rows={5}
              required
              value={errorLog}
              onChange={(e) => setErrorLog(e.target.value)}
              className="w-full bg-transparent p-3.5 font-mono text-xs leading-relaxed focus:outline-none"
            />
          </div>

          <div className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="border-b border-border bg-secondary/40 px-3.5 py-2 text-xs font-medium">
              Solution
            </div>
            <textarea
              rows={5}
              required
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
              className="w-full bg-transparent p-3.5 font-mono text-xs leading-relaxed focus:outline-none"
            />
          </div>

          <div className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="border-b border-border bg-secondary/40 px-3.5 py-2 text-xs font-medium">
              Notes
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-transparent p-3.5 text-xs leading-relaxed focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Link href={`/bugs/${id}`}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-[4px] text-xs"
            >
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            size="sm"
            disabled={saving}
            className="h-8 rounded-[4px] text-xs"
          >
            {saving ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
