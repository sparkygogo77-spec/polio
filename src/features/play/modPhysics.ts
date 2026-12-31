import * as THREE from "three";
import { create } from "zustand";
import type { ModelStage } from "../models/viewer";
import type { Player } from "../world/player";
import type { Standins } from "../creatures/standins";
import { SLAM_NOTE, TUNE, type LandingImpact, type Vec3 } from "../playtest/physics.ts";
import { plasmaSplash, playSound } from "./specialWeaponsAudio.ts";
import { computePowerLanding, computeSlamCrater, computeSlamShockwave, createLandingEffect, usePowerSlam } from "./powerSlam.ts";
import { EditedGround } from "../zombies/standing.ts";
import { sharedSet } from "./physicsSettings.ts";
import { crushDefaults, crushRanges, landingCrush, underFeet } from "./landingCrush.ts";

export { crushDefaults, crushRanges };
const V = THREE.Vector3;
type Vec = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const HZ = 20;
/** A frame time that can be stepped: not NaN, not endless, not backwards. */
const runs = (dt: number) => Number.isFinite(dt) && dt > 0;

// SlidePhysics and SlideSlamClient use blocks per tick. dt is in seconds.
export const SLIDE = {
  sprint: .286, entry: 1.3, friction: .98, slope: .08, end: .12, hop: .06,
  most: .9, start: .25, airKeep: .99, carry: 60, steer: .044, stepDown: 1.1, lip: .13,
  gainCap: 10 / HZ * .95, // LabSettings.SpeedSlam.S10
} as const;
/** SlidePhysics.Tier. FROST is the long glide of Frost Walker boots; GROUND is everyone else's short slide. */
export type SlideTier = {
  frost: boolean; entry: number; most: number; friction: number;
  /** Ground only: kept each tick above `most`, and speed given back per block dropped. */
  brake: number; downhill: number; gainCap: number;
};
export const FROST: SlideTier = { frost: true, entry: SLIDE.entry, most: SLIDE.most, friction: SLIDE.friction, brake: SLIDE.friction, downhill: SLIDE.slope, gainCap: SLIDE.gainCap };
export const GROUND: SlideTier = { frost: false, entry: 1.15, most: .45, friction: .95, brake: .88, downhill: .04, gainCap: 0 };
/** Ticks after a ground slide before the next one gets its push (SlidePhysics.GROUND_REST). */
export const GROUND_REST = 20;
/** The speed each slide starts at out of a sprint, blocks/s: what the panel's two sliders set. */
export const slideSpeedDefaults = { slideSpeed: SLIDE.sprint * GROUND.entry * HZ, frostSlideSpeed: SLIDE.sprint * FROST.entry * HZ };
export const slideSpeedRanges: Record<keyof typeof slideSpeedDefaults, [number, number]> = { slideSpeed: [5.8, 12], frostSlideSpeed: [6, 16] };
/** The slide your boots give, with its push and its top speeds scaled together by the slider. */
export function slideTier(s: { frostWalker: boolean; slideSpeed: number; frostSlideSpeed: number }): SlideTier {
  const base = s.frostWalker ? FROST : GROUND;
  const k = s.frostWalker ? s.frostSlideSpeed / slideSpeedDefaults.frostSlideSpeed : s.slideSpeed / slideSpeedDefaults.slideSpeed;
  return k === 1 ? base : { ...base, entry: base.entry * k, most: base.most * k, gainCap: base.gainCap * k };
}
/** `keep`: a ground slide's friction, for the length of the camera curve. */
type Slide = { state: "slide" | "carry"; speed: number; carry: number; keep?: number };
type SlideInput = {
  sprint: boolean; crouch: boolean; grounded: boolean; speed: number;
  jump?: boolean; blocked?: boolean; onLine?: boolean;
  /** Ground slide: false straight out of another slide, so tapping crouch is no engine. */
  rested?: boolean;
};

function stepGroundSlide(state: Slide | null, input: SlideInput, dy: number, ticks: number, tier: SlideTier): Slide | null {
  const slide = (speed: number): Slide => ({ state: "slide", speed, carry: 0, keep: tier.friction });
  if (!state) {
    if (!input.grounded || !input.crouch || (!input.sprint && input.speed < SLIDE.start)) return null;
    const speed = Math.max(input.speed, input.sprint ? SLIDE.sprint : 0);
    return slide(input.rested === false ? speed : Math.max(speed, Math.min(tier.most, speed * tier.entry)));
  }
  if (state.state === "carry") {
    if (input.grounded) return input.crouch && input.speed >= SLIDE.start ? slide(input.speed) : null;
    const carry = state.carry - ticks;
    return carry > 0 ? { state: "carry", speed: input.speed, carry } : null;
  }
  if (input.jump || !input.grounded) return { state: "carry", speed: state.speed, carry: SLIDE.carry };
  if (!input.crouch) return null;
  const flat = state.speed * (state.speed > tier.most ? tier.brake : tier.friction) ** ticks;
  const speed = Math.min(state.speed, flat - dy * (dy < 0 ? tier.downhill : SLIDE.slope));
  return speed < SLIDE.end ? null : slide(speed);
}

export function stepTitanfallSlide(state: Slide | null, input: SlideInput, slopeDeltaY: number, dt: number, tier = FROST): Slide | null {
  const ticks = dt * HZ;
  if (input.blocked || input.onLine) return null;
  if (!tier.frost) return stepGroundSlide(state, input, slopeDeltaY, ticks, tier);
  if (!state) {
    if (!input.grounded || !input.crouch || (!input.sprint && input.speed < SLIDE.start)) return null;
    const speed = Math.min(tier.most, Math.max(input.speed, SLIDE.sprint) * tier.entry);
    return { state: "slide", speed, carry: 0 };
  }
  if (state.state === "carry") {
    if (input.grounded) return input.crouch && input.speed >= SLIDE.start
      ? { state: "slide", speed: Math.min(tier.most, input.speed), carry: 0 } : null;
    const carry = state.carry - ticks;
    return carry > 0 ? { state: "carry", speed: Math.min(tier.most, input.speed * SLIDE.airKeep ** ticks), carry } : null;
  }
  if (input.jump || !input.grounded) {
    const speed = Math.min(tier.most, state.speed + (input.jump ? SLIDE.hop : 0));
    return { state: "carry", speed, carry: SLIDE.carry };
  }
  if (!input.crouch) return null;
  const flat = state.speed * tier.friction ** ticks;
  const speed = Math.min(Math.max(flat, tier.gainCap), flat - slopeDeltaY * SLIDE.slope);
  return speed < SLIDE.end ? null : { state: "slide", speed, carry: 0 };
}

