"use client";
/** 🧱 SANDROUNDS: which round is out in the sandbox, what J mixed and marked on it (kept in this browser). */
import { create } from "zustand";
import type { Mix, Quality } from "./rules";
import { toggleMix } from "./rules";

const THREE = "polio.sandrounds.three.v1", MIX = "polio.sandrounds.mix.v1", MARKS = "polio.sandrounds.marks.v1";
const read = <T,>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? d; } catch { return d; } };
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* this visit only */ } };

/** A kept mark-up: what MARK3D saves, how many marks, and how the model was turned when they were drawn. */
export type KeptMarks = { saved: unknown; n: number; turn: number[] };

export const useSandRounds = create<{
  /** The round out now (a slide's id), the option on the anvil, and whether the grid or one model is in view. */
  open: string | null; key: string; view: "grid" | "one";
  /** A round asked for by its takes' files, until a sandbox takes it. */
  want: { urls: string[]; at: number; /** ⭐ RATEPLUS: the very round and option, when the page knows them (two rounds may share a file). */ id?: string; key?: string; /** 🎭 SKINFIT: straight into your hand, playing */ play?: boolean } | null;
  /** 🎭 SKINFIT: an option of a held thing shows its three views (by itself, in your hands, on you), not the anvil. */
  three: boolean;
  /** ⭐ RATEPLUS: the one type of thing in view of a round that has several ("" for all of them). */
  type: Record<string, string>;
  mix: Record<string, Mix>; marks: Record<string, KeptMarks>;
  /** Cards J closed (by quality, or "new"), this visit. */
  shut: string[];
}>()(() => ({ open: null, key: "", view: "grid", want: null, three: typeof window === "undefined" ? true : read(THREE, false), type: {}, mix: typeof window === "undefined" ? {} : read(MIX, {}), marks: typeof window === "undefined" ? {} : read(MARKS, {}), shut: [] }));

export const wantRound = (urls: string[]) => useSandRounds.setState({ want: { urls, at: Date.now() } });
export const askRoundFor = (id: string, key: string, play = false) => useSandRounds.setState((s) => (s.want ? { want: { ...s.want, id, key, play } } : {}));
export const setThree = (three: boolean) => { useSandRounds.setState({ three }); keep(THREE, three); };
export const closeRound = () => useSandRounds.setState({ open: null, key: "" });
/** 🎪 SANDSTAGE: the sandboxes J has already been met in, this visit. */
export const met = new WeakSet<object>();
export const shutCard = (id: string) => useSandRounds.setState((s) => ({ shut: [...s.shut, id] }));
export const openCards = () => useSandRounds.setState({ shut: [] });
export function pressMix(round: string, q: Quality, key: string) {
  const mix = { ...useSandRounds.getState().mix, [round]: toggleMix(useSandRounds.getState().mix[round] ?? {}, q, key) };
  useSandRounds.setState({ mix }); keep(MIX, mix);
}
export const markKey = (round: string, key: string) => `${round}/${key}`;
export function keepMarksOf(round: string, key: string, m: KeptMarks | null) {
  const marks = { ...useSandRounds.getState().marks }, k = markKey(round, key);
  if (m && m.n) marks[k] = m; else if (marks[k]) delete marks[k]; else return;
  useSandRounds.setState({ marks }); keep(MARKS, marks);
}
