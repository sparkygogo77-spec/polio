"use client";
/** 📖 TERMTABS: J's words, kept in this browser under one key and shared by every message on screen. */
import * as React from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { termOf, type Term } from "./glossary";
import { FRESH, applyCheck, cleanTerms, closed, isDue, opened, rate, recall, type Answer, type Mode, type Rating, type Terms } from "./rules";

export const TERMS_KEY = "polio.terms.v1";

let state: Terms = FRESH, loaded = false;
/** The word whose tab is open: it stays marked until the tab shuts, whatever he rated it. */
let held: string | null = null;
export interface View { terms: Terms; held: string | null; ready: boolean }
let view: View = { terms: state, held, ready: false };
const SERVER: View = view;
const listeners = new Set<() => void>();
const tell = () => { view = { terms: state, held, ready: loaded }; for (const f of listeners) f(); };

function read() {
  try { state = cleanTerms(JSON.parse(window.localStorage.getItem(TERMS_KEY) ?? "null")); } catch { state = FRESH; }
  loaded = true;
}
function set(next: Terms) {
  if (next === state) return;
  state = next;
  try { window.localStorage.setItem(TERMS_KEY, JSON.stringify(state)); } catch { /* this visit only */ }
  tell();
}
/* Another tab of the Builder wrote: follow it. */
const onStorage = (e: StorageEvent) => { if (e.key === TERMS_KEY || e.key === null) { read(); tell(); } };
function subscribe(f: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(f);
  if (!loaded) { read(); tell(); }
  return () => { listeners.delete(f); if (!listeners.size) window.removeEventListener("storage", onStorage); };
}
export const useTerms = (): View => React.useSyncExternalStore(subscribe, () => view, () => SERVER);
export const termsNow = () => state;

export const dueIn = (v: View) => { const now = Date.now(); return (t: Term) => v.ready && (v.held === t.id || isDue(v.terms, t, now)); };

export const setMode = (mode: Mode) => set({ ...state, mode });
export function openTerm(id: string) { held = id; const before = state; set(opened(state, id)); if (before === state) tell(); }
/** `counts`: he shut it himself (✕, Esc, a press elsewhere), rather than the pointer moving on. */
export function shutTerm(id: string, rated: boolean, counts: boolean) {
  if (held === id) held = null;
  if (counts && !rated) set(closed(state, id, rated, Date.now()));
  tell();
}
export function rateTerm(id: string, n: Rating) { set(rate(state, id, n, Date.now())); void tellHelper(id, n); }
export const finishCheck = (answers: Record<string, Answer>) => set(applyCheck(state, answers, Date.now()));
export const answerRecall = (id: string, right: boolean) => set(recall(state, id, right, Date.now()));
/** Start over; how the words show is a look, not progress, so it stays. */
export const resetTerms = () => set({ ...FRESH, mode: state.mode });

/** The rating, for the coordinators to read his level from. Kept here either way, so a Helper that is off or older loses nothing. */
async function tellHelper(id: string, n: Rating) {
  const t = termOf(id);
  if (!t) return;
  try {
    await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(4000),
      body: JSON.stringify({ kind: "term-rate", target: id, score: n, topic: t.topic, level: state.levels[t.topic] }) });
  } catch { /* off: the store above has it */ }
}

/* Which side of the Learning Studio is up: the tab's "My words" link opens it on Words. */
let words = false;
const pageListeners = new Set<() => void>();
export const showWords = (on: boolean) => { words = on; for (const f of pageListeners) f(); };
export const useWordsShown = () => React.useSyncExternalStore((f) => { pageListeners.add(f); return () => { pageListeners.delete(f); }; }, () => words, () => false);
