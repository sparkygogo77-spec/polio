/**
 * 🎛 WAVE24: the Physics & Controllability settings: one saved set of numbers, and plain rules that apply them.
 * No drawing and no page needed, so Node runs it in a test (`tests/physics-controllability-w24.mjs`).
 */
import { create } from "zustand";
import { MOMENTUM_SIM_SPEC, type MomentumHit, type MomentumTarget } from "./momentumKnockback.ts";

/** Label, lowest, highest, step, default, unit. The defaults are the game's own numbers today. */
export const PHYSICS_FIELDS = {
  gravityScale: { label: "Gravity", min: 0.1, max: 2.5, step: 0.05, def: 1, unit: "×" },
  knockbackScale: { label: "Knockback", min: 0.25, max: 3, step: 0.05, def: 1, unit: "×" },
  rayGunSplashScale: { label: "Ray Gun splash", min: 0.5, max: 2, step: 0.05, def: 1, unit: "×" },
  dismemberForceThreshold: { label: "Force to lose a limb", min: 0.3, max: 2, step: 0.05, def: 1, unit: "×" },
  pistolShakeCapDeg: { label: "Pistol shake limit", min: 0.2, max: 2, step: 0.05, def: 0.9, unit: "°" },
  zombieCrawlSpeedCap: { label: "Zombie crawl speed", min: 0.15, max: 0.6, step: 0.01, def: 0.35, unit: "× walk" },
} as const;
export type PhysicsKey = keyof typeof PHYSICS_FIELDS;
export type PhysicsSettings = Record<PhysicsKey, number>;
export const PHYSICS_KEYS = Object.keys(PHYSICS_FIELDS) as PhysicsKey[];

export const PHYSICS_DEFAULTS: Readonly<PhysicsSettings> = Object.freeze(
  Object.fromEntries(PHYSICS_KEYS.map((k) => [k, PHYSICS_FIELDS[k].def])) as PhysicsSettings);

export const PHYSICS_PRESETS = {
  Default: PHYSICS_DEFAULTS,
  "Moon Low-G": { ...PHYSICS_DEFAULTS, gravityScale: 0.15, knockbackScale: 1.4 },
  "Arcade Chaos": { gravityScale: 0.7, knockbackScale: 2.5, rayGunSplashScale: 1.8, dismemberForceThreshold: 0.4, pistolShakeCapDeg: 1.5, zombieCrawlSpeedCap: 0.55 },
  "Tactical Realistic": { gravityScale: 1, knockbackScale: 0.5, rayGunSplashScale: 0.75, dismemberForceThreshold: 1.6, pistolShakeCapDeg: 0.6, zombieCrawlSpeedCap: 0.2 },
} as const satisfies Record<string, Readonly<PhysicsSettings>>;
export type PhysicsPreset = keyof typeof PHYSICS_PRESETS;

/** Any input made safe: each number held in its range; a missing or broken one takes `base`'s. */
export function validPhysics(input: unknown, base: Readonly<PhysicsSettings> = PHYSICS_DEFAULTS): PhysicsSettings {
  const from = (input && typeof input === "object" ? input : {}) as Partial<Record<PhysicsKey, unknown>>;
  const out = { ...base };
  for (const k of PHYSICS_KEYS) {
    const n = from[k], f = PHYSICS_FIELDS[k];
    if (typeof n === "number" && Number.isFinite(n)) out[k] = Math.min(f.max, Math.max(f.min, n));
  }
  return out;
}
/** The preset these numbers are, or null when tuned by hand. */
export function presetOf(s: Readonly<PhysicsSettings>): PhysicsPreset | null {
  return (Object.keys(PHYSICS_PRESETS) as PhysicsPreset[]).find((p) => PHYSICS_KEYS.every((k) => Math.abs(PHYSICS_PRESETS[p][k] - s[k]) < 1e-6)) ?? null;
}

export const PHYSICS_STORAGE_KEY = "polio.physics.v1";
export function readPhysics(): PhysicsSettings {
  try { return validPhysics(JSON.parse(localStorage.getItem(PHYSICS_STORAGE_KEY) ?? "{}")); }
  catch { return { ...PHYSICS_DEFAULTS }; }
}
/* Read once on loading; the panel only opens in the browser, so the first read finds what was saved. */
export const usePhysicsSettings = create<PhysicsSettings>(() => readPhysics());
export const getPhysicsSettings = (): PhysicsSettings => usePhysicsSettings.getState();
export function updatePhysicsSettings(patch: Partial<PhysicsSettings>): PhysicsSettings {
  const next = validPhysics(patch, getPhysicsSettings());
  usePhysicsSettings.setState(next);
  try { localStorage.setItem(PHYSICS_STORAGE_KEY, JSON.stringify(next)); } catch { /* this session only */ }
  return next;
}
export const applyPhysicsPreset = (name: PhysicsPreset) => updatePhysicsSettings(PHYSICS_PRESETS[name]);
export function resetPhysicsSettings(): PhysicsSettings {
  const next = { ...PHYSICS_DEFAULTS };
  usePhysicsSettings.setState(next);
  try { localStorage.removeItem(PHYSICS_STORAGE_KEY); } catch { /* this session only */ }
  return next;
}

/** A hit from `simulateShot` with its push scaled: speed, tip and pose follow; energy and penetration stay. */
export function tuneHit(hit: MomentumHit, target: MomentumTarget, s: Readonly<PhysicsSettings>, direction = { x: 1, z: 0 }) {
  const k = s.knockbackScale, spec = MOMENTUM_SIM_SPEC, zone = spec.zones[hit.zone];
  const along = (target.vx * direction.x + target.vz * direction.z) / Math.hypot(direction.x, direction.z);
  const pitch = along + (hit.pitch - along) * k;
  return {
    ...hit, impulse: hit.impulse * k, pitch,
    vx: target.vx + (hit.vx - target.vx) * k, vz: target.vz + (hit.vz - target.vz) * k,
    fall: pitch < 0 ? "forward" as const : pitch > 0 ? "backward" as const : "vertical" as const,
    pose: hit.zone === "legs" ? zone.pose : pitch >= spec.launchMps ? spec.launchPose : pitch <= -spec.stumbleMps ? spec.forwardPose : zone.pose,
  };
}
/** How high (and how long) a throw goes against normal gravity: half the gravity, twice the height. */
export const airScale = (s: Readonly<PhysicsSettings>) => 1 / s.gravityScale;
/** The Ray Gun's splash radius in blocks (2 in the game; `craterSim` takes 0.5 to 6). */
export const splashRadius = (s: Readonly<PhysicsSettings>, base = 2) => Math.min(6, Math.max(0.5, base * s.rayGunSplashScale));
/** The blast strength (0 to 1) that takes legs off: 0.45 in the game (`woundRules.ts`). */
export const limbStrength = (s: Readonly<PhysicsSettings>) => 0.45 * s.dismemberForceThreshold;
export const losesLimb = (strength: number, s: Readonly<PhysicsSettings>) => strength >= limbStrength(s);
/** A pistol's camera tip, held inside the limit either way (degrees). */
export const capPistolShake = (deg: number, s: Readonly<PhysicsSettings>) => Math.max(-s.pistolShakeCapDeg, Math.min(s.pistolShakeCapDeg, deg));
/** A legless zombie's speed, from its walking speed. */
export const cappedCrawlSpeed = (walking: number, s: Readonly<PhysicsSettings>) => Math.max(0.05, walking * s.zombieCrawlSpeedCap);
