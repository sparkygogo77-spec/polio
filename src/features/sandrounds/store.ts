"use client";
/** 🧱 SANDROUNDS: which round is out in the sandbox, what J mixed and marked on it (kept in this browser). */
import { create } from "zustand";
import { keptEntries } from "@/core/otherTabs";
import type { Mix, Quality } from "./rules";
import { toggleMix } from "./rules";

const THREE = "polio.sandrounds.three.v1", MIX = "polio.sandrounds.mix.v1", MARKS = "polio.sandrounds.marks.v1", SEEDS = "polio.sandrounds.seeds.v1";
const read = <T,>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? d; } catch { return d; } };
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* this visit only */ } };

/** A kept mark-up: what MARK3D saves, how many marks, and how the model was turned when they were drawn. */
export type KeptMarks = { saved: unknown; n: number; turn: number[] };

/* Each round's own entry is changed over what the browser holds, so marks and mixes from another tab stay. */
const keptMix = keptEntries<Mix>(MIX, (): Record<string, Mix> => useSandRounds.getState().mix, (mix): void => useSandRounds.setState({ mix }));
const keptMarks = keptEntries<KeptMarks>(MARKS, (): Record<string, KeptMarks> => useSandRounds.getState().marks, (marks): void => useSandRounds.setState({ marks }));
const keptSeeds = keptEntries<number>(SEEDS, (): Record<string, number> => useSeeds.getState().all, (all): void => useSeeds.setState({ all }));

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
}>()(() => ({ open: null, key: "", view: "grid", want: null, three: typeof window === "undefined" ? true : read(THREE, false), type: {}, mix: keptMix.load(), marks: keptMarks.load(), shut: [] }));

/**
 * 🏠 HOMEFIX 3 (J, 17 Dec 2026: "we dont have real seed generation variations for these plots its preset"): each place a
 * round stands on (the crocodile pond, each fight's land) is made from a seed of its own, kept here. The first visit
 * draws one; "New seed" draws another; the same seed always makes the same place (`scene.ts` is pure in it).
 */
export const useSeeds = create<{ all: Record<string, number> }>()(() => ({ all: keptSeeds.load() }));
export const drawSeed = () => 1 + Math.floor(Math.random() * 999_998);
/** The seed a place is made from: its kept one, or a new one kept from now on. */
export function placeSeed(place: string): number {
  /* Another tab may have drawn one a moment ago. */
  const had = useSeeds.getState().all[place] ?? keptSeeds.latest()[place];
  return typeof had === "number" && Number.isFinite(had) ? had : newSeed(place);
}
/** A new seed for a place (or the one asked for), kept. */
export function newSeed(place: string, seed = drawSeed()): number {
  const drawn = Math.max(1, Math.floor(seed));
  keptSeeds.save({ ...useSeeds.getState().all, [place]: drawn });
  return drawn;
}

export const wantRound = (urls: string[]) => useSandRounds.setState({ want: { urls, at: Date.now() } });
export const askRoundFor = (id: string, key: string, play = false) => useSandRounds.setState((s) => (s.want ? { want: { ...s.want, id, key, play } } : {}));
export const setThree = (three: boolean) => { useSandRounds.setState({ three }); keep(THREE, three); };
export const closeRound = () => useSandRounds.setState({ open: null, key: "" });
/** 🎪 SANDSTAGE: the sandboxes J has already been met in, this visit. */
export const met = new WeakSet<object>();
export const shutCard = (id: string) => useSandRounds.setState((s) => ({ shut: [...s.shut, id] }));
export const openCards = () => useSandRounds.setState({ shut: [] });
export function pressMix(round: string, q: Quality, key: string) {
  keptMix.save({ ...useSandRounds.getState().mix, [round]: toggleMix(keptMix.latest()[round] ?? {}, q, key) });
}
export const markKey = (round: string, key: string) => `${round}/${key}`;
export function keepMarksOf(round: string, key: string, m: KeptMarks | null) {
  const marks = { ...useSandRounds.getState().marks }, k = markKey(round, key);
  if (m && m.n) marks[k] = m; else if (marks[k]) delete marks[k]; else return;
  keptMarks.save(marks);
}
