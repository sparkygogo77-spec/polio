/**
 * 🏮 CHARGE (J, 4 Dec 2026: "showcasing me my 3d lantern charging mod by the player in the sandbox shaded and everything
 * with customization settings and sliders in slim panes"): the charge's settings and its timeline. Import-free, so Node
 * runs it in tests. A take is cut at its full glow into build, hold and release; the sliders stretch each part.
 */
import { sampleTake, type Take, type V3 } from "../fplab/clip.ts";

export type ChargeView = "fp" | "shoulder" | "front";
export interface ChargeSettings {
  model: string;
  take: string;
  /** Seconds; null = the take's own (the mod's numbers). */
  charge: number | null;
  hold: number | null;
  release: number | null;
  glow: number;
  colour: string;
  reach: number;
  motes: number;
  shake: number;
  raise: number;
  gripX: number;
  gripY: number;
  gripZ: number;
  turn: number;
  view: ChargeView;
  dist: number;
  /** Camera offset to the right of the player, blocks. Never 0: J wants it never straight behind. */
  side: number;
  speed: number;
  loop: boolean;
}

export const GAME_VALUES: ChargeSettings = {
  model: "dark_lantern", take: "game", charge: null, hold: null, release: null,
  glow: 1, colour: "#ffb060", reach: 14, motes: 0.5, shake: 1, raise: 0,
  gripX: 0, gripY: 0, gripZ: 0, turn: 0,
  view: "fp", dist: 2.6, side: 0.9, speed: 1, loop: true,
};

export const RANGES = {
  charge: [0.5, 14], hold: [0, 6], release: [0.2, 8], glow: [0, 3], reach: [2, 32], motes: [0, 1], shake: [0, 4],
  raise: [-0.3, 0.3], gripX: [-0.3, 0.3], gripY: [-0.3, 0.3], gripZ: [-0.3, 0.3], turn: [-180, 180],
  dist: [1.2, 6], side: [0.35, 2], speed: [0.1, 3],
} as const satisfies Record<string, readonly [number, number]>;

/** Saved values read back: unknown or out-of-range ones fall back to the game's. */
export function cleanSettings(raw: unknown): ChargeSettings {
  const out: Record<string, unknown> = { ...GAME_VALUES };
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  for (const [k, def] of Object.entries(GAME_VALUES)) {
    const v = r[k];
    const range = (RANGES as Record<string, readonly [number, number]>)[k];
    if (range) { if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.min(range[1], Math.max(range[0], v)); }
    else if (typeof v === typeof def) out[k] = v;
  }
  if (out.view !== "shoulder" && out.view !== "front") out.view = "fp";
  return out as unknown as ChargeSettings;
}

/** Where the take's glow first and last reaches full: build before, release after. */
export function cuts(take: Take): { full: number; letGo: number } {
  const top = Math.max(0, ...take.glow.map((k) => k.v));
  const at = take.glow.filter((k) => k.v >= top - 1e-3);
  return { full: at[0]?.t ?? take.duration, letGo: at[at.length - 1]?.t ?? take.duration };
}

export function times(take: Take, s: ChargeSettings): { charge: number; hold: number; release: number; total: number } {
  const c = cuts(take);
  const charge = s.charge ?? c.full;
  const hold = s.hold ?? Math.max(0.5, c.letGo - c.full);
  const release = s.release ?? Math.max(0.2, take.duration - c.letGo);
  return { charge, hold, release, total: charge + hold + release };
}

/** The take's own clock for a moment `at` seconds into charge → hold → release. A part that takes no time is skipped. */
export function clipTime(take: Take, s: ChargeSettings, at: number): number {
  const c = cuts(take), t = times(take, s);
  const x = Math.max(0, Math.min(t.total, at > 0 ? at : 0));
  if (t.charge > 0 && x < t.charge) return (x / t.charge) * c.full;
  if (x < t.charge + t.hold) return c.full + (t.hold ? (x - t.charge) / t.hold : 1) * (c.letGo - c.full);
  return c.letGo + (t.release > 0 ? (x - t.charge - t.hold) / t.release : 0) * (take.duration - c.letGo);
}

