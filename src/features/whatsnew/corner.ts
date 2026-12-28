"use client";
/**
 * 🧹 C117: where What's New stands. Its pill sat fixed in the bottom right corner, over Rig and View on the sandbox's bar. It keeps
 * to the corner on a plain page; with a model in view it stands above the bars there and left of the pane at the right.
 * Toasts stand above it (`data-corner-avoid`, `core/layers.ts`).
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { drawnBoxes, FOOT_BARS, liftOver, type Span } from "@/features/models/float/clear";

const EDGE = 16, /** the shortest its list is squeezed to */ LIST_LEAST = 120;
const INSPECTORS = "[data-anatomy-explainer],[data-oc-inspector],[data-heart-inspector],[data-faults-inspector],[data-circuits-readings],[data-vehicles-readings]";
const PANES = `[data-behaviour-pane],[data-model-pane],${INSPECTORS},[data-mod-hub-panel]`;
/** C123: the Rate panel (Hide rating is in it) and the Rounds bar too: What's New stands beside them, not on them. */
const TOOLS = "[data-highlight-target=rating],[data-one-panel-models],[data-behaviour-pane],[data-rate-drawer=open],[data-sandrounds-bar]";
/** Bottom viewport legends on 3D learning pages so the compact pill sits clear of them too. */
const LEGENDS = "[data-oc-legend],[data-anatomy-legend],[data-heart-wiggers]";
/** Routes whose right-hand inspector or sandbox UI should never be occluded by an auto-expanded drawer. */
export const INSPECTOR_ROUTES = /^\/(anatomy|oc-map|heart|faults|circuits|vehicles)(?:\/|$)/;
export const COLLAPSED_START_ROUTES = /^\/(anatomy|oc-map|heart|faults|circuits|vehicles|home)?(?:\/|$)/;

/** Pure: whether What's New should auto-expand on load (false on /anatomy, /oc-map, /heart, /faults, /home or whenever a right inspector or full-width C-Panel is drawn). */
export function shouldAutoExpandNews(
  path: string,
  workspacePage: string | null,
  fillsScreen: boolean,
  hasRightInspector: boolean,
): boolean {
  if (fillsScreen || hasRightInspector) return false;
  if (workspacePage && INSPECTOR_ROUTES.test(workspacePage)) return false;
  if (INSPECTOR_ROUTES.test(path)) return false;
  if (path === "/" || path === "/home") return false;
  return true;
}

/** Whether a right-hand learning inspector (/anatomy, /oc-map, /heart, or /faults) is currently drawn on screen. */
export function rightInspectorDrawn(): boolean {
  if (typeof document === "undefined") return false;
  if (drawnBoxes(document, INSPECTORS).length > 0) return true;
  const ws = document.querySelector<HTMLElement>("[data-workspace-page]");
  const wsPath = ws?.getAttribute("data-workspace-page") ?? "";
  return !!wsPath && INSPECTOR_ROUTES.test(wsPath);
}

/** Whether What's New should start collapsed (or fold) right now in the live DOM. */
export function shouldFoldNewsNow(path = "", workspacePage: string | null = null): boolean {
  return !shouldAutoExpandNews(path, workspacePage, panelFillsScreen(), rightInspectorDrawn());
}

/** The console along the bottom, only while it is drawn: under a sandbox it keeps its box but is hidden. */
const consoleBoxes = () => drawnBoxes(document, "[data-control-console]").filter(() => {
  const el = document.querySelector("[data-control-console]");
  return !!el && getComputedStyle(el).visibility !== "hidden";
});
export type NewsSpot = { right: number; bottom: number; maxHeight?: number };

/** Pure: the corner spot for a pill `w` by `h` in a window `W` by `H`. */
export function newsSpot(W: number, H: number, w: number, h: number, bars: readonly Span[], panes: readonly Span[], tools: readonly Span[] = []): NewsSpot {
  let right = EDGE;
  for (const p of panes) {
    if (p.right > W - right - w && p.left < W - right && p.bottom > H * 0.5 && p.left - 8 - w >= Math.max(EDGE, W * 0.2)) {
      right = Math.max(right, Math.round(W - p.left + 8));
    }
  }
  let col = { left: W - right - w, right: W - right };
  const rise = () => Math.min(liftOver(bars, col, h, H, EDGE), Math.round(H * 0.6));
  let bottom = rise();
  /* A tool that reaches too low to stand under (the open Models here box at 1280x800): the corner goes to its left instead.
     The list counts as its shortest, not as it is now: capped by its own answer it would hop back and forth. */
  const need = Math.min(h, LIST_LEAST);
  for (const t of [...tools].sort((a, b) => b.left - a.left)) {
    if (t.left >= col.right || t.right <= col.left || H - bottom - t.bottom - 8 >= need || t.left - 8 - w < EDGE) continue;
    right = Math.round(W - t.left + 8);
    col = { left: W - right - w, right: W - right };
    bottom = rise();
  }
  // Cap the scrolling list at the toolbar even after it shrinks. Testing
  // for overlap with its current height would alternate between two sizes.
  const top = Math.max(0, ...tools.filter(b => b.left < col.right && b.right > col.left).map(b => b.bottom));
  return top ? { right, bottom, maxHeight: Math.max(LIST_LEAST, Math.floor(H - bottom - top - 8)) } : { right, bottom };
}

/** The spot now, read twice a second while the pill is up. */
export function useNewsSpot(el: React.RefObject<HTMLElement | null>, on: boolean, /** what is drawn there now (pill, card): measured again when it changes */ shape = ""): NewsSpot {
  const [spot, set] = React.useState<NewsSpot>({ right: EDGE, bottom: EDGE });
  React.useLayoutEffect(() => {
    if (!on) return;
    const read = () => {
      const r = el.current?.getBoundingClientRect();
      if (!r?.width) return;
      const tools = drawnBoxes(document, TOOLS), bars = [...drawnBoxes(document, FOOT_BARS), ...drawnBoxes(document, LEGENDS), ...consoleBoxes()];
      const n = newsSpot(window.innerWidth, window.innerHeight, r.width, r.height, bars, drawnBoxes(document, PANES), tools);
      set((o) => (o.right === n.right && o.bottom === n.bottom && o.maxHeight === n.maxHeight ? o : n));
    };
    read();
    const t = shownInterval(read, 500);
    window.addEventListener("resize", read);
    return () => { window.clearInterval(t); window.removeEventListener("resize", read); };
  }, [el, on, shape]);
  return spot;
}

/** The list's own width with its margin: with less than this beside the open C-Panel, the list has to lie on the panel. */
const LIST_ROOM = 340;
export function panelFillsScreen(): boolean {
  const r = document.querySelector("[data-agents-left]")?.getBoundingClientRect();
  return !!r && r.width > 0 && r.height > 0 && window.innerWidth - r.width < LIST_ROOM && r.left < window.innerWidth && r.right > 0;
}

/** C129: on a narrow window the open C-Panel fills the screen, and What's New lay over its page keys. Folds it to its pill
 *  as the panel opens there (or when a right-hand learning inspector opens); a press on the pill still opens it, and it then stays open. */
export function useFoldForPanel(on: boolean, fold: () => void): void {
  const now = React.useRef(fold);
  React.useEffect(() => { now.current = fold; });
  React.useEffect(() => {
    if (!on) return;
    let was = panelFillsScreen() || rightInspectorDrawn();
    const stop = shownInterval(() => {
      const is = panelFillsScreen() || rightInspectorDrawn();
      if (is && !was) now.current();
      was = is;
    }, 400);
    return () => window.clearInterval(stop);
  }, [on]);
}
