/**
 * 🎛 WAVE24: the Physics & Controllability settings: one saved set of numbers, and plain rules that apply them.
 * No drawing and no page needed, so Node runs it in a test (`tests/physics-controllability-w24.mjs`).
 */
import { create } from "zustand";
import { MOMENTUM_SIM_SPEC, type MomentumHit, type MomentumTarget } from "./momentumKnockback.ts";
import { WEAPON_SHAPES, type WeaponShape } from "./pixelGore.ts";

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

/**
 * One saved set of numbers that two tabs share. A change puts only its own numbers over what is stored (`valid` makes a whole,
 * safe set of it); `hear` is called with the stored set when another tab changed it. What a full browser would not store waits here for the next change.
 */
export function sharedSet<T extends object>(key: string, valid: (stored: Partial<T>) => T, hear: (mine: T) => void) {
  let waiting: Partial<T> = {};
  const stored = (): Partial<T> => {
    try { const v = JSON.parse(localStorage.getItem(key) ?? "{}") as unknown; return v && typeof v === "object" && !Array.isArray(v) ? (v as Partial<T>) : {}; }
    catch { return {}; }
  };
  if (typeof window !== "undefined") window.addEventListener?.("storage", (e) => {
    if (e.key !== key && e.key !== null) return;
    try { if (localStorage.getItem(key) === null) waiting = {}; } catch { /* nothing to read */ }
    hear(valid({ ...stored(), ...waiting }));
  });
  return {
    /** Stores the numbers `patch` names, as they are in `mine`. */
    save(patch: Partial<T>, mine: T) {
      for (const k of Object.keys(patch) as (keyof T)[]) if (k in mine && patch[k] !== undefined) waiting[k] = mine[k];
      try { localStorage.setItem(key, JSON.stringify(valid({ ...stored(), ...waiting }))); waiting = {}; } catch { /* this session only */ }
    },
    clear() { waiting = {}; try { localStorage.removeItem(key); } catch { /* this session only */ } },
  };
}

