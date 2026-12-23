"use client";
/**
 * WHAT THE BUILDER KNOWS FROM THE HELPER, WITH THE DOCK OPEN OR SHUT
 * (Orbs 2, pieces A and B).
 *
 *   · the helper's state: paired and answering, answering but not paired,
 *     or not answering (stopped, or the PC asleep), with when it was last
 *     heard from. Asked every 3 s, so a stop shows within a few seconds
 *     without a reload. It never uses the `polio-helper://` link.
 *   · the lanes feed (the chats and the questions), read every 5 s while the
 *     board shows and every 15 s otherwise, so the Agents button can count
 *     the questions waiting on J with the dock shut.
 *
 * With the dock shut, nothing is asked of 127.0.0.1 until this browser has
 * once reached the helper (`polio.helper.seen`): a Builder that never set the
 * helper up never trips Chrome's local-network prompt on load.
 */
import { create } from "zustand";
import { DOCK_URL, HELPER_ORIGIN } from "./context";
import { PRIVATE_KEY, readPrivate } from "./privacy";
import { HELPER_POLL_MS, POLL_MS, helperStateOf, readFeed, steadyState, withBeats, type HelperState, type LaneBeat, type LanesFeed } from "./lanes";
import { readTagged, type Held } from "./lanesDelta";
import { backoffMs, wakeHelperPolls } from "./since";
import { readCost, type PcCost } from "./manager";
import { onAccessChange, readAccess } from "./panel/connect";
import { setInbox } from "./inbox/store";
import { foldAnswers } from "../../../helper/server/answered.ts";
import { HERE_KEY, addHere, herePresses, readHere, type ChoosePress } from "../hub/askState";
import { setTagWords, syncRemoteVerdicts } from "@/features/verdict/verdictStore";
import { tookBack } from "@/features/verdict/drafts";
import { reopen } from "@/features/verdict/draftRules";

/** 🫀 HELPERSTEADY: the PC at 100% answers late, not never; a Helper that is off refuses at once and is not waited for. */
const WAIT_MS = 15_000, HEALTH_WAIT_MS = 8_000;
const SEEN_KEY = "polio.helper.seen";
const HEARD_KEY = "polio.helper.heard";
const KEEP_KEY = "polio.lanes.last";
const SLOW_MS = 15_000;

export interface HelperNow { state: HelperState; paired: boolean | null; lastHeard: number | null; askedAt: number }
/** `asked`: a read of the chats came back on this page (QUOTE A: until then the panel says "Reading the chats…"). */
export type Feed = { feed: LanesFeed | null; reached: boolean; base: string; readAt: number; asked?: boolean };
/** What each chat costs the PC (the manager's piece E). `asked`: the helper was asked; `pc` null then means it is off, or older than this Builder. */
export interface Cost { pc: PcCost | null; asked: boolean }
interface Live { helper: HelperNow; lanes: Feed; cost: Cost }

const store = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window: this page still has it */ } };

export const useLive = create<Live>(() => ({
  helper: { state: "checking", paired: null, lastHeard: null, askedAt: 0 },
  lanes: { feed: null, reached: false, base: "/api/lanes/file", readAt: 0 },
  cost: { pc: null, asked: false },
}));

/** 🧯 C123: every read below hangs on this; the last part of the page that wanted them leaves, and those on their way are dropped. */
let road = new AbortController();
async function get(url: string, init: RequestInit = {}, wait = WAIT_MS, late?: () => void, page = road.signal): Promise<Response | null> {
  if (page.aborted) return null;
  const stop = new AbortController();
  const timer = setTimeout(() => { late?.(); stop.abort(); }, wait);
  try { return await fetch(url, { cache: "no-store", signal: AbortSignal.any([page, stop.signal]), ...init }); } catch { return null; } finally { clearTimeout(timer); }
}

/* REACH: the moment Chrome allows (its question, or site settings), the helper and the chats are read again, so the
 * strip clears by itself. Heard once per page, from the first read. */
