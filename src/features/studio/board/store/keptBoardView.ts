"use client";
/**
 * 🎯 MARKVIEW part 3 (J, 28 Nov 2026: "refresh removed me, problematic"): where J was on the board, the zoom, the pan
 * and how far the pane was scrolled, kept in this tab (sessionStorage) as it changes, so a reload puts him back
 * instead of fitting the page afresh. Kept with the pane's width and the page it was on: a reload at another width or
 * on another page fits as before. Read once, in the first seconds after the page opens (`takeBoardView`).
 */
import { useStudio } from "./create";

export type BoardView = { zoom: number; pan: { x: number; y: number }; top: number; left: number; width: number; page: string | null };
const KEY = "polio.board-view.v1";
/* From the page's start: a dev server's first compile can take this long. */
const OPEN_FOR_MS = 20000;

export function readBoardView(): BoardView | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as BoardView | null;
    return v && Number.isFinite(v.zoom) && Number.isFinite(v.pan?.x) && Number.isFinite(v.pan?.y) ? v : null;
  } catch { return null; }
}

/** The view kept for this pane, while the page is still opening; null once J has moved or the moment has passed. */
let used = false;
let first: BoardView | null | undefined;
const opening = () => typeof performance !== "undefined" && performance.now() < OPEN_FOR_MS;
export function takeBoardView(width: number): BoardView | null {
  if (first === undefined) first = readBoardView();
  if (used || !opening()) return null;
  const v = first;
  const page = useStudio.getState().activePageId ?? null;
  return v && v.width === width && (v.page ?? null) === page ? v : null;
}
/** Whether a kept view still waits for its width and page (the page's own pieces arrive in the first moments). */
export function boardViewWaiting(): boolean {
  return !!first && !used && opening();
}
/** J moved the board himself (or the page changed): no kept view is put back after this. */
export function doneWithBoardView() {
  /* A moment later, not at once: React mounts the board twice in development, and the second mount puts it back too. */
  if (!closing) closing = window.setTimeout(() => { used = true; }, 1500);
}
let closing = 0;

/** Keeps the board's view as it changes (zoom, pan, the pane's scroll), every quarter second at most. */
export function watchBoardView(pane: HTMLElement): () => void {
  let queued = 0;
  if (first === undefined) first = readBoardView();
  const save = () => {
    queued = 0;
    /* While the page opens, the fit's own moves are not J's: the kept view waits to be put back first. */
    if (first && !used && opening() && !closing) return;
    const s = useStudio.getState();
    const v: BoardView = { zoom: s.zoom, pan: { x: s.pan.x, y: s.pan.y }, top: pane.scrollTop, left: pane.scrollLeft, width: pane.clientWidth, page: s.activePageId ?? null };
    try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* this visit only */ }
  };
  const later = () => { if (!queued) queued = window.setTimeout(save, 250); };
  const unsub = useStudio.subscribe((s, was) => { if (s.zoom !== was.zoom || s.pan !== was.pan || s.activePageId !== was.activePageId) later(); });
  pane.addEventListener("scroll", later, { passive: true });
  window.addEventListener("pagehide", save);
  return () => { unsub(); pane.removeEventListener("scroll", later); window.removeEventListener("pagehide", save); if (queued) { window.clearTimeout(queued); save(); } };
}
