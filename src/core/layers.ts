"use client";
/**
 * 🧱 LAYERS (J, 28 Nov 2026: "the toast stacking with some pages all colliding is an issue").
 *
 * ONE LADDER. Every floating layer names its rung here instead of guessing a number, so a new card knows what it
 * sits over and under. Older layers still carry their own numbers; the rungs below match them, lowest first.
 *
 * ONE CORNER. Toasts and the naming cards share one stack at the bottom right (`Toaster.tsx` owns it; the naming
 * layer draws into its slot). The stack stands above whatever has buttons in that corner: an open round's foot row
 * (Choose / Tweak / Grid), the phone preview, the "what's new" card, the prompt box, and anything marked
 * `data-corner-avoid`. Everything floating renders through a portal to <body>, so its rung means what it says
 * (a layer drawn inside the top bar was trapped at rank 1 by the shell, under the round).
 */
import { create } from "zustand";

export const LAYERS = {
  /** The round drawn in the board's place (`AgentsManager.tsx`). */
  boardStage: 46,
  /** The left panel and side panels. */
  panel: 50,
  /** The bottom-right stack: toasts and naming cards. Over the round and panels, under menus and dialogs. */
  notices: 66,
  /** Right-click menus, popovers, selects. */
  menu: 70,
  /** Dialogs (`core/ui/dialog.tsx`): the dimmed backdrop, then the dialog. */
  dialogBackdrop: 75,
  dialog: 76,
  tooltip: 80,
  /** Pasted pictures over the board (`pasteup/PasteLayer.tsx`), then their bar. */
  pasteup: 86,
  pasteupBar: 87,
  markup: 90,
  news: 95,
  /** A round full screen (`RoundSwap.tsx`): over everything. */
  fullscreen: 2147483646,
} as const;

/** How many rows the corner shows at once; the rest fold into "N more". */
export const CORNER_MAX = 3;
/** How wide the corner's column is (a naming card is 340 px). */
export const CORNER_W = 360;

/** The corner stack's slot for cards that are not toasts, and how many naming cards are showing in it. */
type Corner = { slot: HTMLElement | null; cards: number };
export const useCorner = create<Corner>(() => ({ slot: null, cards: 0 }));
export const setCornerSlot = (slot: HTMLElement | null) => useCorner.setState((s) => (s.slot === slot ? s : { slot }));
export const setCornerCards = (cards: number) => useCorner.setState((s) => (s.cards === cards ? s : { cards }));

/** Whole boxes the corner stands above. */
const AVOID_BOXES = "[data-preview-window], [data-merge-news-card], [data-corner-avoid]";
/** Places whose buttons the corner stands above (an open round's foot row, the prompt box). */
const AVOID_IN = "[data-board-stage], [data-terminal-line]";
const PRESSABLE = "button, input, textarea, select, a[href], [role=button], label";

/** The corner's room: `lift` px above the bottom edge, and no higher than `ceil` px from the top. */
export type CornerRoom = { lift: number; ceil: number };

/**
 * Where the corner stack may stand so it covers no button in its column. Row controls in the lower part of the
 * screen (an open round's Choose / Tweak / Grid, the preview's buttons) push it up; row controls in the upper part
 * (the round's own top row) hold it down. A whole picture that is a button is not a row it must clear.
 */
export function cornerRoom(width: number = CORNER_W, height = 0): CornerRoom {
  if (typeof window === "undefined") return { lift: 8, ceil: 56 };
  const W = window.innerWidth, H = window.innerHeight, left = W - Math.max(width, 120) - 12, mid = H * 0.5;
  const top = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--topbar-h")) || 48;
  let ceil = top + 8;
  const low: DOMRect[] = [];
  const inColumn = (r: DOMRect) => r.width > 0 && r.height > 0 && r.right > left && r.left < W && r.bottom > 0 && r.top < H;
  const take = (r: DOMRect) => {
    if (!inColumn(r)) return;
    if (r.bottom > mid) low.push(r);
    else ceil = Math.max(ceil, Math.round(r.bottom + 8));
  };
  document.querySelectorAll<HTMLElement>(AVOID_BOXES).forEach((e) => { const r = e.getBoundingClientRect(); if (r.bottom > mid) take(r); });
  document.querySelectorAll<HTMLElement>(AVOID_IN).forEach((host) => {
    if (host.matches(PRESSABLE)) take(host.getBoundingClientRect());
    host.querySelectorAll<HTMLElement>(PRESSABLE).forEach((e) => { if (e.offsetHeight > 0 && e.offsetHeight <= 64) take(e.getBoundingClientRect()); });
  });
  /* From the bottom up: only what the stack, as tall as it is, would land on pushes it higher. */
  let lift = 8;
  for (const r of low.sort((a, b) => b.bottom - a.bottom)) {
    const from = H - lift - height, to = H - lift;
    if (r.bottom > from && r.top < to) lift = Math.round(H - r.top + 8);
  }
  return { lift: Math.min(lift, Math.round(H * 0.6)), ceil };
}

/** True while a round is open in the board's place: the corner then shows one naming card, not two. */
export const roundOpen = () => typeof document !== "undefined" && !!document.querySelector("[data-board-stage]");

/**
 * What sits over the corner when it is open: a round full screen, or a dialog (dialogs dim the whole screen).
 * Named, not hit-tested: a hit test every quarter second made a board part's measured place flap by 4 px.
 */
const COVERS = "[data-swap]:not([data-swap-in-stage]), [role=dialog][data-state=open], [role=alertdialog][data-state=open]";

/** True when `el` cannot be seen because something in `COVERS` is open over it. */
export function isCovered(el: Element | null): boolean {
  if (typeof document === "undefined" || !el) return false;
  for (const c of document.querySelectorAll(COVERS)) if (!c.contains(el) && !el.contains(c)) return true;
  return false;
}