let hearing = false;
function hearAccess() {
  if (hearing) return;
  hearing = true;
  onAccessChange((v) => { if (v === "granted") { void readHelper(); void readLanes(); } });
}

let missedSince = 0;
/** One read of the helper. `/health` answers the live Builder with whether a dock is paired; any other Builder gets a refusal, which still says something listens. */
let asking: Promise<HelperNow> | null = null;
/** 🧯 C123: the dock, the tick and a tab coming back ask at once; they share the one ask that is on its way. */
export function readHelper(): Promise<HelperNow> {
  if (asking) return asking;
  const mine: Promise<HelperNow> = askHelper().finally(() => { if (asking === mine) asking = null; });
  return (asking = mine);
}
async function askHelper(): Promise<HelperNow> {
  hearAccess();
  let slow = false;
  const page = road.signal;
  const r = await get(`${HELPER_ORIGIN}/health`, {}, HEALTH_WAIT_MS, () => { slow = true; }, page);
  let health: { paired?: unknown } | null = null;
  if (r?.ok) health = (await r.json().catch(() => null)) as { paired?: unknown } | null;
  const answered = !!r || (!slow && !!(await get(DOCK_URL, { mode: "no-cors" }, HEALTH_WAIT_MS, () => { slow = true; }, page)));
  /* Dropped, not refused: it says nothing about the Helper. */
  if (page.aborted) return useLive.getState().helper;
  const read = helperStateOf({ health, answered }), was = useLive.getState().helper;
  const now = Date.now();
  /* The first miss in a row; a tab that was away for a while starts counting again. */
  if (read !== "off") missedSince = 0; else if (!missedSince || now - was.askedAt > 30_000) missedSince = now;
  const kept = Number(store(HEARD_KEY)) || was.lastHeard;
  const state = steadyState({ read, slow, was: was.state, since: missedSince || now, heard: kept, now });
  const lastHeard = read === "off" ? kept : now;
  if (read !== "off") { put(HEARD_KEY, String(now)); put(SEEN_KEY, "1"); }
  else void readAccess();
  const helper: HelperNow = { state, paired: health ? health.paired === true : read === "off" && state !== "off" ? was.paired : null, lastHeard: lastHeard || null, askedAt: now };
  useLive.setState({ helper });
  helperMisses = state === "off" ? helperMisses + 1 : 0;
  /* Back again: what had slowed down asks now. */
  if (was.state === "off" && state !== "off") { lanesMisses = costMisses = 0; wakeHelperPolls(); if (started) { void readLanes(); tickLanes(); } }
  return helper;
}

type Kept = { raw: { feed: unknown; beats?: LaneBeat[]; now?: number; inbox?: unknown; tagWords?: unknown; verdicts?: unknown }; base: string; readAt: number };
let kept: Kept | null = null;
/**
 * ⚡ CPANELPERF (J, 1 Dec 2026): the kept copy is the whole feed, 2.2 MB on J's PC, and writing it to localStorage on
 * every read (stringify plus a synchronous write) was most of a ~390 ms frame every 15 s with the C-Panel open. It is
 * only there so a reload shows the chats at once, so it is written when the feed changed, at most once a minute,
 * and when the page goes away.
 */
const KEEP_EVERY_MS = 60_000;
/**
 * ⚡ ROWSONLY: the whole feed passed Chrome's limit for one site (about 5.2 million characters) in December, so every write
 * failed and a reload opened on whatever old copy last fitted. What a reload shows first is the open work: the chats in
 * sight and the rounds still waiting. The archive comes with the first read, a moment later.
 */
