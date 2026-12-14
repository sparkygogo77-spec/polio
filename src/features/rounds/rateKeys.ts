"use client";
/**
 * 🎚 RATESEND (J, 14 Dec 2026: "let me rate wtih my keyboard numbers and swap with the keys when im on the models
 * toswap"): on a round, 1 to 9 rate the option in view and 0 is a 10; ← → go to the next option. Never while he types.
 * The score is a draft like a pressed one: it goes with the round's Send.
 */
import * as React from "react";
import { setDraft } from "@/features/verdict/drafts";
import { scoreOfKey } from "@/features/verdict/verdictRules";

/** Said quietly where a round is rated. */
export const KEYS_HINT = "keys: 1 to 9 rate, 0 is 10, ← → next";

/** What a key press means on a round: a score, a step, or nothing (he is typing, or it is another shortcut). */
export function rateKeyOf(e: KeyboardEvent): { score: number } | { step: 1 | -1 } | null {
  const t = e.target as HTMLElement | null;
  if (e.ctrlKey || e.metaKey || e.altKey || (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable))) return null;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") return { step: e.key === "ArrowRight" ? 1 : -1 };
  const score = e.repeat ? null : scoreOfKey(e.key);
  return score ? { score } : null;
}
export const rateByKey = (question: string, option: string, score: number) => setDraft(question, option, { score, at: Date.now() });

/** The card or box under the pointer has the keys; a big view or the sandbox behind it leaves them alone. */
let owner: object | null = null;
export const keysTaken = (): boolean => owner !== null;

/** Keys for a round shown as a card or a box, while the pointer is on it (`on`). */
export function useRateKeys(on: boolean, o: { /** null: no option in view, or a word question. */ rate: ((score: number) => void) | null; step: (by: 1 | -1) => void }) {
  const live = React.useRef(o);
  live.current = o;
  React.useEffect(() => {
    if (!on) return;
    const me = {};
    owner = me;
    const down = (e: KeyboardEvent) => {
      const k = owner === me ? rateKeyOf(e) : null;
      if (!k || ("score" in k && !live.current.rate)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if ("score" in k) live.current.rate!(k.score); else live.current.step(k.step);
    };
    window.addEventListener("keydown", down, true);
    return () => { window.removeEventListener("keydown", down, true); if (owner === me) owner = null; };
  }, [on]);
}
