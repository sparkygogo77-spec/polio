"use client";
/**
 * 🔄 TOPUPDATE: one watcher of the Polio Helper for the whole Builder (the top bar's key draws it). It looks once a
 * minute and when the window comes back to the front, never while the tab is hidden, and runs the one-press update
 * (🔄 HELPERBUTTON, 🧰 HELPERHOME: POST /helper/update, then GET /health every 2 s until it is back on the live commit).
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pollHelper } from "@/features/agents/since";
import { lookAt, type Health, type Lag, type Look } from "./helperRules";

export type HelperState = Look | { k: "updating"; live: string; down: boolean } | { k: "back"; live: string } | { k: "failed"; live: string; why: string };
const SEEN_KEY = "polio.helper.seen";
/** `doors`: what the running Helper says it can do; null until it has answered once. */
export const useHelperWatch = create<{ s: HelperState | null; lag: Lag | null; seen: boolean; doors: string[] | null }>()(() => ({ s: null, lag: null, seen: false, doors: null }));

/** How long an update may take before the key says it did not come back (install.ps1 waits up to 30 s to stop it alone). */
const BACK_WITHIN_MS = 5 * 60_000;
const LOOK_EVERY_MS = 2_000, IDLE_LOOK_MS = 60_000, AWAY_LOOK_MS = 5 * 60_000, ASK_WAIT_MS = 10_000, BACK_SHOWS_MS = 10_000;
let busy = false;

const ask = async (url: string, page?: AbortSignal): Promise<any | null> => { try { const late = AbortSignal.timeout(ASK_WAIT_MS), r = await fetch(url, { cache: "no-store", signal: page ? AbortSignal.any([page, late]) : late }); return r.ok ? await r.json() : null; } catch { return null; } };
async function readHealth(page?: AbortSignal): Promise<Health | null> {
  const j = await ask(`${HELPER_ORIGIN}/health`, page);
  return j ? { commit: typeof j.commit === "string" ? j.commit : null, doors: Array.isArray(j.doors) ? j.doors : [] } : null;
}
async function readLive(page?: AbortSignal): Promise<string | null> {
  const j = await ask("/api/version", page);
  return typeof j?.commit === "string" && j.commit ? j.commit : null;
}
async function readLag(page?: AbortSignal): Promise<Lag | null> {
  const j = await ask(`${HELPER_ORIGIN}/live/lag`, page);
  return j?.ok ? (j as Lag) : null;
}

/** 🧯 C123: the look that is on its way (the window's focus and the tab's return both ask), dropped when the last watcher leaves. */
let looking: Promise<boolean> | null = null, road = new AbortController();
/** One look; false when the Helper did not answer. */
export function lookAtHelper(): Promise<boolean> {
  if (busy) return Promise.resolve(true);
  if (looking) return looking;
  const mine: Promise<boolean> = lookNow(road.signal).finally(() => { if (looking === mine) looking = null; });
  return (looking = mine);
}
async function lookNow(page: AbortSignal): Promise<boolean> {
  const [h, live] = await Promise.all([readHealth(page), readLive(page)]);
  const lag = h?.doors.includes("live/lag") ? await readLag(page) : null;
  if (busy || page.aborted) return true;
  let seen = useHelperWatch.getState().seen;
  try { if (h) localStorage.setItem(SEEN_KEY, "1"); seen = !!h || localStorage.getItem(SEEN_KEY) === "1"; } catch { seen = seen || !!h; }
  const was = useHelperWatch.getState().s, now = lookAt(h, live, lag);
  /* A press that failed keeps its reason on screen until he presses again, or until the Helper is up to date after all. */
  useHelperWatch.setState({ lag, seen, doors: h ? h.doors : useHelperWatch.getState().doors, s: was?.k === "failed" && now.k === "behind" ? was : was?.k === "back" && now.k === "current" ? was : now });
  return !!h;
}

export async function updateHelper(live: string): Promise<void> {
  if (busy) return;
  busy = true;
  const set = (s: HelperState) => useHelperWatch.setState({ s });
  const fail = (why: string) => { busy = false; set({ k: "failed", live, why }); };
  set({ k: "updating", live, down: false });
  /* Read before the press: a word the updater wrote for an earlier run is not this one's. */
  const before = ((await ask(`${HELPER_ORIGIN}/helper/update`)) as { at?: number } | null)?.at ?? 0;
  try {
    const r = await fetch(`${HELPER_ORIGIN}/helper/update`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(15_000) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.ok) return fail(typeof j?.error === "string" ? j.error : `the Helper said ${r.status}`);
  } catch { return fail("the Helper did not answer the press"); }
  const until = Date.now() + BACK_WITHIN_MS;
  let down = false;
  while (Date.now() < until) {
    await new Promise((ok) => window.setTimeout(ok, LOOK_EVERY_MS));
    const h = await readHealth();
    if (!h) { if (!down) { down = true; set({ k: "updating", live, down: true }); } continue; }
    if (h.commit === live) {
      busy = false; set({ k: "back", live });
      window.setTimeout(() => { if (useHelperWatch.getState().s?.k === "back") { useHelperWatch.setState({ s: { k: "current", helper: live, live, same: true } }); void lookAtHelper(); } }, BACK_SHOWS_MS);
      return;
    }
    const u = (await ask(`${HELPER_ORIGIN}/helper/update`)) as { state?: string; says?: string; at?: number } | null;
    if (u && (u.at ?? 0) > before) {
      if (u.state === "failed") return fail(u.says || "the updater stopped");
      if (u.state === "done" && /newer/.test(u.says ?? "")) return fail(`nothing to do, your Helper is ${u.says}`);
    }
  }
  fail("it was not back on the live version within 5 minutes: try again, or use the Update Polio Helper shortcut");
}

let watchers = 0, stop: (() => void) | null = null;
/** Start looking; the last one to leave stops it. */
export function watchHelper(): () => void {
  if (watchers++ === 0) {
    const go = () => { if (!document.hidden) void lookAtHelper(); };
    const rest = pollHelper(() => lookAtHelper(), { every: IDLE_LOOK_MS, max: AWAY_LOOK_MS, wait: 3 * ASK_WAIT_MS });
    window.addEventListener("focus", go);
    stop = () => { rest(); window.removeEventListener("focus", go); road.abort(); road = new AbortController(); looking = null; };
  }
  return () => { if (--watchers === 0) { stop?.(); stop = null; } };
}
