/**
 * ✋ PLAYHAND (J, 3 Dec 2026: "i need my hand swaying physics the lantern physics need to be here … my running physics
 * and fov changing and the hand needs to stay accurate to how it moves in game, i need to be able to double tap forward
 * and fly fast"): how your hand moves in sandbox Play, the game's way, as numbers only.
 *
 * Read from the game's own code (1.20 client):
 * - Sway: `ItemInHandRenderer.renderHandsWithItems` turns the hand by (look − lagging look) × 0.1, the lagging look
 *   (`LocalPlayer.xBob/yBob`) closing half the gap each tick (20 ticks a second).
 * - Bob: `GameRenderer.bobView`: the walked distance d and the bob size b (horizontal speed per tick, at most 0.1,
 *   eased 0.4 a tick) move the view by (sin(dπ)·b·0.5, −|cos(dπ)·b|) and turn it sin(dπ)·b·3° about z and
 *   |cos(dπ − 0.2)·b|·5° about x.
 * - Swing: `LivingEntity.getCurrentSwingDuration` 6 ticks; `ItemInHandRenderer.renderPlayerArm` moves the arm by
 *   √p (−0.3 sin(√p π) + 0.64 …), 0.4 sin(√p 2π), −0.4 sin(p π) and turns it √p·sin(√p π)·70° and sin(p² π)·−20°.
 * - Sprint: double-tap forward within 7 ticks (`LocalPlayer.sprintTriggerTime`); it ends when forward is let go.
 *   Creative flight: double-tap forward flies twice as fast.
 * - FOV: sprinting ×1.15, flying ×1.1 (`AbstractClientPlayer.getFieldOfViewModifier`), eased half the way a tick.
 *
 * Swing "in every way" (J): the swing is turned the way your look was moving when it started, so a flick left swings
 * left and a flick up swings up.
 *
 * The held lantern (the Lantern Ring's, held in the off hand, lower left, as in J's game) hangs from its handle: a
 * damped pendulum the hand's turning and walking push.
 *
 * No imports: tests/playhand.mjs runs this file as it is.
 */

export const TICK = 1 / 20;
export const SWING_TICKS = 6;
export const DOUBLE_TAP_MS = 350;
export const SPRINT_FOV = 1.15;
export const FLY_FOV = 1.1;

const D = Math.PI / 180;
const ease = (from: number, to: number, perTick: number, dt: number) => to + (from - to) * Math.pow(1 - perTick, dt / TICK);
/** `v`, or `other` when it is no sane number: NaN, endless, or so big that sums on it would be. */
const sane = (v: number, other: number) => (Math.abs(v) < 1e9 ? v : other);
/** `d` per second over `dt` > 0, capped so a vanishingly short frame never makes it endless. */
const rate = (d: number, dt: number) => Math.max(-1e9, Math.min(1e9, d / dt));

/** Double-tap forward: sprint on the ground, fly fast in the air. */
export class Moves {
  sprint = false;
  private lastW = -1e9;
  press(code: string, now: number, repeat = false) {
    if (repeat || (code !== "KeyW" && code !== "ArrowUp")) return;
    if (now - this.lastW < DOUBLE_TAP_MS) this.sprint = true;
    this.lastW = now;
  }
  release(code: string) { if (code === "KeyW" || code === "ArrowUp") this.sprint = false; }
  clear() { this.sprint = false; }
}

/** The view's width now: the kept one, wider while sprinting (moving) or flying. */
export function fovFor(base: number, s: { sprinting: boolean; flying: boolean; moving: boolean }): number {
  return base * (s.flying ? (s.sprinting && s.moving ? SPRINT_FOV * FLY_FOV : FLY_FOV) : s.sprinting && s.moving ? SPRINT_FOV : 1);
}
/** Eases the view toward `want` the game's way (half the gap a tick). A bad frame time or `want` leaves it where it is. */
export function easeFov(now: number, want: number, dt: number) {
  if (!Number.isFinite(now)) return want;
  if (!Number.isFinite(dt) || dt <= 0 || !Number.isFinite(want)) return now;
  return Math.abs(now - want) < 0.01 ? want : ease(now, want, 0.5, dt);
}

export type HandPose = {
  /** Sway turn (radians) about x and y. */
  sway: [number, number];
  /** View bob: move (blocks) and turn (radians, about z then x). */
  bob: { x: number; y: number; rz: number; rx: number };
  /** The swing, 0..1 (0 = at rest), and the arm's move and turns for it (renderPlayerArm). */
  swing: number;
  arm: { x: number; y: number; z: number; ry: number; rz: number };
  /** The swing turned the way the look was going: extra turn (radians) about y and x. */
  aim: [number, number];
  /** 🔨 ANVIL: a punch: how far out it is (0..1) and which fist throws it. */
  punch: { out: number; left: boolean };
  /** The lantern's hang: its tilt (radians) about x (forward/back) and z (side). */
  lantern: [number, number];
};

