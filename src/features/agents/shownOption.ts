/**
 * 🎯 PANELPICKS (CARDLINE part 5, J's Mark up 29 Nov): the option of an open question or round that is on screen now,
 * so Tweak and a line typed to the chat carry it (and the question) as context. Set by the swap view; null when none.
 */
import { create } from "zustand";

export type Shown = { id: string; key: string; label: string } | null;
export const useShownOption = create<{ shown: Shown }>(() => ({ shown: null }));
export const setShownOption = (shown: Shown) => useShownOption.setState({ shown });

/** The context line a typed prompt carries: the question, and the option on screen when it belongs to that question. */
export function questionContext(about: { id: string; title: string }, shown: Shown): string {
  const opt = shown && shown.id === about.id ? `, looking at ${shown.key.toUpperCase()} (${shown.label})` : "";
  return `about "${about.title}" (${about.id})${opt}`;
}
