import type {
  CreateBugPayload,
  Framework,
  PublicBug,
  RagCitation,
  RagDonePayload,
  RelearnCard,
  StreamRagAskHandlers,
  UpdateBugPayload,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) {
      return data.message.join(", ");
    }
    if (typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
  } catch {
    // Fall back to HTTP status text
  }
  return `Request failed (${response.status})`;
}

export async function fetchBugs(): Promise<PublicBug[]> {
  const response = await fetch(`${API_BASE_URL}/bugs`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return (await response.json()) as PublicBug[];
}

export async function fetchBug(id: number): Promise<PublicBug> {
  const response = await fetch(`${API_BASE_URL}/bugs/${id}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return (await response.json()) as PublicBug;
}

export async function ingestBug(payload: CreateBugPayload): Promise<PublicBug> {
  const response = await fetch(`${API_BASE_URL}/bugs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return (await response.json()) as PublicBug;
}

export async function updateBug(
  id: number,
  payload: UpdateBugPayload,
): Promise<PublicBug> {
  const response = await fetch(`${API_BASE_URL}/bugs/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return (await response.json()) as PublicBug;
}

export async function deleteBug(
  id: number,
): Promise<{ deleted: true; id: number }> {
  const response = await fetch(`${API_BASE_URL}/bugs/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return (await response.json()) as { deleted: true; id: number };
}

export async function generateRelearnCards(params: {
  count?: number;
  framework?: Framework;
}): Promise<RelearnCard[]> {
  const response = await fetch(`${API_BASE_URL}/relearn/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const data = (await response.json()) as { cards?: RelearnCard[] };
  return Array.isArray(data.cards) ? data.cards : [];
}

function dispatchSseBlock(rawBlock: string, handlers: StreamRagAskHandlers) {
  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of rawBlock.split("\n")) {
    const trimmed = line.trimEnd();
    if (trimmed.startsWith("event:")) {
      eventName = trimmed.slice(6).trim();
    } else if (trimmed.startsWith("data:")) {
      dataLines.push(trimmed.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return;

  const rawData = dataLines.join("\n");
  try {
    const parsed = JSON.parse(rawData) as unknown;

    if (eventName === "citations" && Array.isArray(parsed)) {
      handlers.onCitations(parsed as RagCitation[]);
    } else if (
      eventName === "token" &&
      parsed &&
      typeof parsed === "object" &&
      "delta" in parsed
    ) {
      handlers.onToken(String((parsed as { delta: unknown }).delta));
    } else if (eventName === "done" && parsed && typeof parsed === "object") {
      handlers.onDone(parsed as RagDonePayload);
    } else if (
      eventName === "error" &&
      parsed &&
      typeof parsed === "object" &&
      "message" in parsed
    ) {
      handlers.onError(String((parsed as { message: unknown }).message));
    }
  } catch {
    handlers.onError("Malformed SSE payload received from server.");
  }
}

export async function streamRagAsk(params: {
  query: string;
  framework?: Framework;
  limit?: number;
  signal?: AbortSignal;
  handlers: StreamRagAskHandlers;
}): Promise<void> {
  const { query, framework, limit = 5, signal, handlers } = params;

  const response = await fetch(`${API_BASE_URL}/rag/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      query,
      limit,
      ...(framework ? { framework } : {}),
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(await parseErrorMessage(response));
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      if (block.trim()) {
        dispatchSseBlock(block, handlers);
      }
    }
  }

  if (buffer.trim()) {
    dispatchSseBlock(buffer, handlers);
  }
}
