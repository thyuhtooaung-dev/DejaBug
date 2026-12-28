import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BugsService } from '../bugs/bugs.service.js';
import { OllamaService } from '../ollama/ollama.service.js';
import { buildGroundedRagPrompt } from './context-builder.util.js';
import { AskRagDto } from './dto/ask-rag.dto.js';

function writeSseEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

@Controller('rag')
export class RagController {
  constructor(
    private readonly bugsService: BugsService,
    private readonly ollama: OllamaService,
  ) {}

  @Post('ask')
  async ask(
    @Body() dto: AskRagDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const startedAt = Date.now();
    const abortController = new AbortController();

    req.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    try {
      // Hybrid search (embed query + pgvector CTE) - sequential
      const candidates = await this.bugsService.search({
        query: dto.query,
        limit: dto.limit ?? 5,
        framework: dto.framework,
      });

      // Threshold filtering + grounded prompt + citations
      const prompt = buildGroundedRagPrompt(dto.query, candidates);

      // Emit citations immediately BEFORE LLM starts generating
      writeSseEvent(res, 'citations', prompt.citations);

      // Stream Ollama tokens chunk-by-chunk - sequential
      for await (const delta of this.ollama.streamChat(
        prompt.messages,
        abortController.signal,
      )) {
        if (abortController.signal.aborted) break;
        writeSseEvent(res, 'token', { delta });
      }

      if (!abortController.signal.aborted) {
        writeSseEvent(res, 'done', {
          grounded: prompt.grounded,
          latencyMs: Date.now() - startedAt,
        });
      }
    } catch (error) {
      if (!abortController.signal.aborted) {
        const message =
          error instanceof Error ? error.message : 'RAG streaming failed';
        writeSseEvent(res, 'error', { message });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  }
}
