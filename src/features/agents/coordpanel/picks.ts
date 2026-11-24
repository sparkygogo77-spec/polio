"use client";
/**
 * 🎨 A COORDINATOR'S COLOUR, ONCE J PICKED IT, STAYS (J, 22 Nov: "when i change coordinator colors it snaps back to
 * the original pretty fast").
 *
 * What went wrong: a pick was shown at once and saved on the coordinator's row by the Helper, but the Helper left
 * `colour` off the list of fields it sends the Builder, so the next read of the chats (every 5 s) had no colour and
 * the column fell back to its place's colour. The Helper now sends it (helper/server/lanes.ts, CHAT_KEYS). And so a
 * pick also holds with a Helper from before that fix, this browser keeps each pick and lays it over every read:
 *   · the read has the pick already              → nothing to do;
 *   · the read has what it had when J picked     → the pick is laid over it;
 *   · the read has some other colour             → it was changed somewhere else since: that wins, the pick is dropped.
 */
import { useLive } from "../feed";
import type { LanesFeed } from "../lanes";

export const PICKS_KEY = "polio.coord.colours";
type Pick = { value: string; was: string };
type Picks = Record<string, Pick>;

const read = (): Picks => { try { const v = JSON.parse(localStorage.getItem(PICKS_KEY) ?? "{}") as Picks; return v && typeof v === "object" ? v : {}; } catch { return {}; } };
const write = (p: Picks) => { try { localStorage.setItem(PICKS_KEY, JSON.stringify(p)); } catch { /* private window: this page still has it */ } };

/** The feeds this file made (a pick laid over a read), so they are not taken for a read. */
const ours = new WeakSet<LanesFeed>();
/** What the last real read said each row's colour was. */
const raw = new Map<string, string>();
const norm = (s: string | undefined) => (s ?? "").trim().toLowerCase();

/** A read with the picks laid over it; null when there is nothing to change. `drop` hears of a pick that lost. */
export function layPicks(feed: LanesFeed, picks: Picks, drop: (id: string) => void = () => {}): LanesFeed | null {
  let changed = false;
  const coordinators = feed.coordinators.map((c) => ({ ...c, chats: c.chats.map((x) => {
    const p = picks[x.id];
    if (!p) return x;
    const has = norm(x.colour);
    if (has === norm(p.value)) return x;
    if (has !== norm(p.was)) { drop(x.id); return x; }
    changed = true;
    return { ...x, colour: p.value };
  }) }));
  return changed ? { ...feed, coordinators } : null;
}

function onFeed(feed: LanesFeed | null) {
  if (!feed || ours.has(feed)) return;
  for (const c of feed.coordinators) for (const x of c.chats) raw.set(x.id, norm(x.colour));
  const picks = read();
  if (!Object.keys(picks).length) return;
  let dropped = false;
  const next = layPicks(feed, picks, (id) => { delete picks[id]; dropped = true; });
  if (dropped) write(picks);
  if (next) { ours.add(next); useLive.setState((s) => ({ lanes: { ...s.lanes, feed: next } })); }
}

let started = false;
/** Start laying picks over every read (once per page). */
export function keepPicks() {
  if (started || typeof window === "undefined") return;
  started = true;
  onFeed(useLive.getState().lanes.feed);
  useLive.subscribe((s, before) => { if (s.lanes.feed !== before.lanes.feed) onFeed(s.lanes.feed); });
}

/** J's pick for one coordinator: shown on this page at once and kept; an empty value takes the pick back. */
export function colourHere(id: string, value: string) {
  keepPicks();
  const picks = read();
  if (value) picks[id] = { value, was: raw.get(id) ?? "" }; else delete picks[id];
  write(picks);
  useLive.setState((s) => {
    const f = s.lanes.feed;
    if (!f) return {};
    const coordinators = f.coordinators.map((c) => ({ ...c, chats: c.chats.map((x) => (x.id === id ? { ...x, colour: value || raw.get(id) || "" } : x)) }));
    const next = { ...f, coordinators };
    ours.add(next);
    return { lanes: { ...s.lanes, feed: next } };
  });
}
