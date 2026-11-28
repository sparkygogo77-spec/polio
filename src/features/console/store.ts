"use client";
/**
 * 🕹 CONSOLE: the console's own settings, kept per browser: the height J dragged it to, whether it is folded, whether
 * the outputs above it show, and its material (the look J picks from the picture round).
 */
import { create } from "zustand";

export type ConsoleLook = "copper" | "ice" | "ruby";
export const LOOKS: ConsoleLook[] = ["copper", "ice", "ruby"];
const KEY = "polio:console";

type Kept = { height: number | null; folded: boolean; outputs: boolean; look: ConsoleLook };
const read = (): Kept => {
  const base: Kept = { height: null, folded: false, outputs: true, look: "copper" };
  if (typeof window === "undefined") return base;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    return v ? { ...base, ...v, look: LOOKS.includes(v.look as ConsoleLook) ? (v.look as ConsoleLook) : "copper" } : base;
  } catch { return base; }
};

/* The first paint is the server's (no storage there), so what this browser kept is read once the page has woken up:
   React does not repaint an attribute that differs on waking, so reading it at load left the server's copper. */
export const useConsole = create<Kept>(() => ({ height: null, folded: false, outputs: true, look: "copper" }));
let woke = false;
export const wakeConsole = () => { if (woke) return; woke = true; useConsole.setState(read()); };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(useConsole.getState())); } catch { /* private window */ } };
export const setConsole = (p: Partial<Kept>) => { useConsole.setState(p); keep(); };
