"use client";
/**
 * 🏠 HOMEHUB5 (J, 11 Dec 2026): which projects J has opened (the rest are marked new: "i need to know which are new and
 * ive never opened before") and which he has cut off Home ("a prune option to cutout rings/projects"). Kept in this
 * browser; a cut project is only off Home, never deleted, and Put back brings it again.
 */
import { create } from "zustand";
import { OPENED_KEY, PRUNED_KEY } from "./ringPlan";

const read = (key: string): string[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } };
const keep = (key: string, list: readonly string[]) => { try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* this visit only */ } };

type Marks = { opened: ReadonlySet<string>; pruned: ReadonlySet<string>; pruning: boolean };
export const useHomeMarks = create<Marks>()(() => ({
  opened: new Set(typeof window === "undefined" ? [] : read(OPENED_KEY)),
  pruned: new Set(typeof window === "undefined" ? [] : read(PRUNED_KEY)),
  pruning: false,
}));

export function markOpened(id: string) {
  const s = useHomeMarks.getState();
  if (s.opened.has(id)) return;
  const opened = new Set(s.opened).add(id);
  useHomeMarks.setState({ opened });
  keep(OPENED_KEY, [...opened]);
}
export function prune(id: string) {
  const pruned = new Set(useHomeMarks.getState().pruned).add(id);
  useHomeMarks.setState({ pruned });
  keep(PRUNED_KEY, [...pruned]);
}
export function putBack(id?: string) {
  const pruned = new Set(useHomeMarks.getState().pruned);
  if (id) pruned.delete(id); else pruned.clear();
  useHomeMarks.setState({ pruned });
  keep(PRUNED_KEY, [...pruned]);
}
export const togglePruning = () => useHomeMarks.setState((s) => ({ pruning: !s.pruning }));
