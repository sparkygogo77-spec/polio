"use client";
/**
 * 📐 FIT (J, 18 Nov 2026: "just make the board top out here and this big and extend down to the bottom and make it
 * left and right scrollable for the board here"; Pleo/handovers/open/board-fit-brief.md).
 *
 * On an Interface build the Screens board is a work surface, not a site: its frame starts where it starts, keeps the
 * width the fit gives it, and runs down to the foot of the pane, never stopping at a stock 900 with nebula under it.
 * Screens laid wider than the frame are reached by the pane's own sideways scroll (`StudioPage`, `page/sideScroll.tsx`).
 * A site's board is untouched: none of this runs unless the open build is an Interface.
 */
import * as React from "react";

/** The pane's height while `on` (0 when off, or before it is measured): how far down the board may fill. */
export function useRoomDown(ref: React.RefObject<HTMLElement | null>, on: boolean): number {
  const [room, setRoom] = React.useState(0);
  React.useEffect(() => {
    if (!on) { setRoom(0); return; }
    const pane = ref.current?.closest("[data-studio-pane]");
    if (!(pane instanceof HTMLElement)) return;
    const read = () => setRoom(pane.clientHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(pane);
    return () => ro.disconnect();
  }, [ref, on]);
  return room;
}

/** The right-most thing on the page, in page pixels: never less than the frame itself. */
export function rightMost(nodes: readonly { x: number; w: number }[], frameWidth: number): number {
  let r = frameWidth;
  for (const n of nodes) r = Math.max(r, n.x + n.w);
  return r;
}
