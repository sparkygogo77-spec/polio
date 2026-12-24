"use client";
/**
 * 🎞 ANIMCOURSE (J, 10 Dec 2026: "every time the helper is restarted generate new simulated environments of the mobs"):
 * the seed every home ground is made from. It is the moment the Helper started (`/health` → `started`), so the grounds
 * stay the same while the Helper runs and are all new after a restart. With no Helper to ask (or one from before this
 * change) it is a number kept for this visit, and the panel says so.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";

export type GroundSeed = { seed: number; from: "helper" | "visit"; at: number | null };
const KEY = "polio.animcourse.seed";

function visitSeed(): number {
  try {
    const kept = Number(sessionStorage.getItem(KEY));
    if (kept > 0) return kept;
    const made = Math.floor(Math.random() * 2 ** 31) + 1;
    sessionStorage.setItem(KEY, String(made));
    return made;
  } catch { return 20261210; }
}

export const useGroundSeed = create<GroundSeed & { asked: boolean }>(() => ({ seed: 1, from: "visit", at: null, asked: false }));
/** For tests and J's console: a seed of his own. */
export const setGroundSeed = (s: GroundSeed) => useGroundSeed.setState({ ...s, asked: true });

/** Asks the Helper when it started, once a page (and again when the map is opened later: a restart is then seen). */
let last = 0;
export async function askGroundSeed(): Promise<void> {
  if (typeof window === "undefined") return;
  const forced = (window as unknown as { __groundSeed?: GroundSeed }).__groundSeed;
  if (forced) { setGroundSeed(forced); return; }
  if (Date.now() - last < 20_000 && useGroundSeed.getState().asked) return;
  last = Date.now();
  if (!useGroundSeed.getState().asked) useGroundSeed.setState({ seed: visitSeed(), from: "visit", at: null, asked: true });
  const stop = new AbortController(), timer = window.setTimeout(() => stop.abort(), 2500);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/health`, { cache: "no-store", signal: stop.signal });
    if (!r.ok) return;
    const j = (await r.json()) as { started?: unknown };
    if (typeof j.started === "number" && j.started > 0) useGroundSeed.setState({ seed: Math.floor(j.started / 1000), from: "helper", at: j.started, asked: true });
  } catch { /* no Helper here: the visit's seed stays */ } finally { window.clearTimeout(timer); }
}
