"use client";
/**
 * 🌱 GROW: SENT EDITS STAY ON THE BOARD UNTIL THEY ARE BUILT (J, 18 Nov 2026: "After I queue changes I want to see
 * them kind of begin to form on my screen if possible or atleast remain until changed"; "i dont know how many changes
 * I am behind that i tried to make, which is why it might be good if they never leave").
 *
 * When a Mark up send goes through, each of its edits is kept here (and in this browser) as a ghost: where it was
 * drawn, on the board's page when it was over the board, and what it asked for. The coordinator groups J's sends into
 * changes in `handovers/marks-status.json`, which the Helper serves read-only at `/lanes/marks`; a ghost takes its
 * state from the group that names its press (`at`) and its number. Nothing here writes that file.
 *
 * Nothing of the page is in the pure half (`groupOf`, `headWords`, `ghostsOf`), so a check can run it on its own.
 */
import { create } from "zustand";
import { boxOfEdit, rowWords, type Edit } from "./edits.ts";
import type { Box, Pt } from "./geometry.ts";

/* ---------------------------------------------------------------- the coordinator's file */

export const STATES = ["sent", "not-started", "held", "building", "merging", "live", "dropped"] as const;
export type MarkState = (typeof STATES)[number];
export type GroupEdit = { press: string; n: number[] | number; summary?: string };
export type Group = {
  id: string; title: string; state: MarkState | string; merge?: number; why?: string;
  chat?: { code: string; emoji?: string; id?: string } | null; edits: GroupEdit[];
};
export type MarksStatus = { updated?: string; by?: string; groups: Group[] };

/** J's words for a state, as the tag on a ghost and the list say it. */
export const STATE_WORDS: Record<MarkState, string> = {
  sent: "Sent", "not-started": "Not started", held: "Held", building: "Building", merging: "Merging", live: "Live", dropped: "Dropped",
};
export const stateWords = (s: string) => STATE_WORDS[s as MarkState] ?? s;
/** A state that is still on its way to the board (the ghost forms while it is building or merging). */
export const forming = (s: string) => s === "building" || s === "merging";
export const finished = (s: string) => s === "live" || s === "dropped";

const numbers = (n: GroupEdit["n"]) => (Array.isArray(n) ? n : typeof n === "number" ? [n] : []);
/** The group that names this press and this edit's number (a press row with no numbers takes the whole press). */
export function groupOf(groups: readonly Group[], press: string, n: number): Group | null {
  for (const g of groups) for (const e of g.edits ?? []) { const ns = numbers(e.n); if (e.press === press && (!ns.length || ns.includes(n))) return g; }
  return null;
}

const ORDER: MarkState[] = ["live", "merging", "building", "held", "not-started", "sent", "dropped"];
/** The list's head, said plainly: "6 changes: 2 live, 2 merging, 1 held, 1 not started". */
export function headWords(groups: readonly Group[], loose = 0): string {
  const count = new Map<string, number>();
  for (const g of groups) count.set(g.state, (count.get(g.state) ?? 0) + 1);
  const parts = [...ORDER.filter((s) => count.has(s)), ...[...count.keys()].filter((s) => !ORDER.includes(s as MarkState))].map((s) => `${count.get(s)} ${stateWords(s).toLowerCase()}`);
  const head = `${groups.length} ${groups.length === 1 ? "change" : "changes"}${parts.length ? `: ${parts.join(", ")}` : ""}`;
  return loose ? `${head} · ${loose} sent, not grouped yet` : head;
}

/* ---------------------------------------------------------------- the ghosts */

/** A box where it was drawn on screen, and on the board's page when it was over the board (so it follows a scroll). */
export type Pin = { screen: Box; page?: Box };
export type Ghost = {
  /** The press's `at` (the row in console-presses.json), or this browser's clock when an older Helper gave none. */
  press: string; exact: boolean;
  /** The edit's number in that press (1-based, the list order the chat reads). */
  n: number;
  kind: Edit["kind"]; shape?: string; words: string; note: string;
  box: Pin; from?: Pin; points?: Pt[]; pagePoints?: Pt[];
  /** A move or rename: the part, so its see-through copy can be drawn at the landing; a rename's new words. */
  nodeId?: string; to?: string;
  /** J cleared it by hand. When its group first showed live or dropped (it leaves the board a while after). */
  cleared?: boolean; doneAt?: number;
};

export const ghostKey = (g: Pick<Ghost, "press" | "n">) => `${g.press}#${g.n}`;

/** The ghosts a send leaves: one per edit, in the order they were sent. `toPage` puts a screen box on the board's page. */
export function ghostsOf(edits: readonly Edit[], press: string, exact: boolean, toPage: (b: Box) => Box | undefined = () => undefined): Ghost[] {
  const pin = (b: Box): Pin => { const page = toPage(b); return page ? { screen: b, page } : { screen: b }; };
  return edits.map((e, i) => {
    const g: Ghost = { press, exact, n: i + 1, kind: e.kind, words: rowWords(e), note: e.note, box: pin(e.kind === "move" || e.kind === "swap" ? e.drop : boxOfEdit(e)) };
    if (e.kind === "stroke") {
      g.shape = e.shape; g.points = e.points;
      const pp = e.points.map(([x, y]) => toPage({ x, y, w: 0, h: 0 }));
      if (pp.every(Boolean)) g.pagePoints = pp.map((b) => [b!.x, b!.y] as Pt);
    }
    if (e.kind === "move" || e.kind === "swap") { g.from = pin(e.from); g.nodeId = e.target.nodeId; }
    if (e.kind === "rename") { g.to = e.to; g.nodeId = e.target.nodeId; }
    return g;
  });
}

