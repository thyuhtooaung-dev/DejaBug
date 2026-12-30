import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { desc, eq, sql } from 'drizzle-orm';
import { DRIZZLE, type DrizzleDB } from '../database/database.module.js';
import { bugs, PublicBug } from '../database/models/bug.model.js';
import { ChatMessage, OllamaService } from '../ollama/ollama.service.js';
import { bugAnalysisSchema, FRAMEWORKS } from './bug-analysis.schema.js';
import { buildBugEmbeddingText } from './bug-embedding.util.js';
import { CreateBugDto } from './dto/create-bug.dto.js';
import { SearchBugsDto } from './dto/search-bugs.dto.js';
import { UpdateBugDto } from './dto/update-bug.dto.js';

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

export interface RankedBug {
  id: number;
  title: string;
  framework: string;
  project: string | null;
  errorLog: string;
  solution: string;
  rootCause: string;
  explanationMy: string;
  tags: string[];
  vectorScore: number;
  keywordScore: number;
  finalScore: number;
}

function extractKeywords(query: string): string[] {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9_.-]+/)
    .filter((token) => token.length >= 3);

  return [...new Set(tokens)].slice(0, 8);
}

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
          'You are a senior software engineer documenting a bug fix for a Burmese developer.',
          'Return ONLY valid JSON with these exact keys:',
          '- title: concise English title (max 8 words)',
          '- framework: one of "nestjs", "nextjs", "laravel", "postgres", "docker", "other"',
          '- root_cause: short technical root cause in English (1 sentence)',
          '- tags: array of 2 to 5 lowercase keywords',
          '- explanation_my: 1 to 2 short sentences in natural SPOKEN Burmese (စကားပြောပုံစံ).',
          '',
          'Rules for explanation_my:',
          '- Keep ALL technical terms, error codes, libraries, and concepts in English (e.g., eager loading, N+1 query, dependency injection, port conflict, prerender, migration, ESM, SSE).',
          '- Do NOT translate technical phrases literally into Burmese.',
          '- Use casual endings like "...ဖြစ်လို့ပါ", "...သုံးပါ", "...ပြင်လိုက်ပါ" instead of stiff formal endings.',
          '- Be brief (max 45 words). Shorter sentences are clearer and avoid broken grammar.',
          '',
          'Example 1 (good explanation_my):',
          '"package.json မှာ \\"type\\": \\"module\\" ဖွင့်ထားလို့ relative import တွေမှာ .js extension မပါရင် NestJS error တက်ပါတယ်။ ./app.service.js လို .js extension ထည့်ရေးပေးပါ။"',
          '',
          'Example 2 (good explanation_my):',
          "\"Order list ခေါ်တဲ့အခါ N+1 query ဖြစ်ပြီး 201 SQL queries run နေလို့ API နှေးနေတာပါ။ Order::with(['items.product', 'customer']) နဲ့ eager loading သုံးပြီး ပြင်လိုက်ပါ။\"",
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

    // canonical embedding text + 768-dim vector (sequential)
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

  async search(dto: SearchBugsDto): Promise<RankedBug[]> {
    const limit = dto.limit ?? 5;
    const queryEmbedding = await this.ollama.embedText(dto.query);
    const vectorLiteral = `[${queryEmbedding.join(',')}]`;
    const keywords = extractKeywords(dto.query);

    const frameworkFilter = dto.framework
      ? sql`AND framework = ${dto.framework}`
      : sql``;

    // each matching keyword adds up to 1 hit; normalize to 0..1 below
    const keywordMatchExpr =
      keywords.length > 0
        ? sql`(${sql.join(
            keywords.map(
              (kw) => sql`
                CASE
                  WHEN LOWER(title) LIKE ${`%${kw}%`}
                    OR LOWER(error_log) LIKE ${`%${kw}%`}
                    OR LOWER(root_cause) LIKE ${`%${kw}%`}
                    OR LOWER(solution) LIKE ${`%${kw}%`}
                    OR ${kw} = ANY(tags)
                  THEN 1.0
                  ELSE 0.0
                END
              `,
            ),
            sql` + `,
          )}) / ${keywords.length}`
        : sql`0.0`;

    const result = await this.db.execute(sql`
      WITH scored AS (
        SELECT
          id,
          title,
          framework,
          project,
          error_log AS "errorLog",
          solution,
          root_cause AS "rootCause",
          explanation_my AS "explanationMy",
          tags,
          (1 - (embedding <=> ${vectorLiteral}::vector)) AS vector_score,
          (${keywordMatchExpr}) AS keyword_score
        FROM bugs
        WHERE true ${frameworkFilter}
      )
      SELECT
        id,
        title,
        framework,
        project,
        "errorLog",
        solution,
        "rootCause",
        "explanationMy",
        tags,
        vector_score,
        keyword_score,
        (vector_score * 0.8 + keyword_score * 0.2) AS final_score
      FROM scored
      ORDER BY final_score DESC
      LIMIT ${limit}
    `);

    return (result.rows as Record<string, unknown>[]).map((row) => ({
      id: Number(row.id),
      title: String(row.title),
      framework: String(row.framework),
      project: row.project ? String(row.project) : null,
      errorLog: String(row.errorLog),
      solution: String(row.solution),
      rootCause: String(row.rootCause),
      explanationMy: String(row.explanationMy),
      tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
      vectorScore: Number(Number(row.vector_score).toFixed(4)),
      keywordScore: Number(Number(row.keyword_score).toFixed(4)),
      finalScore: Number(Number(row.final_score).toFixed(4)),
    }));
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

  async update(id: number, dto: UpdateBugDto): Promise<PublicBug> {
    const existing = await this.findOne(id);

    const nextTitle = dto.title?.trim() ?? existing.title;
    const nextFramework = dto.framework ?? existing.framework;
    const nextProject =
      dto.project === undefined ? existing.project : dto.project;
    const nextErrorLog = dto.errorLog ?? existing.errorLog;
    const nextSolution = dto.solution ?? existing.solution;
    const nextNotes = dto.notes === undefined ? existing.notes : dto.notes;
    const nextRootCause = dto.rootCause ?? existing.rootCause;
    const nextExplanationMy = dto.explanationMy ?? existing.explanationMy;
    const nextTags = dto.tags
      ? dto.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)
      : existing.tags;

    const needsReembed =
      dto.title !== undefined ||
      dto.framework !== undefined ||
      dto.errorLog !== undefined ||
      dto.solution !== undefined ||
      dto.rootCause !== undefined ||
      dto.tags !== undefined;

    let embedding: number[] | undefined;
    if (needsReembed) {
      const embeddingText = buildBugEmbeddingText({
        analysis: {
          title: nextTitle,
          framework: nextFramework as (typeof FRAMEWORKS)[number],
          root_cause: nextRootCause,
          tags: nextTags,
          explanation_my: nextExplanationMy,
        },
        errorLog: nextErrorLog,
        solution: nextSolution,
      });
      embedding = await this.ollama.embedText(embeddingText);
    }

    const [updated] = await this.db
      .update(bugs)
      .set({
        title: nextTitle,
        framework: nextFramework,
        project: nextProject,
        errorLog: nextErrorLog,
        solution: nextSolution,
        notes: nextNotes,
        rootCause: nextRootCause,
        explanationMy: nextExplanationMy,
        tags: nextTags,
        ...(embedding ? { embedding } : {}),
        updatedAt: new Date(),
      })
      .where(eq(bugs.id, id))
      .returning(publicBugColumns);

    return updated;
  }

  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const [deleted] = await this.db
      .delete(bugs)
      .where(eq(bugs.id, id))
      .returning({ id: bugs.id });

    if (!deleted) {
      throw new NotFoundException(`Bug #${id} not found`);
    }

    return { deleted: true, id: deleted.id };
  }
}
