"use client";
/**
 * 🧰 SANDPANELS (J, 9 Dec: "seperate all the panes and make them icons in the top left that i can toggle so i dont have
 * them all there and just collapsed, give each panel an icon"): which of the sandbox's panels are open, remembered in
 * this browser. Each icon in the top-left column opens or shuts its own panel; nothing is open until he opens it, so
 * the sliders and numbers only show once he opens that panel.
 *
 * The two big tools ("wide": the Rage Bull lab and the animation map) pull over the sandbox's left side, one at a time.
 */
import { create } from "zustand";

export const PANELS_KEY = "polio.sandbox.panels.v1";
export type Wide = "bull" | "animmap";
export const WIDES: Wide[] = ["bull", "animmap"];

/** One panel in or out of the open list (it opens at the end, so the newest is lowest). */
export function flipOpen(open: readonly string[], id: string): string[] {
  return open.includes(id) ? open.filter((x) => x !== id) : [...open, id];
}

type Saved = { open: string[]; wide: Wide | null };
function read(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(PANELS_KEY) ?? "null") as Partial<Saved> | null;
    return { open: Array.isArray(v?.open) ? v!.open.filter((x): x is string => typeof x === "string") : [], wide: WIDES.includes(v?.wide as Wide) ? (v!.wide as Wide) : null };
  } catch { return { open: [], wide: null }; }
}
function keep(s: Saved) { try { localStorage.setItem(PANELS_KEY, JSON.stringify(s)); } catch { /* this visit only */ } }

type Store = Saved & {
  loaded: boolean;
  load: () => void;
  flip: (id: string) => void;
  close: (id: string) => void;
  setWide: (w: Wide | null) => void;
};

export const usePanels = create<Store>((set, get) => ({
  open: [], wide: null, loaded: false,
  load: () => { if (!get().loaded) set({ ...read(), loaded: true }); },
  flip: (id) => { const open = flipOpen(get().open, id); set({ open }); keep({ open, wide: get().wide }); },
  close: (id) => { const open = get().open.filter((x) => x !== id); set({ open }); keep({ open, wide: get().wide }); },
  setWide: (wide) => { set({ wide }); keep({ open: get().open, wide }); },
}));

/** From Home: open one of the big tools in the sandbox (true when a sandbox is there to open it in). */
export function openWideInSandbox(w: Wide, sandboxOpen: boolean): boolean {
  if (!sandboxOpen) return false;
  usePanels.getState().load();
  usePanels.getState().setWide(w);
  return true;
}
