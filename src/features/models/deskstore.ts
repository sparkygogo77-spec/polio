"use client";
/**
 * 🎛 ROUNDDESK: what J chose in a round, kept in this browser and shared by the C-Panel's round boxes and the model
 * view: the pick (a right press), the mix (a part of each kind from the take he liked it on) and the colours he gave
 * parts. Submit round sends it all to the coordinator in one note (the rules and words: roundmix.ts).
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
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
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    if (r.ok) return "";
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    return j?.error ?? `The Helper said ${r.status}`;
  } catch { return "Kept here: the Helper is not running, so the coordinator has not got it yet."; }
}

/** Submit round: the pick as the round's choice (when it is one of its options), then the whole note. "" when both went. */
export async function submitRound(round: string, pickKey: string, text: string): Promise<string> {
  if (pickKey) { const why = await press({ kind: "choose", target: round, option: pickKey }); if (why) return why; }
  const why = await press({ kind: "note", target: round, text });
  if (!why) { const sent = { ...useRoundDesk.getState().sent, [round]: new Date().toISOString() }; useRoundDesk.setState({ sent }); keep(SENT_KEY, sent); }
  return why;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === PICKS_KEY) useRoundDesk.setState({ picks: read(PICKS_KEY, {}) });
    if (e.key === MIX_KEY) useRoundDesk.setState({ mix: read(MIX_KEY, {}) });
    if (e.key === COLOURS_KEY) useRoundDesk.setState({ colours: read(COLOURS_KEY, {}) });
  });
}
