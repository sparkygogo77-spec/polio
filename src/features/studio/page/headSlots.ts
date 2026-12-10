"use client";
import * as React from "react";

/**
 * 🏠 HOMEHUB2 (J's drag mode, 10 Dec 07:59, moves 5-11): two places in the top bar's head, one before the build
 * cycle and one after it. The Outside models keys stand in the first and Focus's three keys in the second, so the
 * C-Panel's Focus row is gone. Each owner portals itself in while a place is on screen and stays where it was
 * (the panel) when there is none, as on a phone-width bar.
 */
export type HeadSlot = "before" | "after";

const places: Record<HeadSlot, HTMLElement | null> = { before: null, after: null };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

/** The ref for a place's element (`<span ref={headSlotRef("before")} />`). */
const refs: Record<HeadSlot, (el: HTMLElement | null) => void> = {
  before: (el) => { if (places.before !== el) { places.before = el; tell(); } },
  after: (el) => { if (places.after !== el) { places.after = el; tell(); } },
};
export const headSlotRef = (which: HeadSlot) => refs[which];

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The place's element while the top bar shows it, else null. */
export function useHeadSlot(which: HeadSlot): HTMLElement | null {
  return React.useSyncExternalStore(subscribe, () => places[which], () => null);
}
