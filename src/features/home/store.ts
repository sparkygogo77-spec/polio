"use client";
/**
 * 🏠 HOMEPAGE (J, 29 Nov 2026: "a home page thats meant to create any of our options graphics sites, models, animations,
 * or anything from scratch with pathways of how to start that … only render them when in frame when i need them. It
 * should be easy to navigate and smooth and instant to swap between things").
 *
 * Home is a layer over the Builder's board, not a page of its own load: what is open (the Screens board, the models)
 * stays mounted under it. While Home is up a style sheet in the head veils them (visibility hidden), and ⚙ ENGINE's
 * `watchInFrame` sees a head style sheet come and go at once, so a hidden model view stops drawing the same frame. A
 * swap lifts the veil: nothing is built again.
 */
import { create } from "zustand";
import { showPages, useWorkspacePages } from "@/core/shell/workspacePages";

/* J kept layout C (homepage-1) and then its take C3 (7 Dec: "already made my choice"): Home has that one look. */
const OPEN_KEY = "polio.home.open";

/** `boardReady`: the site's page has been shown once, so its canvas is built (🏠 HOMEFALL, `place.ts`). */
export const useHome = create<{ open: boolean; kind: string | null; lastSwapMs: number | null; boardReady: boolean }>()(() => ({
  open: false,
  boardReady: false,
  kind: null,
  lastSwapMs: null,
}));

/**
 * What Home veils while it is up: the board's pane and what floats on it. 🏠 HOMEFLOAT: never the sandbox (the focus
 * stage): Home floats over it and its world keeps running. 🧯 AUDITFIX: and what
 * stands on the board for the board only, the Add bar, the Phone window and the console's graphs ("Chats' context"), which
 * showed through Home's bottom page cards.
 */
export const VEIL_CSS = "[data-studio-pane],[data-studio-pane] [data-float-model],[data-studio-pane] [data-model-stage],[data-studio-band],[data-console-outputs],[data-preview-window]{visibility:hidden!important}";

let veil: HTMLStyleElement | null = null;
function setVeil(on: boolean) {
  if (typeof document === "undefined") return;
  if (on && !veil) {
    veil = document.createElement("style");
    veil.setAttribute("data-home-veil", "");
    veil.textContent = VEIL_CSS;
    document.head.append(veil);
  } else if (!on && veil) { veil.remove(); veil = null; }
}

function keepAddress(open: boolean) {
  try {
    const path = window.location.pathname;
    const want = open ? "/home" : path === "/home" ? "/builder" : path;
    if (want !== path) window.history.replaceState(window.history.state, "", want + window.location.search);
    localStorage.setItem(OPEN_KEY, open ? "1" : "0");
  } catch { /* the address stays */ }
}

/**
 * 🧯 AUDITFIX: a page open in the workspace stands over Home, so Home asked for puts the pages away first (their tabs
 * stay, in Home's "Open now"). `under`: Home only waits under a page that is open, and the address stays the page's.
 */
export function openHome(under = false) {
  setVeil(true);
  useHome.setState({ open: true });
  if (under) return;
  if (useWorkspacePages.getState().shown) showPages(false);
  keepAddress(true);
}

/** Home goes away and what is under it shows: `then` brings the chosen thing forward first, in the same frame. */
export function leaveHome(then?: () => void) {
  const t0 = performance.now();
  then?.();
  setVeil(false);
  useHome.setState({ open: false, kind: null, lastSwapMs: null });
  keepAddress(false);
  /* The swap's time: from the press to the next painted frame with the thing showing. */
  requestAnimationFrame(() => requestAnimationFrame(() => useHome.setState({ lastSwapMs: Math.round((performance.now() - t0) * 10) / 10 })));
}

/** Home is what is on screen: up, and no page over it. */
export const homeShows = () => useHome.getState().open && !useWorkspacePages.getState().shown;
export const toggleHome = () => (useHome.getState().open ? leaveHome() : openHome());
export const pickKind = (kind: string | null) => useHome.setState((s) => ({ kind: s.kind === kind ? null : kind }));

/** For the check (tests/homepage.mjs). */
if (typeof window !== "undefined") {
  (window as unknown as { __home?: unknown }).__home = {
    open: openHome,
    leave: leaveHome,
    state: () => ({ ...useHome.getState(), veiled: !!document.querySelector("style[data-home-veil]") }),
    kind: (k: string | null) => useHome.setState({ kind: k }),
  };
}
