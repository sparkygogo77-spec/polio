"use client";
/**
 * 🧹 C117: where What's New stands. Its pill sat fixed in the bottom right corner, over Rig and View on the sandbox's bar. It keeps
 * to the corner on a plain page; with a model in view it stands above the bars there and left of the pane at the right.
 * Toasts stand above it (`data-corner-avoid`, `core/layers.ts`).
 */
import * as React from "react";
import { drawnBoxes, FOOT_BARS, liftOver, type Span } from "@/features/models/float/clear";

const EDGE = 16;
const PANES = "[data-behaviour-pane],[data-model-pane]";
export type NewsSpot = { right: number; bottom: number };

/** Pure: the corner spot for a pill `w` by `h` in a window `W` by `H`. */
export function newsSpot(W: number, H: number, w: number, h: number, bars: readonly Span[], panes: readonly Span[]): NewsSpot {
  let right = EDGE;
  for (const p of panes) if (p.right > W - right - w && p.left < W - right && p.bottom > H * 0.6 && p.left - 8 - w > W * 0.4) right = Math.round(W - p.left + 8);
  const bottom = liftOver(bars, { left: W - right - w, right: W - right }, h, H, EDGE);
  return { right, bottom: Math.min(bottom, Math.round(H * 0.6)) };
}

/** The spot now, read twice a second while the pill is up. */
export function useNewsSpot(el: React.RefObject<HTMLElement | null>, on: boolean, /** what is drawn there now (pill, card): measured again when it changes */ shape = ""): NewsSpot {
  const [spot, set] = React.useState<NewsSpot>({ right: EDGE, bottom: EDGE });
  React.useEffect(() => {
    if (!on) return;
    const read = () => {
      const r = el.current?.getBoundingClientRect();
      if (!r?.width) return;
      const n = newsSpot(window.innerWidth, window.innerHeight, r.width, r.height, drawnBoxes(document, FOOT_BARS), drawnBoxes(document, PANES));
      set((o) => (o.right === n.right && o.bottom === n.bottom ? o : n));
    };
    read();
    const t = window.setInterval(read, 500);
    window.addEventListener("resize", read);
    return () => { window.clearInterval(t); window.removeEventListener("resize", read); };
  }, [el, on, shape]);
  return spot;
}