// SpeedNumbers.WATER_FROM, in blocks per second. Water and the field are independent.
export const canWaterRun = (speed: number, superSpeedOn: boolean) => superSpeedOn && speed >= 12;
export function speedFieldMultiplier(playerPos: Vec, speed: number, superSpeedOn: boolean, targetPos: Vec,
  cfg: { radius?: number; scale?: number } = {}) {
  const radius = cfg.radius ?? 10;
  if (!superSpeedOn || speed <= SLIDE.sprint * HZ || playerPos.distanceToSquared(targetPos) > radius * radius) return 1;
  return clamp(cfg.scale ?? .25, .1, .6);
}

export const slideDefaults = {
  slideFovStart: 0, slideFovPeak: 14, slideFovPeakAt: .35, slideFovEnd: 3,
  leftHandDrop: .65, armExtend: .14, gunCantDeg: 14, gunDrop: .06,
  cameraDrop: .35, cameraRollDeg: 4, swayDamping: 1, slideHipfireSpread: 1.35,
};
export type SlideSettings = typeof slideDefaults;
export const slideRanges: Record<keyof SlideSettings, [number, number]> = {
  slideFovStart: [0, 20], slideFovPeak: [0, 30], slideFovPeakAt: [.15, .85], slideFovEnd: [0, 20],
  leftHandDrop: [0, 1], armExtend: [0, .3], gunCantDeg: [-35, 35], gunDrop: [0, .18],
  cameraDrop: [0, .75], cameraRollDeg: [0, 12], swayDamping: [0, 1], slideHipfireSpread: [.2, 2.5],
};

const smooth = (u: number) => THREE.MathUtils.smoothstep(u, 0, 1);
const mix = THREE.MathUtils.lerp;
/** Offsets in degrees. Flat tangents at all three handles, including a peak set below either end. */
export function slideFov(u: number, cfg = slideDefaults) {
  const at = cfg.slideFovPeakAt;
  return u <= at
    ? mix(cfg.slideFovStart, cfg.slideFovPeak, smooth(u / at))
    : mix(cfg.slideFovPeak, cfg.slideFovEnd, smooth((u - at) / (1 - at)));
}

const hopDuration = .34, SLIDE_EXIT = .26;

/** Per Play session. The body has no fixed slide timer. Estimate its flat-ground
 * lifetime from entry speed and friction so downhill gains never rewind the curve. */
export class SlideMotion {
  private phase = 0;
  private elapsed = 0;
  private end = 0;
  private duration = 0;
  private lean = 0;
  private from = 0;
  private offset = 0;
  private active = false;
  private hopTime = hopDuration;
  private launchPhase = 0;

  step(dt: number, slide: (Slide & { dir: readonly [number, number, number] }) | null, yaw: number, cfg = slideDefaults) {
    if (!runs(dt)) return this.look(cfg);
    const entry = .16, exit = SLIDE_EXIT;
    const active = slide?.state === "slide";
    if (this.active && slide?.state === "carry") {
      this.hopTime = 0;
      this.launchPhase = Math.max(.01, this.phase);
    }
    this.hopTime = Math.min(hopDuration, this.hopTime + dt);
    const hopActive = this.hopTime < hopDuration;
    const hop = hopActive ? this.hopTime / hopDuration : 0;
    if (active !== this.active) {
      this.elapsed = 0;
      this.from = this.offset;
      this.active = active;
      if (active) this.duration = slide.speed > 0
        ? Math.max(.5, Math.log(SLIDE.end / slide.speed) / Math.log(slide.keep ?? SLIDE.friction) / HZ) : .5;
      else this.end = cfg.slideFovEnd * smooth(this.phase);
    }
    this.elapsed += dt;
    this.phase = clamp(this.phase + dt * (active ? 1 / entry : -1 / exit), 0, 1);
    // The hand pass runs only while blended. Ease the last bit of cant through the rebound.
    if (hopActive && !active) this.phase = Math.max(this.phase, this.launchPhase * (1 - hop) ** 3);
    const blend = smooth(this.phase);
    if (active) {
      // A straight slide banks slightly right. Ease through centre when steering across the view.
      const side = slide.dir[0] * Math.cos(yaw) - slide.dir[2] * Math.sin(yaw);
      const target = clamp(.5 + side * 1.5, -1, 1);
      this.lean = mix(this.lean, target, 1 - Math.exp(-14 * dt));
      // Ease into Start without delaying the requested peak (a fraction of the whole slide).
      const at = cfg.slideFovPeakAt, peakTime = this.duration * at;
      const lead = Math.min(entry, peakTime / 2);
      const u = this.elapsed < peakTime
        ? at * (this.elapsed - lead) / (peakTime - lead)
        : this.elapsed / this.duration;
      this.offset = mix(this.from, slideFov(u, cfg), smooth(this.elapsed / lead));
    } else {
      // Stand-up, collision or hop can cut the curve short. Settle to End before returning to normal.
      const t = this.elapsed / exit;
      this.offset = mix(this.from, this.end, smooth(2 * t)) * (1 - smooth(2 * t - 1));
      if (!blend) this.lean = 0;
    }
    return this.look(cfg);
  }

  /** What the clocks show now. Changes nothing, so a frame that took no time can ask again. */
  private look(cfg: SlideSettings) {
    const hopActive = this.hopTime < hopDuration;
    const hop = hopActive ? this.hopTime / hopDuration : 0;
    // Cross neutral halfway through the slide exit, then damp the return swing.
    const t = this.hopTime;
    const envelope = smooth(t / .05) * (1 - .8 * smooth((t - .07) / .1)) * (1 - smooth((t - .19) / .15));
    const spring = Math.sin(2 * Math.PI * t / SLIDE_EXIT) * envelope;
    // Keep the lens boost positive through the rebound.
    const launch = smooth(hop / .26) - smooth((hop - .26) / .4);
    const blend = smooth(this.phase);
    return {
      active: this.active, blend, roll: this.lean * cfg.cameraRollDeg * blend, fov: this.offset, cfg,
      hop, hopActive, hopLiftY: .095 * spring, hopRollDeg: spring ? -12 * spring : 0,
      hopPitchDeg: 9 * spring, hopFovDeg: 5 * launch, hopCamPitchDeg: 1.8 * spring,
    };
  }
}
export type SlideFrame = ReturnType<SlideMotion["step"]>;

