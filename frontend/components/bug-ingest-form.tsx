"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ingestBug } from "@/lib/api";

export function BugIngestForm() {
  const router = useRouter();
  const [project, setProject] = useState("");
  const [errorLog, setErrorLog] = useState("");
  const [solution, setSolution] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (errorLog.trim().length < 5 || solution.trim().length < 3) {
      toast.error("Please enter both error log and solution.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await ingestBug({
        errorLog: errorLog.trim(),
        solution: solution.trim(),
        ...(project.trim() ? { project: project.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success(`Saved BUG-${created.id}: ${created.title}`);
      router.push(`/bugs/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to log bug.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="space-y-1.5">
        <label htmlFor="project" className="text-sm font-medium">
          Project <span className="text-muted-foreground">(optional)</span>
        </label>
        <input
          id="project"
          type="text"
          value={project}
          onChange={(e) => setProject(e.target.value)}
          placeholder="e.g. DejaBug"
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="errorLog" className="text-sm font-medium">
          Error Log / Stack Trace
        </label>
        <textarea
          id="errorLog"
          rows={6}
          required
          value={errorLog}
          onChange={(e) => setErrorLog(e.target.value)}
          placeholder="Paste the exact error message or stack trace..."
          className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="solution" className="text-sm font-medium">
          Solution / Fix Code
        </label>
        <textarea
          id="solution"
          rows={5}
          required
          value={solution}
          onChange={(e) => setSolution(e.target.value)}
          placeholder="Paste the working fix or explanation..."
          className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="notes" className="text-sm font-medium">
          Notes <span className="text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id="notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Context, when it happened, or things to remember..."
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <p className="text-xs text-muted-foreground">
          Ollama runs <span className="font-mono">qwen3.5:4b</span> →{" "}
          <span className="font-mono">nomic-embed-text</span> sequentially.
        </p>
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              Analyzing &amp; Embedding...
            </>
          ) : (
            <>
              <Sparkles className="mr-1.5 h-4 w-4" />
              Analyze &amp; Save
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
