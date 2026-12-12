"use client";
/**
 * ⭐ RATEPLUS: the scales, reasons and parts J gave each option, kept in this browser, and sent with the option's rating.
 * A change goes to the chat as one row when he leaves the sheet (or 12 s after his last press); a rating or a Pick takes them along at once.
 */
import { create } from "zustand";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { levelOfScore } from "@/features/verdict/verdictRules";
import { sendVerdict, setMoreOf, tickedOf, useTicked, useVerdicts } from "@/features/verdict/verdictStore";
import { EMPTY, hasRates, rateWords, readRates, type Kind, type RatedOption, type Rates } from "./rateRules";

const KEY = "polio.rounds.rates.v1", MOST = 800, PAUSE = 12_000;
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
  return a.options.map((o) => ({ key: o.key, label: o.label, desc: o.desc, score: v[o.question]?.[o.key]?.score, rates: ratesOf(all, o.question, o.key) }));
}

const waits = new Map<string, ReturnType<typeof setTimeout>>();
/* Every row that goes takes the option's scales along, so one still waiting has nothing left to say. */
setMoreOf((question, option) => {
  const k = id(question, option), t = waits.get(k);
  if (t) { clearTimeout(t); waits.delete(k); }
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
  const was = waits.get(k);
  if (was) clearTimeout(was);
  waits.set(k, setTimeout(() => void sendRates(question, option), PAUSE));
}

/** The option's row with no new overall number: his rating or Pick as it stands; with neither, what the two scales come to. */
export function sendRates(question: string, option: string): Promise<string> {
  const m = useVerdicts.getState().all[question]?.[option], r = ratesOf(useRates.getState().all, question, option);
  const given = [r.concept, r.execution].filter((n): n is number => n != null);
  const level = m?.level ?? (given.length ? levelOfScore(Math.round(given.reduce((a, b) => a + b, 0) / given.length)) : "again");
  return sendVerdict(question, option, level, m?.words ?? "", { answer: false, score: m?.score, tags: tickedOf(useTicked.getState().all, question, option) });
}

/** He is done with this option: what still waits goes now. */
export function flushRates(question: string, option: string) { if (waits.has(id(question, option))) void sendRates(question, option); }

if (typeof window !== "undefined") {
  restoreSmall(KEY, (t) => { try { const v = JSON.parse(t) as Record<string, unknown>; useRates.setState({ all: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, readRates(x)])) }); } catch { /* none */ } });
  window.addEventListener("storage", (e) => { if (e.key === KEY) useRates.setState({ all: read() }); });
  /* leaving the page: what waits goes in the outbox now, and goes out when he is back */
  window.addEventListener("pagehide", () => { for (const k of [...waits.keys()]) { const at = k.lastIndexOf("\u0001"); void sendRates(k.slice(0, at), k.slice(at + 1)); } });
}