export class HandMotion {
  /** Lagging look (radians), as `xBob/yBob`. */
  private yawBob = 0; private pitchBob = 0; private seen = false;
  /** The walked distance (blocks × 0.6, as `walkDist`) and the bob's size. */
  walk = 0; bob = 0;
  private strideBob = 0;
  /** Swing time in ticks (−1: none). */
  private swingT = -1;
  private swingAim: [number, number] = [0, 0];
  private lookV: [number, number] = [0, 0];
  private lastYaw = 0; private lastPitch = 0;
  /** Pendulum: angle and speed, about x and z. */
  private pend = { ax: 0, vx: 0, az: 0, vz: 0 };
  private lastV: [number, number] = [0, 0];
  swings = 0;
  /** 🔨 ANVIL (J, 11 Dec: "i need hand swinging and punching motions"): bare fists punch instead of swinging, right then left. */
  fists = false;
  punches = 0;
  private left = true;

  /** Starts a swing (a press, or every 6 ticks while the button is held). Returns true when a new one started. */
  swing(): boolean {
    if (this.swingT >= 0 && this.swingT < SWING_TICKS / 2) return false;
    this.swingT = 0;
    this.swings++;
    if (this.fists) { this.punches++; this.left = !this.left; this.swingAim = [0, 0]; return true; }
    const [vy, vp] = this.lookV, n = Math.hypot(vy, vp);
    /* A look moving faster than ~40°/s turns the swing its way (at most 35°). */
    this.swingAim = n > 0.7 ? [(-vy / n) * Math.min(1, n / 4) * 35 * D, (vp / n) * Math.min(1, n / 4) * 35 * D] : [0, 0];
    return true;
  }
  swinging() { return this.swingT >= 0; }

  /** One frame: the look (radians), the step taken (blocks, horizontal), on the ground, and dt (s). */
  step(dt: number, look: { yaw: number; pitch: number }, moved: { dx: number; dz: number }, onGround: boolean,
    slide?: { active: boolean; blend: number; cfg: { swayDamping: number } }): HandPose {
    /* Bad numbers never get into the kept state: no time passes, the look holds, the step is none. */
    dt = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    const yaw = sane(look.yaw, this.lastYaw), pitch = sane(look.pitch, this.lastPitch);
    const dx = sane(moved.dx, 0), dz = sane(moved.dz, 0), blend = sane(slide?.blend ?? 0, 0);
    if (!this.seen) {
      this.yawBob = this.lastYaw = yaw; this.pitchBob = this.lastPitch = pitch;
      this.seen = yaw === look.yaw && pitch === look.pitch; // start from the first real look
    }
    /* Look speed (rad/s) for the swing's aim. */
    if (dt > 0) {
      const vy = rate(yaw - this.lastYaw, dt), vp = rate(pitch - this.lastPitch, dt), k = Math.min(1, dt * 12);
      this.lookV[0] += (vy - this.lookV[0]) * k;
      this.lookV[1] += (vp - this.lookV[1]) * k;
    }
    this.lastYaw = yaw; this.lastPitch = pitch;
    this.yawBob = ease(this.yawBob, yaw, 0.5, dt);
    this.pitchBob = ease(this.pitchBob, pitch, 0.5, dt);
    /* Bob: horizontal blocks per tick, at most 0.1, eased 0.4 a tick; only on the ground. */
    const dist = Math.hypot(dx, dz);
    const perTick = dt > 0 ? Math.min(0.1, (dist / dt) * TICK) : 0;
    // Freeze the stride on entry. Glide distance must never advance the footstep oscillator.
    const stepping = onGround && !slide?.active;
    this.strideBob = ease(this.strideBob, stepping ? perTick : 0, 0.4, dt);
    this.bob = this.strideBob * (1 - blend);
    if (stepping) this.walk += dist * 0.6;
    /* Swing. */
    if (this.swingT >= 0) { this.swingT += dt / TICK; if (this.swingT >= SWING_TICKS) this.swingT = -1; }
    const p = this.swingT >= 0 ? this.swingT / SWING_TICKS : 0;
    const f = Math.sqrt(p);
    /* A punch snaps out in the first third of the swing's six ticks and draws back over the rest. */
    const out = !this.fists ? 0 : p < 0.34 ? Math.sin((p / 0.34) * Math.PI / 2) : Math.pow(1 - (p - 0.34) / 0.66, 1.6);
    /* Pendulum: pushed by the look's turning and the walk's speed change, pulled back by gravity, damped. */
    if (dt > 0) {
      const vx = rate(dx, dt), vz = rate(dz, dt);
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      /* Acceleration in the view's frame: forward (−z) and right (x). */
      const ax = rate(vx - this.lastV[0], dt), az = rate(vz - this.lastV[1], dt);
      this.lastV[0] = vx; this.lastV[1] = vz;
      const fwd = -sy * ax - cy * az, right = cy * ax - sy * az;
      const P = this.pend, g = 9.8 / 0.22;
      const kick = (v: number) => Math.max(-40, Math.min(40, v));
      P.vx += (-g * Math.sin(P.ax) - 2.2 * P.vx - kick(fwd) * 0.6 / 0.22 * 0.05 + this.lookV[1] * 1.2) * dt;
      P.vz += (-g * Math.sin(P.az) - 2.2 * P.vz + kick(right) * 0.6 / 0.22 * 0.05 - this.lookV[0] * 1.6) * dt;
      /* Walking rocks it a little with the bob. */
      P.vz += Math.cos(this.walk * Math.PI) * this.bob * 4 * dt * 10;
      P.ax = Math.max(-0.9, Math.min(0.9, P.ax + P.vx * dt));
      P.az = Math.max(-0.9, Math.min(0.9, P.az + P.vz * dt));
    }
    const dw = this.walk * Math.PI, b = this.bob;
    const sway = .1 * (slide ? 1 - blend * sane(slide.cfg.swayDamping, 1) : 1);
    return {
      sway: [(pitch - this.pitchBob) * sway, (yaw - this.yawBob) * sway],
      bob: { x: Math.sin(dw) * b * 0.5, y: -Math.abs(Math.cos(dw) * b), rz: Math.sin(dw) * b * 3 * D, rx: Math.abs(Math.cos(dw - 0.2) * b) * 5 * D },
      swing: p,
      punch: { out: p > 0 ? out : 0, left: this.left },
      arm: this.fists ? { x: 0, y: 0, z: 0, ry: 0, rz: 0 } : {
        x: -0.3 * Math.sin(f * Math.PI),
        y: 0.4 * Math.sin(f * 2 * Math.PI),
        z: -0.4 * Math.sin(p * Math.PI),
        ry: Math.sin(f * Math.PI) * 70 * D,
        rz: Math.sin(p * p * Math.PI) * -20 * D,
      },
      aim: [this.swingAim[0] * Math.sin(p * Math.PI), this.swingAim[1] * Math.sin(p * Math.PI)],
      lantern: [this.pend.ax, this.pend.az],
    };
  }
  /** Tests: kick the pendulum. */
  push(ax: number, az: number) { this.pend.vx += ax; this.pend.vz += az; }
}