export function slimRaw(raw: Raw): Raw {
  const f = raw.feed as { coordinators?: unknown; iterations?: unknown } | null;
  if (!f || typeof f !== "object") return raw;
  const { neonPrompts: _prompts, ...rest } = f as Record<string, unknown>;
  type Row = { archived?: unknown; hidden?: unknown; chosen?: unknown; closedAt?: unknown; chats?: unknown };
  const rows = (v: unknown) => v as (Row | null)[];
  return { ...raw, feed: { ...rest,
    ...(Array.isArray(f.coordinators) ? { coordinators: rows(f.coordinators).map((c) => (c && Array.isArray(c.chats) ? { ...c, chats: rows(c.chats).filter((x) => x && x.archived !== true && x.hidden !== true) } : c)) } : {}),
    ...(Array.isArray(f.iterations) ? { iterations: rows(f.iterations).filter((r) => r && !r.chosen && !r.closedAt && r.archived !== true) } : {}),
  } };
}
let keptAt = 0, keepTimer: ReturnType<typeof setTimeout> | null = null, keepDirty = false, keepHeard = false;
function flushKeep() { if (keepTimer) { clearTimeout(keepTimer); keepTimer = null; } if (!keepDirty || !kept) return; keepDirty = false; keptAt = Date.now(); put(KEEP_KEY, JSON.stringify({ ...kept, raw: slimRaw(kept.raw) })); }
function keep(k: Kept, changed = true) {
  kept = k;
  if (!changed) return;
  keepDirty = true;
  if (!keepHeard && typeof window !== "undefined") { keepHeard = true; window.addEventListener("pagehide", flushKeep); }
  if (keepTimer) return;
  keepTimer = setTimeout(flushKeep, Math.max(0, keptAt + KEEP_EVERY_MS - Date.now()));
}
function keptRead(): Kept | null {
  if (kept) return kept;
  try { const k = JSON.parse(store(KEEP_KEY) ?? "null") as Kept | null; if (k && readFeed(k.raw?.feed)) kept = k; } catch { /* nothing kept */ }
  return kept;
}
/* ❓ QFIX2 item 6: the answers this browser gave fold into the feed (the Helper's own `foldAnswers`), so an answered
   round leaves everywhere at once even when J's Helper is older than answered.ts. */
const parse = <T,>(k: string): T | null => { try { return JSON.parse(store(k) ?? "null") as T; } catch { return null; } };
function hereNow(raw?: unknown): ChoosePress[] {
  if (typeof window === "undefined") return [];
  const now = Date.now();
  const rounds = raw && typeof raw === "object" ? (raw as { iterations?: unknown }).iterations : null;
  return herePresses(readHere(store(HERE_KEY), now), parse("polio.verdicts"), rounds);
}
const feedOf = (k: Kept, asked = true): Feed => {
  return { feed: checkedFeed(k.raw, hereNow(k.raw.feed), k.raw.now ?? k.readAt), reached: true, base: k.base, readAt: k.readAt, asked };
};
/** ⚡ BUILDERFAST: the chats checked once per text, and the very same object again while the beats change no chat's state (so no pane draws again). */
let checked: { from: unknown; here: string; feed: LanesFeed } | null = null, drawn: { of: LanesFeed; feed: LanesFeed } | null = null;
export function checkedFeed(raw: { feed: unknown; beats?: LaneBeat[] }, here: ChoosePress[], now: number): LanesFeed {
  const back = typeof window === "undefined" ? [] : tookBack(), said = JSON.stringify([here, back]); // 🎚 RATESEND: a round he took back is open again
  if (!checked || checked.from !== raw.feed || checked.here !== said) checked = { from: raw.feed, here: said, feed: readFeed(here.length ? foldAnswers(reopen(raw.feed, back), here) : reopen(raw.feed, back))! };
  const of = checked.feed, next = withBeats(of, raw.beats, now);
  const was = drawn?.of === of ? drawn.feed : null;
  if (was && was.coordinators.every((c, i) => c.chats.every((x, j) => x.state === next.coordinators[i]!.chats[j]!.state))) return was;
  drawn = { of, feed: next };
  return next;
}
/** 🎚 RATESEND: J took his answer back: it is not answered here any more. */
export function unanswerHere(id: string) { put(HERE_KEY, JSON.stringify(readHere(store(HERE_KEY), Date.now()).filter((r) => r.id !== id))); }
/** ❓ QFIX2: J answered or scrapped a question here: keep it, and the feed drops it at once. */
export function answeredHere(id: string, answer: string) {
  put(HERE_KEY, JSON.stringify(addHere(readHere(store(HERE_KEY), Date.now()), { id, answer, at: Date.now() })));
  const k = keptRead();
  if (k) useLive.setState((s) => ({ lanes: { ...feedOf(k, s.lanes.asked), reached: s.lanes.reached } }));
}

