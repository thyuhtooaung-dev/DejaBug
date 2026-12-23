# DejaBug — Personal Bug & Error Knowledge Base (RAG + Dev Workflow)

A local-first developer knowledge base for logging bugs/errors, storing their fixes, retrieving past solutions via **Hybrid Search (`pgvector` + keyword boost)**, getting **grounded RAG answers with source citations** streamed over **SSE**, and practicing active recall via **Relearn Mode**.

> All inference and embeddings run locally through **Ollama**. No data leaves your machine.

---

## 1. Monorepo Structure

```text
DejaBug/
├── backend-api/     # NestJS 12 + Drizzle ORM + PostgreSQL (pgvector) + Zod
├── frontend/        # Next.js 16 (App Router) + React 19 + Tailwind CSS v4
└── docs/            # Architecture, RAG design notes, and MVP roadmap
```

*(Note: Your reference project `smart-clipboard` uses the same `backend-api/` and `frontend/` layout, NestJS 12, Next.js 16, Drizzle ORM, and `pgvector/pgvector:pg16`.)*

---

## 2. Core Features

1. **Auto-Logging & Structuring (Ingestion)**
   - Paste an error log / stack trace + solution/fix code (+ optional project name or notes).
   - Ollama (`qwen3.5:4b`) extracts a Zod-validated JSON object:
     - `title`: concise English title
     - `framework`: `"nestjs" | "nextjs" | "laravel" | "postgres" | "docker" | "other"`
     - `root_cause`: short technical root cause
     - `tags`: 2–5 lowercase keywords
     - `explanation_my`: clear, concise explanation in **Burmese**, keeping technical terms, error codes, and identifiers in English.
   - Generate a `768`-dimension vector embedding with `nomic-embed-text` from a canonical text representation of the bug (and optionally split into chunks later if logs/fixes grow very long).
   - Persist everything in PostgreSQL with `pgvector`.

2. **RAG Error Search & Grounded Q&A (SSE Streaming)**
   - Submit a new error log or question (in English or Burmese).
   - Embed the query sequentially, then run **Hybrid Search** (cosine distance `<=>` + keyword boost via SQL CTE) to fetch Top-K past bug entries.
   - Assemble a strict, grounded context block with explicit citation IDs (`[BUG-12] Title`).
   - Enforce an **anti-hallucination guardrail**: if no candidate passes the similarity threshold, instruct the LLM to state clearly that no matching past bug was found instead of inventing a fix.
   - Stream Ollama's `/api/chat` response (`stream: true`) through NestJS **SSE** (`text/event-stream`) to Next.js, along with a structured **citations** event linking back to exact DB records.

3. **Relearn Mode (Active Recall)**
   - Pick saved bug entries (e.g., recent, most common frameworks, or random/spaced) and generate short quiz/review prompts via Ollama.
   - Focus on root cause recognition, debugging steps, and mistake patterns from your own history.

---

## 3. Hardware & Ollama Runtime Constraints

| Component | Spec / Setting |
| :--- | :--- |
| Hardware | ASUS ROG, RTX 4050 (**6GB VRAM**), 16GB RAM |
| Ollama Base URL | `http://localhost:11434` (called via Node native `fetch()`) |
| Chat / JSON / RAG Model | `qwen3.5:4b` (~3.5GB VRAM, `think: false`, `keep_alive: "5m"`) |
| Embedding Model | `nomic-embed-text` (~300MB VRAM, `768` dimensions) |

> **Critical Rule — Sequential Ollama Execution Only**
> Never run chat and embedding requests concurrently with `Promise.all()`. With 6GB VRAM, concurrent calls or model swaps risk VRAM spikes and OOM. Every pipeline must `await` one Ollama call before starting the next.

```text
Ingestion:   [qwen3.5:4b JSON] ──await──► [Zod validate] ──await──► [nomic-embed-text] ──► [DB insert]
RAG Query:   [nomic-embed-text] ──await──► [Hybrid SQL Search] ──await──► [qwen3.5:4b SSE stream]
```

---

## 4. Architecture Flows

### A. Ingestion Pipeline

