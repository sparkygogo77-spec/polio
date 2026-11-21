"use client";
/**
 * ONE INTERFACE PIECE ON ITS OWN (🔍 FOCUS, J 20 Nov 2026: "if there was a
 * singular thing being worked on I would like the background to not be there
 * and allow the single item selected to be the primary focus ... a cycle type
 * of wheel that maybe slides the two pieces into frame properly and is zoomed
 * in to fit instead of smaller on the board which is mainly for positioning").
 *
 * Focus is a way of LOOKING at the board, never a second document: the same
 * parts, drawn by the same board, with every other part left out, the page
 * frame not drawn, and the piece zoomed to fit the pane. So an edit made in
 * Focus is an edit on the board. The board stays what it is for: where a
 * piece sits against the site.
 *
 *   - `ring`  the pieces on the wheel (a piece is named by its outer part);
 *   - `at`    which one is in frame;
 *   - `on`    Focus (one piece alone) or the board (all, at their positions).
 *
 * Kept per build (`builder.focus:<build id>`), so a build opens as it was left.
 * A piece that is not part of a site (`data-own-size`, `standsAlone`) opens in
 * Focus the first time, sized to itself and not to the 1440 frame.
 */
import * as React from "react";
import { create } from "zustand";
import { BASE_ZOOM, ZOOM_MAX, useStudio, type StudioNode } from "@/features/studio/board/store";

type Part = StudioNode & { hooks?: Record<string, string> | null };
const hooksOf = (n: StudioNode) => (n as Part).hooks ?? null;

/** The hook a piece carries when it is not part of a site: it opens in Focus, at its own size. */
export const OWN_SIZE = "data-own-size";
export const standsAlone = (n: StudioNode) => hooksOf(n)?.[OWN_SIZE] === "1";

/** A piece's outer part: a pick from the Builder, or a screen. */
export const isOuter = (n: StudioNode) => { const h = hooksOf(n); return !!h && (!!h["data-pick-key"] || !!h["data-iface-screen"]); };

/** The outer part of the piece `id` belongs to: a picked part's picture, else the part itself. */
export function outerOf(nodes: readonly StudioNode[], id: string): string | null {
  const n = nodes.find((x) => x.id === id);
  if (!n) return null;
  const key = hooksOf(n)?.["data-in"];
  if (key) return nodes.find((x) => hooksOf(x)?.["data-pick-key"] === key)?.id ?? n.id;
  return n.id;
}

/**
 * The parts of the piece whose outer part is `rootId`. A pick's parts say which pick they came with (`data-in`);
 * anything else is told by where it lies (inside the outer part's box), and never takes another pick's parts.
 */
export function pieceIds(nodes: readonly StudioNode[], rootId: string): Set<string> {
  const root = nodes.find((n) => n.id === rootId);
  const ids = new Set<string>();
  if (!root) return ids;
  ids.add(root.id);
  const key = hooksOf(root)?.["data-pick-key"];
  for (const n of nodes) {
    if (n.id === root.id || n.pageId !== root.pageId) continue;
    const h = hooksOf(n);
    if (key) { if (h?.["data-in"] === key) ids.add(n.id); continue; }
    if (h?.["data-in"] || h?.["data-pick-key"]) continue;
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
    if (n.w * n.h <= root.w * root.h && cx >= root.x && cx <= root.x + root.w && cy >= root.y && cy <= root.y + root.h) ids.add(n.id);
  }
  return ids;
}

export type Slide = { way: "out" | "in"; dir: 1 | -1; n: number } | null;

interface FocusState {
  ring: string[];
  at: number;
  on: boolean;
  slide: Slide;
  /** A pick has just landed: the first opens in Focus; a later one joins the wheel and comes into frame (or stays on the board when J is there). */
  picked: (id: string) => void;
  /** This piece alone. */
  alone: (id: string) => void;
  /** This piece onto the wheel, and into frame. */
  add: (id: string) => void;
  /** Off the wheel; the board when it was the last. */
  remove: (id: string) => void;
  /** The wheel, one step. */
  turn: (dir: 1 | -1) => void;
  /** Straight to one piece on the wheel. */
  go: (i: number) => void;
  /** All pieces at their positions. */
  toBoard: () => void;
  /** Back to the piece last in frame. */
  back: () => void;
  load: (build: string | null) => void;
}

const SLIDE_MS = 150;
const calm = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let build: string | null = null;
let timer = 0;
let seq = 0;

const keyFor = (b: string) => `builder.focus:${b}`;
function save(s: Pick<FocusState, "ring" | "at" | "on">) {
  if (!build) return;
  try { localStorage.setItem(keyFor(build), JSON.stringify({ ring: s.ring, at: s.at, on: s.on })); } catch { /* not kept */ }
}

