/**
 * 🌪 PLAYFEEL2 (J, 6 Dec 2026: "if there is a change the player needs to feel it … fov changes or screen changes like
 * wind streaks or tilting while sliding or when you swim and fly and ofcourse the camera follows, screen shaking to
 * feel weight of tall creatures"): the game's feel system (🌬 FEEL: FeelMath.java, FeelTable.java, Feel.java), the
 * same maths line for line, read from the game's own feel.json (copied in by `sync.mjs`, never written by hand).
 *
 * Every event is an envelope (ease in, hold, ease out, in game ticks: 20 a second) times its strength; each game tick
 * sums the live ones into a view widening, a nod, a roll, a shake and a burst of wind streaks, clamped by `limits`,
 * and the frame draws between the last two ticks as the game does.
 *
 * No imports: tests/playfeel2.mjs runs this file as it is, beside the game's Java.
 */

/** One event's line in feel.json. */
export type Response = { fov: number; pitch: number; roll: number; shake: number; freq: number; streak: number; in: number; hold: number; out: number };
export type FeelFile = { events?: Record<string, Partial<Response>>; [block: string]: unknown };

/** Every event the game posts (FeelTable.KINDS). */
export const KINDS = [
  "sprint_start", "sprint_stop", "slide_start", "slide_end", "slam", "jump", "land", "swim_enter", "swim_stroke",
  "swim_surface", "swim_dive", "fly_start", "fly_stop", "glide_start", "glide_stop", "charge_start", "charge_full",
  "charge_release", "hit", "footfall",
  "web_fired", "web_attached", "web_swinging", "web_pulling", "web_armed", "web_launched", "web_zip", "web_slam",
  "web_grab", "web_throw",
] as const;
/** 🫨 FEELPACK: the events only the Builder posts so far (feel-builder.json): Doom, guns, constructs, a boss's roar. */
export const BUILDER_KINDS = [
  "doom_beam_start", "doom_beam_hold", "doom_beam_impact", "doom_cast",
  "gun_fire", "gun_ads", "gun_reload", "gun_empty",
  "construct_form", "construct_shatter", "boss_roar",
] as const;

// ── FeelMath.java ─────────────────────────────────────────────────────────────────────────────────────────────────
const f = Math.fround;
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** Smoothstep: eases in and out, flat at both ends. */
export function smooth(t: number) { t = clamp01(t); return f(t * t * (3 - 2 * t)); }
/** 0 below lo, 1 above hi, eased between. */
export function byRange(v: number, lo: number, hi: number) { return hi <= lo ? (v >= hi ? 1 : 0) : smooth((v - lo) / (hi - lo)); }
/** An event's weight `age` ticks after it was posted. */
export function envelope(age: number, inT: number, hold: number, out: number) {
  if (age < 0) return 0;
  if (age < inT) return smooth(age / inT);
  age -= Math.max(0, inT);
  if (age < hold) return 1;
  age -= Math.max(0, hold);
  if (age < out) return f(1 - smooth(age / out));
  return 0;
}
export const life = (inT: number, hold: number, out: number) => Math.max(0, inT) + Math.max(0, hold) + Math.max(0, out);
/** A landing's strength from the blocks fallen. */
export const fall = (blocks: number, min: number, full: number) => byRange(blocks, min, full);
/**
 * 🫨 FEELPACK: a landing's weight from the height fallen and the pull that fell it: the speed at the ground goes with
 * height × gravity, so `gScale` (1 at home, 0.16 on the moon) turns a fall into the home drop that hits as hard; `curve`
 * over 1 keeps small drops a whisper. With gScale 1 and curve 1 it is the game's `fall`.
 */
export function landing(blocks: number, gScale: number, min: number, full: number, curve = 1) {
  const s = fall(blocks * (gScale > 0 ? gScale : 1), min, full);
  return curve === 1 ? s : f(Math.pow(s, Math.max(0.2, curve)));
}

/** 🫨 FEELPACK: the Builder's own lines laid over the game's file (events by name, blocks key by key). */
export function layered(game: FeelFile, builder: FeelFile): FeelFile {
  const out: FeelFile = { ...game, events: { ...(game.events ?? {}), ...(builder.events ?? {}) } };
  for (const [k, v] of Object.entries(builder)) {
    if (k === "events" || k.startsWith("_")) continue;
    const was = game[k];
    out[k] = v && typeof v === "object" && was && typeof was === "object" ? { ...(was as object), ...(v as object) } : v;
  }
  return out;
}
/** A tall creature's footfall felt `dist` blocks away: heavier (taller) shakes harder, falling off with the square of nearness. */
export function footfall(dist: number, radius: number, height: number, minHeight: number, fullHeight: number) {
  if (height < minHeight || dist >= radius || radius <= 0) return 0;
  const weight = f(0.35 + 0.65 * byRange(height, minHeight, fullHeight));
  const near = f(1 - Math.max(0, dist) / radius);
  return f(weight * near * near);
}
/** Shake noise in -1..1: three sines at unrelated rates. */
export function shakeNoise(t: number, seed: number) {
  const a = f(seed * 1.618);
  return f(0.6 * Math.sin(t * 1.9 + a) + 0.3 * Math.sin(t * 3.7 + f(a * 2.3)) + 0.1 * Math.sin(t * 7.3 + f(a * 0.7)));
}
/** Wind streaks' strength from speed in blocks a second. */
export const streaks = (bps: number, start: number, full: number) => byRange(bps, start, full);

