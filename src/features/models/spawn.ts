"use client";
/**
 * 🦶 GROUNDUP (J, 2 Dec: "I should also be able to force the crab to do one of the questions or spawn in a model starting
 * with the animation i clicked on it from then it acts like any other added model to the sandbox"): a question's option
 * row asks here; the model view that holds the sandbox takes the ask: a model already in it does that clip ("Do it"),
 * another one is added starting on it ("Spawn"), then lives like any added model. With no sandbox open, the take opens
 * alone and starts on the clip.
 */
import { create } from "zustand";

export type SpawnAsk = { name: string; url: string; clip: string; at: number };
type SpawnState = {
  /** The ask not yet taken by a model view. */
  ask: SpawnAsk | null;
  /** The files standing in the open sandbox now (an option row says "Do it" for those). */
  here: string[];
};
export const useSpawn = create<SpawnState>(() => ({ ask: null, here: [] }));

/** An option row's press. */
export function spawnAsk(take: { name: string; url: string }, clip: string) {
  useSpawn.setState({ ask: { ...take, clip, at: Date.now() } });
}
/** A model view takes the ask (the first to take it wins); null when there is none or another took it. */
export function takeSpawn(at?: number): SpawnAsk | null {
  const a = useSpawn.getState().ask;
  if (!a || (at !== undefined && a.at !== at)) return null;
  useSpawn.setState({ ask: null });
  return a;
}
/** Two addresses of one file (the Helper's link, either encoding) are the same model. */
export function sameFile(a: string, b: string): boolean {
  const p = (u: string) => { try { return decodeURIComponent(new URL(u, "http://x").searchParams.get("path") ?? u); } catch { return u; } };
  return p(a).toLowerCase() === p(b).toLowerCase();
}