export const useFocus = create<FocusState>()((set, get) => {
  const put = (p: Partial<Pick<FocusState, "ring" | "at" | "on" | "slide">>) => { set(p); save(get()); };
  /* Bring piece `i` into frame: the one in frame slides off, the next slides on from the side the wheel turned to. */
  const show = (i: number, dir: 1 | -1) => {
    window.clearTimeout(timer);
    useStudio.getState().clearSelection();
    if (calm() || !get().on) { put({ at: i, on: true, slide: null }); return; }
    set({ slide: { way: "out", dir, n: ++seq } });
    timer = window.setTimeout(() => {
      put({ at: i, slide: { way: "in", dir, n: ++seq } });
      timer = window.setTimeout(() => set({ slide: null }), SLIDE_MS + 80);
    }, SLIDE_MS);
  };
  return {
    ring: [], at: 0, on: false, slide: null,
    picked: (id) => {
      const s = get();
      if (s.ring.includes(id)) return;
      const ring = [...s.ring, id];
      if (!s.ring.length) { put({ ring, at: 0, on: true }); return; }
      if (!s.on) { put({ ring }); return; }
      set({ ring });
      show(ring.length - 1, 1);
    },
    alone: (id) => { useStudio.getState().clearSelection(); put({ ring: [id], at: 0, on: true, slide: null }); },
    add: (id) => {
      const s = get();
      const ring = s.ring.includes(id) ? s.ring : [...s.ring, id];
      set({ ring });
      show(ring.indexOf(id), 1);
    },
    remove: (id) => {
      const s = get();
      const ring = s.ring.filter((r) => r !== id);
      const on = s.on && ring.length > 0;
      put({ ring, at: Math.max(0, Math.min(s.at, ring.length - 1)), on, slide: null });
      if (!on && s.on) useStudio.getState().requestFit();
    },
    turn: (dir) => { const s = get(); if (s.ring.length > 1) show((s.at + dir + s.ring.length) % s.ring.length, dir); },
    go: (i) => { const s = get(); if (i !== s.at && s.ring[i]) show(i, i > s.at ? 1 : -1); },
    toBoard: () => { window.clearTimeout(timer); put({ on: false, slide: null }); useStudio.getState().requestFit(); },
    back: () => { if (get().ring.length) { useStudio.getState().clearSelection(); put({ on: true, slide: null }); } },
    load: (b) => {
      build = b;
      window.clearTimeout(timer);
      let kept: { ring?: unknown; at?: unknown; on?: unknown } = {};
      try { kept = (b ? (JSON.parse(localStorage.getItem(keyFor(b)) ?? "null") as typeof kept | null) : null) ?? {}; } catch { /* none */ }
      const ring: unknown = kept.ring;
      if (Array.isArray(ring)) {
        set({ ring: ring.filter((r): r is string => typeof r === "string"), at: Number(kept.at) || 0, on: kept.on === true, slide: null });
        return;
      }
      set({ ring: [], at: 0, on: false, slide: null });
    },
  };
});

/** A build opened for the first time whose pieces are not part of a site opens in Focus on them. */
export function focusOwnSized(nodes: readonly StudioNode[]): void {
  const s = useFocus.getState();
  if (s.ring.length || s.on) return;
  const own = nodes.filter((n) => isOuter(n) && standsAlone(n)).map((n) => n.id);
  if (own.length) useFocus.setState({ ring: own, at: 0, on: true });
}

/* ---- what the board draws ---- */

export interface Box { x: number; y: number; w: number; h: number }
export interface FocusView { root: string; ids: Set<string>; box: Box; slide: Slide }

function boxOf(nodes: readonly StudioNode[], ids: Set<string>): Box | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) {
    if (!ids.has(n.id)) continue;
    x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + n.w); y1 = Math.max(y1, n.y + n.h);
  }
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** The piece in frame among `nodes` (the open page's parts), or none: Focus is off, or its piece is not on this page. */
export function viewOf(nodes: readonly StudioNode[], s: Pick<FocusState, "ring" | "at" | "on" | "slide">): FocusView | null {
  if (!s.on) return null;
  const root = s.ring[s.at];
  if (!root) return null;
  const ids = pieceIds(nodes, root);
  const box = boxOf(nodes, ids);
  return box ? { root, ids, box, slide: s.slide } : null;
}

export function useFocusView(nodes: readonly StudioNode[], allowed: boolean): FocusView | null {
  const ring = useFocus((s) => s.ring), at = useFocus((s) => s.at), on = useFocus((s) => s.on), slide = useFocus((s) => s.slide);
  return React.useMemo(() => (allowed ? viewOf(nodes, { ring, at, on, slide }) : null), [nodes, ring, at, on, slide, allowed]);
}

/* ---- the camera ---- */

/** Room kept round the piece, in screen pixels: the wheel's bar over it, air on the other sides. */
export const FOCUS_ROOM = { top: 76, side: 40, foot: 40 };

/** The drawn zoom at which `box` fits a pane `vw` × `vh`, and where its top-left then stands in the pane. */
export function focusFit(box: Box, vw: number, vh: number): { zoom: number; left: number; top: number } {
  const w = Math.max(40, vw - FOCUS_ROOM.side * 2), h = Math.max(40, vh - FOCUS_ROOM.top - FOCUS_ROOM.foot);
  const zoom = Math.min(w / box.w, h / box.h, ZOOM_MAX * BASE_ZOOM);
  return { zoom, left: Math.round(FOCUS_ROOM.side + (w - box.w * zoom) / 2), top: Math.round(FOCUS_ROOM.top + (h - box.h * zoom) / 2) };
}

/** Where the piece's top stands in a pane `vh` tall at the drawn `zoom` (the fit's, or one the hand has set since): its middle in the middle of the room. */
export function focusTopAt(box: Box, vh: number, zoom: number): number {
  return Math.round(FOCUS_ROOM.top + (Math.max(40, vh - FOCUS_ROOM.top - FOCUS_ROOM.foot) - box.h * zoom) / 2);
}

/**
 * Put the camera on the piece in frame: the zoom that fits it, and the pan that centres it across. (Down is the
 * board's own, `DesktopCanvas`: it reads `focusFit` for where the piece's top stands.) Answers false when Focus is off.
 */
export function aimFocus(pane: Element, box: Box): void {
  const vw = pane.clientWidth, vh = pane.clientHeight;
  if (!vw || !vh) return;
  const fit = focusFit(box, vw, vh);
  const store = useStudio.getState();
  const z = fit.zoom / BASE_ZOOM;
  if (Math.abs(store.zoom - z) > 0.0005) store.setFitZoom(z);
  const x = Math.round(fit.left - box.x * fit.zoom);
  if (store.pan.x !== x || store.pan.y !== 0) store.setPan({ x, y: 0 });
}
