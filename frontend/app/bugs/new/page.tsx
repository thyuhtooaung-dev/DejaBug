import { BugIngestForm } from "@/components/bug-ingest-form";

export default function NewBugPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Log a New Bug</h1>
        <p className="text-sm text-muted-foreground">
          Paste the error log and working fix. Ollama will structure it,
          generate a Burmese explanation, and index its 768-dim embedding.
        </p>
      </div>
      <BugIngestForm />
    </div>
  );
}