export type ChargePose = ReturnType<typeof sampleTake>;

/** The arms, glow and shake at take time `t`, with the sliders applied. `wall` seconds drive the shake's jitter. */
export function poseAt(take: Take, s: ChargeSettings, t: number): ChargePose {
  // The shake also jitters the arms inside sampleTake, so the track is scaled, not the result. At ×1 there is nothing to copy.
  const shaken = take.shake && s.shake !== 1 ? { ...take, shake: take.shake.map((k) => ({ t: k.t, v: k.v * s.shake })) } : take;
  const p = sampleTake(shaken, t);
  const up = (v: V3): V3 => [v[0], v[1] + s.raise, v[2]];
  return {
    ...p,
    fp: { p: up(p.fp.p), r: p.fp.r },
    fpL: p.fpL ? { p: up(p.fpL.p), r: p.fpL.r } : null,
    tpR: { p: p.tpR.p, r: [p.tpR.r[0] - s.raise * 100, p.tpR.r[1], p.tpR.r[2]] },
    tpL: { p: p.tpL.p, r: p.fpL ? [p.tpL.r[0] - s.raise * 100, p.tpL.r[1], p.tpL.r[2]] : p.tpL.r },
    glow: p.glow * s.glow,
  };
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const mixPose = (a: ChargePose["fp"], b: ChargePose["fp"], k: number) => ({ p: mix3(a.p, b.p, k), r: mix3(a.r, b.r, k) });

/**
 * One charge in progress: `press` (right button down) builds and holds while held, `release` lets go from wherever it
 * got to; `play` runs charge → hold → release by itself (looping if asked); `scrub` shows one moment.
 */
export class Charger {
  mode: "idle" | "press" | "release" | "play" | "paused" = "idle";
  /** Seconds into the mode (for play and paused: into charge → hold → release). */
  at = 0;
  /** Where a let-go started, on the charge → release timeline. */
  from = 0;

  press() { this.mode = "press"; this.at = 0; }
  release() { if (this.mode !== "press") return; this.from = this.at; this.mode = "release"; this.at = 0; }
  play() { if (this.mode !== "paused") this.at = 0; this.mode = "play"; }
  pause() { if (this.mode === "play") this.mode = "paused"; }
  stop() { this.mode = "idle"; this.at = 0; }
  /** `k` 0..1 over the whole charge. */
  scrub(take: Take, s: ChargeSettings, k: number) { this.mode = "paused"; this.at = (k > 0 ? Math.min(1, k) : 0) * times(take, s).total; }
  get active() { return this.mode !== "idle"; }

  step(dt: number, take: Take, s: ChargeSettings) {
    if (this.mode === "idle" || this.mode === "paused") return;
    const gone = dt * s.speed;
    if (!(dt > 0 && s.speed > 0 && Number.isFinite(gone))) return;
    const t = times(take, s);
    this.at += gone;
    if (this.mode === "press") this.at = Math.min(this.at, t.charge > 0 ? t.charge : 0);
    else if (this.mode === "release") { if (!(this.at < t.release)) this.stop(); }
    else if (!(this.at < t.total)) { if (s.loop && t.total > 0) this.at %= t.total; else this.stop(); }
  }

  /** 0..1 over charge → hold → release (the scrub bar). */
  progress(take: Take, s: ChargeSettings): number {
    const t = times(take, s);
    const x = this.mode === "release" ? t.charge + t.hold + this.at : this.at;
    return this.mode === "idle" || !(t.total > 0) ? 0 : Math.min(1, x / t.total);
  }

  pose(take: Take, s: ChargeSettings): ChargePose {
    const t = times(take, s);
    if (this.mode === "idle") return poseAt(take, s, 0);
    if (this.mode === "press") return poseAt(take, s, clipTime(take, s, this.at));
    if (this.mode !== "release") return poseAt(take, s, clipTime(take, s, this.at));
    /* Full: the take's own let-go (the ring jumps off, the arms settle). Early: ease back from where it got to. */
    if (this.from >= t.charge - 1e-6) return poseAt(take, s, clipTime(take, s, t.charge + t.hold + this.at));
    const a = poseAt(take, s, clipTime(take, s, this.from)), b = poseAt(take, s, 0);
    const k0 = t.release > 0 ? Math.min(1, this.at / t.release) : 1, k = k0 * k0 * (3 - 2 * k0);
    return {
      ...a,
      fp: mixPose(a.fp, b.fp, k), fpL: a.fpL && b.fpL ? mixPose(a.fpL, b.fpL, k) : a.fpL,
      tpR: mixPose(a.tpR, b.tpR, k), tpL: mixPose(a.tpL, b.tpL, k),
      glow: mix(a.glow, b.glow, k), shake: mix(a.shake, 0, k),
      /* 🏊 SAMEFEEL3: the lantern eases back with the arms (ChargeMotion.local: letting go early eases over SETTLE). */
      lantern: a.lantern && b.lantern ? { ...a.lantern, p: mix3(a.lantern.p, b.lantern.p, k), r: mix3(a.lantern.r, b.lantern.r, k), raise: mix(a.lantern.raise, b.lantern.raise, k) } : a.lantern,
    };
  }
}

/**
 * The over-the-shoulder camera, in the player's space (x right, y up from the feet, -z ahead): [eye, aim]. THE camera
 * offset lives here (🎥 later lane builds on it): `side` to the right, `dist` behind.
 */
export function shoulderCam(dist: number, side: number, pitch = 0, height = 1.62): [V3, V3] {
  const x = Math.max(RANGES.side[0], side);
  // Rotate both endpoints around the player's eye. Keep the shoulder offset in local space.
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const tilt = (right: number, up: number, back: number): V3 =>
    [right, height + up * c - back * s, up * s + back * c];
  return [tilt(x, 0.28, dist), tilt(x * 0.55, -0.27, -2.5)];
}

/** In front of the player's eyes (-Z), looking back at the upper body. */
export function playCamera(s: ChargeSettings, pitch: number, height: number): [V3, V3] {
  if (s.view !== "front") return shoulderCam(s.dist, s.side, pitch, height);
  return [[0, height + s.dist * Math.sin(pitch), -s.dist * Math.cos(pitch)], [0, height - 0.45, 0]];
}

/* ---------- The one saved copy the pane and the stage share ---------- */

const KEEP = "polio.charge";
let current: ChargeSettings | null = null;
const listeners = new Set<() => void>();

export function chargeSettings(): ChargeSettings {
  if (current) return current;
  let raw: unknown = null;
  try { raw = JSON.parse(globalThis.localStorage?.getItem(KEEP) ?? "null"); } catch { /* private window */ }
  return (current = cleanSettings(raw));
}
export function setCharge(patch: Partial<ChargeSettings>) {
  current = cleanSettings({ ...chargeSettings(), ...patch });
  try { globalThis.localStorage?.setItem(KEEP, JSON.stringify(current)); } catch { /* private window */ }
  for (const f of listeners) f();
}
/** "Game values": every slider back to the mod's numbers (the model, take and view stay as picked). */
export function gameValues() {
  const { model, take, view } = chargeSettings();
  setCharge({ ...GAME_VALUES, model, take, view });
}
export function onCharge(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

/** F5 retains its two-way toggle. The camera strip also offers a facing view. */
export function toggleView(): ChargeView {
  const view: ChargeView = chargeSettings().view === "fp" ? "shoulder" : "fp";
  setCharge({ view });
  return view;
}

/** 🎥 THIRDVIEW: a camera at `cam` (world) seen from feet `feet` facing `yaw` (the Player's: 0 looks down -z), in the
 *  player's own space: x right, y up from the feet, z behind. */
export function camInPlayerSpace(cam: V3, feet: V3, yaw: number): V3 {
  const dx = cam[0] - feet[0], dz = cam[2] - feet[2], c = Math.cos(yaw), s = Math.sin(yaw);
  return [dx * c - dz * s, cam[1] - feet[1], dx * s + dz * c];
}