// ── FeelTable.java ────────────────────────────────────────────────────────────────────────────────────────────────
const num0 = (o: Record<string, unknown>, k: string, fb: number) => (typeof o[k] === "number" ? f(o[k] as number) : fb);
export function responseOf(o: Partial<Response>): Response {
  const r = o as Record<string, unknown>;
  return { fov: num0(r, "fov", 0), pitch: num0(r, "pitch", 0), roll: num0(r, "roll", 0), shake: num0(r, "shake", 0), freq: num0(r, "freq", f(1.2)), streak: num0(r, "streak", 0), in: num0(r, "in", 2), hold: num0(r, "hold", 0), out: num0(r, "out", 8) };
}
/** A steady-state number, e.g. "slide.roll". */
export function numOf(file: FeelFile, path: string, fallback: number): number {
  let o: unknown = file;
  for (const k of path.split(".")) { if (!o || typeof o !== "object") return fallback; o = (o as Record<string, unknown>)[k]; }
  return typeof o === "number" ? f(o) : fallback;
}

// ── Feel.java ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** The comfort scales (the Ring Lab's Feel tab: On 1 / Calm 0.5 / Off 0, times each kind). */
export type Scales = { all: number; fov: number; tilt: number; shake: number; streaks: number; follow: number };
export const FULL: Scales = { all: 1, fov: 1, tilt: 1, shake: 1, streaks: 1, follow: 1 };

type Live = { kind: string; r: Response; strength: number; side: number; start: number; seed: number };
export type FeelSample = { fov: number; pitch: number; yaw: number; roll: number; streak: number; slideRoll: number; slideDrop: number; slideFov: number; slideW: number };

export class Feel {
  private table = new Map<string, Response>();
  readonly missing = new Set<string>();
  private live: Live[] = [];
  clock = 0;
  private seeds = 0;
  fov = 0; prevFov = 0; pitch = 0; prevPitch = 0; roll = 0; prevRoll = 0; shake = 0; prevShake = 0; streak = 0; prevStreak = 0;
  /** The slide's steady tilt (SlideSlamClient: +0.25 a tick while sliding, −0.2 after) and its steer (radians a tick). */
  tilt = 0; prevTilt = 0; steer = 0; prevSteer = 0;
  /** Wind: the speed in blocks a second, eased 0.35 a tick toward the real move (WindStreaks). */
  bps = 0; prevBps = 0;
  /** Seconds into the current tick (the frame draws between ticks). */
  private acc = 0;

  file: FeelFile = {};
  scales: () => Scales;
  constructor(file: FeelFile, scales: () => Scales = () => FULL) { this.scales = scales; this.load(file); }

  load(file: FeelFile) {
    this.file = file;
    this.table.clear();
    for (const [k, v] of Object.entries(file.events ?? {})) if (v && typeof v === "object") this.table.set(k, responseOf(v));
    this.missing.clear();
  }
  num(path: string, fallback: number) { return numOf(this.file, path, fallback); }
  event(kind: string) { return this.table.get(kind) ?? null; }
  private s() { const s = this.scales(); return { fov: s.all * s.fov, tilt: s.all * s.tilt, shake: s.all * s.shake, streaks: s.all * s.streaks, follow: s.all * s.follow, all: s.all }; }

  /** Posts `kind` at `strength` 0-1; `side` −1 rolls the other way (a hit from the right). Unknown kinds are noted and ignored. */
  post(kind: string, strength: number, side = 1) {
    if (strength <= 0.001 || this.s().all <= 0) return;
    const r = this.table.get(kind);
    if (!r) { this.missing.add(kind); return; }
    this.live.push({ kind, r, strength: Math.min(1.5, strength), side, start: this.clock, seed: ++this.seeds });
    if (this.live.length > 48) this.live.shift();
  }
  liveKinds() { return this.live.map((l) => l.kind); }
  clear() { this.live = []; this.fov = this.prevFov = this.pitch = this.prevPitch = this.roll = this.prevRoll = this.shake = this.prevShake = this.streak = this.prevStreak = 0; this.tilt = this.prevTilt = this.steer = this.prevSteer = 0; this.bps = this.prevBps = 0; }

