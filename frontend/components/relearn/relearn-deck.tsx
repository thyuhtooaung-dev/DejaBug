"use client";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  RotateCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateRelearnCards } from "@/lib/api";
import { formatBugId } from "@/lib/format";
import { flipCard, revealStagger } from "@/lib/motion";
import { loadRelearnStats, recordReviewCount } from "@/lib/storage";
import {
  FRAMEWORKS,
  type Framework,
  type RecallRating,
  type RelearnCard,
  type RelearnStats,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const SAMPLE_CARDS: RelearnCard[] = [
  {
    bugId: 1,
    title: "NestJS ESM import extension fix",
    framework: "nestjs",
    question:
      'Your NestJS build throws ERR_MODULE_NOT_FOUND for \'./app.service\' after enabling "type": "module". What is the root cause and fix?',
    hint: "Check how TypeScript emits relative import specifiers under Node ESM.",
    answer:
      "Node ESM requires explicit file extensions. TypeScript emits './app.service' verbatim, so update relative imports to end with '.js' (e.g. './app.service.js').",
    takeawayMy:
      'package.json မှာ "type": "module" ဖွင့်ထားရင် relative import တိုင်း .js extension ထည့်ပေးရပါမယ်။',
  },
  {
    bugId: 2,
    title: "PostgreSQL port conflict on Docker localhost",
    framework: "postgres",
    question:
      "Your container is healthy, yet Drizzle Kit fails with password authentication failed on localhost:5432. What should you check first?",
    hint: "Another local service might already be bound to 5432.",
    answer:
      "Inspect listeners on port 5432. If a host Postgres service also listens there, remap the Docker container port (e.g. 5433:5432) and update DB_PORT.",
    takeawayMy:
      "Docker DB healthy ဖြစ်နေရက် auth error တက်ရင် host ပေါ်မှာ port 5432 ထပ်နေတတ်ပါတယ် — 5433 ပြောင်းသုံးပါ။",
  },
];

const RATING_OPTIONS: {
  rating: RecallRating;
  label: string;
  className: string;
}[] = [
  {
    rating: "again",
    label: "Again",
    className:
      "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20",
  },
  {
    rating: "hard",
    label: "Hard",
    className:
      "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20",
  },
  {
    rating: "good",
    label: "Good",
    className:
      "border-verified/40 bg-verified/10 text-verified hover:bg-verified/20",
  },
  {
    rating: "easy",
    label: "Easy",
    className: "border-border bg-secondary text-foreground hover:bg-accent",
  },
];

export function RelearnDeck() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const [framework, setFramework] = useState<Framework | "all">("all");
  const [cards, setCards] = useState<RelearnCard[]>(SAMPLE_CARDS);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [ratings, setRatings] = useState<Record<number, RecallRating>>({});
  const [sessionDone, setSessionDone] = useState(false);
  const [stats, setStats] = useState<RelearnStats>({
    totalReviews: 0,
    lastReviewDate: null,
    streakDays: 0,
  });

  const current = cards[index] ?? null;

  useEffect(() => {
    revealStagger(rootRef.current, "[data-reveal]");
    setStats(loadRelearnStats());
  }, []);

  const goToCard = useCallback((nextIndex: number) => {
    setSessionDone(false);
    setIndex(nextIndex);
    setRevealed(false);
    setShowHint(false);
    requestAnimationFrame(() => flipCard(cardRef.current));
  }, []);

  const handleToggleReveal = useCallback(() => {
    setRevealed((prev) => !prev);
    requestAnimationFrame(() => flipCard(cardRef.current));
  }, []);

  function handleRate(rating: RecallRating) {
    const nextRatings = { ...ratings, [index]: rating };
    setRatings(nextRatings);

    if (index < cards.length - 1) {
      goToCard(index + 1);
    } else {
      const updated = recordReviewCount(cards.length);
      setStats(updated);
      setSessionDone(true);
    }
  }

  function handleRestart() {
    setRatings({});
    goToCard(0);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        sessionDone
      ) {
        return;
      }
      if (e.code === "Space" && current) {
        e.preventDefault();
        handleToggleReveal();
      } else if (e.code === "ArrowRight" && index < cards.length - 1) {
        goToCard(index + 1);
      } else if (e.code === "ArrowLeft" && index > 0) {
        goToCard(index - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cards.length, current, goToCard, handleToggleReveal, index, sessionDone]);

  async function handleGenerate() {
    setLoading(true);
    try {
      const generated = await generateRelearnCards({
        count: 5,
        framework: framework === "all" ? undefined : framework,
      });
      if (generated.length === 0) {
        toast.info("No saved bugs found for this filter.");
        return;
      }
      setCards(generated);
      setRatings({});
      goToCard(0);
      toast.success(`Generated ${generated.length} review cards.`);
    } catch {
      toast.info("Showing sample deck until the API server is running.");
      setCards(SAMPLE_CARDS);
      setRatings({});
      goToCard(0);
    } finally {
      setLoading(false);
    }
  }

  const ratingCounts = Object.values(ratings).reduce<
    Record<RecallRating, number>
  >(
    (acc, r) => {
      acc[r] += 1;
      return acc;
    },
    { again: 0, hard: 0, good: 0, easy: 0 },
  );

  const confidentPct =
    cards.length > 0
      ? Math.round(
          ((ratingCounts.good + ratingCounts.easy) / cards.length) * 100,
        )
      : 0;

  return (
    <div ref={rootRef} className="space-y-6">
      <header
        data-reveal
        className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4"
      >
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
            Relearn
          </h1>
          <p className="text-sm text-muted-foreground">
            Review past root causes with active recall flashcards.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-card px-2.5 py-1 font-mono text-[11px]">
            <Flame className="h-3.5 w-3.5 text-primary" />
            {stats.streakDays}d streak
          </span>
          <span className="rounded-[4px] border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
            {stats.totalReviews} reviewed
          </span>
        </div>
      </header>

      <div
        data-reveal
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setFramework("all")}
            className={cn(
              "rounded-[3px] px-2.5 py-1 text-xs transition-colors",
              framework === "all"
                ? "bg-primary font-medium text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            All
          </button>
          {FRAMEWORKS.map((fw) => (
            <button
              key={fw}
              type="button"
              onClick={() => setFramework(fw)}
              className={cn(
                "rounded-[3px] px-2.5 py-1 text-xs capitalize transition-colors",
                framework === fw
                  ? "bg-primary font-medium text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {fw}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          onClick={handleGenerate}
          disabled={loading}
          className="h-8 rounded-[4px] text-xs"
        >
          {loading ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <RotateCw className="mr-1.5 h-3 w-3" />
              New Session
            </>
          )}
        </Button>
      </div>

      {sessionDone ? (
        <section
          data-reveal
          className="space-y-5 rounded-[6px] border border-border bg-card p-6"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-verified" />
            <div>
              <h2 className="text-lg font-semibold">Session complete</h2>
              <p className="text-xs text-muted-foreground">
                {confidentPct}% rated Good or Easy across {cards.length} cards
              </p>
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-verified transition-all duration-500"
              style={{ width: `${confidentPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {RATING_OPTIONS.map((opt) => (
              <div
                key={opt.rating}
                className="rounded-[4px] border border-border bg-background px-3 py-2.5"
              >
                <p className="text-[11px] text-muted-foreground">{opt.label}</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {ratingCounts[opt.rating]}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestart}
              className="h-8 rounded-[4px] text-xs"
            >
              Review Again
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleGenerate}
              disabled={loading}
              className="h-8 rounded-[4px] text-xs"
            >
              New Session
            </Button>
          </div>
        </section>
      ) : current ? (
        <div data-reveal className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Card{" "}
              <span className="font-mono tabular-nums text-foreground">
                {index + 1}
              </span>{" "}
              of {cards.length}
            </span>
            <div className="h-1 w-40 overflow-hidden rounded-full bg-border">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${((index + 1) / cards.length) * 100}%` }}
              />
            </div>
          </div>

          <article
            ref={cardRef}
            className="overflow-hidden rounded-[6px] border border-border bg-card"
          >
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-primary">
                  {formatBugId(current.bugId)}
                </span>
                <span className="text-border">/</span>
                <span className="capitalize text-muted-foreground">
                  {current.framework}
                </span>
              </div>
              <Link
                href={`/bugs/${current.bugId}`}
                className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-primary"
              >
                View Bug
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-5 p-6">
              <p className="text-base font-medium leading-relaxed text-foreground sm:text-lg">
                {current.question}
              </p>

              {showHint && !revealed ? (
                <div className="rounded-[4px] border border-border bg-background p-3 text-xs text-muted-foreground">
                  <span className="mr-1.5 font-medium text-primary">Hint:</span>
                  {current.hint}
                </div>
              ) : null}

              {revealed ? (
                <div className="space-y-3 border-t border-border pt-5">
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-verified">
                      Answer
                    </p>
                    <p className="text-sm leading-relaxed text-foreground">
                      {current.answer}
                    </p>
                  </div>

                  <div className="rounded-[4px] border border-primary/30 bg-primary/[0.04] p-3.5">
                    <p className="mb-1 text-xs font-medium text-primary">
                      Burmese Note
                    </p>
                    <p className="text-sm leading-relaxed text-foreground">
                      {current.takeawayMy}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-secondary/20 px-4 py-3">
              {revealed ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-[11px] text-muted-foreground">
                    Rate recall:
                  </span>
                  {RATING_OPTIONS.map((opt) => (
                    <button
                      key={opt.rating}
                      type="button"
                      onClick={() => handleRate(opt.rating)}
                      className={cn(
                        "rounded-[4px] border px-2.5 py-1 text-xs font-medium transition-colors",
                        opt.className,
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleToggleReveal}
                    className="h-7 rounded-[4px] text-xs text-muted-foreground"
                  >
                    <EyeOff className="mr-1 h-3 w-3" />
                    Hide
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleToggleReveal}
                    className="h-7 rounded-[4px] text-xs"
                  >
                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                    Reveal Answer
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowHint((v) => !v)}
                    className="h-7 rounded-[4px] text-xs"
                  >
                    {showHint ? "Hide Hint" : "Hint"}
                  </Button>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={index === 0}
                  onClick={() => goToCard(index - 1)}
                  className="h-7 rounded-[4px] px-2 text-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={index >= cards.length - 1}
                  onClick={() => goToCard(index + 1)}
                  className="h-7 rounded-[4px] px-2 text-xs"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </article>
        </div>
      ) : null}
    </div>
  );
}
