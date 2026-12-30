import { RankedBug } from '../bugs/bugs.service.js';
import { ChatMessage } from '../ollama/ollama.service.js';

export const MIN_FINAL_SCORE = 0.45;

export interface RagCitation {
  id: number;
  title: string;
  framework: string;
  tags: string[];
  score: number;
}

export interface GroundedPrompt {
  grounded: boolean;
  citations: RagCitation[];
  messages: ChatMessage[];
}

export function buildGroundedRagPrompt(
  query: string,
  candidates: RankedBug[],
  minScore = MIN_FINAL_SCORE,
): GroundedPrompt {
  const relevant = candidates.filter((bug) => bug.finalScore >= minScore);

  if (relevant.length === 0) {
    return {
      grounded: false,
      citations: [],
      messages: [
        {
          role: 'system',
          content: [
            'You are DejaBug, a personal developer bug knowledge base assistant.',
            'No relevant past bug fixes were found in the user knowledge base.',
            'Clearly state that you could not find a matching past bug fix in their saved records.',
            'Do NOT invent fake [BUG-X] citations.',
            'Respond in the same language the user asked. If responding in Burmese, use short natural SPOKEN Burmese and keep ALL technical terms, error codes, and identifiers in English.',
          ].join('\n'),
        },
        {
          role: 'user',
          content: query,
        },
      ],
    };
  }

  const citations: RagCitation[] = relevant.map((bug) => ({
    id: bug.id,
    title: bug.title,
    framework: bug.framework,
    tags: bug.tags,
    score: bug.finalScore,
  }));

  const contextBlock = relevant
    .map((bug) =>
      [
        `### [BUG-${bug.id}] ${bug.title}`,
        `Framework: ${bug.framework}`,
        `Tags: ${bug.tags.join(', ')}`,
        `Root Cause: ${bug.rootCause}`,
        `Error Log:\n${bug.errorLog.slice(0, 800)}`,
        `Solution:\n${bug.solution.slice(0, 800)}`,
        `Burmese Note: ${bug.explanationMy}`,
      ].join('\n'),
    )
    .join('\n\n---\n\n');

  return {
    grounded: true,
    citations,
    messages: [
      {
        role: 'system',
        content: [
          'You are DejaBug, a personal developer bug knowledge base assistant.',
          'Answer the user ONLY using the retrieved past bug fixes below.',
          'Start with "Based on your past bug fixes..." (or natural Burmese equivalent if the user asked in Burmese).',
          'Cite exact record IDs inline like [BUG-1]. Never invent IDs that are not in the context.',
          'If the retrieved bugs only partially match, explain clearly what matches and what differs.',
          'Keep ALL technical terms, error codes, and code snippets in English. If responding in Burmese, use natural SPOKEN Burmese and do NOT translate technical phrases literally.',
          '',
          '=== RETRIEVED BUG FIXES ===',
          contextBlock,
        ].join('\n'),
      },
      {
        role: 'user',
        content: query,
      },
    ],
  };
}