  /** One game tick: the sums of every live event, clamped and scaled (Feel.tick). */
  tick() {
    this.clock++;
    this.prevFov = this.fov; this.prevPitch = this.pitch; this.prevRoll = this.roll; this.prevShake = this.shake; this.prevStreak = this.streak;
    this.prevTilt = this.tilt; this.prevSteer = this.steer; this.prevBps = this.bps;
    let fov = 0, pitch = 0, roll = 0, shake = 0, streak = 0;
    this.live = this.live.filter((l) => !(this.clock - l.start > life(l.r.in, l.r.hold, l.r.out) + 1));
    for (const l of this.live) {
      const w = f(envelope(this.clock - l.start, l.r.in, l.r.hold, l.r.out) * l.strength);
      fov = f(fov + f(l.r.fov * w)); pitch = f(pitch + f(l.r.pitch * w)); roll = f(roll + f(f(l.r.roll * w) * l.side));
      shake = f(shake + f(l.r.shake * w)); streak = f(streak + f(l.r.streak * w));
    }
    const sc = this.s(), tiltMax = this.num("limits.tilt_max", 12);
    const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
    this.fov = clamp(f(fov * sc.fov), f(this.num("limits.fov_min", f(0.8)) - 1), f(this.num("limits.fov_max", f(1.25)) - 1));
    this.pitch = clamp(f(pitch * sc.tilt), -tiltMax, tiltMax);
    this.roll = clamp(f(roll * sc.tilt), -tiltMax, tiltMax);
    this.shake = Math.min(f(shake * sc.shake), this.num("limits.shake_max", 4));
    this.streak = clamp01(streak);
  }

  /** The slide's steady state this tick (SlideSlamClient.tick): sliding, and the steer toward the look (radians, ±0.044). */
  slideTick(sliding: boolean, steer: number) {
    this.tilt = sliding ? Math.min(1, f(this.tilt + 0.25)) : Math.max(0, f(this.tilt - 0.2));
    this.steer = f(Math.max(-0.044, Math.min(0.044, steer)));
  }
  /** The wind's speed this tick from the feet's real move (blocks; over 8 is a teleport). */
  windTick(moved: number) { const m = moved > 8 ? 0 : moved; this.bps = f(this.bps + 0.35 * (f(m * 20) - this.bps)); }

  /** Runs whole ticks for `dt` seconds (the sums first, then the watch posts, as the game's tick order); returns the partial tick the frame draws at. */
  advance(dt: number, each?: () => void): number {
    this.acc += Math.max(0, Math.min(0.25, dt));
    while (this.acc >= 0.05) { this.acc -= 0.05; this.tick(); each?.(); }
    return this.acc / 0.05;
  }
  get partial() { return this.acc / 0.05; }

  private time(partial: number) { return (this.clock + partial) * 0.5; }
  private shakeAt(partial: number) { return this.prevShake + partial * (this.shake - this.prevShake); }
  /** The strongest live shake's frequency (a mammoth's thud is slower than a hit). */
  shakeFreq() {
    let best = 0, freq = f(1.2);
    for (const l of this.live) { const w = l.r.shake * l.strength * envelope(this.clock - l.start, l.r.in, l.r.hold, l.r.out); if (w > best) { best = w; freq = l.r.freq; } }
    return freq;
  }
  private eased(prev: number, now: number, partial: number) { const t = clamp01(prev + partial * (now - prev)); return t * t * (3 - 2 * t); }

  /** Everything the view needs at `partial` (0-1 between the last two ticks). Degrees; fov is a multiplier. */
  sample(partial = this.partial): FeelSample {
    const lerp = (a: number, b: number) => a + partial * (b - a);
    const s = this.shakeAt(partial), t = this.time(partial) * this.shakeFreq();
    const sc = this.s();
    const w = this.eased(this.prevTilt, this.tilt, partial);
    const slideRoll = w > 0 ? (w * this.num("slide.roll", 6) + lerp(this.prevSteer, this.steer) * this.num("slide.steer_roll", 90) * w) * sc.tilt : 0;
    const bps = lerp(this.prevBps, this.bps);
    const wind = streaks(bps, this.num("streaks.start", 7), this.num("streaks.full", 26));
    return {
      fov: 1 + lerp(this.prevFov, this.fov),
      pitch: lerp(this.prevPitch, this.pitch) + (s > 0 ? s * shakeNoise(t, 2) : 0),
      yaw: s > 0 ? s * 0.8 * shakeNoise(t, 1) : 0,
      roll: lerp(this.prevRoll, this.roll) + (s > 0 ? s * 0.4 * shakeNoise(t, 3) : 0),
      streak: clamp01(wind + lerp(this.prevStreak, this.streak)) * sc.streaks,
      slideRoll,
      slideDrop: this.num("slide.drop", 0.35) * sc.tilt * w,
      slideFov: this.num("slide.fov", 0.08) * sc.fov,
      slideW: w,
    };
  }
}

/**
 * The game's view-width modifier with the slide (AbstractClientPlayerMixin): the slide eases the modifier toward at
 * least 1 + sprint 0.15 + slide.fov, then the events multiply on.
 */
export function fovModifier(base: number, s: FeelSample) {
  const m = s.slideW > 0 ? base + s.slideW * (Math.max(base, 1 + 0.15 + s.slideFov) - base) : base;
  return m * s.fov;
}
