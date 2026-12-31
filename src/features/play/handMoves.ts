/** 🔫 GUNHAND: the moves of a ring, a glove or any other thing in your hand, as the panel lists them. */
import type { PlayKit } from "./kit";
import { moveOf } from "./handRules";
export function moves(kit: PlayKit): { id: string; icon: string; label: string; part: string }[] {
  if (!kit.holdsWorn()) return [];
  return kit.worn.moves.filter((m) => m.id !== "idle").map((m) => { const own = moveOf(m.id); return { id: m.id, icon: m.id === "use" ? "fire" : own.icon, label: own.label, part: "gun" }; });
}

/* ─────────────── 🔫 C117: what the hands do with a gun in every action (J: "START LANES ON ANIMATIONS too for everything
 * reloads everything everything"). Numbers only, no three.js: `gun.ts` turns the gun about its grip by these before it sends
 * both fists to it, so a pose can never pull the gun out of a hand. The view's space: x right, y up, -z ahead. ─────────────── */

/** Degrees about the grip (pitch: muzzle up, yaw: muzzle to the left, roll: top to the left) and metres. */
export type GunPose = { pitch: number; yaw: number; roll: number; x: number; y: number; z: number };
export const NO_POSE: GunPose = { pitch: 0, yaw: 0, roll: 0, x: 0, y: 0, z: 0 };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** A number to reckon with: 0 for one that is none (NaN, endless). */
const real = (v: number) => (Number.isFinite(v) ? v : 0);
const smooth = (v: number) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };

/** Walking is 4.3 blocks a second and a sprint 5.6: on over the first, off under the second, so the edge never flickers. */
export const SPRINT_ON = 5, SPRINT_OFF = 4.7;
export function sprintingAt(was: boolean, ahead: number, speed: number) {
  return speed > (was ? SPRINT_OFF : SPRINT_ON) && ahead > speed * 0.75;
}
/** Eases the sprint pose: up in about a fifth of a second, and out faster than that, since a shot or the sights are waiting on it; with nothing `waiting` it is simply let down. A bad frame time leaves it. */
export function stepSprint(now: number, on: boolean, dt: number, waiting = true) {
  now = clamp(real(now), 0, 1);
  if (!Number.isFinite(dt) || dt <= 0) return now;
  return clamp(now + dt * (on ? 1 / 0.22 : waiting ? -1 / 0.13 : -1 / 0.26), 0, 1);
}
/**
 * A sprint: a long gun comes across the chest with its muzzle out to the left, a pistol drops low and pumps with the arm. `k` 0
 * to 1, `stride` radians (π a step): it dips on every step and swings across on every other.
 */
export function sprintPose(k: number, stride: number, long: boolean): GunPose {
  const w = smooth(k), across = Math.sin(stride), dip = Math.abs(Math.cos(stride));
  return long
    ? { pitch: w * (9 + 2.4 * dip), yaw: w * (33 + 4 * across), roll: w * (17 + 2.5 * across), x: w * (-0.05 + 0.02 * across), y: w * (-0.045 - 0.022 * dip), z: w * 0.03 }
    : { pitch: w * (-15 + 5 * dip), yaw: w * (15 + 5 * across), roll: w * (8 + 4 * across), x: w * (-0.02 + 0.022 * across), y: w * (-0.05 - 0.026 * dip), z: w * (0.02 + 0.035 * across) };
}

/**
 * The gun's weight: it trails when you set off, stop, strafe, jump and land. A spring per axis, exact at any frame rate, fed the
 * body's speed in the view's own axes (blocks a second). A bad frame time moves nothing, and a bad speed counts as standing still. `drag` and `lean` are the class's (`GUN_FEEL`).
 */
