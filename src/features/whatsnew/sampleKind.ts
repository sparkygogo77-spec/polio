/*
 * 🖼 PASTEPIC2 (J, 11 Dec 2026: "whats new needs to actually take me to every example"). About half the lines are about
 * a thing that only exists while a chat is doing it: a question waiting, a note, a chat at work, a creature in the
 * sandbox. With none on this PC right now, a press shows a made-up feed with one of each (`demos.tsx`), the line's own
 * kind first and lit; the dashed "nearest place" stays only for a line that fits none of these.
 */

/** The line a demo is shown for (its words, J's "where" words, the part it names). */
export interface DemoFor { words: string; in?: string; where?: string }

export type SampleKind = "question" | "note" | "running" | "creature";

export const KIND_NAME: Record<SampleKind, string> = { question: "a question waiting", note: "a note", running: "a chat at work", creature: "a creature in the sandbox" };

/**
 * Which made-up thing shows a line, from where it says it lives (`in`, and the part it names); null for a line that is
 * none of them. The line's own words are read only when it names no place: they mention questions, notes and mobs in
 * passing far too often ("the Helper strip", "Focus's keys") to say where a line lives.
 */
export function sampleKind(it: DemoFor): SampleKind | null {
  const s = (it.in || it.where ? `${it.in ?? ""} ${it.where ?? ""}` : it.words).toLowerCase();
  if (/sandbox|\bmobs?\b|creature|\bsea\b|hunts|held\b|game look|generated land|world-(size|fog)|animation map/.test(s)) return "creature";
  if (/question|qbox|pane-asks|picture round|\bround\b|verdict|option|answer|swap-/.test(s)) return "question";
  if (/\bnotes?\b|note-|letter|stack/.test(s)) return "note";
  if (/chat pane|terminal|token|usage|gauge|\bpane\b|line'?s? grid|the line\b|typ(e|ing)|running|studio|nano banana|gemini|iterations|coordinator/.test(s)) return "running";
  return null;
}