type Raw = { feed: unknown; beats?: LaneBeat[]; now?: number; inbox?: unknown; tagWords?: unknown; verdicts?: unknown };
/**
 * ⚡ BUILDERFAST: the answer is 4.4 MB on J's PC, nearly all of it the chats, and most reads only bring new beats (a chat
 * used a tool). The chats' own text is parsed again only when it changed: otherwise the last read's object is used, and
 * `feedOf` knows by it that there is nothing to check again.
 */
let feedText = "", feedRaw: unknown = null;
export function readRaw(text: string): Raw | null {
  const at = text.lastIndexOf(',"beats":');
  if (text.startsWith('{"feed":') && at > 0) {
    const mine = text.slice(8, at);
    try {
      const rest = JSON.parse(`{${text.slice(at + 1)}`) as Omit<Raw, "feed">;
      if (mine !== feedText || !feedRaw) { feedRaw = JSON.parse(mine); feedText = mine; }
      return { ...rest, feed: feedRaw };
    } catch { feedText = ""; feedRaw = null; /* not in that order: read whole */ }
  }
  return JSON.parse(text) as Raw | null;
}
/**
 * ⚡ ROWSONLY: the answer this page holds, by where it came from. Each read asks for what changed since it (lanesDelta.ts),
 * a few KB in place of the whole 7 MB; a Helper from before this ignores the question and answers whole, read as before.
 */
let held: { url: string; held: Held } | null = null;
/** One answer read: its feed, and `parts`, the same text as last time when nothing in it changed (its clock aside). */
export function readAnswer(url: string, text: string): { raw: Raw; parts: string } | "again" | null {
  if (!/,"tag":"[\w.]+"\}\s*$/.test(text.slice(-90))) { const raw = readRaw(text); return raw ? { raw, parts: sameParts(text) } : null; }
  const got = readTagged(JSON.parse(text) as Record<string, unknown>, held?.url === url ? held.held : null);
  if (!got) { held = null; return "again"; }
  held = { url, held: got.held };
  const raw = got.answer as unknown as Raw;
  return { raw, parts: `${got.held.tag} ${JSON.stringify(raw.beats ?? [])}` };
}
async function json(url: string, page: AbortSignal): Promise<{ raw: Raw; parts: string } | null> {
  for (let go = 0; go < 2; go++) {
    /* The Builder's own route takes it as a header; to the Helper a header would cost a permission ask before every read. */
    const have = held?.url === url ? held.held.tag : "new";
    const r = await (url.startsWith("/") ? get(url, { headers: { "x-lanes-have": have } }, WAIT_MS, undefined, page) : get(`${url}?have=${have}`, {}, WAIT_MS, undefined, page));
    if (!r?.ok) return null;
    const text = await r.text().catch(() => "");
    if (page.aborted) return null;
    try { const got = readAnswer(url, text); if (got !== "again") return got; } catch { held = null; return null; }
  }
  return null;
}
/**
 * ⚡ CPANELPERF: the part of a read that is not the clock (`now` changes on every read). Both servers answer
 * `{"feed":…,"beats":…,"now":…,"inbox":…}` in that order, so the text before `"now"` and the text after it are the
 * feed with its beats and the shelf: when both are the same as last time nothing changed, and the 2 MB feed is
 * neither checked again nor handed to the panel (which would draw every chat again).
 */