const defaults = {
  ...slideDefaults, ...slideSpeedDefaults, ...crushDefaults, frostWalker: false,
  slideEnabled: true, timeSlowEnabled: true, timeSlowRadius: 10, timeSlowScale: .25,
  verletRopeEnabled: true, waterRunEnabled: true,
};
type Settings = typeof defaults;
const storageKey = "polio.modPhysics.v1";
function settings(raw: Partial<Settings>): Settings {
  const copy = { ...defaults };
  for (const key of Object.keys(slideRanges) as (keyof SlideSettings)[]) {
    const value = raw[key];
    if (typeof value === "number" && Number.isFinite(value)) copy[key] = clamp(value, ...slideRanges[key]);
  }
  for (const key of Object.keys(slideSpeedRanges) as (keyof typeof slideSpeedDefaults)[]) {
    const value = raw[key];
    if (typeof value === "number" && Number.isFinite(value)) copy[key] = clamp(value, ...slideSpeedRanges[key]);
  }
  for (const key of Object.keys(crushRanges) as (keyof typeof crushDefaults)[]) {
    const value = raw[key];
    if (typeof value === "number" && Number.isFinite(value)) copy[key] = clamp(value, ...crushRanges[key]);
  }
  for (const key of ["frostWalker", "slideEnabled", "timeSlowEnabled", "verletRopeEnabled", "waterRunEnabled"] as const)
    if (typeof raw[key] === "boolean") copy[key] = raw[key];
  if (Number.isFinite(raw.timeSlowRadius)) copy.timeSlowRadius = clamp(raw.timeSlowRadius!, 4, 24);
  if (Number.isFinite(raw.timeSlowScale)) copy.timeSlowScale = clamp(raw.timeSlowScale!, .1, .6);
  return copy;
}
function loadSettings() {
  try { return settings(JSON.parse(localStorage.getItem(storageKey) ?? "{}")); }
  catch { return defaults; }
}
type Store = Settings & {
  /** What J sets himself: live now and saved, that change alone when a sandbox preset lies over his numbers. */
  update(patch: Partial<Settings>): void;
  /** A sandbox preset's numbers: live now, never saved as J's own. */
  override(patch: Partial<Settings>): void;
  /** The sandbox is left: J's own numbers are live again. */
  clearOverride(): void;
  resetSlide(): void;
  resetSlideSpeeds(): void;
  activeBlackHoles: number;
  dropBlackHole(): void;
};
/** J's own numbers while a sandbox preset lies over them. */
let own: Settings | null = null;
/** Another tab's change: J's own numbers, so a sandbox preset lying over them stays as it is. */
const shared = sharedSet<Settings>(storageKey, settings, (mine) => {
  if (own) own = mine; else useModPhysics.setState(mine);
});
export const useModPhysics = create<Store>((set, get) => ({
  ...loadSettings(),
  resetSlide() { get().update(slideDefaults); },
  resetSlideSpeeds() { get().update(slideSpeedDefaults); },
  update(patch) {
    const next = settings({ ...get(), ...patch });
    if (own) own = settings({ ...own, ...patch });
    set(next);
    shared.save(patch, own ?? next);
  },
  override(patch) {
    own ??= settings(get());
    set(settings({ ...own, ...patch }));
  },
  clearOverride() {
    if (own) set(own);
    own = null;
  },
  // A trigger sequence, never replayed from storage or on a new Play session.
  activeBlackHoles: 0,
  dropBlackHole: () => set(s => ({ activeBlackHoles: s.activeBlackHoles + 1 })),
}));

const SEGMENTS = 16, GRAVITY = .08, AIR = .96, SUBSTEPS = 4, ITERATIONS = 12, TAUT_FROM = .97;
const chain = () => Array.from({ length: SEGMENTS + 1 }, () => new V());
const ropeA = new V(), ropeB = new V();
/** RopeSim.step and path. Keep both Verlet history and last tick's draw positions. */
export class VerletRope {
  private now = chain();
  private last = chain();
  private old = chain();
  private started = false;
  step(anchor: Vec, end: Vec, maxLen: number) {
    const length = Math.max(.001, maxLen), chord = anchor.distanceTo(end);
    const depth = .5 * Math.sqrt(Math.max(0, length ** 2 - chord ** 2));
    for (let i = 0; i <= SEGMENTS; i++) {
      const p = this.now[i]!;
      if (!this.started) {
        const f = i / SEGMENTS;
        p.lerpVectors(anchor, end, f);
        p.y -= depth * (1 - Math.abs(2 * f - 1));
        this.last[i]!.copy(p);
      }
      this.old[i]!.copy(p);
    }
    this.started = true;
    const delta = ropeA, keep = AIR ** (1 / SUBSTEPS);
    for (let s = 1; s <= SUBSTEPS; s++) {
      for (let i = 1; i < SEGMENTS; i++) {
        const p = this.now[i]!, prev = this.last[i]!;
        delta.subVectors(p, prev);
        prev.copy(p);
        p.addScaledVector(delta, keep).y -= GRAVITY / SUBSTEPS ** 2;
      }
      this.now[0]!.lerpVectors(this.old[0]!, anchor, s / SUBSTEPS);
      this.now[SEGMENTS]!.lerpVectors(this.old[SEGMENTS]!, end, s / SUBSTEPS);
      for (let pass = 0; pass < ITERATIONS; pass++) {
        for (let i = 0; i < SEGMENTS; i++) {
          const a = this.now[i]!, b = this.now[i + 1]!;
          const d = delta.subVectors(b, a).length();
          if (d < 1e-9) continue;
          delta.multiplyScalar((d - length / SEGMENTS) / d);
          if (i > 0) a.addScaledVector(delta, i === SEGMENTS - 1 ? 1 : .5);
          if (i < SEGMENTS - 1) b.addScaledVector(delta, i === 0 ? -1 : -.5);
        }
      }
    }
    const taut = clamp((chord / length - TAUT_FROM) / (1 - TAUT_FROM), 0, 1);
    if (taut > 0) for (let i = 1; i < SEGMENTS; i++) {
      const p = this.now[i]!;
      delta.lerpVectors(anchor, end, i / SEGMENTS).sub(p).multiplyScalar(taut);
      p.add(delta);
      this.last[i]!.add(delta);
    }
  }
  /** The drawn path. Pass `out` (17 points) to fill it again each frame; without it the points are yours to keep. */
  points(partial = 1, anchor?: Vec, end?: Vec, out = chain()) {
    const f = clamp(partial, 0, 1);
    for (let i = 0; i <= SEGMENTS; i++) out[i]!.lerpVectors(this.old[i]!, this.now[i]!, f);
    if (anchor && end) {
      const a = ropeA.subVectors(anchor, out[0]!), b = ropeB.subVectors(end, out[SEGMENTS]!);
      for (let i = 0; i <= SEGMENTS; i++) out[i]!.addScaledVector(a, 1 - i / SEGMENTS).addScaledVector(b, i / SEGMENTS);
    }
    return out;
  }
}

