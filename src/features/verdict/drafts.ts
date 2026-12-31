"use client";
/** 🎚 RATESEND: J's marks not sent yet, kept in this browser through a reload; and the rounds he took back. */
import { create } from "zustand";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { dropRows, putDraft, type Draft, type Drafts } from "./draftRules";

const KEY = "polio.round.drafts", BACK_KEY = "polio.round.tookback";
const parse = <T,>(k: string, empty: T): T => { if (typeof window === "undefined") return empty; try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T | null) ?? empty; } catch { return empty; } };
export const useDrafts = create<{ all: Drafts }>()(() => ({ all: parse<Drafts>(KEY, {}) }));
let otherTab = false;
/** True while the drafts change because another tab changed them: that tab saves them, this one only shows them. */
export const fromOtherTab = (): boolean => otherTab;
const keep = (all: Drafts) => { useDrafts.setState({ all }); saveSmall(KEY, JSON.stringify(all)); };

/** Changes one option's draft. `null` takes it away. */
export function setDraft(question: string, option: string, patch: Partial<Draft> | null) {
  const all = useDrafts.getState().all, was = all[question]?.[option];
  keep(putDraft(all, question, option, patch ? { ...was, at: was?.at ?? Date.now(), ...patch } : null));
}
/** A tag, scale, reason or part changed: the option has something to send. */
export const touchDraft = (question: string, option: string) => setDraft(question, option, {});
export const clearDrafts = (rows: readonly { question: string; option: string }[]) => keep(dropRows(useDrafts.getState().all, rows));
export const restoreDrafts = (rows: readonly { question: string; option: string; draft: Draft }[]) => keep(rows.reduce((a, r) => putDraft(a, r.question, r.option, r.draft), useDrafts.getState().all));

/** Rounds he took back: the feed shows them open until he sends again. */
export const tookBack = (): string[] => parse<string[]>(BACK_KEY, []);
export function setTookBack(id: string, on: boolean) {
  const list = tookBack().filter((x) => x !== id);
  saveSmall(BACK_KEY, JSON.stringify(on ? [...list, id].slice(-60) : list));
}

if (typeof window !== "undefined") {
  restoreSmall(KEY, (t) => { try { useDrafts.setState({ all: JSON.parse(t) as Drafts }); } catch { /* none */ } });
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    otherTab = true;
    try { useDrafts.setState({ all: parse<Drafts>(KEY, {}) }); } finally { otherTab = false; }
  });
}
