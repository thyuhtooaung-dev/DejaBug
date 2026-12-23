# DejaBug — MVP Roadmap (RAG Learning Plan)

This roadmap skips basic web-dev setup steps and focuses on **real RAG engineering**: Drizzle + `pgvector` schema design, embedding strategy, Hybrid Search, context grounding, source citations, SSE streaming, and active recall.

> Confirm when your project setup (Docker Postgres + `pgvector`, package installs, `.env`, and Ollama models) is ready before moving into implementation.

---

## Phase 0 — Environment Setup (You)

- [ ] Start PostgreSQL 16 with `pgvector` (`docker-compose.yml`, image `pgvector/pgvector:pg16`).
- [ ] Enable extension: `CREATE EXTENSION IF NOT EXISTS vector;`
- [ ] Install backend & frontend packages listed in [README.md](./README.md#6-packages-to-install).
- [ ] Verify Ollama models are pulled locally:
  - `ollama pull qwen3.5:4b`
  - `ollama pull nomic-embed-text`
- [ ] Create `backend-api/.env` (`DATABASE_URL`, `OLLAMA_BASE_URL=http://localhost:11434`, `OLLAMA_CHAT_MODEL=qwen3.5:4b`, `OLLAMA_EMBED_MODEL=nomic-embed-text`).

---

## Phase 1 — Drizzle ORM Schema & `pgvector` Foundation

**RAG Concept:** Storing dense vectors (`vector(768)`) alongside structured metadata for hybrid retrieval.

- [ ] Configure `drizzle.config.ts` and database provider in `backend-api/`.
- [ ] Define the `bugs` table in Drizzle using `vector('embedding', { dimensions: 768 })`.
- [ ] Add migration / push schema (`db:generate` / `db:push`) and verify the `vector` extension and column exist in Postgres.
- [ ] Add HNSW cosine index (`vector_cosine_ops`) + B-tree index on `framework` + GIN index on `tags`.
- **Checkpoint:** Can insert and read a test bug row with a `768`-dim float array in Drizzle Studio.

---

## Phase 2 — Sequential Ollama Service & Ingestion Pipeline

**RAG Concept:** Turning messy unstructured text (stack traces + fixes) into clean metadata + canonical embedding text, while respecting 6GB VRAM limits.

- [ ] Build `OllamaService` using native `fetch()` with:
  - `generateJson<T>()` (`format: "json"`, `think: false`, `keep_alive: "5m"`) + Zod validation
  - `embedText()` (`nomic-embed-text` → `number[768]`)
  - `streamChat()` (async generator reading Ollama's NDJSON stream from `/api/chat`)
  - Simple in-process mutex/queue (optional) so concurrent HTTP requests never overlap Ollama calls on 6GB VRAM.
- [ ] Write the canonical embedding text builder (title + framework + tags + root cause + cleaned error + fix).
- [ ] Implement `POST /bugs` (Ingest):
  1. `await` `qwen3.5:4b` structured JSON extraction (`title`, `framework`, `root_cause`, `tags`, `explanation_my`).
  2. Validate with Zod.
  3. `await` `nomic-embed-text` embedding.
  4. Insert into `bugs` table.
- [ ] Implement `GET /bugs`, `GET /bugs/:id`, and `DELETE /bugs/:id`.
- **Checkpoint:** Paste a real NestJS/Postgres error + fix; confirm Burmese explanation keeps technical terms in English and a `768`-dim vector is stored.

---

## Phase 3 — Hybrid Search & Grounded Context Assembly

**RAG Concept:** Combining semantic similarity (`<=>`) with exact keyword matching (error codes, identifiers), plus anti-hallucination guardrails.

- [ ] Implement `POST /bugs/search`:
  - Embed query sequentially with `nomic-embed-text`.
  - Hybrid SQL CTE combining cosine similarity (`1 - (embedding <=> queryVec)`) + keyword boost (checking `error_log`, `title`, `root_cause`, `tags`).
  - Optional `framework` filter.
- [ ] Design the **Context Builder**:
  - Format Top-K retrieved bugs with explicit citation markers: `[BUG-<id>] <title>`.
  - Apply a **similarity threshold** so irrelevant bugs are dropped instead of polluting the prompt.
  - Build a strict system prompt:
    - Answer using *"Based on your past bug fixes..."*
    - Cite exact IDs (`[BUG-12]`).
    - If context is empty, clearly state that no matching past bug exists in your knowledge base.
- **Checkpoint:** Querying an error in both English and Burmese retrieves the expected past bug; querying a completely unrelated topic triggers the empty-context guardrail.

---

## Phase 4 — SSE Streaming (NestJS → Next.js)

**RAG Concept:** Streaming grounded LLM tokens with upfront source citations for low perceived latency.

- [ ] Implement `POST /rag/ask` streaming `text/event-stream` with headers (`Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`).
- [ ] Emit SSE events in order:
  1. `citations` — retrieved bugs (`id`, `title`, `framework`, `score`, `tags`)
  2. `token` — incremental `{ delta }` chunks from `OllamaService.streamChat()`
  3. `done` — `{ grounded, latencyMs }`
  4. `error` — graceful error payload if Ollama fails or client aborts (`AbortController`)
- [ ] Build the Next.js RAG Chat UI using `fetch()` + `ReadableStream` SSE parser:
  - Render citation pills immediately when `citations` arrives (linking to `/bugs/[id]`).
  - Stream Markdown tokens smoothly (`react-markdown` + `remark-gfm`).
  - Handle stop/abort cleanly so Ollama isn't left generating wasted tokens.
- **Checkpoint:** Tokens appear live in the browser with clickable citations linking back to exact saved bug records.

---

## Phase 5 — Relearn Mode (Active Recall)

**RAG Concept:** Generating educational/quiz prompts grounded in retrieved database records.

- [ ] Implement `POST /relearn/generate`:
  - Select bugs (by framework, recent N, or random).
  - Prompt `qwen3.5:4b` (`format: "json"`, `think: false`) to generate concise recall questions (scenario, hint, expected root cause, takeaway in EN/MY).
  - Validate with Zod and include source `bugId`.
- [ ] Build the Next.js Relearn card UI (question → reveal answer → link to full bug fix).
- **Checkpoint:** Generate a 3-question review session from real saved bugs and verify every answer maps back to its source entry.

---

## Phase 6 — Post-MVP Enhancements (Optional)

- [ ] **Chunking Strategy (`bug_chunks` table):** Split long stack traces / multi-file fixes into overlapping chunks when input length exceeds `nomic-embed-text`'s sweet spot, keeping parent `bug_id` for citations.
- [ ] **Hybrid Ranking Tuning:** Compare cosine-only vs. Reciprocal Rank Fusion (RRF) vs. weighted keyword boost on your own real bugs.
- [ ] **Burmese/English Retrieval Eval:** Log 10–15 test queries with expected bug IDs to measure Hit@3 when you change prompts or chunking.
- [ ] **Spaced Repetition Metadata:** Add `lastReviewedAt`, `reviewCount`, and `confidence` columns to prioritize forgotten bugs in Relearn Mode.
