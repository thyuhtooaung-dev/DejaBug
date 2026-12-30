export const FRAMEWORKS = [
  "nestjs",
  "nextjs",
  "laravel",
  "postgres",
  "docker",
  "other",
] as const;

export type Framework = (typeof FRAMEWORKS)[number];

export interface PublicBug {
  id: number;
  title: string;
  framework: string;
  project: string | null;
  errorLog: string;
  solution: string;
  notes: string | null;
  rootCause: string;
  explanationMy: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateBugPayload {
  errorLog: string;
  solution: string;
  project?: string;
  notes?: string;
}

export interface UpdateBugPayload {
  title?: string;
  framework?: Framework;
  project?: string | null;
  errorLog?: string;
  solution?: string;
  notes?: string | null;
  rootCause?: string;
  explanationMy?: string;
  tags?: string[];
}

export interface RagCitation {
  id: number;
  title: string;
  framework: string;
  tags: string[];
  score: number;
}

export interface RagDonePayload {
  grounded: boolean;
  latencyMs: number;
}

export interface StreamRagAskHandlers {
  onCitations: (citations: RagCitation[]) => void;
  onToken: (delta: string) => void;
  onDone: (payload: RagDonePayload) => void;
  onError: (message: string) => void;
}

export interface RagHistoryEntry {
  id: string;
  query: string;
  framework: Framework | "all";
  answer: string;
  citations: RagCitation[];
  grounded: boolean;
  latencyMs: number | null;
  createdAt: string;
}

export interface RelearnCard {
  bugId: number;
  title: string;
  framework: string;
  question: string;
  hint: string;
  answer: string;
  takeawayMy: string;
}

export type RecallRating = "again" | "hard" | "good" | "easy";

export interface RelearnStats {
  totalReviews: number;
  lastReviewDate: string | null;
  streakDays: number;
}
