import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DRIZZLE, type DrizzleDB } from '../database/database.module.js';
import { bugs } from '../database/models/bug.model.js';
import { ChatMessage, OllamaService } from '../ollama/ollama.service.js';
import { GenerateRelearnDto } from './dto/generate-relearn.dto.js';
import { RelearnCard, relearnPromptSchema } from './relearn-card.schema.js';

@Injectable()
export class RelearnService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly ollama: OllamaService,
  ) {}

  async generate(dto: GenerateRelearnDto): Promise<{ cards: RelearnCard[] }> {
    const count = dto.count ?? 5;

    const baseQuery = this.db
      .select({
        id: bugs.id,
        title: bugs.title,
        framework: bugs.framework,
        errorLog: bugs.errorLog,
        rootCause: bugs.rootCause,
        solution: bugs.solution,
        explanationMy: bugs.explanationMy,
      })
      .from(bugs);

    const selected = dto.framework
      ? await baseQuery
          .where(eq(bugs.framework, dto.framework))
          .orderBy(sql`RANDOM()`)
          .limit(count)
      : await baseQuery.orderBy(sql`RANDOM()`).limit(count);

    if (selected.length === 0) {
      return { cards: [] };
    }

    const cards: RelearnCard[] = [];

    // Sequential per-bug generation for reliable JSON
    for (const bug of selected) {
      const messages: ChatMessage[] = [
        {
          role: 'system',
          content: [
            'You are a senior software engineer creating an active-recall flashcard from a saved bug fix.',
            'Return ONLY valid JSON with these exact keys:',
            '- question: short scenario-based question asking for the root cause and fix (do NOT give away the solution in the question)',
            '- hint: one brief nudge toward what to inspect',
            '- answer: concise technical root cause and fix in English',
            '- takeaway_my: 1 short memorable sentence in natural SPOKEN Burmese (max 30 words). Keep ALL technical terms, error codes, and identifiers in English; do NOT translate technical phrases literally.',
            '',
            'Example takeaway_my:',
            '"package.json မှာ \\"type\\": \\"module\\" ဖွင့်ထားရင် relative import တိုင်း .js extension ထည့်ပေးရပါမယ်။"',
          ].join('\n'),
        },
        {
          role: 'user',
          content: [
            `Title: ${bug.title}`,
            `Framework: ${bug.framework}`,
            `Error Log:\n${bug.errorLog.slice(0, 600)}`,
            `Root Cause: ${bug.rootCause}`,
            `Solution:\n${bug.solution.slice(0, 600)}`,
            `Existing Burmese Note: ${bug.explanationMy}`,
          ].join('\n\n'),
        },
      ];

      const generated = await this.ollama.generateJson(
        messages,
        relearnPromptSchema,
      );

      // Attach DB metadata directly so the LLM can never invent wrong IDs
      cards.push({
        bugId: bug.id,
        title: bug.title,
        framework: bug.framework,
        question: generated.question,
        hint: generated.hint,
        answer: generated.answer,
        takeawayMy: generated.takeaway_my,
      });
    }

    return { cards };
  }
}
