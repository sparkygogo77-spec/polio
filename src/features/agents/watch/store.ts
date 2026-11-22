"use client";
/**
 * 👁️ WATCH: the Helper's watch read (tokens spent, helpers, background jobs), kept for every row's watch line.
 *
 * Asked every 15 s, the Builder's slow pace (the lanes feed itself is read every 5 s while the board shows), and only
 * while a watch line is on screen, the tab shows and the Helper answers. One timer for the whole page. A Helper too
 * old to have GET /lanes/watch leaves `read` null and `old` true: the rows then say what stays unseen.
 */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { readWatch, type WatchRead } from "./watch";

export const WATCH_POLL_MS = 15_000;
const WAIT_MS = 2500;

interface WatchState { read: WatchRead | null; asked: boolean; old: boolean }
export const useWatch = create<WatchState>(() => ({ read: null, asked: false, old: false }));

export async function readWatchNow(): Promise<void> {
  lastAsk = Date.now();
  if (useLive.getState().helper.state === "off") { useWatch.setState({ asked: true }); return; }
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  let read: WatchRead | null = null;
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/watch`, { cache: "no-store", signal: stop.signal });
    if (r.ok) read = readWatch(await r.json().catch(() => null));
  } catch { /* an older Helper refuses the path with no CORS: the same as no read */ } finally { clearTimeout(timer); }
  const helperOn = useLive.getState().helper.state !== "off" && useLive.getState().helper.state !== "checking";
  useWatch.setState((s) => (read ? { read, asked: true, old: false } : { read: s.read, asked: true, old: helperOn }));
}

let lines = 0;
let lastAsk = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
function tick() {
  timer = setTimeout(async () => {
    if (lines <= 0) { timer = null; return; }
    if (typeof document === "undefined" || document.visibilityState !== "hidden") await readWatchNow();
    tick();
  }, WATCH_POLL_MS);
}
/** A watch line is on screen: the read starts with the first and stops after the last. */
export function useWatching() {
  React.useEffect(() => {
    lines += 1;
    /* Rows come and go as the panel redraws: the first on screen asks at once only if nothing was asked this round. */
    if (lines === 1 && !timer) { if (Date.now() - lastAsk >= WATCH_POLL_MS) void readWatchNow(); tick(); }
    return () => { lines -= 1; };
  }, []);
}