export const PHYSICS_STORAGE_KEY = "polio.physics.v1";
export function readPhysics(): PhysicsSettings {
  try { return validPhysics(JSON.parse(localStorage.getItem(PHYSICS_STORAGE_KEY) ?? "{}")); }
  catch { return { ...PHYSICS_DEFAULTS }; }
}
/* Read once on loading; the panel only opens in the browser, so the first read finds what was saved. */
export const usePhysicsSettings = create<PhysicsSettings>(() => readPhysics());
export const getPhysicsSettings = (): PhysicsSettings => usePhysicsSettings.getState();
/** Another tab's change: J's own numbers, so a sandbox preset lying over them stays as it is. */
const physicsSet = sharedSet<PhysicsSettings>(PHYSICS_STORAGE_KEY, (stored) => validPhysics(stored), (mine) => {
  if (own) own = mine; else usePhysicsSettings.setState(mine);
});
export function updatePhysicsSettings(patch: Partial<PhysicsSettings>): PhysicsSettings {
  const next = validPhysics(patch, getPhysicsSettings());
  if (own) own = validPhysics(patch, own);
  usePhysicsSettings.setState(next);
  physicsSet.save(patch, own ?? next);
  return next;
}
/** J's own numbers while a sandbox preset lies over them. */
let own: PhysicsSettings | null = null;
/** A preset's numbers: live now, never saved as J's own. What he then moves himself is saved, alone. */
export function overridePhysicsSettings(patch: Partial<PhysicsSettings>): PhysicsSettings {
  own ??= getPhysicsSettings();
  const next = validPhysics(patch, own);
  usePhysicsSettings.setState(next);
  return next;
}
/** The sandbox is left: J's own numbers are live again. */
export function clearPhysicsOverride(): PhysicsSettings {
  if (own) usePhysicsSettings.setState(own);
  own = null;
  return getPhysicsSettings();
}
export const applyPhysicsPreset = (name: PhysicsPreset) => updatePhysicsSettings(PHYSICS_PRESETS[name]);
export function resetPhysicsSettings(): PhysicsSettings {
  const next = { ...PHYSICS_DEFAULTS };
  own = null;
  usePhysicsSettings.setState(next);
  physicsSet.clear();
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

/* ───────────── 🩸 PIXELGORE+ SETTINGS (separate store so PHYSICS_KEYS stays untouched) ───────────── */

export type PixelGoreSettings = {
  weaponShape: WeaponShape;
  torsoVoxelCarving: boolean;
  corpseDragging: boolean;
  corpseDecay: boolean;
  /** Minutes from fresh to dust (0 = frozen). */
  decayMinutes: number;
  scavenging: boolean;
  gutToLoot: boolean;
  bleedOut: boolean;
  fireAndWater: boolean;
};

export const PIXELGORE_FIELDS = {
  weaponShape: { label: "Weapon Wound Shape", kind: "shape" as const, def: "bullet" as WeaponShape },
  torsoVoxelCarving: { label: "Torso Voxel Carving", kind: "toggle" as const, def: true },
  corpseDragging: { label: "Corpse Dragging", kind: "toggle" as const, def: true },
  corpseDecay: { label: "Corpse Decay", kind: "toggle" as const, def: true },
  decayMinutes: { label: "Decay speed", kind: "slider" as const, min: 0, max: 30, step: 0.5, def: 5, unit: " min" },
  scavenging: { label: "Scavenging", kind: "toggle" as const, def: true },
  gutToLoot: { label: "Gut-to-Loot", kind: "toggle" as const, def: false },
  bleedOut: { label: "Bleed-Out", kind: "toggle" as const, def: true },
  fireAndWater: { label: "Fire & Water", kind: "toggle" as const, def: true },
} as const;

/** The switches both panels show, in order. `scavenging`, `gutToLoot` and `bleedOut` are left out: their rules are written and
 *  saved, but nothing in Play runs them yet. */
export const PIXELGORE_SWITCHES = ["torsoVoxelCarving", "corpseDragging", "corpseDecay", "fireAndWater"] as const;

export type PixelGoreKey = keyof PixelGoreSettings;
export const PIXELGORE_KEYS = Object.keys(PIXELGORE_FIELDS) as PixelGoreKey[];

export const PIXELGORE_DEFAULTS: Readonly<PixelGoreSettings> = Object.freeze({
  weaponShape: "bullet",
  torsoVoxelCarving: true,
  corpseDragging: true,
  corpseDecay: true,
  decayMinutes: 5,
  scavenging: true,
  gutToLoot: false,
  bleedOut: true,
  fireAndWater: true,
});

export const PIXELGORE_STORAGE_KEY = "polio.pixelgore.v1";

/** Validates any partial/untrusted PixelGore+ settings input against strict bounds. */
export function validPixelGore(input: unknown, base: Readonly<PixelGoreSettings> = PIXELGORE_DEFAULTS): PixelGoreSettings {
  const from = (input && typeof input === "object" ? input : {}) as Partial<Record<PixelGoreKey, unknown>>;
  const out: PixelGoreSettings = { ...base };
  if (typeof from.weaponShape === "string" && (WEAPON_SHAPES as readonly string[]).includes(from.weaponShape)) {
    out.weaponShape = from.weaponShape as WeaponShape;
  }
  if (typeof from.decayMinutes === "number" && Number.isFinite(from.decayMinutes)) {
    const f = PIXELGORE_FIELDS.decayMinutes;
    out.decayMinutes = Math.min(f.max, Math.max(f.min, from.decayMinutes));
  }
  for (const key of ["torsoVoxelCarving", "corpseDragging", "corpseDecay", "scavenging", "gutToLoot", "bleedOut", "fireAndWater"] as const) {
    if (typeof from[key] === "boolean") out[key] = from[key];
  }
  return out;
}

export function readPixelGore(): PixelGoreSettings {
  try { return validPixelGore(JSON.parse(localStorage.getItem(PIXELGORE_STORAGE_KEY) ?? "{}")); }
  catch { return { ...PIXELGORE_DEFAULTS }; }
}

export const usePixelGoreSettings = create<PixelGoreSettings>(() => readPixelGore());
export const getPixelGoreSettings = (): PixelGoreSettings => usePixelGoreSettings.getState();

/** Another tab's change, as for the physics numbers. */
const goreSet = sharedSet<PixelGoreSettings>(PIXELGORE_STORAGE_KEY, (stored) => validPixelGore(stored), (mine) => {
  if (ownGore) ownGore = mine; else usePixelGoreSettings.setState(mine);
});
export function updatePixelGoreSettings(patch: Partial<PixelGoreSettings>): PixelGoreSettings {
  const next = validPixelGore(patch, getPixelGoreSettings());
  if (ownGore) ownGore = validPixelGore(patch, ownGore);
  usePixelGoreSettings.setState(next);
  goreSet.save(patch, ownGore ?? next);
  return next;
}
/** J's own gore settings while a sandbox preset lies over them. */
let ownGore: PixelGoreSettings | null = null;
/** A preset's gore: live now, never saved as J's own. */
export function overridePixelGoreSettings(patch: Partial<PixelGoreSettings>): PixelGoreSettings {
  ownGore ??= getPixelGoreSettings();
  const next = validPixelGore(patch, ownGore);
  usePixelGoreSettings.setState(next);
  return next;
}
/** The sandbox is left: J's own gore settings are live again. */
export function clearPixelGoreOverride(): PixelGoreSettings {
  if (ownGore) usePixelGoreSettings.setState(ownGore);
  ownGore = null;
  return getPixelGoreSettings();
}

export function resetPixelGoreSettings(): PixelGoreSettings {
  const next = { ...PIXELGORE_DEFAULTS };
  ownGore = null;
  usePixelGoreSettings.setState(next);
  goreSet.clear();
  return next;
}
