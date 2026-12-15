import * as React from "react";
import { atRest, onRest } from "./atRest";

/** While nobody is here an age counts this often, not every second (⚡ BUILDERFAST). */
const REST_MS = 15_000;

/*
 * ⚡ GROUNDWORK2 (15 Dec 2026): one clock per pace for the whole page. Each user used to run its own interval, started
 * when it mounted, so the C-Panel's chat rows (one clock each) ticked out of step: 16 rows, 16 redraws a second while
 * awake. Now every user of the same pace reads one shared "now" that one interval moves, so they all redraw in the
 * same commit, once a tick, however many rows there are.
 */
interface Clock { now: number; last: number; subs: Set<() => void>; stop: (() => void) | null }
const clocks = new Map<number, Clock>();
const clockOf = (ms: number): Clock => {
  let c = clocks.get(ms);
  if (!c) { const t = Date.now(); c = { now: t, last: t, subs: new Set(), stop: null }; clocks.set(ms, c); }
  return c;
};
function tick(c: Clock) {
  c.last = c.now = Date.now();
  for (const fn of [...c.subs]) fn();
}
function subscribe(ms: number, fn: () => void): () => void {
  const c = clockOf(ms);
  c.subs.add(fn);
  if (!c.stop) {
    /* The first user after none: the shared time is fresh again before it shows. */
    c.last = c.now = Date.now();
    const t = window.setInterval(() => { if (document.hidden || (atRest("calm") && Date.now() - c.last < REST_MS)) return; tick(c); }, ms);
    const off = onRest("calm", (rest) => { if (!rest) tick(c); });
    c.stop = () => { window.clearInterval(t); off(); };
  }
  return () => {
    c.subs.delete(fn);
    if (!c.subs.size && c.stop) { c.stop(); c.stop = null; }
  };
}

/** "Now", ticking every `ms` while it shows, for live ages ("12 s"). Slower while the Builder rests, not at all in a hidden tab; right again on the first move. Every user of one pace ticks in the same commit. */
export function useClock(ms = 1000): number {
  const sub = React.useCallback((fn: () => void) => subscribe(ms, fn), [ms]);
  /* The server renders with its own time; nothing ticks there. */
  const get = React.useCallback(() => (typeof window === "undefined" ? Date.now() : clockOf(ms).now), [ms]);
  return React.useSyncExternalStore(sub, get, get);
}
