/**
 * ☀️ SUNMERGE (J, 18 Nov 2026: "still waiting on a merge button in the builder in the coordinator panel at the top";
 * his Mark up on the sun: "sun here should turn purple and on click merge when things need to be merged then turn
 * from red to yellow"). One state, two places: the Merge button in the panel's head and the orrery's sun.
 *
 *   plain    nothing waits (the button stays, greyed: "nothing to merge");
 *   ready    purple: a finished chat waits to merge (a chat row in state `merge` with no merges[] line on its way
 *            yet, the console's own test), or a merges[] line the coordinator marked `ready`;
 *   sending  red: J pressed it (or merges[] says sent / merging / merged) and it is being sent and checked;
 *   live     yellow: a merge that was sending is now live, until J has seen it (one press, or a minute).
 */
import { create } from "zustand";
import { isPlain, keptEntries } from "../../../core/otherTabs.ts";
import type { LaneChat, LanesFeed, MergeLine } from "../lanes";

export type MergeLook = "plain" | "ready" | "sending" | "live";
export interface MergeWait { n: number; title: string; code: string; chat?: LaneChat }
export interface MergeState { look: MergeLook; n: number | null; words: string; waiting: MergeWait[]; title: string }

/** Purple, red, yellow: the button's and the sun's colour for each look. */
export const MERGE_COLOUR: Record<MergeLook, string> = { plain: "rgba(255,255,255,.35)", ready: "#a64dff", sending: "#ff3b3b", live: "#ffd23f" };
/** A yellow merge goes back to plain this long after it went live, seen or not. */
export const LIVE_SHOWN_MS = 60_000;
/** A press not yet in merges[] stays red this long at most (the coordinator writes the line well before). */
const PRESS_KEPT_MS = 6 * 60 * 60_000;

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const isLive = (m: MergeLine) => /^(live|done)$/i.test(m.state);
const isGone = (m: MergeLine) => /withdrawn|closed|dropped/i.test(m.state);
const isReady = (m: MergeLine) => /^ready$/i.test(m.state);
/** Whether a merges[] line is about this chat (its lane, code word or name in the title), as the console matches. */
function lineNames(m: MergeLine & { lane?: string }, c: LaneChat): boolean {
  if (m.lane && plain(m.lane) === plain(c.lane)) return true;
  const t = plain(m.title);
  return [c.lane, c.code ?? "", c.realName ?? c.name].map(plain).some((k) => k.length >= 3 && t === k);
}
const codeOf = (c: LaneChat) => c.code || c.name;

/** What waits to merge, oldest first: merges[] lines marked ready, then finished chats with nothing on its way. */
export function waitingMerges(feed: LanesFeed | null): MergeWait[] {
  if (!feed) return [];
  const lines = feed.merges ?? [];
  const top = Math.max(0, ...lines.map((m) => m.n));
  const out: MergeWait[] = lines.filter(isReady).sort((a, b) => a.n - b.n).map((m) => ({ n: m.n, title: m.title, code: m.title }));
  const onWay = lines.filter((m) => !isLive(m) && !isGone(m));
  const chats = feed.coordinators.flatMap((c) => c.chats).filter((x, i, a) => x.toMerge && !x.hidden && a.findIndex((y) => y.id === x.id) === i);
  let next = Math.max(top, ...out.map((w) => w.n)) + 1;
  for (const c of chats) if (!onWay.some((m) => lineNames(m, c))) out.push({ n: next++, title: c.name, code: codeOf(c), chat: c });
  return out;
}

interface Kept { pressed: Record<string, number>; liveAt: Record<string, number>; seen: Record<string, boolean> }
const KEY = "polio.agents.merge.v1";
const PARTS = ["pressed", "liveAt", "seen"] as const;
/* One entry per merge and part ("pressed 5"), so what two tabs did to different merges, or parts, joins. */
type Mark = number | boolean;
const marksOf = (k: Partial<Record<keyof Kept, unknown>>): Record<string, Mark> =>
  Object.fromEntries(PARTS.flatMap((part) => { const v = k[part]; return isPlain(v) ? Object.entries(v).map(([n, x]) => [`${part} ${n}`, x as Mark]) : []; }));
