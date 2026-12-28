import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { EnvConfig } from '../config/env.validation.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface OllamaChatResponse {
  message?: { content?: string };
  done?: boolean;
}

interface OllamaEmbedResponse {
  embeddings?: number[][];
}

@Injectable()
export class OllamaService {
  private readonly logger = new Logger(OllamaService.name);
  private readonly baseUrl: string;
  private readonly chatModel: string;
  private readonly embedModel: string;

  // simple in-process mutex
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly config: ConfigService<EnvConfig, true>) {
    this.baseUrl = this.config.get('OLLAMA_BASE_URL', { infer: true });
    this.chatModel = this.config.get('OLLAMA_CHAT_MODEL', { infer: true });
    this.embedModel = this.config.get('OLLAMA_EMBED_MODEL', { infer: true });
  }

  private async withLock<T>(task: () => Promise<T>): Promise<T> {
    const previous = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await previous;
    try {
      return await task();
    } finally {
      release();
    }
  }

  async generateJson<T>(
    messages: ChatMessage[],
    schema: z.ZodType<T>,
  ): Promise<T> {
    return this.withLock(async () => {
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.chatModel,
          messages,
          format: 'json',
          think: false,
          stream: false,
          keep_alive: '5m',
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Ollama chat failed (${response.status}): ${body}`);
      }

      const data = (await response.json()) as OllamaChatResponse;
      const rawContent = data.message?.content ?? '';

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawContent);
      } catch {
        this.logger.error(`Invalid JSON from Ollama: ${rawContent}`);
        throw new Error('Ollama returned invalid JSON');
      }

      return schema.parse(parsed);
    });
  }

  async embedText(input: string): Promise<number[]> {
    return this.withLock(async () => {
      const response = await fetch(`${this.baseUrl}/api/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.embedModel,
          input,
          keep_alive: '5m',
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Ollama embed failed (${response.status}): ${body}`);
      }

      const data = (await response.json()) as OllamaEmbedResponse;
      const vector = data.embeddings?.[0];

      if (vector?.length !== 768) {
        throw new Error(
          `Expected 768-dim embedding, got ${vector?.length ?? 0}`,
        );
      }

      return vector;
    });
  }

  async *streamChat(
    messages: ChatMessage[],
    signal?: AbortSignal,
  ): AsyncGenerator<string> {
    const previous = this.queue;
    let release!: () => void;
    this.queue = new Promise((resolve) => {
      release = resolve;
    });

    await previous;
    try {
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.chatModel,
          messages,
          think: false,
          stream: true,
          keep_alive: '5m',
        }),
        signal,
      });

      if (!response.ok || !response.body) {
        const body = await response.text();
        throw new Error(`Ollama stream failed (${response.status}): ${body}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const chunk = JSON.parse(trimmed) as OllamaChatResponse;
          if (chunk.message?.content) {
            yield chunk.message.content;
          }
        }
      }
      if (buffer.trim()) {
        const chunk = JSON.parse(buffer.trim()) as OllamaChatResponse;
        if (chunk.message?.content) {
          yield chunk.message.content;
        }
      }
    } finally {
      release();
    }
  }
}
