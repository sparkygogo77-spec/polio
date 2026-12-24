import * as THREE from "three";
import { create } from "zustand";
import type { ModelStage } from "../models/viewer";
import type { Player } from "../world/player";
import type { Standins } from "../creatures/standins";
import { SLAM_NOTE, TUNE, type LandingImpact, type Vec3 } from "../playtest/physics.ts";
import { plasmaSplash, playSound } from "./specialWeaponsAudio.ts";
import { computePowerLanding, computeSlamCrater, computeSlamShockwave, createLandingEffect, usePowerSlam } from "./powerSlam.ts";

const V = THREE.Vector3;
type Vec = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const HZ = 20;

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

const hopDuration = .34;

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
    const entry = .16, exit = .26;
    const active = slide?.state === "slide";
    if (this.active && slide?.state === "carry") {
      this.hopTime = 0;
      this.launchPhase = Math.max(.01, this.phase);
    }
    this.hopTime = Math.min(hopDuration, this.hopTime + dt);
    const hopActive = this.hopTime < hopDuration;
    const hop = hopActive ? this.hopTime / hopDuration : 0;
    // Cross neutral halfway through the slide exit, then damp the return swing.
    const t = this.hopTime;
    const envelope = smooth(t / .05) * (1 - .8 * smooth((t - .07) / .1)) * (1 - smooth((t - .19) / .15));
    const spring = Math.sin(2 * Math.PI * t / exit) * envelope;
    // Keep the lens boost positive through the rebound.
    const launch = smooth(hop / .26) - smooth((hop - .26) / .4);
    if (active !== this.active) {
      this.elapsed = 0;
      this.from = this.offset;
      this.active = active;
      if (active) this.duration = Math.max(.5, Math.log(SLIDE.end / slide.speed) / Math.log(slide.keep ?? SLIDE.friction) / HZ);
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
    return {
      active, blend, roll: this.lean * cfg.cameraRollDeg * blend, fov: this.offset, cfg,
      hop, hopActive, hopLiftY: .095 * spring, hopRollDeg: spring ? -12 * spring : 0,
      hopPitchDeg: 9 * spring, hopFovDeg: 5 * launch, hopCamPitchDeg: 1.8 * spring,
    };
  }
}
export type SlideFrame = ReturnType<SlideMotion["step"]>;

const defaults = {
  ...slideDefaults, ...slideSpeedDefaults, frostWalker: false,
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
  update(patch: Partial<Settings>): void;
  resetSlide(): void;
  resetSlideSpeeds(): void;
  activeBlackHoles: number;
  dropBlackHole(): void;
};
export const useModPhysics = create<Store>((set, get) => ({
  ...loadSettings(),
  resetSlide() { get().update(slideDefaults); },
  resetSlideSpeeds() { get().update(slideSpeedDefaults); },
  update(patch) {
    const next = settings({ ...get(), ...patch });
    set(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* session only */ }
  },
  // A trigger sequence, never replayed from storage or on a new Play session.
  activeBlackHoles: 0,
  dropBlackHole: () => set(s => ({ activeBlackHoles: s.activeBlackHoles + 1 })),
}));

