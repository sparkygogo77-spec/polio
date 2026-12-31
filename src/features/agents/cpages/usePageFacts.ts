"use client";
/** 📑 PROPERPAGES: what the keys' thumbnails and counts are drawn from, gathered once for the whole panel. */
import * as React from "react";
import type { LaneChat } from "../lanes";
import { loadSentNotes, useSentNotes, isAnswered } from "../coordpanel/sentNotes";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { tok } from "../graph/tokenLay";
import { useKept } from "@/features/markup/kept";
import { STATE_TONE, starterColour } from "./agentchats/rules";
import { useAgentChats } from "./agentchats/store";
import { slices, type PageId } from "./pages";
import type { ThumbFacts } from "./Thumb";

export type Counts = Record<PageId, string>;
export interface FactsFrom { chats: readonly LaneChat[]; tones: ReadonlyMap<string, string>; asks: ThumbFacts["asks"]; start: number; lastAt: (id: string) => string; now: number }

/** When chat `id` last wrote, from the feed (a note is answered once its chat wrote after it). */
export const lastWrote = (chats: readonly LaneChat[]) => (id: string): string => { const m = chats.find((x) => x.id === id)?.messages; return m?.length ? String(m[m.length - 1]?.at ?? "") : ""; };

export function usePageFacts({ chats, tones, asks, start, lastAt, now }: FactsFrom): { facts: ThumbFacts; counts: Counts } {
  useTokensLive();
  const byId = useTokenStore((s) => s.byId);
  const sent = useSentNotes((s) => s.list);
  const waiting = useKept((s) => s.edits.length);
  const every = useAgentChats((s) => s.chats);
  React.useEffect(loadSentNotes, []);
  const mine = chats.map((x) => byId[x.id]).filter((c) => !!c);
  const usage = slices(mine, now);
  const spent = usage.reduce((a, n) => a + n, 0);
  return {
    facts: {
      chats: chats.map((x) => ({ id: x.id, state: x.state, tone: tones.get(x.id) ?? "#35c8ff" })),
      notes: [...sent].reverse().slice(0, 5).map((n) => ({ len: n.text.length, done: isAnswered(n, lastAt) })),
      asks, start, usage,
      agents: (every ?? []).slice(0, 4).map((x) => ({ id: x.id, tone: starterColour(x), edge: STATE_TONE[x.state] })),
    },
    counts: { chats: String(chats.length || ""), hub: "", agents: String(every?.filter((x) => x.state === "working").length || ""), notes: String(sent.length + waiting || ""), questions: String(asks.length || ""), start: String(start || ""), usage: spent ? tok(spent) : "" },
  };
}