export function sameParts(text: string): string {
  const at = text.indexOf(',"now":');
  if (at < 0) return text;
  const end = text.indexOf(",", at + 7);
  return text.slice(0, at) + (end < 0 ? "" : text.slice(end));
}
let viaHelper = false, lastParts = "";
/** One read of the feed: the Builder's own route on this PC, else the helper. A failed read keeps the last good feed. */
let reading: Promise<boolean> | null = null;
/** ⚡ BUILDERFAST: several panels ask at once; they share the one read that is under way. True when an answer came. */
export function readLanes(): Promise<boolean> {
  if (reading) return reading;
  const mine: Promise<boolean> = readNow().finally(() => { if (reading === mine) reading = null; });
  return (reading = mine);
}
async function readNow(): Promise<boolean> {
  const page = road.signal;
  let read = viaHelper ? null : await json("/api/lanes", page);
  if (!read?.raw.feed) { const h = await json(`${HELPER_ORIGIN}/lanes`, page); if (h) { read = h; viaHelper = true; } }
  if (page.aborted) return false;
  const got = read?.raw ?? null;
  if (got) {
    setTagWords(got.tagWords);
    syncRemoteVerdicts(got.verdicts);
  }
  const base = viaHelper ? `${HELPER_ORIGIN}/lanes/file` : "/api/lanes/file";
  /* ❓ QFIX2: a judgement or an answer given here changes what is folded in, so it counts as a change too. */
  const parts = read ? read.parts + JSON.stringify(hereNow(read.raw.feed)) : "";
  const was = useLive.getState().lanes;
  if (got && parts === lastParts && was.feed && was.base === base) {
    /* Nothing changed: the same feed object stays, so nothing that reads it draws again; only when it was read moves. */
    keep({ raw: got, base, readAt: Date.now() }, false);
    useLive.setState({ lanes: { ...was, readAt: Date.now(), asked: true } });
  } else if (got && Array.isArray((got.feed as { coordinators?: unknown } | null)?.coordinators)) { // what readFeed asks of a feed; feedOf below reads it
    lastParts = parts;
    const k: Kept = { raw: got, base, readAt: Date.now() };
    /* Beats alone are not worth writing 4 MB to the browser's store for. */
    keep(k, kept?.raw.feed !== got.feed);
    setInbox(got.inbox);
    useLive.setState({ lanes: feedOf(k) });
  } else useLive.setState((s) => (s.lanes.feed ? { lanes: { ...s.lanes, asked: true } } : { lanes: { ...s.lanes, feed: null, reached: !!got, asked: true } }));
  /* QUOTE A: nothing came back: is it Chrome saying no? */
  if (!got) void readAccess();
  lanesMisses = got ? 0 : lanesMisses + 1;
  return !!got;
}

/* Who wants it, and how fast: the board asks for the feed every 5 s; the button and the dock's top line are content with the slow pace. */
let boards = 0, docks = 0, hosts = 0, started = false;
/** 🧯 C123: misses in a row, each making the next wait longer. The Helper itself is still looked for at least every 15 s, and wakes the rest. */
let helperMisses = 0, lanesMisses = 0, costMisses = 0;
const HELPER_OFF_MS = 15_000;
let helperTimer: ReturnType<typeof setTimeout> | null = null, lanesTimer: ReturnType<typeof setTimeout> | null = null;
const allowed = () => docks > 0 || boards > 0 || store(SEEN_KEY) === "1";
const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

