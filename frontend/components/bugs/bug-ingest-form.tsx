"use client";

import { CornerDownLeft, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ingestBug } from "@/lib/api";
import { revealStagger } from "@/lib/motion";

export function BugIngestForm() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [project, setProject] = useState("");
  const [errorLog, setErrorLog] = useState("");
  const [solution, setSolution] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    revealStagger(rootRef.current, "[data-reveal]");
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (errorLog.trim().length < 5 || solution.trim().length < 3) {
      toast.error("Please provide both an error log and a solution.");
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
      toast.success(
        `Saved BUG-${String(created.id).padStart(2, "0")}: ${created.title}`,
      );
      router.push(`/bugs/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save bug.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={rootRef} className="space-y-6">
      <header data-reveal className="space-y-1 border-b border-border pb-4">
        <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
          Log a bug
        </h1>
        <p className="text-sm text-muted-foreground">
          Paste the error and working fix to structure and save it.
        </p>
      </header>

      <form
        data-reveal
        onSubmit={handleSubmit}
        className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]"
      >
        <div className="space-y-4">
          <section className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="border-b border-border bg-secondary/40 px-3.5 py-2">
              <label
                htmlFor="errorLog"
                className="text-xs font-medium text-foreground"
              >
                Error Log
              </label>
            </div>
            <textarea
              id="errorLog"
              rows={7}
              required
              value={errorLog}
              onChange={(e) => setErrorLog(e.target.value)}
              placeholder="Paste the error message or stack trace..."
              className="w-full resize-y bg-transparent p-3.5 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </section>

          <section className="overflow-hidden rounded-[6px] border border-border bg-card">
            <div className="border-b border-border bg-secondary/40 px-3.5 py-2">
              <label
                htmlFor="solution"
                className="text-xs font-medium text-foreground"
              >
                Solution
              </label>
            </div>
            <textarea
              id="solution"
              rows={6}
              required
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
              placeholder="Paste the working fix or code snippet..."
              className="w-full resize-y bg-transparent p-3.5 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </section>
        </div>

        <aside>
          <div className="space-y-4 rounded-[6px] border border-border bg-card p-4">
            <div className="space-y-1.5">
              <label
                htmlFor="project"
                className="text-xs font-medium text-foreground"
              >
                Project{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <input
                id="project"
                type="text"
                value={project}
                onChange={(e) => setProject(e.target.value)}
                placeholder="e.g. DejaBug"
                className="h-8 w-full rounded-[4px] border border-input bg-background px-2.5 text-xs focus:border-primary focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="notes"
                className="text-xs font-medium text-foreground"
              >
                Notes{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <textarea
                id="notes"
                rows={5}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context or things to remember..."
                className="w-full resize-y rounded-[4px] border border-input bg-background p-2.5 text-xs leading-relaxed focus:border-primary focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="h-8 w-full rounded-[4px] text-xs"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  Save Bug
                  <CornerDownLeft className="ml-1.5 h-3 w-3" />
                </>
              )}
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
}
