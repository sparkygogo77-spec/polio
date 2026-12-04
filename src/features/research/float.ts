"use client";
/**
 * 📄 PAPERVIEW (J, 4 Dec: "same workspace console and everything for while im looking at research from a program im
 * designing"): one report lifted off the workspace tabs as a paper that floats over the board; J drags it by its head,
 * resizes it by its corner, or docks it to a side. Where it stood is kept in this browser.
 */
import { create } from "zustand";

export type Dock = "free" | "left" | "right";
export type Float = { path: string | null; x: number; y: number; w: number; h: number; dock: Dock };

const KEY = "polio.research.float";
const START: Float = { path: null, x: 40, y: 56, w: 560, h: 640, dock: "free" };
const read = (): Float => {
  try {
    const v = { ...START, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Float>) };
    return [v.x, v.y, v.w, v.h].every(Number.isFinite) ? v : START;
  } catch { return START; }
};

export const useFloat = create<Float>(() => (typeof window === "undefined" ? START : read()));
if (typeof window !== "undefined") {
  useFloat.subscribe((s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* this tab only */ } });
}