export type FieldTarget = { position: Vec; velocity: Vec; loose?: boolean };
type Impulse = { target: FieldTarget; impulse: Vec; collapse: boolean };
/** What a bad frame gets: no pushes. Never the last frame's list, which would push everything a second time. */
const NO_IMPULSES: readonly Impulse[] = Object.freeze([]);
const GROW = 20, COLLAPSE = 14, HOLE_LIFE = 6 + (GROW + COLLAPSE) / HZ;
/** Most ticks one call may catch up on; time past that is dropped. Play itself never asks for more than two. */
const HOLE_TICKS = 40, WEB_TICKS = 8;
function vortex() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0x010008 }));
  // Twisted bands in the accretion disk. No canvas, shader hooks or external textures.
  const n = 128, pixels = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n + .5) / n * 2 - 1, y = (Math.floor(i / n) + .5) / n * 2 - 1;
    const r = Math.hypot(x, y), arc = Math.atan2(y, x) * 3 + r * 20;
    const light = Math.pow(.5 + .5 * Math.sin(arc), 3) + Math.exp(-((r - .34) ** 2) * 1200);
    pixels.set([Math.min(255, 90 + 150 * light), Math.min(255, 55 + 175 * light), 255,
      255 * clamp((1 - r) * (.42 + 1.3 * light), 0, 1)], i * 4);
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({
    map, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  disk.rotation.x = -Math.PI / 2;
  group.add(core, disk);
  return { group, disk, dispose() {
    group.removeFromParent();
    map.dispose(); disk.geometry.dispose(); disk.material.dispose(); core.geometry.dispose(); core.material.dispose();
  } };
}
type Hole = ReturnType<typeof vortex> & {
  radius: number; strength: number; duration: number; age: number; size: number; core: number;
};

/** BlackHoles.java velocities are blocks/tick. Callers receive velocity changes in blocks/s.
 * Duration includes growth and collapse, defaulting to six full seconds between them. */
export class BlackHoleField {
  readonly group = new THREE.Group();
  private holes: Hole[] = [];
  private acc = 0;
  // Used again every step.
  private impulses: Impulse[] = [];
  /** The lists handed out, by length: lists[n] is the first n impulses, made the first time a frame has n pushes and never
   * cut or grown. One list for all would need a new store each time the number of ticks or targets changed. */
  private lists: Impulse[][] = [];
  /** Each target's velocity as this step changes it, by its place in the list; `moved` says which are in use. */
  private speeds: Vec[] = [];
  private moved: boolean[] = [];
  get active() { return this.holes.length; }
  spawn(at: Vec, radius = 8, strength = 1, duration = HOLE_LIFE) {
    if (!(duration > 0 && Number.isFinite(duration))) duration = HOLE_LIFE;
    const size = radius >= 16 ? 3 : radius >= 12 ? 2 : 1;
    const h: Hole = { ...vortex(), radius, strength, duration, size, age: 0, core: size === 3 ? 2.1 : size === 2 ? 1.5 : 1 };
    h.group.position.copy(at);
    h.group.scale.setScalar(.01);
    h.group.rotation.x = Math.PI / 9;
    this.holes.push(h);
    this.group.add(h.group);
    return h.group;
  }
  /** Each target is listed once. The list and its impulses are filled again by the next good step: use them before then.
   * A bad frame time gives an empty list of its own and leaves the last one, and everything else, as it was. */
  step(dt: number, targets: FieldTarget[]): readonly Impulse[] {
    if (!runs(dt)) return NO_IMPULSES;
    if (!this.active) return NO_IMPULSES;
    const { impulses, speeds, moved } = this;
    let count = 0;
    for (let i = 0; i < targets.length; i++) moved[i] = false;
    this.acc = Math.min(this.acc + dt * HZ, HOLE_TICKS);
    while (this.acc >= 1 - 1e-9 && this.active) {
      this.acc -= 1;
      for (let i = 0; i < this.holes.length; i++) {
        const h = this.holes[i]!, hole = h.group.position;
        const remaining = h.duration * HZ - ++h.age, collapse = remaining <= 1e-9;
        const power = h.strength * (h.age < GROW ? h.age / GROW : remaining > COLLAPSE ? 1 : 1.6);
        const reach = h.radius * (collapse ? .6 : h.size === 3 ? 1 : Math.min(1, .4 + power));
        const core = h.core * Math.min(1, power);
        h.group.scale.setScalar(core * clamp(remaining / COLLAPSE, 0, 1));
        for (let j = 0; j < targets.length; j++) {
          const target = targets[j]!;
          // Plain numbers, not vector calls: each number handed to or from a call is one more thing to store and sweep up.
          const at = target.position;
          let dx = hole.x - at.x, dy = hole.y - at.y, dz = hole.z - at.z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d > reach || (!collapse && d < 1e-4)) continue;
          const speed = speeds[j] ??= new V();
          if (!moved[j]) { moved[j] = true; speed.copy(target.velocity); }
          let x: number, y: number, z: number; // blocks/tick
          if (collapse) {
            const push = 1.4 * (1 - d / reach) + .4;
            if (d < 1e-4) { dx = dz = 0; dy = 1; } else { const k = 1 / -d; dx *= k; dy *= k; dz *= k; }
            x = dx * push; y = .35 + Math.max(0, dy) * push * .5; z = dz * push;
          } else {
            const k = 1 / d;
            dx *= k; dy *= k; dz *= k;
            // Sideways round the hole: (-dz, 0, dx), one long, or none right above and below it.
            const flat = dz * dz + dx * dx, turn = flat < 1e-4 ? 0 : 1 / Math.sqrt(flat);
            const sx = -dz * turn, sz = dx * turn;
            if (d < core + .7) { const hold = d * .35; x = dx * hold + sx * .25; y = dy * hold; z = dz * hold + sz * .25; }
            else {
              const depth = reach - d;
              const pace = .06 * (.8 + .2 * h.size) * 1.8 ** Math.min(depth, 5) * (1 + .25 * Math.max(0, depth - 5));
              const aim = Math.min(2.4, pace) * power * (target.loose ? 1 : .8);
              x = speed.x * (1 / HZ); y = speed.y * (1 / HZ); z = speed.z * (1 / HZ);
              const inward = x * dx + y * dy + z * dz, pull = inward + Math.max(0, aim - inward) * .45, side = Math.min(.3, aim * .3);
              x = (x - dx * inward) * .9 + dx * pull + sx * side;
              y = (y - dy * inward) * .9 + dy * pull + (target.loose ? .04 : .06) * power;
              z = (z - dz * inward) * .9 + dz * pull + sz * side;
            }
            const long = Math.sqrt(x * x + y * y + z * z), one = 1 / (long || 1), most = Math.min(2.4, long);
            x = x * one * most; y = y * one * most; z = z * one * most;
          }
          x *= HZ; y *= HZ; z *= HZ;
          const change = impulses[count++] ??= { target, impulse: new V(), collapse }, impulse = change.impulse;
          change.target = target;
          impulse.x = x - speed.x; impulse.y = y - speed.y; impulse.z = z - speed.z;
          change.collapse = collapse;
          speed.x = x; speed.y = y; speed.z = z;
        }
        if (collapse) { h.dispose(); this.holes.splice(i--, 1); }
      }
    }
    if (!this.active) this.acc = 0;
    const turn = Math.min(dt, HOLE_TICKS / HZ) * 3;
    for (let i = 0; i < this.holes.length; i++) this.holes[i]!.disk.rotation.z -= turn;
    // No pushes (most often a frame between ticks): the lists stay as they are.
    if (!count) return NO_IMPULSES;
    // Entry i is always the same object, already written above, so a list of this length is always up to date.
    return this.lists[count] ??= impulses.slice(0, count);
  }
  dispose() {
    for (const h of this.holes) h.dispose();
    this.holes = [];
    this.lists.length = this.impulses.length = this.speeds.length = this.moved.length = this.acc = 0;
    this.group.removeFromParent();
  }
}

