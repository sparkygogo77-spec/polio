"use client";
/** 🎛 KNOBS: J's look for the C-Panel, kept in this browser, with undo. The docked panel and its floating twin share it. */
import * as React from "react";
import { create } from "zustand";
import { PAGE_IDS, type PageId } from "../pages";
import { hideCPage, showCPage } from "../store";
import { cleanLook, readKept, remember, type Before, type Kept } from "./rules";

export const LOOK_KEY = "polio.cpanel.look.v1";
interface LookState extends Kept { past: Before[]; open: boolean }
export const useLookStore = create<LookState>(() => ({ look: cleanLook(null), own: [], past: [], open: false }));

const keep = ({ look, own }: Kept) => {
  try { localStorage.setItem(LOOK_KEY, JSON.stringify({ look, own })); } catch { /* private window: it still shows */ }
  useLookStore.setState({ look, own });
};
/** The pages' own store does the hiding (and keeps one on): bring back first, so there is always one left to hide beside. */
function setHidden(want: readonly string[], now: readonly PageId[]) {
  for (const p of now) if (!want.includes(p)) showCPage(p);
  for (const p of PAGE_IDS) if (want.includes(p) && !now.includes(p)) hideCPage(p);
}

/** Every change goes through here. `key` names the control; `hiddenNow` is what is off as it stands. */
export function change(key: string, next: Partial<Kept> & { hidden?: readonly string[] }, hiddenNow: readonly PageId[]) {
  const { look, own, past } = useLookStore.getState();
  useLookStore.setState({ past: remember(past, { key, at: Date.now(), look, own, hidden: next.hidden ? [...hiddenNow] : null }) });
  keep({ look: next.look ?? look, own: next.own ?? own });
  if (next.hidden) setHidden(next.hidden, hiddenNow);
}
export function undo(hiddenNow: readonly PageId[]) {
  const { past } = useLookStore.getState(), last = past[past.length - 1];
  if (!last) return;
  useLookStore.setState({ past: past.slice(0, -1) });
  keep(last);
  if (last.hidden) setHidden(last.hidden, hiddenNow);
}
export const setCustomise = (open: boolean) => useLookStore.setState({ open });

let loaded = false;
const load = () => { try { useLookStore.setState(readKept(localStorage.getItem(LOOK_KEY))); } catch { /* private window */ } };
/** The look as it stands, read from the browser once; a change made in another tab shows here too. */
export function usePanelLook() {
  React.useEffect(() => {
    if (!loaded) { loaded = true; load(); }
    const on = (e: StorageEvent) => { if (e.key === LOOK_KEY) load(); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  return useLookStore((s) => s.look);
}