/* Each puts its own last timer away first: a board opened while a read was on its way used to leave two loops running for good. */
function tickHelper() {
  if (helperTimer) clearTimeout(helperTimer);
  helperTimer = started ? setTimeout(async () => { if (allowed() && !hidden()) await readHelper(); tickHelper(); }, backoffMs(HELPER_POLL_MS, helperMisses, HELPER_OFF_MS)) : null;
}
function tickLanes() {
  if (lanesTimer) clearTimeout(lanesTimer);
  lanesTimer = started ? setTimeout(async () => { if (allowed() && !hidden()) await readLanes(); tickLanes(); }, backoffMs(boards > 0 ? POLL_MS : SLOW_MS, lanesMisses)) : null;
}
const cameBack = () => { if (!hidden() && allowed()) void readHelper(); };
/** 🧯 C123: this part of the page wants the reads. With the last of them gone (another route), the asking stops and what is on its way is dropped. */
export function holdReads(): () => void {
  hosts++;
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    if (--hosts > 0) return;
    started = false;
    if (helperTimer) clearTimeout(helperTimer);
    if (lanesTimer) clearTimeout(lanesTimer);
    helperTimer = lanesTimer = null;
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", cameBack);
    road.abort(); road = new AbortController();
    asking = null; reading = null;
  };
}
/** Start asking (once per page, however many ask for it); the first read goes out at once. Returns the leave. */
export function startLive(): () => void {
  if (typeof window === "undefined") return () => {};
  const leave = holdReads();
  begin();
  return leave;
}
function begin() {
  if (started) return;
  started = true;
  const was = keptRead();
  if (was) { setInbox(was.raw.inbox); syncRemoteVerdicts(was.raw.verdicts); useLive.setState({ lanes: feedOf(was, false) }); }
  const heard = Number(store(HEARD_KEY));
  if (heard) useLive.setState((s) => ({ helper: { ...s.helper, lastHeard: heard } }));
  if (allowed()) { void readHelper(); void readLanes(); }
  tickHelper(); tickLanes();
  document.addEventListener("visibilitychange", cameBack);
}
/** The dock opened: the helper is asked at once, whether or not this browser has met it. */
export function dockShown(): () => void {
  /* QUOTE A: the chats are read at once with it, not after the first slow tick. */
  docks++;
  const leave = startLive();
  void readHelper(); void readLanes();
  return () => { docks--; leave(); };
}
/** The board shows: the feed is read at once, then every 5 s. */
export function boardShown(): () => void {
  boards++;
  const leave = startLive();
  void readLanes(); tickLanes();
  return () => { boards--; leave(); };
}

/**
 * One read of what each chat costs the PC: the helper's `GET /lanes/pc`, sums
 * and kinds only. It stays in this store, on this page: nothing reads it into
 * a site, an export or a request (tests/agents-manager.mjs).
 */
export async function readCostNow(): Promise<void> {
  const page = costRoad.signal;
  const r = await get(`${HELPER_ORIGIN}/lanes/pc`, {}, WAIT_MS, undefined, page);
  const pc = r?.ok ? readCost(await r.json().catch(() => null)) : null;
  if (page.aborted) return;
  costMisses = r ? 0 : costMisses + 1;
  /* ⚡ ROWSONLY: the same sums again (their time aside) are not worth drawing every pane for. */
  const was = useLive.getState().cost;
  if (was.asked && JSON.stringify(was.pc?.owners) === JSON.stringify(pc?.owners) && was.pc?.memTotal === pc?.memTotal) return;
  useLive.setState({ cost: { pc, asked: true } });
}
let managers = 0, costTimer: ReturnType<typeof setTimeout> | null = null, costRoad = new AbortController();
function tickCost() {
  if (costTimer) clearTimeout(costTimer);
  costTimer = managers > 0 ? setTimeout(async () => { if (!hidden()) await readCostNow(); tickCost(); }, backoffMs(POLL_MS, costMisses)) : null;
}
/** The manager shows: the cost is read at once, then every 5 s, and not at all once it is shut. */
export function managerShown(): () => void {
  managers++; void readCostNow(); tickCost();
  return () => {
    if (--managers > 0) return;
    if (costTimer) clearTimeout(costTimer);
    costTimer = null;
    costRoad.abort(); costRoad = new AbortController();
  };
}

/** The privacy switch (privacy-rules.md §3): on by default, kept per browser. */
export const usePrivate = create<{ on: boolean }>(() => ({ on: typeof window === "undefined" ? true : readPrivate(store(PRIVATE_KEY)) }));
export function setPrivate(on: boolean) { put(PRIVATE_KEY, on ? "on" : "off"); usePrivate.setState({ on }); }