/* ---------------------------------------------------------------- kept in this browser */

type State = { ghosts: Ghost[]; shown: boolean; status: MarksStatus | null; said: string; lit: string | null };
const KEY = "polio.markup.pending.v1";
/** Ghosts are dropped this long after their group went live (the part on the board has changed by then). */
export const LIVE_FOR = 10 * 60_000;
/** A send this browser timed itself (older Helper) is matched to a press row this close in time. */
const NEAR = 90_000;

export const usePending = create<State>(() => ({ ghosts: [], shown: true, status: null, said: "", lit: null }));

let loaded = false;
/** What another tab wrote is being read: it is shown here, never written straight back (as in `kept.ts`). */
let hydrating = false;
/** Shows what the browser holds. Nothing held, or a value that cannot be read, leaves this tab's ghosts as they are. */
function readKept() {
  hydrating = true;
  try {
    const j = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<State> | null;
    if (j) usePending.setState({ ghosts: Array.isArray(j.ghosts) ? j.ghosts.filter((g) => !!g && typeof g === "object") : [], shown: j.shown !== false });
  } catch { /* nothing kept */ } finally { hydrating = false; }
}
/** Reads what this browser kept and listens for the other tabs, once. */
export function loadPending() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  readKept();
  window.addEventListener("storage", (e) => { if (e.key === KEY) readKept(); });
}
usePending.subscribe((s, was) => {
  if (hydrating || !loaded || typeof window === "undefined" || (s.ghosts === was.ghosts && s.shown === was.shown)) return;
  try { window.localStorage.setItem(KEY, JSON.stringify({ ghosts: s.ghosts, shown: s.shown })); } catch { /* the ghosts stay in this tab */ }
});

/** A send that got no whole answer, said plainly. `timedOut`: we stopped waiting, so the Helper may have saved it all the same. */
export function unansweredWords(timedOut: boolean, liveBuilder: boolean): string {
  if (timedOut) return "The Helper is slow to answer, so this may have been saved: check the chat before sending again. Nothing you marked is cleared.";
  if (!liveBuilder) return "Not saved: the Helper takes presses from the live Builder only.";
  return "Not saved: the Helper isn't running, or is older than this Builder. Start it from the dock's Helper tab, then press again.";
}

/** A send went through: its edits stay on the board as ghosts. */
export function keepSent(edits: readonly Edit[], at: string | undefined, toPage?: (b: Box) => Box | undefined) {
  loadPending();
  const add = ghostsOf(edits, at ?? new Date().toISOString(), !!at, toPage);
  usePending.setState((s) => ({ ghosts: [...s.ghosts.filter((g) => !add.some((a) => ghostKey(a) === ghostKey(g))), ...add] }));
}
export const showGhosts = (shown: boolean) => usePending.setState({ shown });
export const lightGhost = (key: string | null) => usePending.setState({ lit: key });

/** The press a ghost belongs to: its own `at`, or (timed by this browser) the nearest press any group names. */
export function pressOf(g: Ghost, groups: readonly Group[]): string {
  if (g.exact) return g.press;
  const t = Date.parse(g.press);
  let best = g.press, gap = NEAR;
  for (const gr of groups) for (const e of gr.edits ?? []) { const d = Math.abs(Date.parse(e.press) - t); if (d < gap) { gap = d; best = e.press; } }
  return best;
}
/** A ghost's group and state ("sent" until the coordinator names it). */
export function stateOf(g: Ghost, groups: readonly Group[]): { group: Group | null; state: string } {
  const group = groupOf(groups, pressOf(g, groups), g.n);
  return { group, state: group?.state ?? "sent" };
}

/** Marks ghosts whose group went live or was dropped, and forgets them a while later. */
export function settle(now = Date.now()) {
  const groups = usePending.getState().status?.groups ?? [];
  usePending.setState((s) => {
    let changed = false;
    const ghosts = s.ghosts.flatMap((g) => {
      const done = finished(stateOf(g, groups).state);
      if (done && !g.doneAt) { changed = true; return [{ ...g, doneAt: now }]; }
      if (!done && g.doneAt) { changed = true; return [{ ...g, doneAt: undefined }]; }
      if (g.doneAt && now - g.doneAt > LIVE_FOR) { changed = true; return []; }
      return [g];
    });
    return changed ? { ghosts } : {};
  });
}

/** A read gets this long, headers and body. */
const READ_MS = 8_000;
/** Which read is the newest: an older one that answers late changes nothing. */
let readSeq = 0;
/** Reads the coordinator's file through the Helper; an older Helper or none leaves the ghosts at "Sent". */
export async function readStatus(origin: string): Promise<void> {
  const seq = ++readSeq;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), READ_MS);
  try {
    const r = await fetch(`${origin}/lanes/marks`, { cache: "no-store", signal: stop.signal });
    if (seq !== readSeq) return;
    if (r.status === 404 || r.status === 403) { usePending.setState({ said: "The Helper on your PC is older than this Builder: run Update Polio Helper to see each change's state." }); return; }
    const j = (await r.json().catch((e) => { if (stop.signal.aborted) throw e; return null; })) as (MarksStatus & { ok?: boolean; error?: string }) | null;
    if (seq !== readSeq) return;
    if (!r.ok || !j || !Array.isArray(j.groups)) { usePending.setState({ said: j?.error ? `No changes list yet: ${j.error}.` : "No changes list yet." }); return; }
    usePending.setState({ status: { updated: j.updated, by: j.by, groups: j.groups }, said: "" });
    settle();
  } catch {
    if (seq !== readSeq) return;
    usePending.setState({ said: "The Helper is off, so each change shows as Sent." });
  } finally {
    clearTimeout(timer);
  }
}
