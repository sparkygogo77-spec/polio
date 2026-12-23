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
export type NewsSpot = { right: number; bottom: number; maxHeight?: number };

/** Pure: the corner spot for a pill `w` by `h` in a window `W` by `H`. */
export function newsSpot(W: number, H: number, w: number, h: number, bars: readonly Span[], panes: readonly Span[], tools: readonly Span[] = []): NewsSpot {
  let right = EDGE;
  for (const p of panes) if (p.right > W - right - w && p.left < W - right && p.bottom > H * 0.6 && p.left - 8 - w > W * 0.4) right = Math.round(W - p.left + 8);
  const col = { left: W - right - w, right: W - right };
  const bottom = Math.min(liftOver(bars, col, h, H, EDGE), Math.round(H * 0.6));
  // Cap the scrolling list at the toolbar even after it shrinks. Testing
  // for overlap with its current height would alternate between two sizes.
  const top = Math.max(0, ...tools.filter(b => b.left < col.right && b.right > col.left).map(b => b.bottom));
  return top ? { right, bottom, maxHeight: Math.max(120, Math.floor(H - bottom - top - 8)) } : { right, bottom };
}

/** The spot now, read twice a second while the pill is up. */
export function useNewsSpot(el: React.RefObject<HTMLElement | null>, on: boolean, /** what is drawn there now (pill, card): measured again when it changes */ shape = ""): NewsSpot {
  const [spot, set] = React.useState<NewsSpot>({ right: EDGE, bottom: EDGE });
  React.useLayoutEffect(() => {
    if (!on) return;
    const read = () => {
      const r = el.current?.getBoundingClientRect();
      if (!r?.width) return;
      const tools = drawnBoxes(document, "[data-highlight-target=rating],[data-one-panel-models],[data-behaviour-pane]");
      const n = newsSpot(window.innerWidth, window.innerHeight, r.width, r.height, drawnBoxes(document, FOOT_BARS), drawnBoxes(document, PANES), tools);
      set((o) => (o.right === n.right && o.bottom === n.bottom && o.maxHeight === n.maxHeight ? o : n));
    };
    read();
    const t = window.setInterval(read, 500);
    window.addEventListener("resize", read);
    return () => { window.clearInterval(t); window.removeEventListener("resize", read); };
  }, [el, on, shape]);
  return spot;
}