```mermaid
flowchart LR
    A["FE: Paste error + fix + notes"] --> B["POST /bugs"]
    B --> C["Ollama qwen3.5:4b (format: json, think: false)"]
    C --> D["Zod Schema Validation"]
    D --> E["Build canonical embedding text"]
    E --> F["Ollama nomic-embed-text (768-dim)"]
    F --> G[("PostgreSQL + pgvector (bugs)")]
    G --> H["Return saved Bug record"]
```

### B. RAG Search & Grounded Q&A (SSE)

```mermaid
flowchart LR
    A["FE: Ask / paste error (EN or MY)"] --> B["POST /rag/ask (SSE stream)"]
    B --> C["Ollama nomic-embed-text (query vector)"]
    C --> D[("Hybrid Search CTE: cosine <=> + keyword boost")]
    D --> E{"Best score >= threshold?"}
    E -- "Yes" --> F["Emit SSE event: citations + Assemble grounded prompt"]
    E -- "No" --> G["Emit empty citations + 'No matching past bug' prompt"]
    F --> H["Ollama qwen3.5:4b /api/chat (stream: true)"]
    G --> H
    H --> I["Stream SSE event: token chunks"]
    I --> J["Emit SSE event: done"]
```

**Recommended SSE Event Contract:**
- `event: citations` — JSON array of retrieved bugs (`id`, `title`, `framework`, `score`, `tags`) sent **before** text tokens so the UI can show source pills immediately.
- `event: token` — incremental text chunk from Ollama `{ delta: "..." }`.
- `event: done` — stream completion signal `{ grounded: boolean, latencyMs: number }`.
- `event: error` — structured error payload if Ollama is offline or times out.

*(Using `POST` with `fetch()` + `ReadableStream` on the frontend avoids URL length limits when pasting large stack traces, since browser `EventSource` only supports `GET`.)*

### C. Relearn Mode (Active Recall)

```mermaid
flowchart LR
    A["FE: Start Relearn Session"] --> B["Select bugs (framework / recent / random)"]
    B --> C["Ollama qwen3.5:4b (format: json, think: false)"]
    C --> D["Zod validate quiz payload"]
    D --> E["FE: Show question -> Reveal answer & source bug"]
```

---

## 5. Database Schema Design (Drizzle ORM + `pgvector`)

Requires PostgreSQL 16 with `pgvector` (`CREATE EXTENSION IF NOT EXISTS vector;`).

### `bugs` Table (MVP)

| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `serial` / `uuid` PK | Primary key used in citations (e.g., `BUG-12`) |
| `title` | `text` NOT NULL | Concise English title (LLM-generated) |
| `framework` | `text` NOT NULL | `"nestjs"`, `"nextjs"`, `"laravel"`, `"postgres"`, `"docker"`, `"other"` |
| `project` | `text` NULL | Optional project name provided by user |
| `errorLog` | `text` NOT NULL | Raw error log / stack trace |
| `solution` | `text` NOT NULL | Working fix / code snippet |
| `notes` | `text` NULL | Optional developer notes |
| `rootCause` | `text` NOT NULL | Short technical root cause (LLM-generated) |
| `explanationMy` | `text` NOT NULL | Burmese explanation with EN technical terms |
| `tags` | `text[]` NOT NULL | 2–5 lowercase keywords |
| `embedding` | `vector(768)` NOT NULL | Generated by `nomic-embed-text` |
| `createdAt` | `timestamp` NOT NULL | Default `now()` |
| `updatedAt` | `timestamp` NOT NULL | Default `now()` |

**Indexes to plan for:**
- **Vector index:** `HNSW` using `vector_cosine_ops` on `embedding` (great recall/speed once the table grows beyond a few hundred rows).
- **Keyword / filter indexes:** B-tree on `framework`, GIN on `tags` (and optional `tsvector` / `pg_trgm` GIN index for keyword boost).

**What text goes into `embedding`?**
Don't embed raw noise alone (timestamps, UUIDs, absolute paths). Embed a clean canonical template:
```text
Title: {title}
Framework: {framework}
Tags: {tags joined by ", "}
Root Cause: {root_cause}
Error: {truncated/cleaned error_log}
Fix: {solution}
```

**Future Chunking Note (`bug_chunks` table):**
For the MVP, 1 row in `bugs` = 1 vector (simple, fast, clean citations). Later, if you store very long logs or multi-file fixes that exceed `nomic-embed-text`'s effective context window, add a `bug_chunks(id, bug_id FK, chunk_index, content, embedding vector(768))` table and cite the parent `bug_id`.