export class BodyLag {
  private at = [0, 0, 0]; private v = [0, 0, 0];
  reset() { this.at = [0, 0, 0]; this.v = [0, 0, 0]; }
  step(dt: number, right: number, up: number, ahead: number, i: { follow: number; drag: number; lean: number }): GunPose {
    const want = [clamp(real(right), -7, 7), clamp(real(up), -9, 9), clamp(real(ahead), -7, 7)], drag = real(i.drag), lean = real(i.lean), w = 5 + Math.max(0, real(i.follow)) * 0.32, z = 0.6, wd = w * Math.sqrt(1 - z * z);
    /* After a second or more it has long settled: straight there. */
    if (Number.isFinite(dt) && dt >= 1) { this.at = want; this.v = [0, 0, 0]; }
    else if (dt > 0 && dt < 1) for (let a = 0; a < 3; a++) {
      const x = this.at[a]! - want[a]!, v = this.v[a]!, e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), n = Math.sin(wd * dt), b = (v + z * w * x) / wd, x1 = e * (x * c + b * n);
      this.at[a] = want[a]! + x1; this.v[a] = e * (b * wd * c - x * wd * n) - z * w * x1;
    }
    const [r, u, f] = this.at as [number, number, number];
    return { x: -r * 0.0036 * drag, y: -u * 0.0042 * drag, z: f * 0.0026 * drag, roll: -r * 0.75 * lean, pitch: -u * 0.5 * drag, yaw: r * 0.28 * lean };
  }
  get still() { return this.at.every((x) => Math.abs(x) < 0.02) && this.v.every((x) => Math.abs(x) < 0.02); }
}

/** The support hand on the slide or the charging handle in a reload, 0 to 1: it leaves the seated magazine, has hold of the handle
 *  before it is let go, rides it home and drops away. Nothing where the reload has no rack (a round was chambered). */
export function rackReach(at: number, marks: Readonly<Record<string, number>> | null | undefined) {
  if (marks?.slide_home === undefined || marks.mag_in === undefined) return 0;
  const grab = Math.max(marks.mag_in + 0.08, (marks.slide_release ?? marks.slide_home) - 0.05), from = marks.mag_in + 0.02;
  return smooth((at - from) / Math.max(0.04, grab - from)) * (1 - smooth((at - marks.slide_home - 0.03) / 0.2));
}
/**
 * Which hand works the bolt, and how far it has gone to it. `work`: what the bolt's own place says, `handle`: where its knob is.
 * In a reload that says when its bolt goes home, the hand goes by those times: a bolt that already stands open (the last round
 * gone) is not being worked, and used to hold the hand from the first frame. Anywhere else the bolt's own place decides.
 */
export function boltHand<P>(side: "left" | "right", timed: boolean, at: number, marks: Readonly<Record<string, number>> | null | undefined,
  work: { side: "left" | "right"; amount: number; point: P } | null, handle: P | null) {
  if (!timed || (side === "right" && marks?.slide_home === undefined)) return work;
  const amount = rackReach(at, marks);
  return handle && amount > 1e-3 ? { side, amount, point: handle } : null;
}

/** Taking a gun out: up from low and nose down in a quarter of a second. `t` seconds since. It stands low for the first fiftieth of a second. It holds nothing up: a shot or the sights end it. */
export const DRAW_S = 0.25;
export function drawPose(t: number, long: boolean): GunPose {
  const w = 1 - smooth((t - 0.02) / (DRAW_S - 0.02));
  return w <= 0 ? NO_POSE : { pitch: -(long ? 26 : 34) * w, yaw: 6 * w, roll: 9 * w, x: 0.03 * w, y: -(long ? 0.3 : 0.26) * w, z: 0.05 * w };
}
/** The fire switch pushed over: the gun tips toward the thumb and back. `t` seconds since. */
export const SWITCH_S = 0.22;
export function switchPose(t: number): GunPose {
  const w = t <= 0 || t >= SWITCH_S ? 0 : Math.sin((Math.PI * t) / SWITCH_S) ** 2;
  return w ? { pitch: 1.2 * w, yaw: 0, roll: 5 * w, x: -0.004 * w, y: 0.003 * w, z: 0 } : NO_POSE;
}
/** Put away: down out of the view in about 0.15 s, from wherever it was held. `t` seconds since. Whatever comes next ends it. */
export const AWAY_S = 0.15;
export function awayPose(t: number): GunPose {
  const w = smooth(t / AWAY_S);
  return w <= 0 ? NO_POSE : { ...NO_POSE, y: -0.55 * w };
}
/** Where a hand goes from its place on the gun, in the view's own axes (metres). */
export type HandShift = { x: number; y: number; z: number };
export const NO_SHIFT: HandShift = { x: 0, y: 0, z: 0 };
const bump = (u: number) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2);
/** A charge thrown (G): the left hand leaves the gun, draws back, flings ahead and comes back to it. `t` seconds since. */
export const THROW_S = 0.36;
export function throwHand(t: number): HandShift {
  const u = t / THROW_S, back = bump(u / 0.4), out = bump((u - 0.22) / 0.78);
  return back || out ? { x: 0.05 * out - 0.05 * back, y: 0.15 * out - 0.06 * back, z: 0.1 * back - 0.3 * out } : NO_SHIFT;
}
/** A part put on or taken off: how far the left hand has gone to it (0 on the gun, 1 at the part). `t` seconds since. */
export const PART_S = 0.3;
export const partReach = (t: number) => bump(t / PART_S);
/** The parts that are on now and were not, or the other way round. */
export const partsMoved = (was: readonly string[], now: readonly string[]) => [...was.filter((p) => !now.includes(p)), ...now.filter((p) => !was.includes(p))];

