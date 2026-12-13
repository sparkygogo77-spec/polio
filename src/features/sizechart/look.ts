import type * as React from "react";
import type { Cell } from "./chart";

export const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.18)", GOLD = "#ffcf5d", SANS = "Inter, system-ui, sans-serif";
/** What each answer means, in one colour and one letter (never colour alone). */
export const CELL: Record<Cell, { word: string; letter: string; colour: string }> = {
  kills: { word: "kills", letter: "K", colour: "#3fe08f" },
  loses: { word: "loses to", letter: "L", colour: "#ff6474" },
  avoids: { word: "avoids", letter: "A", colour: "#5ab4ff" },
  depends: { word: "could go either way with", letter: "?", colour: "#ffcf5d" },
};
export const box: React.CSSProperties = { border: `1px solid ${EDGE}`, borderRadius: 12 };
export const key = (on = false, off = false): React.CSSProperties => ({ height: 26, padding: "0 10px", borderRadius: 7, border: `1px solid ${on ? GOLD : EDGE}`, background: on ? "rgba(255,207,93,.16)" : "rgba(255,255,255,.04)", color: INK, opacity: off ? 0.4 : 1, font: `700 12px ${SANS}`, cursor: off ? "default" : "pointer", transition: "transform 90ms ease, border-color 120ms ease, background 120ms ease" });
/** A press gives under the finger. */
export const tap = {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.96)"; },
  onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; },
  onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; },
};
