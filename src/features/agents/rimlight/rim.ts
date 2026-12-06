/**
 * 💡 RIMLIGHT (J, 6 Dec 2026: "all the edge rings are purple right now ... a slow blinking red ... blue solid breathing
 * in and out ... green is when a chat is at the very bottom ... it will have a certain amount of time before it times
 * out ... the edge ring loads in with the glow around the central pane over different speeds ... from any point on the
 * panes in either direction or even multiple points").
 *
 * The pure half: what each state's ring does, the settings (kept in this browser), the six takes, where a sweep starts
 * and how far it runs, and when a resting chat times out and hides. Import-free so node runs it in tests/rimlight.mjs.
 */

export type RimState = "need" | "work" | "done" | "park" | "rest";
/** What the ring does: red blinks, blue breathes, green waits out its time, grey sits. */
export type RimKind = "blink" | "breathe" | "wait" | "still";
export type Dir = "cw" | "ccw";
export type StartAt = "top-left" | "top" | "top-right" | "right" | "bottom-right" | "bottom" | "bottom-left" | "left";
export const START_ATS: readonly StartAt[] = ["top-left", "top", "top-right", "right", "bottom-right", "bottom", "bottom-left", "left"];
export interface Start { at: StartAt; dir: Dir }

export const RIM_COLOUR: Record<RimState, string> = { need: "#ff4d4d", work: "#35c8ff", done: "#3dffae", rest: "#3dffae", park: "#6f7f99" };
export const RIM_KIND: Record<RimState, RimKind> = { need: "blink", work: "breathe", done: "wait", rest: "wait", park: "still" };
export const RIM_WORD: Record<RimKind, string> = { blink: "Red: blinks while it waits on you", breathe: "Blue: breathes while it works", wait: "Green: idle, counting down to its time-out", still: "Grey: parked" };

/** The six takes, from close to the ring as it is (a thin even edge) to bold (a thick lit band that floods the pane). */
export type TakeKey = "r1" | "r2" | "r3" | "r4" | "r5" | "r6";
export interface Take { key: TakeKey; label: string; gives: string; thick: number; glow: number; wash: number; head: number }
export const TAKES: readonly Take[] = [
  { key: "r1", label: "R1 Hairline", gives: "the edge as it is today: a thin even line, no glow", thick: 2, glow: 0, wash: 0, head: 0 },
  { key: "r2", label: "R2 Soft glow", gives: "the same line with a soft halo round it", thick: 2.5, glow: 7, wash: 0, head: 0 },
  { key: "r3", label: "R3 Lit edge", gives: "a firmer line, the halo wider, a faint wash of the colour just inside", thick: 3, glow: 10, wash: 0.1, head: 0 },
  { key: "r4", label: "R4 Comet", gives: "the sweep carries a bright head as it runs round, then settles to a lit edge", thick: 3, glow: 12, wash: 0.1, head: 1 },
  { key: "r5", label: "R5 Neon", gives: "a thick tube of light with a wide halo and a comet head", thick: 4, glow: 18, wash: 0.16, head: 1 },
  { key: "r6", label: "R6 Flood", gives: "the boldest: a thick band, a big halo and the whole pane washed in the colour", thick: 5, glow: 26, wash: 0.26, head: 1 },
];
export const takeOf = (k: unknown): Take => TAKES.find((t) => t.key === k) ?? TAKES[0]!;

export interface RimPrefs {
  on: boolean;
  take: TakeKey;
  /** Red: the blink's whole length in seconds, and its dimmest and brightest (0..1). */
  blinkSec: number; blinkLow: number; blinkHigh: number;
  /** Blue: a breath in and out in seconds, and its dimmest (0..1). */
  breathSec: number; breathLow: number;
  /** The sweep that loads a ring in: seconds, and where it starts and which way (several starts share the ring). */
  loadSec: number; starts: Start[];
  /** Green: minutes an idle chat stays lit before it times out; then minutes more it stays on the board before it hides. */
  waitMin: number; hideMin: number; hideIdle: boolean;
}