// The player runs after world simulation and before drawing. Keep transient velocities,
// clocks and geometry with that Play session, never in a saved document.
type Actor = {
  root: THREE.Object3D; base: Vec; pace?: { get(): number; set(n: number): void };
  sync?: () => void;
};
function actors(st: ModelStage) {
  const result: Actor[] = [];
  const mixer = st.mixer;
  if (st.root && st.world && !st.status.dead && !st.mainIsItem()) {
    result.push({ root: st.root, base: st.world.base,
      pace: mixer ? { get: () => mixer.timeScale, set: n => { mixer.timeScale = n; } } : undefined });
  }
  for (const g of st.guests) {
    if (g.item || g.block || g.isCityScenery || g.status.dead) continue;
    result.push({ root: g.root, base: g.base, pace: { get: () => g.pace, set: n => { g.pace = n; } } });
  }
  const people = (st.rounds?.cast.list ?? []).map(p => p.man);
  if (st.person) people.push(st.person);
  for (const man of new Set(people)) if (man.alive && man.person.visible)
    result.push({ root: man.person, base: man.person.position });
  for (const z of st.zombieMode?.zs ?? []) if (z.alive && z.rise <= 0)
    result.push({ root: z.fig.root, base: z.p });
  const mobs = (st.gen as { mobs?: Standins } | null)?.mobs;
  for (const m of mobs?.list ?? []) if (m.down === null && m.root.visible) {
    const base = m.root.position;
    result.push({ root: m.root, base, sync: () => { m.x = base.x; m.z = base.z; } });
  }
  return result;
}

export class WebPath {
  private line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(chain()),
    new THREE.LineBasicMaterial({ color: 0xe4faff }));
  private sim?: VerletRope;
  private acc = 0;
  private path = chain();
  constructor() { this.line.frustumCulled = false; this.line.name = "play_web"; }
  clear() { this.line.removeFromParent(); this.sim = undefined; this.acc = 0; }
  dispose() { this.clear(); this.line.geometry.dispose(); this.line.material.dispose(); }
  draw(st: Pick<ModelStage, "scene">, dt: number, a: Vec, b: Vec, length: number, enabled: boolean) {
    if (!runs(dt)) return;
    if (!this.line.parent) st.scene.add(this.line);
    if (!enabled) this.sim = undefined;
    else if (!this.sim) {
      this.sim = new VerletRope();
      this.sim.step(a, b, length);
      this.acc = 0;
    }
    this.acc = Math.min(this.acc + dt * HZ, WEB_TICKS);
    while (this.acc >= 1) { this.sim?.step(a, b, length); this.acc--; }
    const { path } = this;
    if (this.sim) this.sim.points(this.acc, a, b, path);
    else for (let i = 0; i <= SEGMENTS; i++) path[i]!.lerpVectors(a, b, i / SEGMENTS);
    const attr = this.line.geometry.getAttribute("position"), xyz = attr.array;
    for (let i = 0; i <= SEGMENTS; i++) {
      const p = path[i]!;
      xyz[i * 3] = p.x; xyz[i * 3 + 1] = p.y; xyz[i * 3 + 2] = p.z;
    }
    attr.needsUpdate = true;
  }
}

type Crushable = { root: THREE.Object3D; alive?: () => boolean; hurt(dir: [number, number], by?: number, hit?: { point: Vec; damage: number; zone?: string; burst?: boolean }): void };
/** The mobs right under a landing, hurt or splattered as J's Density and Strength say. Hands back the splattered ones. */
export function crushUnder(at: Vec, speed: number, mobs: readonly Crushable[], cfg: { crushDensity: number; crushStrength: number }) {
  const gone = new Set<THREE.Object3D>();
  if (landingCrush({ speed, density: cfg.crushDensity, strength: cfg.crushStrength, mobHeight: .01 }).kind === "none") return gone;
  const box = new THREE.Box3();
  for (const mob of [...mobs]) {
    if (mob.alive?.() === false || !underFeet(at, box.setFromObject(mob.root))) continue;
    const crush = landingCrush({ speed, density: cfg.crushDensity, strength: cfg.crushStrength, mobHeight: box.max.y - box.min.y });
    if (crush.kind === "none") continue;
    const point = box.getCenter(new V()), burst = crush.kind === "splatter";
    let dx = point.x - at.x, dz = point.z - at.z;
    const d = Math.hypot(dx, dz);
    if (d > 1e-3) { dx /= d; dz /= d; } else { dx = 1; dz = 0; }
    if (crush.kind === "splatter") { mob.hurt([dx, dz], 1e6, { point, damage: 1e6, zone: "body", burst }); gone.add(mob.root); }
    else mob.hurt([dx, dz], crush.damage / 20, { point, damage: crush.damage, zone: "body", burst });
  }
  return gone;
}

const TOO_SLOW = "Too slow to slam: hold Shift and Ctrl as you dive";
/** Flying at the ground with W and Ctrl, looking down at least as steeply as a slam needs (`down`: the look's own drop). */
export const triesToDive = (key: (code: string) => boolean, down: number, steep: number) =>
  key("KeyW") && (key("ControlLeft") || key("ControlRight")) && !key("ShiftLeft") && !key("ShiftRight") && down <= -steep;

