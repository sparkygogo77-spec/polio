"use client";
/**
 * 📐 FIT (J, 18 Nov 2026): the thin bar under an Interface's Screens board that scrolls it left and right.
 *
 * The pane keeps `no-bars` (J wants no bar down the design background), so the sideways bar is its own strip under
 * the pane: a native scroller as wide as the pane, holding a spacer as wide as what the pane scrolls across, and kept
 * in step with the pane both ways. Dragging it, the wheel with Shift and a trackpad's sideways swipe all move the
 * same `scrollLeft`.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";

export const SIDE_BAR_H = 10;

export function SideScrollBar() {
  const bar = React.useRef<HTMLDivElement>(null);
  const [span, setSpan] = React.useState(0);
  React.useEffect(() => {
    const el = bar.current;
    const pane = el?.parentElement?.querySelector<HTMLElement>("[data-studio-pane]");
    if (!el || !pane) return;
    const measure = () => setSpan(pane.scrollWidth);
    /* Each follows the other only when they differ, so the echo of a follow is a no-op. */
    const fromPane = () => { if (Math.abs(el.scrollLeft - pane.scrollLeft) > 0.5) el.scrollLeft = pane.scrollLeft; };
    const fromBar = () => { if (Math.abs(pane.scrollLeft - el.scrollLeft) > 0.5) pane.scrollLeft = el.scrollLeft; };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(pane);
    /* The board's own width follows its screens and the zoom, inside a pane whose box does not change: one read of
       `scrollWidth` every half second catches it (a read, not a reflow, on an idle page). */
    const tick = shownInterval(measure, 500);
    pane.addEventListener("scroll", fromPane, { passive: true });
    el.addEventListener("scroll", fromBar, { passive: true });
    return () => { ro.disconnect(); window.clearInterval(tick); pane.removeEventListener("scroll", fromPane); el.removeEventListener("scroll", fromBar); };
  }, []);
  return (
    <div ref={bar} data-side-scroll="" aria-label="Scroll the board left and right" className="relative z-[1] w-full shrink-0 overflow-x-auto overflow-y-hidden" style={{ height: SIDE_BAR_H }}>
      <div style={{ width: span, height: 1 }} />
    </div>
  );
}