function partsOf(marks: Record<string, Mark>): Kept {
  const k: Record<keyof Kept, Record<string, Mark>> = { pressed: {}, liveAt: {}, seen: {} };
  for (const [id, x] of Object.entries(marks)) { const [part, n] = id.split(" ") as [keyof Kept, string]; k[part][n] = x; }
  return k as unknown as Kept;
}
const kept = keptEntries<Mark>(KEY, (): Record<string, Mark> => marksOf(useMergePress.getState()), (marks): void => useMergePress.setState(partsOf(marks)),
  { from: (v) => (isPlain(v) ? marksOf(v) : undefined), to: partsOf });

/** The presses J made and the merges he has seen go live, shared by every panel on the page and by every tab, and kept in this browser. */
export const useMergePress = create<Kept & { load: () => void; press: (n: number) => void; unpress: (n: number) => void; went: (ns: number[], at: number) => void; see: (n: number) => void }>((set, get) => ({
  pressed: {}, liveAt: {}, seen: {},
  /* What this tab could not save stays: joined before the copy it is measured from moves on. */
  load: () => { const now = kept.latest(); kept.load(); set(partsOf(now)); },
  press: (n) => kept.save({ ...marksOf(get()), [`pressed ${n}`]: Date.now() }),
  unpress: (n) => { const marks = marksOf(get()); delete marks[`pressed ${n}`]; kept.save(marks); },
  went: (ns, at) => {
    /* The other tab may have seen it go live a moment ago: the first time stands. */
    const known = kept.latest(), fresh = ns.filter((n) => !get().liveAt[n] && !known[`liveAt ${n}`]);
    if (fresh.length) kept.save({ ...marksOf(get()), ...Object.fromEntries(fresh.map((n) => [`liveAt ${n}`, at])) });
  },
  see: (n) => kept.save({ ...marksOf(get()), [`seen ${n}`]: true }),
}));

/** The look from the feed and J's presses. Purple first (something J can do), then red, then yellow. */
export function mergeState(feed: LanesFeed | null, kept: Kept, now: number): MergeState {
  const lines = feed?.merges ?? [];
  const byN = new Map(lines.map((m) => [m.n, m]));
  const pressedLive = (n: number) => { const m = byN.get(n); return !!m && isLive(m); };
  const all = waitingMerges(feed);
  const waiting = all.filter((w) => !kept.pressed[w.n]);
  if (waiting.length) {
    const w = waiting[0]!;
    return { look: "ready", n: w.n, words: `Merge ${w.code}${waiting.length > 1 ? ` · ${waiting.length}` : ""}`, waiting, title: `${waiting.length} waiting to merge: ${waiting.map((x) => `Merges ${x.n} (${x.code})`).join(", ")}. Press to send Merges ${w.n}.` };
  }
  const sentLine = lines.filter((m) => !isLive(m) && !isGone(m) && !isReady(m)).sort((a, b) => a.n - b.n)[0];
  const pressedN = Object.entries(kept.pressed).filter(([n, at]) => now - at < PRESS_KEPT_MS && !pressedLive(Number(n)) && !(byN.get(Number(n)) && isGone(byN.get(Number(n))!))).map(([n]) => Number(n)).sort((a, b) => a - b)[0];
  const sending = sentLine?.n ?? pressedN;
  if (sending !== undefined) return { look: "sending", n: sending, words: `Merging ${sentLine?.title ?? all.find((w) => w.n === sending)?.code ?? `Merges ${sending}`}`, waiting, title: `Merges ${sending} is sent and being checked. It turns yellow when it is live.` };
  const live = Object.entries(kept.liveAt).filter(([n, at]) => !kept.seen[n] && now - at < LIVE_SHOWN_MS).map(([n]) => Number(n)).sort((a, b) => b - a)[0];
  if (live !== undefined) return { look: "live", n: live, words: `Merges ${live} is live`, waiting, title: `Merges ${live} (${byN.get(live)?.title ?? ""}) is merged and live. Press to say you've seen it.` };
  return { look: "plain", n: null, words: "Merge", waiting, title: "Nothing to merge: no finished chat is waiting." };
}

/** Merges that were sending (pressed here, or a sent line J has watched) and are live now: they turn yellow. */
export function wentLive(feed: LanesFeed | null, kept: Kept, watched: Set<number>): number[] {
  return (feed?.merges ?? []).filter((m) => isLive(m) && (kept.pressed[m.n] || watched.has(m.n)) && !kept.liveAt[m.n]).map((m) => m.n);
}