type Hop = { hopActive: boolean; hop: number; hopLiftY: number; hopRollDeg: number; hopPitchDeg: number };
/** The jump out of a slide in bare hands and with anything that is no gun: the gun's own lift and tip, a little calmer. Metres and degrees. */
export function hopHands(s: Hop | null | undefined) {
  return s?.hopActive ? { y: s.hopLiftY * 0.85, pitch: s.hopPitchDeg * 0.55, roll: s.hopRollDeg * 0.65 } : { y: 0, pitch: 0, roll: 0 };
}
/** The jump out of a slide as the body does it, seen from outside: the legs push off, then tuck until the feet are down again. */
export class HopBody {
  /** 0 to 1: the legs driven down and back, and the knees drawn up. */
  push = 0; tuck = 0;
  private t = Infinity; private was = -1;
  step(dt: number, s: Hop | null | undefined, grounded: boolean) {
    if (!(dt > 0)) return this;
    const at = s?.hopActive ? s.hop : -1;
    if (at >= 0 && (this.was < 0 || at < this.was)) this.t = 0;
    this.was = at; this.t += dt;
    /* it leaves the ground in the first moments: only after them does touching it end the jump */
    if (grounded && this.t > 0.1) this.t = Infinity;
    this.push = bump(this.t / 0.18);
    const want = this.t > 0.09 && this.t < Infinity ? 1 : 0;
    this.tuck = want + (this.tuck - want) * Math.exp(-dt * 16);
    if (!want && this.tuck < 0.005) this.tuck = 0;
    return this;
  }
}
/**
 * The nods of a reload (`held/handling.ts` puts the magazine's seat at 0.70 of it and the rack at 0.84) said in this model's own
 * times, so the gun jumps when the magazine really goes in. With no rack it stops short of one.
 */
export function reloadBeat(at: number, long: number, marks: Readonly<Record<string, number>>) {
  const seat = marks.mag_in!, home = marks.slide_home, part = (a: number, b: number) => clamp((at - a) / Math.max(1e-6, b - a), 0, 1);
  if (at <= seat) return 0.7 * part(0, seat);
  if (home === undefined) return 0.7 + 0.08 * part(seat, Math.min(long, seat + 0.16));
  return at <= home ? 0.7 + 0.14 * part(seat, home) : 0.84 + 0.16 * part(home, long);
}
/** How far the gun is held up before you in a reload: up while the magazine is let go, down again by the end. */
export function reloadHold(at: number, long: number) { return smooth(at / Math.min(0.3, long * 0.16)) * smooth((long - at) / Math.min(0.34, long * 0.2)); }

/** A look over has a press check in it: the off hand comes to the slide (`hand`), draws it back a little (`pull`) and lets it home. */
export function pressCheck(p: number) {
  return { hand: smooth((p - 0.24) / 0.1) * (1 - smooth((p - 0.52) / 0.08)), pull: smooth((p - 0.35) / 0.06) * (1 - smooth((p - 0.49) / 0.025)) };
}