### Local PostgreSQL (`docker-compose.yml`)

Same setup pattern as `smart-clipboard`:
```yaml
services:
  postgres:
    image: pgvector/pgvector:pg16
    container_name: dejabug_db
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password123
      POSTGRES_DB: dejabug
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```
*(If `smart-clipboard` is running on port `5432` at the same time, map DejaBug to `"5433:5432"`.)*

---

## 6. Packages to Install

Referenced against `C:\Users\ROG\Desktop\smart-clipboard` and checked against what is already installed in `DejaBug`.

### Backend (`backend-api/`)

**Already installed:** `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `reflect-metadata`, `rxjs`, `oxlint`, `prettier`, `vitest`, `typescript`, `@nestjs/cli`.

**Dependencies to install:**
```bash
npm install drizzle-orm pg zod @nestjs/config class-validator class-transformer helmet nestjs-pino pino-http @nestjs/swagger
```

**Dev dependencies to install:**
```bash
npm install -D drizzle-kit @types/pg @biomejs/biome
```

- **Why:**
  - `drizzle-orm` + `drizzle-kit` + `pg` + `@types/pg` — PostgreSQL access, `pgvector` `vector(768)` schema helper, migrations, and Drizzle Studio.
  - `zod` — runtime validation for Ollama structured JSON outputs and Relearn quiz payloads.
  - `@nestjs/config` — typed `.env` loading (`DATABASE_URL`, `OLLAMA_BASE_URL`, model names).
  - `class-validator` + `class-transformer` + `@nestjs/swagger` — NestJS request DTO validation and local API docs.
  - `helmet`, `nestjs-pino`, `pino-http` — security headers and structured logging.
  - `@biomejs/biome` — formatting and linting (matching `smart-clipboard`).
  - *No Ollama SDK needed* — use Node's native `fetch()` directly.

**`backend-api/package.json` scripts (matching `smart-clipboard`):**
```json
"format": "biome format --write .",
"lint": "biome lint .",
"check": "biome check .",
"check:fix": "biome check . --write",
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:push": "drizzle-kit push",
"db:studio": "drizzle-kit studio"
```

---

### Frontend (`frontend/`)

**Already installed:** `next` (16.5.3), `react` (19.3.1), `react-dom` (19.3.1), `tailwindcss` (4.3.3), `@tailwindcss/turbopack`, `eslint`, `eslint-config-next`, `typescript`.

**Dependencies to install:**
```bash
npm install @base-ui/react @hookform/resolvers animejs axios class-variance-authority clsx cmdk lucide-react next-themes react-hook-form react-markdown remark-gfm shadcn shiki sonner swr tailwind-merge tw-animate-css zod
```

**Dev dependencies to install:**
```bash
npm install -D @biomejs/biome
```

**`frontend/package.json` scripts (matching `smart-clipboard`):**
```json
"format": "biome format --write .",
"lint": "biome lint .",
"check": "biome check .",
"check:fix": "biome check . --write"
```

- **Why native `fetch()` over `axios` for RAG SSE streaming:**
  - `axios` (via `XMLHttpRequest` in the browser) buffers the full response and does **not** expose a clean `ReadableStream` (`response.body.getReader()`) for live Server-Sent Events (SSE) token streaming.
  - Native browser `EventSource` **does** stream SSE, but it only supports `GET` requests — not `POST` with a JSON body containing a large pasted stack trace.
  - Native `fetch()` supports `POST` + JSON body + `AbortController` (to cancel Ollama generation mid-stream) + `ReadableStream` to parse `event: citations`, `event: token`, `event: done` chunk by chunk.
  - *You can still keep `axios` for standard REST/CRUD calls (e.g., `/bugs`, `/relearn/generate`) if you prefer consistency with `smart-clipboard`.*
- **Why `react-markdown` + `remark-gfm`:**
  - Cleanly renders streamed RAG responses (code blocks, bullet points, tables, inline citations).
- **Why `shiki`:**
  - Crisp syntax highlighting for stored stack traces and solution snippets.
- **Why `animejs`:**
  - Lightweight animations for transitions, streaming/citation reveals, and Relearn card flips.

---

## 7. Next Steps

See [roadmap.md](./roadmap.md) for the step-by-step MVP build plan and RAG learning checkpoints.