export const RIM_KEY = "polio.rimlight.v1";
export const DEFAULT_RIM: RimPrefs = {
  on: true, take: "r1",
  blinkSec: 2.8, blinkLow: 0.25, blinkHigh: 1,
  breathSec: 3.4, breathLow: 0.5,
  loadSec: 1.4, starts: [{ at: "top", dir: "ccw" }, { at: "bottom", dir: "ccw" }],
  waitMin: 20, hideMin: 40, hideIdle: true,
};
export const LIMITS = {
  blinkSec: [0.6, 8], blinkLow: [0, 1], blinkHigh: [0.2, 1], breathSec: [1, 10], breathLow: [0.1, 1],
  loadSec: [0.2, 6], waitMin: [1, 240], hideMin: [0, 480],
} as const;
export const MAX_STARTS = 4;

const num = (v: unknown, [lo, hi]: readonly [number, number], d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const isStart = (s: unknown): s is Start => !!s && typeof s === "object" && (START_ATS as readonly string[]).includes((s as Start).at) && ((s as Start).dir === "cw" || (s as Start).dir === "ccw");

/** A kept value read back safely: anything odd falls back to the default, every number held in range. */
export function cleanRim(raw: unknown): RimPrefs {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_RIM;
  const starts = Array.isArray(v.starts) ? v.starts.filter(isStart).slice(0, MAX_STARTS).map((s) => ({ at: s.at, dir: s.dir })) : d.starts;
  const low = num(v.blinkLow, LIMITS.blinkLow, d.blinkLow), high = num(v.blinkHigh, LIMITS.blinkHigh, d.blinkHigh);
  return {
    on: typeof v.on === "boolean" ? v.on : d.on,
    take: takeOf(v.take).key,
    blinkSec: num(v.blinkSec, LIMITS.blinkSec, d.blinkSec), blinkLow: Math.min(low, high), blinkHigh: high,
    breathSec: num(v.breathSec, LIMITS.breathSec, d.breathSec), breathLow: num(v.breathLow, LIMITS.breathLow, d.breathLow),
    loadSec: num(v.loadSec, LIMITS.loadSec, d.loadSec), starts: starts.length ? starts : d.starts,
    waitMin: num(v.waitMin, LIMITS.waitMin, d.waitMin), hideMin: num(v.hideMin, LIMITS.hideMin, d.hideMin),
    hideIdle: typeof v.hideIdle === "boolean" ? v.hideIdle : d.hideIdle,
  };
}

/** Where a start point sits on a w×h pane's edge, as a share (0..1) of the way round clockwise from the top-left corner. */
export function pointShare(at: StartAt, w: number, h: number): number {
  const p = 2 * (w + h);
  const m: Record<StartAt, number> = { "top-left": 0, top: w / 2, "top-right": w, right: w + h / 2, "bottom-right": w + h, bottom: w + h + w / 2, "bottom-left": 2 * w + h, left: 2 * w + h / 2 };
  return p > 0 ? (m[at] / p) % 1 : 0;
}

/**
 * The runs of a sweep, in percent of the edge's length (the path is drawn clockwise or anticlockwise from the top-left,
 * so a start's place is measured the way its own path runs). Each start covers its share of the ring and stops where
 * the next start (in the way it is going) begins, so two starts running toward each other meet and close the ring.
 * `fill` (0..1) is how much of the ring is lit at rest: green drains it.
 */
export interface Run { start: number; dir: Dir; len: number }
export function runsOf(starts: Start[], w: number, h: number, fill = 1): Run[] {
  const list = starts.length ? starts : DEFAULT_RIM.starts;
  const f = Math.min(1, Math.max(0, fill));
  const pts = list.map((s, i) => ({ s, i, at: pointShare(s.at, w, h) })).sort((x, y) => x.at - y.at || (x.s.dir === y.s.dir ? x.i - y.i : x.s.dir === "ccw" ? -1 : 1));
  const own = new Map<number, number>();
  pts.forEach((p) => own.set(p.i, 0));
  /* Each gap between neighbours (going clockwise) goes to whoever runs into it: facing each other they meet in the middle. */
  pts.forEach((a, k) => {
    const b = pts[(k + 1) % pts.length]!;
    const d = pts.length === 1 ? 1 : (b.at - a.at + 1) % 1;
    const gap = d === 0 && pts.every((o) => o.at === a.at) && k === pts.length - 1 ? 1 : d;
    if (a.s.dir === "cw" && b.s.dir === "ccw") { own.set(a.i, own.get(a.i)! + gap / 2); own.set(b.i, own.get(b.i)! + gap / 2); }
    else if (a.s.dir === "cw") own.set(a.i, own.get(a.i)! + gap);
    else if (b.s.dir === "ccw") own.set(b.i, own.get(b.i)! + gap);
  });
  return list.map((s, i) => {
    const at = pointShare(s.at, w, h);
    return { start: (s.dir === "cw" ? at : (1 - at) % 1) * 100, dir: s.dir, len: Math.max(0.5, (own.get(i) ?? 0) * 100 * f) };
  });
}

/** Percent of the ring a set of runs lights (overlaps once), measured clockwise: a start that runs anticlockwise lights the stretch behind its point. */
export function coverage(runs: Run[], steps = 1000): number {
  let lit = 0;
  for (let i = 0; i < steps; i++) {
    const x = ((i + 0.5) / steps) * 100;
    if (runs.some((r) => (r.dir === "cw" ? (x - r.start + 100) % 100 <= r.len : (((100 - r.start) % 100) - x + 100) % 100 <= r.len))) lit++;
  }
  return (lit / steps) * 100;
}

/** The ring's light at a moment of its cycle (0..1 through it): red blinks on a soft square, blue breathes on a sine. */
export function brightness(kind: RimKind, t: number, p: RimPrefs): number {
  const x = ((t % 1) + 1) % 1;
  if (kind === "blink") {
    const lit = x < 0.5 ? Math.sin((x / 0.5) * Math.PI) : 0;
    return p.blinkLow + (p.blinkHigh - p.blinkLow) * lit;
  }
  if (kind === "breathe") return p.breathLow + (1 - p.breathLow) * (0.5 - 0.5 * Math.cos(x * 2 * Math.PI));
  return kind === "wait" ? 0.85 : 0.6;
}

/** Minutes since a chat was last heard from (its `lastSeen` ISO time, else when it sent last), or null when unknown. */
export function idleMinutes(lastSeen: string | undefined, sentAt: number | null | undefined, now: number): number | null {
  const t = lastSeen ? Date.parse(lastSeen) : NaN;
  const at = Number.isFinite(t) ? t : typeof sentAt === "number" ? sentAt : NaN;
  return Number.isFinite(at) ? Math.max(0, (now - at) / 60000) : null;
}

/** How much of green's time is left (1 fresh, 0 timed out); a chat with no known time stays full. */
export function waitLeft(idle: number | null, p: RimPrefs): number { return idle === null ? 1 : Math.min(1, Math.max(0, 1 - idle / p.waitMin)); }

/**
 * Is an idle chat hidden from the board? Only a chat doing no work (done or idle) that has run out its green time and
 * then the hide time, and has nothing for J (no open question, no stop reason). Red and blue are never hidden.
 */
export function rimHidden(c: { state: RimState; lastSeen?: string; sentAt?: number | null; asks?: number; stuck?: unknown }, now: number, p: RimPrefs): boolean {
  if (!p.on || !p.hideIdle || (c.state !== "done" && c.state !== "rest")) return false;
  if ((c.asks ?? 0) > 0 || c.stuck) return false;
  const idle = idleMinutes(c.lastSeen, c.sentAt, now);
  return idle !== null && idle >= p.waitMin + p.hideMin;
}
