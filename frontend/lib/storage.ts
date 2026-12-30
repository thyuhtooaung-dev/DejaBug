import type { RagHistoryEntry, RelearnStats } from "./types";

const RAG_HISTORY_KEY = "dejabug:rag-history:v1";
const RELEARN_STATS_KEY = "dejabug:relearn-stats:v1";
const MAX_HISTORY_ITEMS = 20;

export function loadRagHistory(): RagHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RAG_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as RagHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveRagHistoryEntry(entry: RagHistoryEntry): RagHistoryEntry[] {
  const existing = loadRagHistory().filter((item) => item.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(RAG_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearRagHistory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(RAG_HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function loadRelearnStats(): RelearnStats {
  if (typeof window === "undefined") {
    return { totalReviews: 0, lastReviewDate: null, streakDays: 0 };
  }
  try {
    const raw = window.localStorage.getItem(RELEARN_STATS_KEY);
    if (!raw) return { totalReviews: 0, lastReviewDate: null, streakDays: 0 };
    const parsed = JSON.parse(raw) as Partial<RelearnStats>;
    return {
      totalReviews: Number(parsed.totalReviews ?? 0),
      lastReviewDate:
        typeof parsed.lastReviewDate === "string"
          ? parsed.lastReviewDate
          : null,
      streakDays: Number(parsed.streakDays ?? 0),
    };
  } catch {
    return { totalReviews: 0, lastReviewDate: null, streakDays: 0 };
  }
}

export function recordReviewCount(count: number): RelearnStats {
  const prev = loadRelearnStats();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000)
    .toISOString()
    .slice(0, 10);

  let nextStreak = prev.streakDays;
  if (prev.lastReviewDate === today) {
    nextStreak = Math.max(1, prev.streakDays);
  } else if (prev.lastReviewDate === yesterday) {
    nextStreak = prev.streakDays + 1;
  } else {
    nextStreak = 1;
  }

  const next: RelearnStats = {
    totalReviews: prev.totalReviews + count,
    lastReviewDate: today,
    streakDays: nextStreak,
  };

  try {
    window.localStorage.setItem(RELEARN_STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}