/* ------------------------------------------------------------------ breaking ----------------------------------------- */

/** Seconds to break a block by hand (the game's: hardness × 1.5 when the hand can harvest it; stone as with a wooden
 *  pickaxe, since by bare hand it takes 7.5 s). */
export const BREAK_SECONDS: Record<string, number> = {
  grass: 0.9, dirt: 0.75, sand: 0.75, gravel: 0.9, clay: 0.9, snow: 0.3, ice: 0.75, leaves: 0.35, log: 3, planks: 3, wood: 3,
  stone: 1.15, cobblestone: 1.5, glass: 0.45, mud: 0.75, lantern: 0.6,
};
export function breakSeconds(kind: string): number {
  const k = kind.toLowerCase();
  for (const [name, s] of Object.entries(BREAK_SECONDS)) if (k.includes(name)) return s;
  return 0.9;
}
/** The crack stage (0..9) after `t` seconds on a block that takes `total`. */
export function crackStage(t: number, total: number): number {
  if (!Number.isFinite(t) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(9, Math.floor((t / total) * 10)));
}

/** Walks the blocks a ray crosses (Amanatides–Woo), up to `reach`; returns the first solid one and the face it entered. */
export function rayBlocks(o: [number, number, number], d: [number, number, number], reach: number, solid: (x: number, y: number, z: number) => boolean):
  { at: [number, number, number]; face: [number, number, number]; dist: number } | null {
  if (!Number.isFinite(reach) || reach <= 0) return null;
  let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
  const st = d.map((v) => (v > 0 ? 1 : v < 0 ? -1 : 0)) as [number, number, number];
  const tD = d.map((v) => (v !== 0 ? Math.abs(1 / v) : Infinity)) as [number, number, number];
  const next = (p: number, c: number, s: number, v: number) => (v > 0 ? (c + 1 - p) / v : v < 0 ? (p - c) / -v : Infinity);
  const tM: [number, number, number] = [next(o[0], x, st[0], d[0]), next(o[1], y, st[1], d[1]), next(o[2], z, st[2], d[2])];
  let face: [number, number, number] = [0, 0, 0], t = 0;
  // A diagonal can cross up to three cell boundaries per block of reach.
  const steps = Math.min(512, Math.ceil(3 * reach) + 4);
  for (let i = 0; i < steps && t <= reach; i++) {
    if (solid(x, y, z)) return { at: [x, y, z], face, dist: t };
    if (tM[0] < tM[1] && tM[0] < tM[2]) { x += st[0]; t = tM[0]; tM[0] += tD[0]; face = [-st[0], 0, 0]; }
    else if (tM[1] < tM[2]) { y += st[1]; t = tM[1]; tM[1] += tD[1]; face = [0, -st[1], 0]; }
    else { z += st[2]; t = tM[2]; tM[2] += tD[2]; face = [0, 0, -st[2]]; }
  }
  return null;
}
