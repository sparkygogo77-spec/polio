"use client";
/** ❓ PANEQ (J, 8 Dec 02:09): the backdrop under everything: the nebula, off (near black) or one plain colour. */
import { create } from "zustand";

export type Backdrop = "nebula" | "off" | "plain";
const KEY = "polio.backdrop";
const OFF = "#07060b";
const PLAIN = "#1d1934";

const read = (): { mode: Backdrop; colour: string } => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { mode?: string; colour?: string };
    return { mode: v.mode === "off" || v.mode === "plain" ? v.mode : "nebula", colour: /^#[0-9a-f]{6}$/i.test(v.colour ?? "") ? v.colour! : PLAIN };
  } catch { return { mode: "nebula", colour: PLAIN }; }
};

export const useBackdrop = create<{ mode: Backdrop; colour: string }>(() => read());
export const setBackdrop = (next: Partial<{ mode: Backdrop; colour: string }>) => {
  useBackdrop.setState(next);
  try { const { mode, colour } = useBackdrop.getState(); localStorage.setItem(KEY, JSON.stringify({ mode, colour })); } catch { /* this visit only */ }
};
/** The static colour to paint, or null while the nebula shows. */
export const backdropColour = (s: { mode: Backdrop; colour: string }) => (s.mode === "nebula" ? null : s.mode === "off" ? OFF : s.colour);
