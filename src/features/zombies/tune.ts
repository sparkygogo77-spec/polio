"use client";
/**
 * 🧟 The Zombies sliders and switch, kept in this browser. A Mod Hub sandbox lays its own round and speed over J's
 * (`overrideZombies`): live now, never saved, and gone again at Reset. A slider he moves himself is his and is saved.
 * Apart from the HUD so Node runs it (tests/osw4-sandbox-truth.mjs).
 */
import { create } from "zustand";
import { TUNE_DEFAULT, type ZombieState, type ZombieTune } from "@/features/models/stage/zombies";

const KEY = "polio.sandbox.zombies.v1";
const readTune = (): ZombieTune => { try { return { ...TUNE_DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ZombieTune>) }; } catch { return TUNE_DEFAULT; } };

/** J's own sliders while a sandbox lies over them. */
let own: ZombieTune | null = null;
/** What he saved has been read into the store (the HUD does it once it is on the page). */
let loaded = false;

export const useZombies = create<{ on: boolean; tuneOpen: boolean; st: ZombieState | null; act: { reload: () => void; restart: () => void } | null; tune: ZombieTune; set: (p: Partial<{ on: boolean; tuneOpen: boolean }>) => void; setTune: (t: Partial<ZombieTune>) => void }>((set, get) => ({
  on: false, tuneOpen: false, st: null, act: null, tune: TUNE_DEFAULT,
  set: (p) => set(p),
  setTune: (t) => {
    loadZombies();
    const tune = { ...get().tune, ...t };
    if (own) own = { ...own, ...t };
    set({ tune });
    try { localStorage.setItem(KEY, JSON.stringify(own ?? tune)); } catch { /* private window */ }
  },
}));

/** Reads J's saved sliders, once; a sandbox lying over them stays. */
export function loadZombies() {
  if (loaded) return;
  loaded = true;
  useZombies.setState({ tune: readTune() });
}
export function overrideZombies(t: Partial<ZombieTune>) {
  loadZombies();
  own ??= useZombies.getState().tune;
  useZombies.setState({ tune: { ...own, ...t } });
}
export function clearZombiesOverride() {
  if (own) useZombies.setState({ tune: own });
  own = null;
}
