"use client";

import { animate, stagger } from "animejs";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function revealStagger(
  container: HTMLElement | null,
  selector = "[data-reveal]",
  delayMs = 0,
): void {
  if (!container) return;
  const targets = container.querySelectorAll<HTMLElement>(selector);
  if (targets.length === 0) return;

  if (prefersReducedMotion()) {
    for (const el of targets) {
      el.style.opacity = "1";
      el.style.transform = "none";
    }
    return;
  }

  animate(targets, {
    opacity: [0, 1],
    translateY: [10, 0],
    duration: 420,
    delay: stagger(38, { start: delayMs }),
    ease: "outExpo",
  });
}

export function slideInRows(
  container: HTMLElement | null,
  selector = "[data-row]",
): void {
  if (!container) return;
  const targets = container.querySelectorAll<HTMLElement>(selector);
  if (targets.length === 0 || prefersReducedMotion()) return;

  animate(targets, {
    opacity: [0, 1],
    translateX: [-8, 0],
    duration: 320,
    delay: stagger(28),
    ease: "outQuad",
  });
}

export function popElement(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  animate(el, {
    opacity: [0.35, 1],
    translateY: [6, 0],
    scale: [0.985, 1],
    duration: 300,
    ease: "outCubic",
  });
}

export function flipCard(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  animate(el, {
    opacity: [0.4, 1],
    rotateX: [-6, 0],
    translateY: [8, 0],
    duration: 360,
    ease: "outExpo",
  });
}