/** 🛬 C129: the slam in the sandbox. Free flight here is the player's own (no ring flight), so the dive is found from its
 * speed; the landing itself is the shared body's. This digs, throws, draws the ring and says why a slam was refused. */
function bindSlam(st: ModelStage, player: Player, toss: (root: THREE.Object3D, velocity: Vec, y: number) => void) {
  type Fx = { age: number; update(age: number): void; done: number; dispose(): void };
  const live: Fx[] = [];
  let seen = player.body.landing, impact: LandingImpact | null = null;
  let warned = false, level = false, wasSuper = false, fall = 0, tried = false;
  const steep = Math.sin(THREE.MathUtils.degToRad(TUNE.slamPitch));
  const say = (note: string) => usePowerSlam.getState().say(note);
  const onImpact = (e: LandingImpact) => { impact = e; };
  player.body.onLandingImpact = onImpact;
  let flyVel: Vec3 = [0, 0, 0];

  function dive() {
    const rawV = player.body.vel;
    let v: Vec3 = [...rawV];
    let speed = Math.hypot(...v);
    /* W flies level, so looking down with W and Ctrl never dives: say what does, once a try. */
    if (triesToDive((c) => player.keys.has(c) || player.held.has(c), player.dir()[1], steep)) {
      if (!level && v[1] > -4) { level = true; say(TOO_SLOW); }
    } else level = false;
    const feet: Vec3 = [...player.body.pos];
    // With the holes already dug and the blocks placed.
    const world = st.playKit()?.edits.world(st.oneWorld(), () => feet[1]) ?? st.oneWorld();
    const water = world.waterAt(feet[0], feet[2]);
    // The first floor under your feet: a block, or the smooth ground inside one.
    const smooth = world.heightAt(feet[0], feet[2]);
    let floor = smooth <= feet[1] ? smooth : -Infinity;
    if (world.solid) for (let y = Math.floor(feet[1]) - 1; y >= feet[1] - TUNE.slamHeight - 1 && y + 1 > floor; y--)
      if (world.solid(feet[0], y + .5, feet[2])) { if (!(smooth > y && smooth < y + 1)) floor = y + 1; break; }
    // A fast steep dive can collide with the floor inside flyBody before onPhysicsFrame runs, zeroing vel[1].
    const prevSpeed = Math.hypot(...flyVel);
    const clippedGround = Math.abs(v[1]) < 0.1 && feet[1] - floor <= 0.65 &&
      flyVel[1] <= -4 && -flyVel[1] >= prevSpeed * steep && prevSpeed >= TUNE.slamSpeed;
    if (clippedGround) { v = [...flyVel]; speed = prevSpeed; }
    flyVel = [...rawV];
    if (v[1] > -4 || -v[1] < speed * steep) { warned = false; return; }
    if (water !== null && water > floor && feet[1] - water <= TUNE.slamHeight) {
      if (speed >= TUNE.slamSpeed && !warned) { warned = true; say("No slam: that is water"); }
      return;
    }
    if (feet[1] - floor > TUNE.slamHeight) return;
    if (speed < TUNE.slamSpeed) {
      // Coming down gently to land is no slam. Looking at the ground is. Said once a dive; speeding up still slams.
      if (!warned && player.dir()[1] <= -steep) { warned = true; say(TOO_SLOW); }
      return;
    }
    player.setMode("walk");
    const b = player.body;
    b.onLandingImpact = onImpact;
    b.vel = [...v];
    b.dm = [v[0] / HZ, v[1] / HZ, v[2] / HZ];
    b.peak += 28;
    b.flightEnded = true;
    b.slamArmed = true;
    b.note = SLAM_NOTE;
    flyVel = [0, 0, 0];
    if (clippedGround) {
      // Touchdown already happened in flyBody: fire the slam landing immediately so it is never swallowed.
      const along = Math.hypot(v[0], v[2]);
      impact = { speed: along, dirXZ: along > 1e-6 ? [v[0] / along, v[2] / along] : [0, 0], pos: [...feet] };
      b.slamArmed = false;
      b.vel = [0, 0, 0];
      b.dm = [0, 0, 0];
      b.landing = { kind: "slam", left: TUNE.slamLock, crater: 3.5, at: [feet[0], floor, feet[2]], power: true };
      b.note = "flight slam: 7×7 crater";
      seen = b.landing;
      hit(b.landing);
    }
  }

  function hit(l: NonNullable<Player["body"]["landing"]>) {
    const kit = st.playKit(), at = new V(...l.at), arrival = impact;
    impact = null;
    const slam = l.kind === "slam", radius = l.kind === "slide" ? l.dig ?? 0 : slam ? 3 : l.crater;
    if (kit && (radius > 0 || l.kind === "stop")) {
      const world = st.oneWorld(), edits = kit.edits;
      const solid = (x: number, y: number, z: number) => edits.solid(world, x, y, z);
      edits.index(st.gen?.group ?? null, at);
      const plan = !slam && l.power && (arrival || l.kind === "stop")
        ? computePowerLanding(arrival?.speed ?? 0, arrival?.dirXZ ?? [0, 0], l.at, usePowerSlam.getState().mode, solid)
        : computeSlamCrater(l.at, radius, slam, solid);
      const fx = createLandingEffect(plan);
      st.scene.add(fx.group);
      live.push({ age: 0, done: 4, dispose: fx.dispose, update(age) {
        // One block at a time through the crater tool, so Reset Terrain puts them back.
        for (const { at: cell } of fx.update(age))
          edits.dropCrater(world, [...cell], { radius: 1, depth: 1, rim: false, layers: false, debris: 0 });
      } });
    }
    const gone = kit && l.kind !== "soft" ? crushUnder(at, arrival?.speed ?? fall, kit["ctx"]?.creatures() ?? [], useModPhysics.getState()) : null;
    if (!l.power) return;
    say("");
    playSound(plasmaSplash());
    const targets = actors(st).filter(a => !gone?.has(a.root) && (a.root !== st.root || !st.mainIsScenery())).map(a => ({ root: a.root, position: a.base }));
    const wave = computeSlamShockwave(at, arrival?.speed ?? 28, targets);
    for (const { target, impulse } of wave.hits) toss(target.root, impulse, target.position.y);
    st.scene.add(wave.mesh);
    live.push({ age: 0, done: 1, update: wave.update, dispose: wave.dispose });
  }

  return {
    get busy() { return live.length > 0; },
    frame(dt: number) {
      if (!runs(dt)) return;
      if (player.mode === "fly") { seen = null; wasSuper = tried = false; fall = 0; dive(); }
      else {
        flyVel = [0, 0, 0];
        const b = player.body;
        b.onLandingImpact = onImpact;
        const landed = b.landing && b.landing !== seen ? b.landing : null;
        seen = b.landing;
        if (landed) hit(landed);
        else if (b.onGround && !b.landing && !b.inWater) {
          if (wasSuper) say("Too low to slam: hold Shift longer, then Space");
          else if (tried && fall > 10) say("Too low to slam: be 3 blocks up, or fly and dive");
        }
        if (b.onGround || b.inWater) { wasSuper = tried = false; fall = 0; }
        else {
          wasSuper = !!b.superAir;
          fall = Math.max(fall, -b.vel[1]);
          tried = b.crouching && player.dir()[1] <= -steep;
        }
      }
      for (let i = 0; i < live.length; i++) {
        const fx = live[i]!;
        fx.age += dt;
        fx.update(fx.age);
        if (fx.age >= fx.done) { fx.dispose(); live.splice(i--, 1); }
      }
    },
    dispose() { for (const fx of live) fx.dispose(); live.length = 0; player.body.onLandingImpact = undefined; say(""); },
  };
}

