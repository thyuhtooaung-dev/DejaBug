import type { PublicBug } from "./types";

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(0, 10);
}

export function formatBugId(id: number): string {
  return `BUG-${String(id).padStart(2, "0")}`;
}

export function inferCodeLanguage(content: string, framework?: string): string {
  const sample = content.trim();
  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH)\b/i.test(sample)) {
    return "sql";
  }
  if (
    /^\s*\{[\s\S]*\}\s*$/.test(sample) ||
    /^\s*\[[\s\S]*\]\s*$/.test(sample)
  ) {
    return "json";
  }
  if (
    /^\s*(docker|npm|pnpm|yarn|npx|git|curl)\b/im.test(sample) ||
    sample.startsWith("#!")
  ) {
    return "bash";
  }
  if (framework === "postgres") return "sql";
  if (framework === "laravel" || /<\?php/.test(sample)) return "php";
  if (framework === "docker" || /^\s*(services:|FROM\s+)/m.test(sample)) {
    return "yaml";
  }
  if (
    /\b(import|export|const|let|async|await|interface|type|class|return)\b/.test(
      sample,
    )
  ) {
    return "typescript";
  }
  return "text";
}

export function buildBugMarkdown(bug: PublicBug): string {
  const lines = [
    `# [${formatBugId(bug.id)}] ${bug.title}`,
    "",
    `- **Framework:** ${bug.framework}`,
    ...(bug.project ? [`- **Project:** ${bug.project}`] : []),
    `- **Tags:** ${bug.tags.map((t) => `\`${t}\``).join(", ")}`,
    `- **Date:** ${formatShortDate(bug.createdAt)}`,
    "",
    "## Root Cause",
    bug.rootCause,
    "",
    "## Burmese Explanation",
    bug.explanationMy,
    "",
    "## Error Log",
    "```text",
    bug.errorLog,
    "```",
    "",
    "## Solution",
    `\`\`\`${inferCodeLanguage(bug.solution, bug.framework)}`,
    bug.solution,
    "```",
  ];

  if (bug.notes) {
    lines.push("", "## Notes", bug.notes);
  }

  return lines.join("\n");
}