const SEGMENTS = 16, GRAVITY = .08, AIR = .96, SUBSTEPS = 4, ITERATIONS = 12, TAUT_FROM = .97;
const chain = () => Array.from({ length: SEGMENTS + 1 }, () => new V());
/** RopeSim.step and path. Keep both Verlet history and last tick's draw positions. */
export class VerletRope {
  private now = chain();
  private last = chain();
  private old = chain();
  private started = false;
  step(anchor: Vec, end: Vec, maxLen: number) {
    const length = Math.max(.001, maxLen), chord = anchor.distanceTo(end);
    const depth = .5 * Math.sqrt(Math.max(0, length ** 2 - chord ** 2));
    for (const [i, p] of this.now.entries()) {
      if (!this.started) {
        const f = i / SEGMENTS;
        p.lerpVectors(anchor, end, f);
        p.y -= depth * (1 - Math.abs(2 * f - 1));
        this.last[i]!.copy(p);
      }
      this.old[i]!.copy(p);
    }
    this.started = true;
    const delta = new V(), keep = AIR ** (1 / SUBSTEPS);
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
  points(partial = 1, anchor?: Vec, end?: Vec) {
    const path = this.now.map((p, i) => this.old[i]!.clone().lerp(p, clamp(partial, 0, 1)));
    if (anchor && end) {
      const a = anchor.clone().sub(path[0]!), b = end.clone().sub(path[SEGMENTS]!);
      path.forEach((p, i) => p.addScaledVector(a, 1 - i / SEGMENTS).addScaledVector(b, i / SEGMENTS));
    }
    return path;
  }
}

export type FieldTarget = { position: Vec; velocity: Vec; loose?: boolean };
type Impulse = { target: FieldTarget; impulse: Vec; collapse: boolean };
const GROW = 20, COLLAPSE = 14;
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
  get active() { return this.holes.length; }
  spawn(at: Vec, radius = 8, strength = 1, duration = 6 + (GROW + COLLAPSE) / HZ) {
    const size = radius >= 16 ? 3 : radius >= 12 ? 2 : 1;
    const h: Hole = { ...vortex(), radius, strength, duration, size, age: 0, core: size === 3 ? 2.1 : size === 2 ? 1.5 : 1 };
    h.group.position.copy(at);
    h.group.scale.setScalar(.01);
    h.group.rotation.x = Math.PI / 9;
    this.holes.push(h);
    this.group.add(h.group);
    return h.group;
  }
  step(dt: number, targets: FieldTarget[]): Impulse[] {
    const changes: Impulse[] = [];
    if (!this.active) return changes;
    const velocities = new Map<FieldTarget, Vec>();
    this.acc += dt * HZ;
    while (this.acc >= 1 - 1e-9 && this.active) {
      this.acc -= 1;
      for (const h of [...this.holes]) {
        const remaining = h.duration * HZ - ++h.age, collapse = remaining <= 1e-9;
        const power = h.strength * (h.age < GROW ? h.age / GROW : remaining > COLLAPSE ? 1 : 1.6);
        const reach = h.radius * (collapse ? .6 : h.size === 3 ? 1 : Math.min(1, .4 + power));
        const core = h.core * Math.min(1, power);
        h.group.scale.setScalar(core * clamp(remaining / COLLAPSE, 0, 1));
        for (const target of targets) {
          const dir = h.group.position.clone().sub(target.position), d = dir.length();
          if (d > reach || (!collapse && d < 1e-4)) continue;
          const old = velocities.get(target) ?? target.velocity;
          const next = old.clone().divideScalar(HZ);
          if (collapse) {
            const push = 1.4 * (1 - d / reach) + .4;
            const out = d < 1e-4 ? dir.set(0, 1, 0) : dir.divideScalar(-d);
            next.set(out.x * push, .35 + Math.max(0, out.y) * push * .5, out.z * push);
          } else {
            dir.divideScalar(d);
            const swirl = new V(-dir.z, 0, dir.x);
            if (swirl.lengthSq() < 1e-4) swirl.setScalar(0); else swirl.normalize();
            if (d < core + .7) next.copy(dir).multiplyScalar(d * .35).addScaledVector(swirl, .25);
            else {
              const depth = reach - d;
              const speed = .06 * (.8 + .2 * h.size) * 1.8 ** Math.min(depth, 5) * (1 + .25 * Math.max(0, depth - 5));
              const aim = Math.min(2.4, speed) * power * (target.loose ? 1 : .8);
              const inward = next.dot(dir);
              next.addScaledVector(dir, -inward).multiplyScalar(.9)
                .addScaledVector(dir, inward + Math.max(0, aim - inward) * .45)
                .addScaledVector(swirl, Math.min(.3, aim * .3));
              next.y += (target.loose ? .04 : .06) * power;
            }
            next.clampLength(0, 2.4);
          }
          next.multiplyScalar(HZ);
          changes.push({ target, impulse: next.clone().sub(old), collapse });
          velocities.set(target, next);
        }
        if (collapse) { h.dispose(); this.holes.splice(this.holes.indexOf(h), 1); }
      }
    }
    if (!this.active) this.acc = 0;
    for (const h of this.holes) h.disk.rotation.z -= dt * 3;
    return changes;
  }
  dispose() {
    for (const h of this.holes) h.dispose();
    this.holes = [];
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

class WebPath {
  private line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(chain()),
    new THREE.LineBasicMaterial({ color: 0xe4faff }));
  private sim?: VerletRope;
  private acc = 0;
  constructor() { this.line.frustumCulled = false; this.line.name = "play_web"; }
  clear() { this.line.removeFromParent(); this.sim = undefined; this.acc = 0; }
  dispose() { this.clear(); this.line.geometry.dispose(); this.line.material.dispose(); }
  draw(st: ModelStage, dt: number, a: Vec, b: Vec, length: number, enabled: boolean) {
    if (!this.line.parent) st.scene.add(this.line);
    if (!enabled) this.sim = undefined;
    else if (!this.sim) {
      this.sim = new VerletRope();
      this.sim.step(a, b, length);
      this.acc = 0;
    }
    this.acc += dt * HZ;
    while (this.acc >= 1) { this.sim?.step(a, b, length); this.acc--; }
    const points = this.sim?.points(this.acc, a, b);
    const attr = this.line.geometry.getAttribute("position");
    const temp = new V();
    for (let i = 0; i <= SEGMENTS; i++) {
      const p = points?.[i] ?? temp.lerpVectors(a, b, i / SEGMENTS);
      attr.setXYZ(i, p.x, p.y, p.z);
    }
    attr.needsUpdate = true;
  }
}

/** 🛬 C129: the slam in the sandbox. Free flight here is the player's own (no ring flight), so the dive is found from its
 * speed; the landing itself is the shared body's. This digs, throws, draws the ring and says why a slam was refused. */
function bindSlam(st: ModelStage, player: Player, toss: (root: THREE.Object3D, velocity: Vec, y: number) => void) {
  type Fx = { age: number; update(age: number): void; done: number; dispose(): void };
  const live: Fx[] = [];
  let seen = player.body.landing, impact: LandingImpact | null = null;
  let warned = false, wasSuper = false, fall = 0, tried = false;
  const steep = Math.sin(THREE.MathUtils.degToRad(TUNE.slamPitch));
  const say = (note: string) => usePowerSlam.getState().say(note);
  const onImpact = (e: LandingImpact) => { impact = e; };

  function dive() {
    const v = player.body.vel, speed = Math.hypot(...v);
    if (v[1] > -4 || -v[1] < speed * steep) { warned = false; return; }
    const feet: Vec3 = [...player.body.pos];
    // With the holes already dug and the blocks placed.
    const world = st.playKit()?.edits.world(st.oneWorld(), () => feet[1]) ?? st.oneWorld();
    const water = world.waterAt(feet[0], feet[2]);
    // The first floor under your feet: a block, or the smooth ground inside one.
    const smooth = world.heightAt(feet[0], feet[2]);
    let floor = smooth <= feet[1] ? smooth : -Infinity;
    if (world.solid) for (let y = Math.floor(feet[1]) - 1; y >= feet[1] - TUNE.slamHeight - 1 && y + 1 > floor; y--)
      if (world.solid(feet[0], y + .5, feet[2])) { if (!(smooth > y && smooth < y + 1)) floor = y + 1; break; }
    if (water !== null && water > floor && water <= feet[1] && feet[1] - water <= TUNE.slamHeight) {
      if (speed >= TUNE.slamSpeed && !warned) { warned = true; say("No slam: that is water"); }
      return;
    }
    if (feet[1] - floor > TUNE.slamHeight) return;
    if (speed < TUNE.slamSpeed) {
      // Coming down gently to land is no slam. Looking at the ground is. Said once a dive; speeding up still slams.
      if (!warned && player.dir()[1] <= -steep) { warned = true; say("Too slow to slam: hold Ctrl as you dive"); }
      return;
    }
    player.setMode("walk");
    const b = player.body;
    b.vel = [...v];
    b.dm = [v[0] / HZ, v[1] / HZ, v[2] / HZ];
    b.peak += 28;
    b.flightEnded = true;
    b.slamArmed = true;
    b.note = SLAM_NOTE;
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
    if (!l.power) return;
    say("");
    playSound(plasmaSplash());
    const targets = actors(st).filter(a => a.root !== st.root || !st.mainIsScenery()).map(a => ({ root: a.root, position: a.base }));
    const wave = computeSlamShockwave(at, arrival?.speed ?? 28, targets);
    for (const { target, impulse } of wave.hits) toss(target.root, impulse, target.position.y);
    st.scene.add(wave.mesh);
    live.push({ age: 0, done: 1, update: wave.update, dispose: wave.dispose });
  }

  return {
    get busy() { return live.length > 0; },
    frame(dt: number) {
      if (player.mode === "fly") { seen = null; wasSuper = tried = false; fall = 0; dive(); }
      else {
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
      for (const fx of [...live]) {
        fx.age += dt;
        fx.update(fx.age);
        if (fx.age >= fx.done) { fx.dispose(); live.splice(live.indexOf(fx), 1); }
      }
    },
    dispose() { for (const fx of live) fx.dispose(); live.length = 0; player.body.onLandingImpact = undefined; say(""); },
  };
}

export function bindModPhysics(st: ModelStage, player: Player) {
  const holes = new BlackHoleField(), web = new WebPath();
  const motion = new Map<THREE.Object3D, { v: Vec; y: number; cooldown: number }>();
  const slam = bindSlam(st, player, (root, v, y) => { motion.set(root, { v, y: motion.get(root)?.y ?? y, cooldown: 8 / HZ }); });
  const previous = new WeakMap<object, { p: Vec; v?: Vec }>();
  const restore = new Map<object, () => void>();
  let sequence = useModPhysics.getState().activeBlackHoles;
  let yank: { root: THREE.Object3D; length: number } | undefined;
  let active = false;
  const wake = () => { st.isDirty = true; if (!st.loop.running) st.wakeLoop(); };
  const unsubscribe = useModPhysics.subscribe((s, old) => {
    if (s.activeBlackHoles !== old.activeBlackHoles) wake();
  });
  const eye = () => new V(player.x, player.y, player.z);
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
  function frame(dt: number) {
    resetRates();
    slam.frame(dt);
    const cfg = useModPhysics.getState(), body = player.body;
    const speed = Math.hypot(body.moved[0], body.moved[2]) * HZ;
    const runner = cfg.timeSlowEnabled && player.superSpeed && player.mode === "walk" && body.sprinting && body.sprintTime > 0;
    const origin = new V(...body.pos), dir = new V(...player.dir());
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
    const targets: FieldTarget[] = [], commit: (() => void)[] = [];
    // Shared steppers (zombies, drops and chips) advance all members together.
    // Keep only each local object's share of the last step, including gravity.
    function localStep(key: object, p: Vec, v?: Vec) {
      const k = scaleAt(p), before = previous.get(key);
      if (before && k < 1) {
        p.lerp(before.p, 1 - k);
        if (before.v) v?.lerp(before.v, 1 - k);
      }
      previous.set(key, { p: p.clone(), v: v?.clone() });
      return k;
    }
    const mobs = actors(st);
    const live = new Set(mobs.map(m => m.root));
    for (const root of motion.keys()) if (!live.has(root)) motion.delete(root);
    if (yank && !live.has(yank.root)) yank = undefined;
    for (const { root, base, pace, sync } of mobs) {
      const before = base.clone();
      const scale = pace ? scaleAt(base) : localStep(root, base);
      if (pace) slowRate(root, pace, scale);
      const h = dt * scale;
      const m = motion.get(root) ?? { v: new V(), y: base.y, cooldown: 0 };
      m.cooldown = Math.max(0, m.cooldown - dt);
      const centre = base.clone().setY(m.y + .9);
      if (slide && m.cooldown === 0 && Math.abs(m.y - origin.y) < 1.5) {
        const forward = new V(...slide.dir), delta = base.clone().sub(origin).setY(0);
        const along = forward.dot(delta);
        if (along >= -.3 && along <= 1 + slide.speed && delta.addScaledVector(forward, -along).length() <= .85) {
          // SlideSlam.impact, neutral bounce and no knockback resistance.
          m.v.addScaledVector(forward, (.4 + slide.speed * .8) * HZ);
          m.v.y += .3 * HZ;
          m.cooldown = 8 / HZ;
        }
      }
      if (root === yank?.root) {
        const pull = eye().sub(centre);
        if (pull.length() > 1.7) m.v.lerp(pull.normalize().multiplyScalar(16).add(new V(0, 3, 0)), 1 - Math.exp(-10 * h));
      }
      targets.push({ position: centre, velocity: m.v });
      commit.push(() => {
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
        if (m.v.lengthSq() > .001 || m.cooldown > 0) motion.set(root, m); else motion.delete(root);
        if (base !== root.position) root.position.add(base.clone().sub(before));
        sync?.();
        previous.set(root, { p: base.clone() });
      });
    }
    if (slow || holes.active) {
      for (const b of st.loose) if (b.free) {
        const position = new V(...b.p), velocity = new V(...b.v);
        localStep(b, position, velocity);
        targets.push({ position, velocity, loose: true });
        commit.push(() => {
          position.toArray(b.p); velocity.toArray(b.v);
          if (velocity.lengthSq() > .001) b.moving = true;
        });
      }
      // The Play kit owns these pools. Keep its collision, lifetime and rendering paths intact.
      const kit = st.playKit();
      if (kit) {
        for (const p of kit.gun.debris["pieces"]) if (p) {
          const scale = localStep(p, p.p, p.v);
          p.age = Math.max(0, p.age - dt * (1 - scale));
          targets.push({ position: p.p, velocity: p.v, loose: true });
          commit.push(() => { if (p.v.lengthSq() > .001) p.still = false; });
        }
        for (const d of kit.edits["drops"]) {
          const k = localStep(d, d.mesh.position, d.v);
          d.t = Math.max(0, d.t - dt * (1 - k));
          targets.push({ position: d.mesh.position, velocity: d.v, loose: true });
        }
        for (const f of kit.gun["live"]) if (f.vel || f.kind === "tracer") {
          const p = f.obj.position;
          const k = f.obj instanceof THREE.Line ? scaleAt(new V().fromBufferAttribute(f.obj.geometry.attributes.position, 0))
            : localStep(f, p, f.vel);
          f.t = Math.max(0, f.t - dt * (1 - k));
          if (f.vel) targets.push({ position: p, velocity: f.vel, loose: true });
        }
        for (const shot of kit.doom["shots"]) {
          slowRate(shot, { get: () => shot.speed, set: v => { shot.speed = v; } }, scaleAt(shot.at));
        }
      }
    }
    for (const { target, impulse } of holes.step(dt, targets)) target.velocity.add(impulse);
    for (const apply of commit) apply();

    const hand = eye().addScaledVector(dir, .55).add(new V(Math.cos(player.yaw) * .28, -.26, -Math.sin(player.yaw) * .28));
    const line = body.line;
    if (yank) {
      const end = yank.root.getWorldPosition(new V()).add(new V(0, .9, 0));
      yank.length = Math.max(hand.distanceTo(end), yank.length - dt * 18);
      web.draw(st, dt, hand, end, yank.length, cfg.verletRopeEnabled);
    } else if (line || body.zip) {
      const end = new V(...(line?.anchor ?? body.zip!));
      if (line?.kind === "flying") end.lerp(hand, 1 - line.flown / Math.max(.001, line.distance));
      else if (!line && body.zipFly > 0) end.lerp(hand, Math.min(1, body.zipFly / Math.max(.001, hand.distanceTo(end))));
      web.draw(st, dt, hand, end, line?.kind === "held" ? line.length : hand.distanceTo(end), cfg.verletRopeEnabled);
    } else web.clear();
  }
  player.onPhysicsFrame = frame;
  return { shoot, release, dispose() {
    unsubscribe();
    resetRates();
    if (player.onPhysicsFrame === frame) player.onPhysicsFrame = undefined;
    player.webHeld = false;
    web.dispose(); holes.dispose(); slam.dispose();
    st.isDirty = true;
  } };
}
