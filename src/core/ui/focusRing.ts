"use client";
/**
 * 🪟 WORKSPACE5 (J, 1 Dec 2026: "I only want THREE on one screen max, and the others need to be off in the distance,
 * barely visible when you're focused on the main one; every action is for the focused one; to view or manipulate
 * another you cycle to it and put it in focus so it has most of the view").
 *
 * One ring for anything that stands side by side in the workspace (model columns, pieces, page tabs): the one in focus
 * takes most of the view, its two neighbours stand far back at the edges (small, dim), the rest are not drawn at all.
 * Cycling (Alt + ← / →, the wheel over a far one, a press on a far one) turns the ring with one smooth move.
 */
import * as React from "react";

/** Where pane `i` of `n` stands when `focus` is in front: 0 in front, -1 / 1 far back left / right, else not shown. */
export function ringSpot(i: number, focus: number, n: number): number {
  if (n < 2 || focus < 0) return 0;
  let d = i - focus;
  /* Round the ring the short way, so the last one stands left of the first. */
  if (n >= 3) { if (d > n / 2) d -= n; else if (d < -n / 2) d += n; }
  return d;
}
export const ringShown = (d: number) => Math.abs(d) <= 1;

/** The look of a pane at spot `d` inside a box it fills (position: absolute; inset: 0 on the pane). */
export function ringStyle(d: number): React.CSSProperties {
  const move = "transform 420ms cubic-bezier(.2,.8,.2,1), opacity 420ms ease, filter 420ms ease";
  if (d === 0) return { left: "11%", right: "11%", top: 0, bottom: 0, transform: "none", opacity: 1, zIndex: 3, transition: move };
  const side = Math.sign(d);
  if (Math.abs(d) === 1) {
    /* Far back: under half the size, dim, its inner edge tucked behind the one in front. */
    return { left: "11%", right: "11%", top: 0, bottom: 0, transform: `translateX(${side * 61}%) scale(.46)`, opacity: 0.32, filter: "saturate(.5) brightness(.75)", zIndex: 1, transition: move };
  }
  /* Further round: not drawn (visibility stops a model's render loop, `watchInFrame`). */
  return { left: "11%", right: "11%", top: 0, bottom: 0, transform: `translateX(${side * 90}%) scale(.3)`, opacity: 0, visibility: "hidden", pointerEvents: "none", zIndex: 0, transition: move };
}

/**
 * The ring's keys: Alt + ← / → turn it one step. Left to text boxes, and to anything that took the key first.
 * `on` false (nothing to cycle) listens to nothing; while `yieldTo` (a selector) is on the page, that ring has the keys.
 */
export function useRingKeys(on: boolean, turn: (by: 1 | -1) => void, yieldTo?: string) {
  const ref = React.useRef(turn);
  ref.current = turn;
  React.useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable)) return;
      if (document.querySelector("[data-markup-layer]") || (yieldTo && document.querySelector(yieldTo))) return;
      e.preventDefault();
      ref.current(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [on, yieldTo]);
}

/** The wheel over a far pane turns the ring toward it: one step a notch, never faster than the move. */
export function ringWheel(turn: (by: 1 | -1) => void) {
  let last = 0;
  return (spot: number) => {
    const now = performance.now();
    if (!spot || now - last < 380) return;
    last = now;
    turn(spot > 0 ? 1 : -1);
  };
}
