/**
 * 🔄 TOPUPDATE (J, 13 Dec 2026: "my button isnt letting me know for some reason and it should be in the top bar"):
 * what the top bar's Helper key should say. Import-free, so tests/topupdate.mjs runs it with node.
 *
 * Why it never told him: the strip stood only on Home, could be folded away into a small button, and glowed after EVERY
 * Builder merge, also when nothing in the Helper had changed. A Helper from this version on says how many of its own
 * files changed between it and the live site (`helperNew` on GET /live/lag, helper/server/liveLag.ts): 0 is no update.
 */
export type Health = { commit: string | null; doors: string[] };
export type Lag = { late: boolean; merges: number; since: number | null; live: string | null; vercel: string | null; error: string | null; helperNew?: number | null };
export type Look =
  | { k: "none" }                                              // no Helper answers
  | { k: "nolive"; helper: string | null }                     // the site did not say its version
  | { k: "current"; helper: string | null; live: string; same: boolean } // same: on the live commit; else behind, with nothing new for it
  | { k: "behind"; helper: string | null; live: string; files: number | null }
  | { k: "old"; helper: string | null; live: string };         // behind, and from before the one-press door

export function lookAt(h: Health | null, live: string | null, lag: Lag | null): Look {
  if (!h) return { k: "none" };
  if (!live) return { k: "nolive", helper: h.commit };
  if (h.commit === live) return { k: "current", helper: h.commit, live, same: true };
  if (!h.doors.includes("helper/update")) return { k: "old", helper: h.commit, live };
  const counts = lag !== null && lag.helperNew !== undefined;
  /* It counts, and has nothing to say against an update it cannot rule out: only a certain 0 keeps the key quiet. */
  if (counts && !lag.error && lag.live === live && lag.helperNew === 0) return { k: "current", helper: h.commit, live, same: false };
  /* The site went live a moment ago and the Helper has not looked again yet (it looks every 5 minutes): no false glow. */
  if (counts && !lag.error && lag.live !== live) return { k: "current", helper: h.commit, live, same: false };
  return { k: "behind", helper: h.commit, live, files: counts ? lag.helperNew ?? null : null };
}

/** "3 changes are merged but not on the site yet…", or null when nothing is late. */
export function lagWords(lag: Lag | null, time: (ms: number) => string): string | null {
  if (!lag?.late || typeof lag.since !== "number") return null;
  return `${lag.merges} ${lag.merges === 1 ? "change is" : "changes are"} merged but not on the site yet, since ${time(lag.since)}${lag.vercel ? `. Vercel says: ${lag.vercel}` : ""}`;
}
