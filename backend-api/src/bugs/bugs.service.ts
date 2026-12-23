import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { DRIZZLE, type DrizzleDB } from '../database/database.module.js';
import { bugs, PublicBug } from '../database/models/bug.model.js';
import { ChatMessage, OllamaService } from '../ollama/ollama.service.js';
import { bugAnalysisSchema } from './bug-analysis.schema.js';
import { buildBugEmbeddingText } from './bug-embedding.util.js';
import { CreateBugDto } from './dto/create-bug.dto.js';

const publicBugColumns = {
  id: bugs.id,
  title: bugs.title,
  framework: bugs.framework,
  project: bugs.project,
  errorLog: bugs.errorLog,
  solution: bugs.solution,
  notes: bugs.notes,
  rootCause: bugs.rootCause,
  explanationMy: bugs.explanationMy,
  tags: bugs.tags,
  createdAt: bugs.createdAt,
  updatedAt: bugs.updatedAt,
};

@Injectable()
export class BugsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly ollama: OllamaService,
  ) {}

  async ingest(dto: CreateBugDto): Promise<PublicBug> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: [
          'You are a senior software engineer documenting a bug fix for a developer knowledge base.',
          'Return ONLY valid JSON with these exact keys:',
          '- title: concise English title (max 10 words)',
          '- framework: one of "nestjs", "nextjs", "laravel", "postgres", "docker", "other"',
          '- root_cause: short technical root cause in English',
          '- tags: array of 2 to 5 lowercase keywords',
          '- explanation_my: clear, concise explanation in Burmese, keeping technical terms, error codes, and identifiers in English',
        ].join('\n'),
      },
      {
        role: 'user',
        content: [
          dto.project ? `Project: ${dto.project}` : null,
          `Error Log:\n${dto.errorLog}`,
          `Solution:\n${dto.solution}`,
          dto.notes ? `Notes:\n${dto.notes}` : null,
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
    ];

    // structured JSON analysis (sequential)
    const analysis = await this.ollama.generateJson(
      messages,
      bugAnalysisSchema,
    );

    // canonical embedding text + 768-dim vecotor (sequential)
    const embeddingText = buildBugEmbeddingText({
      analysis,
      errorLog: dto.errorLog,
      solution: dto.solution,
    });
    const embedding = await this.ollama.embedText(embeddingText);

    // insert into pg + pgvector
    const [created] = await this.db
      .insert(bugs)
      .values({
        title: analysis.title,
        framework: analysis.framework,
        project: dto.project ?? null,
        errorLog: dto.errorLog,
        solution: dto.solution,
        notes: dto.notes ?? null,
        rootCause: analysis.root_cause,
        explanationMy: analysis.explanation_my,
        tags: analysis.tags,
        embedding,
      })
      .returning(publicBugColumns);

    return created;
  }

  async findAll(): Promise<PublicBug[]> {
    return this.db
      .select(publicBugColumns)
      .from(bugs)
      .orderBy(desc(bugs.createdAt));
  }

  async findOne(id: number): Promise<PublicBug> {
    const [bug] = await this.db
      .select(publicBugColumns)
      .from(bugs)
      .where(eq(bugs.id, id));

    if (!bug) {
      throw new NotFoundException(`Bug #${id} not found`);
    }

    return bug;
  }

  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const [deleted] = await this.db
      .delete(bugs)
      .where(eq(bugs.id, id))
      .returning({ id: bugs.id });

    if (!deleted) {
      throw new NotFoundException(`Bugs #${id} not found`);
    }

    return { deleted: true, id: deleted.id };
  }
}
