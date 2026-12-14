"use client";
/**
 * ⭐ RATEPLUS: the scales, reasons and parts J gave each option, kept in this browser, and sent with the option's rating.
 * 🎚 RATESEND: a change is a draft like the rating; it goes when he presses Send on the round.
 */
import { create } from "zustand";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { setMoreOf, useVerdicts } from "@/features/verdict/verdictStore";
import { touchDraft, useDrafts } from "@/features/verdict/drafts";
import { EMPTY, hasRates, rateWords, readRates, type Kind, type RatedOption, type Rates } from "./rateRules";

const KEY = "polio.rounds.rates.v1", MOST = 800;
const id = (question: string, option: string) => `${question}\u0001${option}`;
function read(): Record<string, Rates> {
  if (typeof window === "undefined") return {};
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Record<string, unknown> | null; return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, readRates(x)])) : {}; } catch { return {}; }
}
export const useRates = create<{ all: Record<string, Rates> }>()(() => ({ all: read() }));
export const ratesOf = (all: Record<string, Rates>, question: string, option: string): Rates => all[id(question, option)] ?? EMPTY;
export const hasRatesOf = (question: string, option: string): boolean => hasRates(ratesOf(useRates.getState().all, question, option));

/** The round an option belongs to, for what the round has taught (its best parts, the box count he wants). */
export interface RoundAbout { kind: Kind; options: readonly { question: string; key: string; label: string; desc?: string }[] }
const about = new Map<string, RoundAbout>();
export function setRoundAbout(a: RoundAbout) { for (const o of a.options) about.set(o.question, a); }
export function ratedOptions(a: RoundAbout): RatedOption[] {
  const all = useRates.getState().all, v = useVerdicts.getState().all;
  return a.options.map((o) => ({ key: o.key, label: o.label, desc: o.desc, score: useDrafts.getState().all[o.question]?.[o.key]?.score ?? v[o.question]?.[o.key]?.score, rates: ratesOf(all, o.question, o.key) }));
}

setMoreOf((question, option) => {
  const a = about.get(question);
  return rateWords(ratesOf(useRates.getState().all, question, option), { kind: a?.kind, ...(a ? { round: ratedOptions(a) } : {}) });
});

export function keepRates(question: string, option: string, r: Rates) {
  const k = id(question, option), all = { ...useRates.getState().all };
  delete all[k];
  if (hasRates(r)) all[k] = r;
  const keys = Object.keys(all);
  for (const old of keys.slice(0, Math.max(0, keys.length - MOST))) delete all[old];
  useRates.setState({ all });
  saveSmall(KEY, JSON.stringify(all)); // kept when the browser's storage is full too (📝 NOTEANSWER)
  touchDraft(question, option);
}

/** What the two scales come to, for an option with no overall number. */
export function scaleScore(question: string, option: string): number | null {
  const r = ratesOf(useRates.getState().all, question, option), given = [r.concept, r.execution].filter((n): n is number => n != null);
  return given.length ? Math.round(given.reduce((a, b) => a + b, 0) / given.length) : null;
}

if (typeof window !== "undefined") {
  restoreSmall(KEY, (t) => { try { const v = JSON.parse(t) as Record<string, unknown>; useRates.setState({ all: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, readRates(x)])) }); } catch { /* none */ } });
  window.addEventListener("storage", (e) => { if (e.key === KEY) useRates.setState({ all: read() }); });
}