/** Every action a gun has in the hand, and what moves in it (the panel's words, and what the test walks through). */
export const GUN_ACTIONS = ["fire", "fire_last", "dry", "reload", "reload_empty", "inspect", "aim", "sprint", "slide"] as const;
export type GunAction = (typeof GUN_ACTIONS)[number];

/* ─────────────── 🎬 C131MOVES (J: "transitions should be smoother"; "reloading while aiming ... shouldnt disrupt the ads") ─────────────── */

/** How long one move takes to become the next (seconds): a shot answers at once, a reload is lifted into, a move cut short is let down slower. */
export function moveBlend(from: string, to: string, cutShort: boolean): number {
  const is = (s: string, re: RegExp) => re.test(s.replace(/^g_/, ""));
  if (!from || from === to && is(to, /^idle|^empty/)) return 0;
  if (is(to, /^fire|^burst/)) return is(from, /^fire|^burst/) ? 0.03 : 0.06;
  if (is(to, /^dry/)) return 0.05;
  if (is(to, /^reload|^inspect/)) return 0.16;
  return cutShort ? 0.24 : 0.14;
}
/** What a reload may still move with the sights up: nothing at the eye. 1 from the hip, 0 aimed. */
export function reloadFree(aim: number) { return 1 - smooth(aim / 0.85); }

type Track = { times: ArrayLike<number>; values: ArrayLike<number> };
/** When a clip works its bolt or handle (seconds): the first and last moment it is on the move, after `after` (a shot's own recoil, the magazine going in). */
export function workSpan(tracks: readonly Track[], after: number): { from: number; to: number } | null {
  let from = Infinity, to = -Infinity;
  for (const t of tracks) {
    const n = t.times.length, size = t.values.length / n;
    let top = 0; for (let i = 1; i < n; i++) for (let k = 0; k < size; k++) top = Math.max(top, Math.abs(t.values[i * size + k]! - t.values[k]!));
    if (top < 0.004) continue;
    for (let i = 1; i < n; i++) {
      if (t.times[i]! <= after) continue;
      let d = 0; for (let k = 0; k < size; k++) d = Math.max(d, Math.abs(t.values[i * size + k]! - t.values[(i - 1) * size + k]!));
      if (d > top * 0.004) { from = Math.min(from, Math.max(after, t.times[i - 1]!)); to = Math.max(to, t.times[i]!); }
    }
  }
  return to > from ? { from, to } : null;
}
/** The hand on the bolt: it has hold before the bolt moves, stays on until it is home, then goes back to the grip. */
export function boltReach(at: number, span: { from: number; to: number }) {
  return smooth((at - span.from + 0.17) / 0.15) * (1 - smooth((at - span.to - 0.02) / 0.18));
}
/** A hand's amount follows its target, never quicker than a real reach (none to all in `seconds`). */
export function stepReach(now: number, want: number, dt: number, seconds = 0.1) { const by = dt / seconds; return now + clamp(want - now, -by, by); }
/** The sights come up (and go down) from a standing start: the first frame was a third of the way on its own. The same time in all. */
export function aimPace(since: number) { return 1.35 * clamp(since / 0.05, 0.12, 1); }

/** A point a hand follows. Where the thing itself skips (an empty magazine put away, a full one taken from the belt), the hand travels there instead of skipping with it. */
export class HandPath {
  private was: number[] | null = null; private v = [0, 0, 0]; private off = [0, 0, 0]; private t = 1;
  reset() { this.was = null; this.off = [0, 0, 0]; this.t = 1; }
  step(p: readonly number[], dt: number, skip = 0.03, seconds = 0.26): number[] {
    if (this.was && dt > 0) {
      const w = this.weight(seconds), go = p.map((x, a) => x - this.was![a]!);
      if (Math.hypot(...go.map((x, a) => x - this.v[a]!)) > skip) { this.off = this.off.map((o, a) => o * w - go[a]! + this.v[a]!); this.t = 0; }
      else this.v = go;
    }
    this.was = [...p]; this.t += dt;
    const w = this.weight(seconds); return p.map((x, a) => x + this.off[a]! * w);
  }
  private weight(seconds: number) { return 1 - smooth(this.t / seconds); }
}
