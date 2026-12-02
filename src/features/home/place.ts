"use client";
/**
 * 🏠 HOMEFALL (J, 1 Dec 2026: "I shouldn't be constantly taken back to an empty home website when I started out in the
 * home page. Make the home page the fallback page, because this part being forced to load everywhere on the site might
 * be an issue").
 *
 * Where J is in the Builder, kept across reloads: Home, the board (a site's page), or a model. Home is the fallback:
 *  - a fresh load of the Builder lands where he was, and on Home when that was Home, nothing, or an empty site page;
 *  - closing the last model column, or the last workspace page, shows what was under it only if that was a board with
 *    something on it, otherwise Home;
 *  - Escape and × on Home leave only when there is something to go back to.
 * The board's canvas is built only once the board is really shown (`useHome.boardReady`): under Home, a model or a
 * workspace page at start, the site's page is not drawn at all.
 */
import { useHome, openHome, leaveHome } from "./store";
import { useFloatModels, readView } from "@/features/models/float/store";
import { useWorkspacePages } from "@/core/shell/workspacePages";
import { useWorkspace } from "@/features/agents/workspace";
import { useStudio } from "@/features/studio/board/store";

export type Place = "home" | "board" | "model";
const PLACE_KEY = "polio.home.place";

type Kept = { at: Place; base: "home" | "board" };
export function readPlace(): Kept | null {
  try {
    const v = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as Kept | null;
    return v && (v.at === "home" || v.at === "board" || v.at === "model") ? { at: v.at, base: v.base === "board" ? "board" : "home" } : null;
  } catch { return null; }
}
let kept: Kept = { at: "home", base: "home" };
function writePlace(at: Place) {
  kept = { at, base: at === "model" ? kept.base : at };
  try { localStorage.setItem(PLACE_KEY, JSON.stringify(kept)); } catch { /* this visit */ }
}

/** The open site's page has nothing on it (no part, shape or space): the empty page J does not want to land on. */
export function boardEmpty(): boolean {
  const s = useStudio.getState();
  const id = s.activePageId;
  return !s.nodes.some((n) => n.pageId === id) && !s.shapes.some((x) => x.pageId === id) && !s.spaces.some((x) => x.pageId === id);
}

/** Something to go back to from Home: a model in view, or a board with something on it. */
export const somethingUnder = () => useFloatModels.getState().columns.length > 0 || !boardEmpty();

/** Was this document loaded straight onto the Builder (a reload, the Reload banner, a typed address)? */
function loadedOnBuilder(): boolean {
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const path = new URL(nav?.name ?? window.location.href).pathname;
    return /^\/(builder|studio|home)(\/|$)/.test(path) || useWorkspacePages.getState().tabs.length > 0;
  } catch { return true; }
}

const whenHydrated = (go: () => void) => {
  if (useStudio.persist.hasHydrated()) { go(); return; }
  const off = useStudio.persist.onFinishHydration(() => { off(); go(); });
};

let started = false;
/** Once per document, from the Builder's first mount: land, then keep track. */
export function startPlace() {
  if (started || typeof window === "undefined") return;
  started = true;
  /* No place kept yet: HOMEPAGE's "Home was up" flag says Home; otherwise the board, if it has something on it. */
  let was = readPlace();
  if (!was) { try { was = { at: localStorage.getItem("polio.home.open") === "1" ? "home" : "board", base: "home" }; } catch { /* below */ } }
  if (was) kept = was;
  const onBoardAddress = window.location.pathname !== "/home";
  if (!onBoardAddress) openHome();
  else if (!loadedOnBuilder()) writePlace("board"); /* he came here from Builds or another page on purpose: the board */
  else if (!was || was.at === "home") openHome();
  else if (was.at === "model") {
    /* Home until the kept model is back in view (its file loads from the browser's store), then the model. */
    openHome();
    if (readView()) {
      const off = useFloatModels.subscribe((s) => { if (s.columns.length && useHome.getState().open) { off(); leaveHome(); } });
      window.setTimeout(off, 15000);
    }
  }
  else if (was.at === "board") {
    /* Home first, so an empty page never flashes; the board comes back once the document says it has something. */
    openHome();
    whenHydrated(() => { if (!boardEmpty()) leaveToBoard(); });
  }
  settle();
  track();
}

const leaveToBoard = () => leaveHome();

/** The board is drawn from the first time it is really shown, and kept from then on (instant swaps, HOMEPAGE). */
function settle() {
  const home = useHome.getState();
  if (!home.boardReady && !home.open && useFloatModels.getState().columns.length === 0) useHome.setState({ boardReady: true });
}

/** Something other than `who` holds the workspace now (it closed `who` as it opened). */
const heldByOther = (who: string) => { const now = useWorkspace.getState().who; return now !== null && now !== who; };

function track() {
  useHome.subscribe((s, prev) => {
    if (s.open === prev.open) return;
    if (s.open) writePlace("home");
    else writePlace(useFloatModels.getState().columns.length ? "model" : "board");
    settle();
  });
  useFloatModels.subscribe((s, prev) => {
    if (s.columns === prev.columns || useHome.getState().open) return;
    if (s.columns.length) { writePlace("model"); return; }
    if (!prev.columns.length) return;
    /* 🏠 HOMEFIX: the model went because something else took the workspace (a question, Usage, a page): Home stays down. */
    if (heldByOther("model")) return;
    /* The last model column closed: back to the board only if that is where he was and it has something on it. */
    if (kept.base === "board" && !boardEmpty()) { writePlace("board"); settle(); }
    else openHome();
  });
  useWorkspacePages.subscribe((s, prev) => {
    const was = prev.shown && prev.tabs.length > 0;
    const now = s.shown && s.tabs.length > 0;
    if (!was || now || useHome.getState().open || useFloatModels.getState().columns.length) return;
    if (heldByOther("page")) return;
    /* The last page closed (or the pages were put away) over the board: an empty or unchosen board falls back to Home. */
    if (kept.base !== "board" || boardEmpty()) openHome();
  });
}

/** For the check (tests/homefall.mjs). */
if (typeof window !== "undefined") {
  (window as unknown as { __homefall?: unknown }).__homefall = {
    place: () => ({ ...kept, boardReady: useHome.getState().boardReady, open: useHome.getState().open, empty: boardEmpty(), canvas: !!document.querySelector("[data-page-window]") }),
  };
}
