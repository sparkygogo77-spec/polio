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

/** J kept layout C (homepage-1, 29 Nov 23:20: "i like being able to see all the options for everything in one place"); C1-C4 are its four takes (round homepage-2, close to bold), C1 on until he picks. A kept A, B, C or D from round 1 reads as C1. */
export const LAYOUTS = ["C1", "C2", "C3", "C4"] as const;
export type Layout = (typeof LAYOUTS)[number];
const LAYOUT_KEY = "polio.home.layout";
const OPEN_KEY = "polio.home.open";

const readLayout = (): Layout => {
  try { const v = localStorage.getItem(LAYOUT_KEY); return (LAYOUTS as readonly string[]).includes(v ?? "") ? (v as Layout) : "C1"; } catch { return "C1"; }
};

/** `boardReady`: the site's page has been shown once, so its canvas is built (🏠 HOMEFALL, `place.ts`). */
export const useHome = create<{ open: boolean; layout: Layout; kind: string | null; lastSwapMs: number | null; boardReady: boolean }>()(() => ({
  open: false,
  boardReady: false,
  layout: typeof window === "undefined" ? "C1" : readLayout(),
  kind: null,
  lastSwapMs: null,
}));

/** What Home veils while it is up: the board's pane and every model view (floating or in columns). */
export const VEIL_CSS = "[data-studio-pane],[data-model-focus-stage],[data-model-stage],[data-float-model]{visibility:hidden!important}";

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

export function openHome() {
  setVeil(true);
  useHome.setState({ open: true });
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

export const toggleHome = () => (useHome.getState().open ? leaveHome() : openHome());
export const setLayout = (layout: Layout) => { useHome.setState({ layout }); try { localStorage.setItem(LAYOUT_KEY, layout); } catch { /* this visit */ } };
export const pickKind = (kind: string | null) => useHome.setState((s) => ({ kind: s.kind === kind ? null : kind }));

/** For the check (tests/homepage.mjs). */
if (typeof window !== "undefined") {
  (window as unknown as { __home?: unknown }).__home = {
    open: openHome,
    leave: leaveHome,
    state: () => ({ ...useHome.getState(), veiled: !!document.querySelector("style[data-home-veil]") }),
    layout: setLayout,
    kind: (k: string | null) => useHome.setState({ kind: k }),
  };
}
