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

/**
 * 📋 QHUB2 (J, 29 Nov: "when questions come up i want them routed here into the chat with my main coordinator"): the
 * option the coordinator chat's question card asked the board to show. The swap view follows it (and starts on it);
 * `n` changes on every press, so pressing the same letter again still lands.
 */
export type Want = { id: string; key: string; n: number } | null;
export const useWantOption = create<{ want: Want }>(() => ({ want: null }));
export const wantOption = (id: string, key: string) => useWantOption.setState((s) => ({ want: { id, key, n: (s.want?.n ?? 0) + 1 } }));

/**
 * 💬 QHUB4 (J, 29 Nov ~06:15: "questions still small?"): the option a question opens big on, filling the board with no
 * press first: the chat's pick, else the first. Null when it opens as it always did (a round's grid, or no pictures).
 */
export function bigOnOpen(kind: string, options: { key: string; picture?: string; pick?: boolean }[]): string | null {
  if (kind !== "question" || !options.some((o) => !!o.picture)) return null;
  return (options.find((o) => o.pick) ?? options[0])?.key ?? null;
}
