"use client";
/**
 * 🖍 MARKNOTES (J, 13 Dec 2026: "make prompts like this floating or anywhere also type into my c panel so every prompt comes
 * in as notes"): a box anywhere in the Builder that takes J's words names itself here, and what he types shows at once as a
 * numbered note in the C-Panel's list (`NoteStack`), where he can change or drop it too.
 */
import * as React from "react";
import { create } from "zustand";

export interface FloatNote { key: string; where: string; words: string; set: (words: string) => void }
export const useFloatNotes = create<{ list: FloatNote[] }>(() => ({ list: [] }));

/** `where`: the box in two or three words ("the rating of C"). No words: no note. */
export function useFloatNote(key: string, where: string, words: string, set: (words: string) => void) {
  const put = React.useRef(set);
  put.current = set;
  React.useEffect(() => {
    const note: FloatNote = { key, where, words, set: (w) => put.current(w) };
    useFloatNotes.setState(({ list }) => {
      const at = list.findIndex((x) => x.key === key);
      if (!words.trim()) return at < 0 ? { list } : { list: list.filter((x) => x.key !== key) };
      return { list: at < 0 ? [...list, note] : list.map((x) => (x.key === key ? note : x)) };
    });
  }, [key, where, words]);
  React.useEffect(() => () => useFloatNotes.setState(({ list }) => ({ list: list.filter((x) => x.key !== key) })), [key]);
}
