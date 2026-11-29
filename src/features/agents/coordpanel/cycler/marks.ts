/**
 * 🗂 QCARDS: how many Mark up sends each model has had, by its name, for the small number on each answer. Mark up on a
 * model says so with a `polio:markup-model` event ({ name }) once the Helper took the send; the counts are kept in
 * this browser (`polio.qcards.marks`).
 */
import { create } from "zustand";

export const MARKS_KEY = "polio.qcards.marks";
export const MARK_EVENT = "polio:markup-model";

const read = (): Record<string, number> => {
  try { const v = JSON.parse(localStorage.getItem(MARKS_KEY) ?? "{}") as Record<string, number>; return v && typeof v === "object" ? v : {}; } catch { return {}; }
};

export const useModelMarks = create<{ counts: Record<string, number> }>()(() => ({ counts: typeof window === "undefined" ? {} : read() }));

export function noteModelMark(name: string) {
  if (!name) return;
  const counts = { ...useModelMarks.getState().counts, [name]: (useModelMarks.getState().counts[name] ?? 0) + 1 };
  useModelMarks.setState({ counts });
  try { localStorage.setItem(MARKS_KEY, JSON.stringify(counts)); } catch { /* this page only */ }
}

if (typeof window !== "undefined") {
  window.addEventListener(MARK_EVENT, (e) => noteModelMark(String((e as CustomEvent<{ name?: unknown }>).detail?.name ?? "")));
  /* Another tab's send. */
  window.addEventListener("storage", (e) => { if (e.key === MARKS_KEY) useModelMarks.setState({ counts: read() }); });
}
