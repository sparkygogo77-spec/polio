"use client";
/**
 * 🎛 ROUNDDESK: what J chose in a round, kept in this browser and shared by the C-Panel's round boxes and the model
 * view: the pick (a right press), the mix (a part of each kind from the take he liked it on) and the colours he gave
 * parts. Submit round sends it all to the coordinator in one note (the rules and words: roundmix.ts).
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { readLanes, useLive } from "@/features/agents/feed";
import { isOpen } from "@/features/agents/lanes";
import { addToMix, type MixPart } from "./roundmix";

const PICKS_KEY = "polio.qcards.picks", MIX_KEY = "polio.rounddesk.mix", COLOURS_KEY = "polio.rounddesk.colours", SENT_KEY = "polio.rounddesk.sent";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { const v = JSON.parse(localStorage.getItem(key) ?? "null") as T | null; return v ?? fallback; } catch { return fallback; }
}
function keep(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* this page only */ } }

interface Desk {
  /** Box id (the round's id) → the picked file's path. */
  picks: Record<string, string>;
  /** Round id → the mix. */
  mix: Record<string, MixPart[]>;
  /** Take name → material → #rrggbb. */
  colours: Record<string, Record<string, string>>;
  /** Round id → when it was last submitted. */
  sent: Record<string, string>;
}

export const useRoundDesk = create<Desk>()(() => ({ picks: read(PICKS_KEY, {}), mix: read(MIX_KEY, {}), colours: read(COLOURS_KEY, {}), sent: read(SENT_KEY, {}) }));

export function setPick(box: string, path: string) {
  const picks = { ...useRoundDesk.getState().picks };
  if (path) picks[box] = path; else delete picks[box];
  useRoundDesk.setState({ picks }); keep(PICKS_KEY, picks);
}
export function mixPart(round: string, take: string, part: string) {
  const mix = { ...useRoundDesk.getState().mix, [round]: addToMix(useRoundDesk.getState().mix[round] ?? [], take, part) };
  useRoundDesk.setState({ mix }); keep(MIX_KEY, mix);
}
export function unmix(round: string, kind: string) {
  const mix = { ...useRoundDesk.getState().mix, [round]: (useRoundDesk.getState().mix[round] ?? []).filter((m) => m.kind !== kind) };
  useRoundDesk.setState({ mix }); keep(MIX_KEY, mix);
}
export function setColour(take: string, material: string, hex: string | null) {
  const all = useRoundDesk.getState().colours;
  const mine = { ...(all[take] ?? {}) };
  if (hex) mine[material] = hex; else delete mine[material];
  const colours = { ...all, [take]: mine };
  useRoundDesk.setState({ colours }); keep(COLOURS_KEY, colours);
}

async function press(body: Record<string, unknown>): Promise<string> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (r.ok) return "";
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    return j?.error ?? `The Helper said ${r.status}`;
  } catch { return "Kept here: the Helper is not running, so the coordinator has not got it yet."; }
}

/**
 * 🎛 ROUNDDESK 2 (J, 30 Nov: "its a waste of doing the pictures as a separate question if i already answered it in the
 * model view which is PREFERRED"): the open questions this round asks: the question with the round's own id, and each
 * set's question. Submit writes J's answer on them, so they read answered in Questions, the question bar and the C-Panel.
 */
export function questionsOfRound(round: string): string[] {
  const feed = useLive.getState().lanes.feed;
  if (!feed) return [];
  const r = feed.rounds?.find((x) => x.id === round);
  const ids = new Set([round, ...(r?.sets ?? []).map((s) => s.question ?? "").filter(Boolean)]);
  return feed.questions.filter((d) => ids.has(d.id) && isOpen(d)).map((d) => d.id);
}
async function answer(id: string, text: string): Promise<string> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/answer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, answer: text.length > MAX_ANSWER ? `${text.slice(0, MAX_ANSWER - 1)}…` : text }), cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (r.ok) return "";
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    return j?.error ?? `The Helper said ${r.status}`;
  } catch { return "Kept here: the Helper is not running, so the question is not answered yet."; }
}
/** The Helper's answer limit (helper/server/lanes.ts MAX_ANSWER). */
const MAX_ANSWER = 2000;

/** Submit round: the pick as the round's choice (when it is one of its options), the whole note, then the answer on its questions. "" when all went. */
export async function submitRound(round: string, pickKey: string, text: string): Promise<string> {
  if (pickKey) { const why = await press({ kind: "choose", target: round, option: pickKey }); if (why) return why; }
  for (const id of questionsOfRound(round)) { const why = await answer(id, `Answered in the model view.\n${text}`); if (why) return why; }
  const why = await press({ kind: "note", target: round, text });
  if (!why) { const sent = { ...useRoundDesk.getState().sent, [round]: new Date().toISOString() }; useRoundDesk.setState({ sent }); keep(SENT_KEY, sent); void readLanes(); }
  return why;
}

/** 🔨 ANVILFORGE: words for the chat that made a round, without answering it (Polish again, Send set). "" when it went. */
export async function noteRound(round: string, text: string): Promise<string> { const why = await press({ kind: "note", target: round, text }); if (!why) void readLanes(); return why; }

if (typeof window !== "undefined") {
  /* 🎚 RATESEND: a round he took back is not sent any more. */
  window.addEventListener("polio:took-back", (e) => { const sent = { ...useRoundDesk.getState().sent }; delete sent[(e as CustomEvent<string>).detail]; useRoundDesk.setState({ sent }); keep(SENT_KEY, sent); });
  window.addEventListener("storage", (e) => {
    if (e.key === PICKS_KEY) useRoundDesk.setState({ picks: read(PICKS_KEY, {}) });
    if (e.key === MIX_KEY) useRoundDesk.setState({ mix: read(MIX_KEY, {}) });
    if (e.key === COLOURS_KEY) useRoundDesk.setState({ colours: read(COLOURS_KEY, {}) });
    if (e.key === SENT_KEY) useRoundDesk.setState({ sent: read(SENT_KEY, {}) });
  });
}
