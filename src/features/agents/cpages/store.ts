"use client";
/**
 * 📑 PROPERPAGES: which page of the coordinator panel is open, which are hidden and which look the keys wear, kept in
 * this browser. The Start page keeps its own switch (`queue/start/swap`), which the + and the top line press too: this
 * store follows it, so every key says the same.
 */
import * as React from "react";
import { create } from "zustand";
import { setStartSwap, useStartSwap } from "../queue/start/swap";
import { FRESH, back, hid, looked, opened, readState, type LookId, type PageId, type PagesState } from "./pages";

export const PAGES_KEY = "polio.cpanel.pages.v1";
const usePagesStore = create<PagesState & { loaded: boolean }>(() => ({ ...FRESH, loaded: false }));

const put = (next: PagesState) => {
  const { open, hidden, look, home, picked } = next;
  try { localStorage.setItem(PAGES_KEY, JSON.stringify({ open, hidden, look, home, picked })); } catch { /* private window: still opens */ }
  usePagesStore.setState({ open, hidden, look, home });
  setStartSwap(open === "start");
};
const now = (): PagesState => usePagesStore.getState();

export const openCPage = (p: PageId) => put(opened(now(), p));
export const hideCPage = (p: PageId) => put(hid(now(), p));
export const showCPage = (p: PageId) => put(back(now(), p));
export const setCLook = (l: LookId) => put({ ...looked(now(), l), picked: true });
export const goHome = () => put({ ...now(), home: true });

/** The pages as they stand; `start` is true when the Start switch is on. */
export function useCPages(): PagesState {
  const s = usePagesStore();
  const start = useStartSwap();
  React.useEffect(() => {
    if (usePagesStore.getState().loaded) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(PAGES_KEY); } catch { /* private window */ }
    usePagesStore.setState({ ...readState(raw), loaded: true });
  }, []);
  /* The + or the top line pressed the Start switch: the page follows (only a change, so the first paint's "off" moves nothing). */
  const was = React.useRef(false);
  React.useEffect(() => {
    const at = usePagesStore.getState();
    if (!at.loaded || was.current === start) return;
    was.current = start;
    if (start && at.open !== "start") openCPage("start");
    else if (!start && at.open === "start") openCPage("chats");
  }, [start, s.loaded]);
  return start && !s.home ? { ...s, open: "start" } : s;
}
