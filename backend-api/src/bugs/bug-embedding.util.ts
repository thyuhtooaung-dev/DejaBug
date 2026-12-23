import { BugAnalysis } from './bug-analysis.schema.js';

function cleanNoise(text: string, maxLength: number): string {
  return text
    .replace(
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
      '<uuid>',
    )
    .replace(
      /\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/g,
      '<timestamp>',
    )
    .trim()
    .slice(0, maxLength);
}

export function buildBugEmbeddingText(input: {
  analysis: BugAnalysis;
  errorLog: string;
  solution: string;
}): string {
  const { analysis, errorLog, solution } = input;

  return [
    `Title: ${analysis.title}`,
    `Framework: ${analysis.framework}`,
    `Tags: ${analysis.tags.join(', ')}`,
    `Root Cause: ${analysis.root_cause}`,
    `Error:\n${cleanNoise(errorLog, 1500)}`,
    `Fix:\n${cleanNoise(solution, 1000)}`,
  ].join('\n');
}
