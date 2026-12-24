"use client";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  Loader2,
  RotateCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateRelearnCards } from "@/lib/api";
import { flipCard, revealStagger } from "@/lib/motion";
import { FRAMEWORKS, type Framework, type RelearnCard } from "@/lib/types";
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

export function RelearnDeck() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const [framework, setFramework] = useState<Framework | "all">("all");
  const [cards, setCards] = useState<RelearnCard[]>(SAMPLE_CARDS);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const current = cards[index] ?? null;

  useEffect(() => {
    revealStagger(rootRef.current, "[data-reveal]");
  }, []);

  const goToCard = useCallback((nextIndex: number) => {
    setIndex(nextIndex);
    setRevealed(false);
    setShowHint(false);
    requestAnimationFrame(() => flipCard(cardRef.current));
  }, []);

  const handleToggleReveal = useCallback(() => {
    setRevealed((prev) => !prev);
    requestAnimationFrame(() => flipCard(cardRef.current));
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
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
  }, [cards.length, current, goToCard, handleToggleReveal, index]);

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
      goToCard(0);
      toast.success(`Generated ${generated.length} review cards.`);
    } catch {
      toast.info("Showing sample deck until review generation is connected.");
      setCards(SAMPLE_CARDS);
      goToCard(0);
    } finally {
      setLoading(false);
    }
  }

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
        <span className="hidden text-xs text-muted-foreground sm:inline">
          Space to flip · Arrows to navigate
        </span>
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

      {current ? (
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
                  BUG-{String(current.bugId).padStart(2, "0")}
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
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleToggleReveal}
                  className="h-7 rounded-[4px] text-xs"
                >
                  {revealed ? (
                    <>
                      <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                      Hide Answer
                    </>
                  ) : (
                    <>
                      <Eye className="mr-1.5 h-3.5 w-3.5" />
                      Reveal Answer
                    </>
                  )}
                </Button>

                {!revealed ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowHint((v) => !v)}
                    className="h-7 rounded-[4px] text-xs"
                  >
                    {showHint ? "Hide Hint" : "Hint"}
                  </Button>
                ) : null}
              </div>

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
