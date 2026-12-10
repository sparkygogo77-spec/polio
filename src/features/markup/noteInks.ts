"use client";
/**
 * 📝 NOTES (J, 10 Dec 2026: "every time i prompt in the markup its red text, the coordinator should remember which prompt
 * im on A-z and have a coordinated color for each, it can be the same everytime let me change the note font colors"):
 * one colour per letter, A to Z, the same every time, shared by every note J writes: the coordinator's terminal line and
 * the notes stacked above it, the Builder's mark-up notes and the notes on a model. J can change any letter's colour
 * (the model bar's spectrum, or a press on a letter in the stack); his picks are kept in this browser.
 *
 * Letters run on across the kinds in the order the stack shows them (Builder marks, then model notes, then the lines
 * typed in the terminal), so a model note continues the letters instead of starting again at a red 1.
 */
import { create } from "zustand";
import { letterOf, DEFAULT_INKS, inkAt } from "./noteLetters";

export { letterOf, DEFAULT_INKS };

const KEY = "polio.noteInks.v1";

/** J's own colour per letter (index 0 = A); missing letters use the default. */
export const useNoteInks = create<{ own: Record<number, string>; loaded: boolean }>(() => ({ own: {}, loaded: false }));

export function loadNoteInks() {
  if (useNoteInks.getState().loaded || typeof window === "undefined") return;
  let own: Record<number, string> = {};
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    if (v && typeof v === "object" && !Array.isArray(v)) for (const [k, c] of Object.entries(v)) if (/^\d+$/.test(k) && typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)) own[Number(k)] = c.toLowerCase();
  } catch { own = {}; }
  useNoteInks.setState({ own, loaded: true });
}

/** A letter's colour now (0 = A). */
export const noteInk = (i: number): string => inkAt(i, useNoteInks.getState().own);

/** J's pick for one letter; `undefined` puts the default back. */
export function setNoteInk(i: number, hex: string | undefined) {
  loadNoteInks();
  const own = { ...useNoteInks.getState().own };
  const k = ((Math.floor(i) % 26) + 26) % 26;
  if (hex && /^#[0-9a-f]{6}$/i.test(hex)) own[k] = hex.toLowerCase(); else delete own[k];
  useNoteInks.setState({ own });
  try { localStorage.setItem(KEY, JSON.stringify(own)); } catch { /* this visit only */ }
}

/** The colour function, re-rendering when J changes a colour. */
export function useInk(): (i: number) => string {
  const own = useNoteInks((s) => s.own);
  if (typeof window !== "undefined" && !useNoteInks.getState().loaded) queueMicrotask(loadNoteInks);
  return (i: number) => inkAt(i, own);
}

/**
 * How many notes stand before the model notes and before the terminal's lines, so every kind continues the letters.
 * The C-Panel's stack publishes it (`coordpanel/NoteStack`); the model bar reads it.
 */
export const useNoteBase = create<{ marks: number; model: number }>(() => ({ marks: 0, model: 0 }));

/** The notes the C-Panel's stack shows now, in letter order (place 0 = A): what `@` in a prompt box offers first. */
export interface StackNote { i: number; words: string; kind: "mark" | "model" | "line" }
export const useStackNotes = create<{ list: StackNote[] }>(() => ({ list: [] }));