type Motion = { v: Vec; y: number; cooldown: number };
const still = (): Motion => ({ v: new V(), y: 0, cooldown: 0 });

export function bindModPhysics(st: ModelStage, player: Player) {
  const holes = new BlackHoleField(), web = new WebPath();
  const motion = new Map<THREE.Object3D, Motion>();
  const slam = bindSlam(st, player, (root, v, y) => { motion.set(root, { v, y: motion.get(root)?.y ?? y, cooldown: 8 / HZ }); });
  const previous = new WeakMap<object, { p: Vec; v?: Vec; born?: number }>();
  const restore = new Map<object, () => void>();
  let sequence = useModPhysics.getState().activeBlackHoles;
  let yank: { root: THREE.Object3D; length: number } | undefined;
  let active = false;
  const wake = () => { st.isDirty = true; if (!st.loop.running) st.wakeLoop(); };
  const unsubscribe = useModPhysics.subscribe((s, old) => {
    if (s.activeBlackHoles !== old.activeBlackHoles) wake();
  });
  const eye = (out = new V()) => out.set(player.x, player.y, player.z);
  // Filled again every frame. `spare` is the motion of an actor nothing has pushed yet.
  const origin = new V(), dir = new V(), forward = new V(), delta = new V(), pull = new V(), hand = new V(), end = new V();
  const targets: FieldTarget[] = [], targetPool: FieldTarget[] = [], live = new Set<THREE.Object3D>();
  const bodies: { before: Vec; centre: Vec; h: number; spare: Motion; m: Motion }[] = [];
  const chunks: { position: Vec; velocity: Vec }[] = [];
  function aim(position: Vec, velocity: Vec, loose = false) {
    const t = targetPool[targets.length] ??= { position, velocity, loose };
    t.position = position; t.velocity = velocity; t.loose = loose;
    targets.push(t);
  }
  function remember(key: object, p: Vec, v?: Vec, born?: number) {
    let kept = previous.get(key);
    if (!kept) previous.set(key, kept = { p: new V() });
    kept.p.copy(p);
    kept.born = born;
    if (v) (kept.v ??= new V()).copy(v); else kept.v = undefined;
  }
  function release() { player.webHeld = false; yank = undefined; web.clear(); wake(); }
  function shoot() {
    if (player.mode !== "walk" || st.paused || st.flyer?.inventory) return;
    const ray = new THREE.Raycaster(eye(), new V(...player.dir()), 0, 50);
    let near = st.playKit()?.edits.target(st.oneWorld(), ray.ray.origin, ray.ray.direction, 50)?.dist ?? 50;
    for (const { root } of actors(st)) {
      const hit = ray.intersectObject(root, true)[0];
      if (hit && hit.distance < near) {
        near = hit.distance;
        yank = { root, length: near * 1.15 };
      }
    }
    player.webHeld = !yank;
    wake();
  }

  // Restore each actor's own rate before computing the next multiplier. Respect
  // edits made in the animation controls while a runner passes through.
  function resetRates() { for (const undo of restore.values()) undo(); restore.clear(); }
  function slowRate(key: object, rate: NonNullable<Actor["pace"]>, scale: number) {
    if (scale === 1) return;
    const original = rate.get(), slowed = original * scale;
    rate.set(slowed);
    restore.set(key, () => { if (rate.get() === slowed) rate.set(original); });
  }
  let nightLook = 0;
  function frame(dt: number) {
    if (!runs(dt)) return;
    resetRates();
    slam.frame(dt);
    const night = st.playKit()?.night;
    if (night?.targets.length) {
      night.solid ??= (x, y, z) => st.playKit()?.edits.solid(st.oneWorld(), Math.floor(x), Math.floor(y), Math.floor(z)) ?? false;
      nightLook -= dt;
      if (!night.edited || nightLook <= 0) {
        nightLook = 1;
        (night.edited ??= new EditedGround()).look(st.oneWorld(), st.playKit()?.edits);
      }
      for (const swipe of night.takeSwipes()) { st.shakeAmp = Math.max(st.shakeAmp, swipe.shake); st.isDirty = true; }
    }
    const cfg = useModPhysics.getState(), body = player.body;
    const speed = Math.hypot(body.moved[0], body.moved[2]) * HZ;
    const runner = cfg.timeSlowEnabled && player.superSpeed && player.mode === "walk" && body.sprinting && body.sprintTime > 0;
    origin.set(...body.pos); dir.set(...player.dir());
    const field = { radius: cfg.timeSlowRadius, scale: cfg.timeSlowScale };
    const scaleAt = (p: Vec) => speedFieldMultiplier(origin, speed, runner, p, field);
    const slow = scaleAt(origin) < 1;
    const slide = body.slide?.state === "slide" && cfg.slideEnabled ? body.slide : null;
    while (sequence < cfg.activeBlackHoles) {
      sequence++;
      const at = eye().addScaledVector(dir, 7);
      at.y = Math.max(at.y, (st.groundAt(at.x, at.z) ?? -Infinity) + 1.6);
      if (!holes.group.parent) st.scene.add(holes.group);
      holes.spawn(at).rotation.y = player.yaw;
    }
    if (!slide && !slow && !motion.size && !slam.busy && !holes.active && !yank && !body.line && !body.zip && !player.webHeld) {
      if (active) { web.clear(); st.isDirty = true; active = false; }
      return;
    }
    active = true;
    st.isDirty = true;
    targets.length = 0;
    // Shared steppers (zombies, drops and chips) advance all members together.
    // Keep only each local object's share of the last step, including gravity.
    function localStep(key: object, p: Vec, v?: Vec, born?: number) {
      const k = scaleAt(p), before = previous.get(key);
      if (before && before.born === born && k < 1) {
        p.lerp(before.p, 1 - k);
        if (before.v) v?.lerp(before.v, 1 - k);
      }
      remember(key, p, v, born);
      return k;
    }
    const mobs = actors(st);
    live.clear();
    for (const { root } of mobs) live.add(root);
    for (const root of motion.keys()) if (!live.has(root)) motion.delete(root);
    if (yank && !live.has(yank.root)) yank = undefined;
    for (let i = 0; i < mobs.length; i++) {
      const { root, base, pace } = mobs[i]!;
      const b = bodies[i] ??= { before: new V(), centre: new V(), h: 0, spare: still(), m: still() };
      b.before.copy(base);
      const scale = pace ? scaleAt(base) : localStep(root, base);
      if (pace) slowRate(root, pace, scale);
      const h = b.h = dt * scale;
      let m = motion.get(root);
      if (!m) { m = b.spare; m.v.set(0, 0, 0); m.y = base.y; m.cooldown = 0; }
      b.m = m;
      m.cooldown = Math.max(0, m.cooldown - dt);
      const centre = b.centre.copy(base).setY(m.y + .9);
      if (slide && m.cooldown === 0 && Math.abs(m.y - origin.y) < 1.5) {
        forward.set(...slide.dir);
        delta.subVectors(base, origin).setY(0);
        const along = forward.dot(delta);
        if (along >= -.3 && along <= 1 + slide.speed && delta.addScaledVector(forward, -along).length() <= .85) {
          // SlideSlam.impact, neutral bounce and no knockback resistance.
          m.v.addScaledVector(forward, (.4 + slide.speed * .8) * HZ);
          m.v.y += .3 * HZ;
          m.cooldown = 8 / HZ;
        }
      }
      if (root === yank?.root) {
        eye(pull).sub(centre);
        if (pull.length() > 1.7) {
          pull.normalize().multiplyScalar(16).y += 3;
          m.v.lerp(pull, 1 - Math.exp(-10 * h));
        }
      }
      aim(centre, m.v);
    }
    const local = slow || holes.active > 0, kit = local ? st.playKit() : null;
    if (local) {
      let n = 0;
      for (const b of st.loose) if (b.free) {
        const { position, velocity } = chunks[n++] ??= { position: new V(), velocity: new V() };
        position.set(...b.p); velocity.set(...b.v);
        localStep(b, position, velocity);
        aim(position, velocity, true);
      }
      // The Play kit owns these pools. Keep its collision, lifetime and rendering paths intact.
      if (kit) {
        for (const p of kit.gun.debris["pieces"]) if (p) {
          const scale = localStep(p, p.p, p.v, p.born); // a reused slot is a new chip
          p.age = Math.max(0, p.age - dt * (1 - scale));
          aim(p.p, p.v, true);
        }
        for (const d of kit.edits["drops"]) {
          const k = localStep(d, d.mesh.position, d.v);
          d.t = Math.max(0, d.t - dt * (1 - k));
          aim(d.mesh.position, d.v, true);
        }
        for (const f of kit.gun["live"]) if (f.vel || f.kind === "tracer") {
          const p = f.obj.position;
          const k = f.obj instanceof THREE.Line ? scaleAt(delta.fromBufferAttribute(f.obj.geometry.attributes.position, 0))
            : localStep(f, p, f.vel);
          f.t = Math.max(0, f.t - dt * (1 - k));
          if (f.vel) aim(p, f.vel, true);
        }
        for (const shot of kit.doom["shots"]) {
          slowRate(shot, { get: () => shot.speed, set: v => { shot.speed = v; } }, scaleAt(shot.at));
        }
      }
    }
    for (const { target, impulse } of holes.step(dt, targets)) target.velocity.add(impulse);
    for (let i = 0; i < mobs.length; i++) {
      const { root, base, sync } = mobs[i]!, b = bodies[i]!, { before, h, m } = b;
      if (m.v.lengthSq() > .001) {
        base.addScaledVector(m.v, h);
        m.y += m.v.y * h;
        const ground = st.groundAt(base.x, base.z) ?? before.y;
        base.y = m.y = Math.max(ground, m.y);
        m.v.y -= 32 * h;
        if (m.y <= ground && m.v.y < 0) m.v.y = 0;
        const friction = Math.exp(-(m.y <= ground ? 8 : 1) * h);
        m.v.x *= friction; m.v.z *= friction;
        if (root === st.root && m.y > ground) st.fallMain = { from: ground, vy: m.v.y };
      }
      if (m.v.lengthSq() > .001 || m.cooldown > 0) {
        motion.set(root, m);
        if (m === b.spare) b.spare = still(); // this one belongs to the actor now
      } else motion.delete(root);
      if (base !== root.position) root.position.add(delta.subVectors(base, before));
      sync?.();
      remember(root, base);
    }
    if (local) {
      let n = 0;
      for (const b of st.loose) if (b.free) {
        const { position, velocity } = chunks[n++]!;
        position.toArray(b.p); velocity.toArray(b.v);
        if (velocity.lengthSq() > .001) b.moving = true;
      }
      if (kit) for (const p of kit.gun.debris["pieces"]) if (p && p.v.lengthSq() > .001) p.still = false;
    }

    eye(hand).addScaledVector(dir, .55);
    hand.x += Math.cos(player.yaw) * .28; hand.y -= .26; hand.z -= Math.sin(player.yaw) * .28;
    const line = body.line;
    if (yank) {
      yank.root.getWorldPosition(end).y += .9;
      yank.length = Math.max(hand.distanceTo(end), yank.length - dt * 18);
      web.draw(st, dt, hand, end, yank.length, cfg.verletRopeEnabled);
    } else if (line || body.zip) {
      end.set(...(line?.anchor ?? body.zip!));
      if (line?.kind === "flying") end.lerp(hand, 1 - line.flown / Math.max(.001, line.distance));
      else if (!line && body.zipFly > 0) end.lerp(hand, Math.min(1, body.zipFly / Math.max(.001, hand.distanceTo(end))));
      web.draw(st, dt, hand, end, line?.kind === "held" ? line.length : hand.distanceTo(end), cfg.verletRopeEnabled);
    } else web.clear();
  }
  player.onPhysicsFrame = frame;
  return { shoot, release, dispose() {
    unsubscribe();
    resetRates();
    motion.clear();
    if (player.onPhysicsFrame === frame) player.onPhysicsFrame = undefined;
    player.webHeld = false;
    web.dispose(); holes.dispose(); slam.dispose();
    st.isDirty = true;
  } };
}
