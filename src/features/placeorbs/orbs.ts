/**
 * 🔮 PLACE: FEATURES J ASKED FOR WITH NO PLACE COME UP AS ORBS (J, 18 Nov 2026: "The features that i ask for that have
 * NO placement should come up as orbs that are placeable and stretchable ... they should turn into subes on drop as a
 * square that becomes stretchable into what the next updates saves and makes the in prompted markup of guidance").
 *
 * The coordinator's `handovers/marks-status.json` (served read-only by the Helper at `/lanes/marks`, 🌱 GROW) marks a
 * feature with no place given as `"placement": "none"`. Each one is an orb at the edge of the Builder; J drops it where
 * the feature should live, stretches the square, and Send posts it as one Mark up edit of kind `place`.
 *
 * This half is pure (no page), so a check can run it on its own; the squares J has placed live in this browser.
 */
import { create } from "zustand";
import type { Box } from "@/features/markup/geometry";

export type MarkGroup = { id: string; title: string; state?: string; placement?: string };
export type Orb = { id: string; title: string };

/** States that mean the feature is already on the board, or will never be: no orb for those. */
const DONE = new Set(["live", "dropped"]);

/** The orbs: every group the coordinator says has no place, not finished, once each. */
export function orbsOf(groups: readonly unknown[] | null | undefined): Orb[] {
  const seen = new Set<string>();
  const out: Orb[] = [];
  for (const raw of groups ?? []) {
    const g = (raw ?? {}) as Partial<MarkGroup>;
    if (typeof g.id !== "string" || !g.id || typeof g.title !== "string" || seen.has(g.id)) continue;
    if (g.placement !== "none" || DONE.has(String(g.state ?? ""))) continue;
    seen.add(g.id);
    out.push({ id: g.id, title: g.title.trim() });
  }
  return out;
}

/** The size J stretched it to, in whole screen pixels. */
export const sizeWords = (b: Pick<Box, "w" | "h">) => `${Math.round(b.w)}×${Math.round(b.h)}`;
/** The line the coordinator reads: "Put <title> here, <w>×<h>". */
export const placeWords = (title: string, b: Pick<Box, "w" | "h">) => `Put ${title} here, ${sizeWords(b)}`;

/** A dropped orb's first square: this size, centred where it was let go, kept on screen. */
export const SQUARE = 160;
export const MIN_SIDE = 40;
export function squareAt(x: number, y: number, view: { w: number; h: number }, side = SQUARE): Box {
  const s = Math.min(side, view.w, view.h);
  return { x: Math.round(Math.max(0, Math.min(view.w - s, x - s / 2))), y: Math.round(Math.max(0, Math.min(view.h - s, y - s / 2))), w: s, h: s };
}

export type Grip = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
/** The box after dragging one handle by (dx, dy): the opposite edges stay put, never thinner than `MIN_SIDE`. */
export function stretch(b: Box, grip: Grip, dx: number, dy: number): Box {
  let { x, y, w, h } = b;
  if (grip.includes("e")) w = Math.max(MIN_SIDE, w + dx);
  if (grip.includes("s")) h = Math.max(MIN_SIDE, h + dy);
  if (grip.includes("w")) { const nw = Math.max(MIN_SIDE, w - dx); x += w - nw; w = nw; }
  if (grip.includes("n")) { const nh = Math.max(MIN_SIDE, h - dy); y += h - nh; h = nh; }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** The one edit a placed square sends (format 3, kind `place`). */
export function placeEdit(orb: Orb, box: Box, targets: readonly Record<string, unknown>[], pageBox?: Box): Record<string, unknown> {
  return { kind: "place", group: orb.id, words: placeWords(orb.title, box), targets: [...targets], box, ...(pageBox ? { pageBox } : {}), after: [] };
}

/* ---------------------------------------------------------------- the squares J placed (this browser) */

/** A square on screen: being stretched (`sent` unset), or sent and waiting for the next update to build it there. */
export type Placed = { id: string; title: string; box: Box; sent?: string };
type PlaceState = { placed: Placed[]; put: (p: Placed) => void; drop: (id: string) => void; keepOnly: (ids: readonly string[]) => void };

const KEY = "polio.placeorbs.v1";
const load = (): Placed[] => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((p) => p && typeof p.id === "string" && p.box) : []; } catch { return []; }
};
const save = (placed: Placed[]) => { try { localStorage.setItem(KEY, JSON.stringify(placed)); } catch { /* private window: kept for this visit only */ } };

export const usePlaced = create<PlaceState>((set, get) => ({
  placed: typeof window === "undefined" ? [] : load(),
  put: (p) => { const placed = [...get().placed.filter((x) => x.id !== p.id), p]; save(placed); set({ placed }); },
  drop: (id) => { const placed = get().placed.filter((x) => x.id !== id); save(placed); set({ placed }); },
  /** A sent square stays until the coordinator gives its feature a place (it is no longer an orb in the file). */
  keepOnly: (ids) => { const keep = new Set(ids); const placed = get().placed.filter((x) => keep.has(x.id)); if (placed.length !== get().placed.length) { save(placed); set({ placed }); } },
}));
