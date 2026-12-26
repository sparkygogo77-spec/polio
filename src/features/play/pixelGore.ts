/**
 * 🩸 PIXELGORE+ (J: "Integrate best parts and improve on pps pixelgore mc mod"):
 * Pure TypeScript simulation & math module for the unified Builder sandbox (zero DOM/canvas dependency
 * so headless Node tests run cleanly and fast).
 *
 * Covers:
 *  1. 64-bit BigInt 4x4x4 voxel TorsoGrid (conical carve, sword/axe cleave, ragged blast, skeletonize, internal anatomy)
 *  2. 5 Weapon-Shaped Wound Profiles (bullet, slash, cleave, crush, blast)
 *  3. Corpse Lifecycle Simulator (weight-based dragging + blood trails, 4-stage decay, fire charring & water buoyancy,
 *     scavenging AI, optional gut-to-loot, arterial bleed-out + emergency paper clotting)
 */

export type Vec3Tuple = [number, number, number];

/* ═══════════════════════════ 1. 64-BIT VOXEL TORSO GRID (4×4×4) ═══════════════════════════ */

export const TORSO_N = 4;
/** Intact torso: 0 bits carved. */
export const TORSO_FULL = 0n;
/** Completely destroyed torso: all 64 voxel bits set. */
export const TORSO_EMPTY = (1n << 64n) - 1n;

export type TorsoMatter = "bone" | "heart" | "lung" | "gut" | "meat";

export const TORSO_MATTER_COLORS: Readonly<Record<TorsoMatter, string>> = Object.freeze({
  bone: "#e9e2cf",
  heart: "#8f1119",
  lung: "#c45b68",
  gut: "#9e4f47",
  meat: "#a02a26",
});

function validPoint(p: readonly number[]): boolean {
  return Array.isArray(p) && p.length === 3 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
}
function finite(v: number | undefined, fallback: number) {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
function clampCell(v: number): number {
  const n = Math.floor(v);
  return n < 0 ? 0 : n >= TORSO_N ? TORSO_N - 1 : n;
}

function unitCell(v: number): number {
  return clampCell(v * TORSO_N);
}

export function torsoIndex(x: number, y: number, z: number): number {
  return x + TORSO_N * (y + TORSO_N * z);
}

export function torsoBit(x: number, y: number, z: number): bigint {
  return 1n << BigInt(torsoIndex(x, y, z));
}

export function torsoGone(mask: bigint, x: number, y: number, z: number): boolean {
  if (![x, y, z].every(Number.isInteger)) return true;
  if (x < 0 || y < 0 || z < 0 || x >= TORSO_N || y >= TORSO_N || z >= TORSO_N) return true;
  return (mask & torsoBit(x, y, z)) !== 0n;
}

export function torsoCountGone(mask: bigint): number {
  let m = mask & TORSO_EMPTY;
  let count = 0;
  while (m !== 0n) {
    m &= m - 1n;
    count++;
  }
  return count;
}

export function torsoIntactShare(mask: bigint): number {
  return (64 - torsoCountGone(mask)) / 64;
}

/**
 * Internal torso anatomy for each voxel in the 4×4×4 torso grid.
 * Axes (biped, `four = false`):
 *  - `x`: 0 (left) .. 3 (right)
 *  - `y`: 0 (pelvis/lower belly) .. 3 (upper chest/shoulders)
 *  - `z`: 0 (front chest/belly) .. 3 (back/spine)
 * For quadrupeds (`four = true`), the trunk lies along Z with chest in front (`up = 3 - z`, `back = y`).
 */
export function torsoMatterAt(x: number, y: number, z: number, four = false): TorsoMatter {
  const cx = clampCell(x);
  const cy = clampCell(y);
  const cz = clampCell(z);
  const up = four ? 3 - cz : cy;
  const back = four ? cy : cz;

  // Spine running full length along center-back
  if ((cx === 1 || cx === 2) && back === 3) return "bone";
  // Pelvis girdle at the base
  if (up === 0 && (back === 2 || ((cx === 0 || cx === 3) && back === 1))) return "bone";
  // Ribcage walls, sternum, and upper shoulder-blade arch
  if (
    up >= 2 &&
    (((cx === 0 || cx === 3) && (back === 1 || back === 2)) ||
      (back === 0 && (cx === 1 || cx === 2)) ||
      (up === 3 && back === 3 && (cx === 0 || cx === 3)))
  ) {
    return "bone";
  }
  // Heart tucked behind sternum on anatomical left-center upper chest
  if (up === 2 && cx === 1 && back === 1) return "heart";
  // Lungs filling the remaining upper-chest interior
  if (up >= 2 && (cx === 1 || cx === 2) && (back === 1 || back === 2)) return "lung";
  // Guts inside the lower abdominal cavity
  if (up <= 1 && (cx === 1 || cx === 2) && (back === 1 || back === 2)) return "gut";
  // Outer muscle, flanks, and skin
  return "meat";
}

function buildMask(pred: (x: number, y: number, z: number) => boolean): bigint {
  let m = 0n;
  for (let z = 0; z < TORSO_N; z++) {
    for (let y = 0; y < TORSO_N; y++) {
      for (let x = 0; x < TORSO_N; x++) {
        if (pred(x, y, z)) m |= torsoBit(x, y, z);
      }
    }
  }
  return m;
}

const SPINE_BIPED = buildMask((x, _y, z) => (x === 1 || x === 2) && z === 3);
const SPINE_FOUR = buildMask((x, y, _z) => (x === 1 || x === 2) && y === 3);
const BONE_BIPED = buildMask((x, y, z) => torsoMatterAt(x, y, z, false) === "bone");
const BONE_FOUR = buildMask((x, y, z) => torsoMatterAt(x, y, z, true) === "bone");

export function torsoSpineMask(four = false): bigint {
  return four ? SPINE_FOUR : SPINE_BIPED;
}

export function torsoBoneMask(four = false): bigint {
  return four ? BONE_FOUR : BONE_BIPED;
}

/** Counts carved voxels by anatomical matter (or newly carved voxels when `prevMask` is passed). */
export function torsoMatterCounts(mask: bigint, prevMask = 0n, four = false): Record<TorsoMatter, number> {
  const diff = (mask & ~prevMask) & TORSO_EMPTY;
  const counts: Record<TorsoMatter, number> = { bone: 0, heart: 0, lung: 0, gut: 0, meat: 0 };
  if (diff === 0n) return counts;
  for (let z = 0; z < TORSO_N; z++) {
    for (let y = 0; y < TORSO_N; y++) {
      for (let x = 0; x < TORSO_N; x++) {
        if ((diff & torsoBit(x, y, z)) !== 0n) {
          counts[torsoMatterAt(x, y, z, four)]++;
        }
      }
    }
  }
  return counts;
}

/** Lists distinct intact internal matter types exposed along the boundary of carved voxels. */
export function torsoExposedMatter(mask: bigint, four = false): TorsoMatter[] {
  const m = mask & TORSO_EMPTY;
  if (m === 0n) return [];
  const exposed = new Set<TorsoMatter>();
  const dirs: readonly [number, number, number][] = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  ];
  for (let z = 0; z < TORSO_N; z++) {
    for (let y = 0; y < TORSO_N; y++) {
      for (let x = 0; x < TORSO_N; x++) {
        if ((m & torsoBit(x, y, z)) !== 0n) continue;
        for (const [dx, dy, dz] of dirs) {
          const nx = x + dx, ny = y + dy, nz = z + dz;
          if (nx >= 0 && ny >= 0 && nz >= 0 && nx < TORSO_N && ny < TORSO_N && nz < TORSO_N) {
            if ((m & torsoBit(nx, ny, nz)) !== 0n) {
              exposed.add(torsoMatterAt(x, y, z, four));
              break;
            }
          }
        }
      }
    }
  }
  return [...exposed];
}

/**
 * Conical bullet tunnel through the 4×4×4 torso grid.
 * Preserves the spine unless heavy `power >= 2.2`.
 */
export function carveTorso(
  mask: bigint,
  origin: readonly [number, number, number],
  dir: readonly [number, number, number],
  power: number,
  four = false,
): bigint {
  const base = mask & TORSO_EMPTY;
  if (!validPoint(origin) || !validPoint(dir) || !Number.isFinite(power) || power <= 0) return base;
  const [ox, oy, oz] = origin;
  const [dx, dy, dz] = dir;
  const len = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(len) || len < 1e-6) return base;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const p = Math.max(0.1, Number.isFinite(power) ? power : 1);
  const clampedP = Math.min(p, 5);
  const reach = Math.min(1.5, Math.max(0.4, 0.55 + clampedP * 0.42));
  const r0 = 0.08 + 0.03 * clampedP;
  const r1 = 0.11 + 0.14 * clampedP;

  let added = 0n;
  for (let z = 0; z < TORSO_N; z++) {
    for (let y = 0; y < TORSO_N; y++) {
      for (let x = 0; x < TORSO_N; x++) {
        const cx = (x + 0.5) / TORSO_N - ox;
        const cy = (y + 0.5) / TORSO_N - oy;
        const cz = (z + 0.5) / TORSO_N - oz;
        const t = cx * ux + cy * uy + cz * uz;
        const s = t < 0 ? 0 : t > reach ? reach : t;
        const ex = cx - ux * s;
        const ey = cy - uy * s;
        const ez = cz - uz * s;
        const uFrac = s / reach;
        const r = r0 + (r1 - r0) * uFrac * uFrac;
        if (ex * ex + ey * ey + ez * ez <= r * r) {
          added |= torsoBit(x, y, z);
        }
      }
    }
  }
  // Always carve the entry cell
  added |= torsoBit(unitCell(ox), unitCell(oy), unitCell(oz));
  if (p < 2.2) {
    added &= ~torsoSpineMask(four);
  }
  return (base | added) & TORSO_EMPTY;
}

/**
 * Planar sword slash or vertical axe cleave through the 4×4×4 torso grid.
 * Preserves spine unless `breaksSpine` is true.
 */
export function cleaveTorso(
  mask: bigint,
  origin: readonly [number, number, number],
  planeNormal: readonly [number, number, number],
  halfThick: number,
  reach: number,
  breaksSpine: boolean,
  four = false,
): bigint {
  const base = mask & TORSO_EMPTY;
  if (!validPoint(origin) || !validPoint(planeNormal) || !Number.isFinite(halfThick) || !Number.isFinite(reach) || halfThick <= 0 || reach <= 0) return base;
  const [ox, oy, oz] = origin;
  let [nx, ny, nz] = planeNormal;
  const nLen = Math.hypot(nx, ny, nz);
  if (!Number.isFinite(nLen) || nLen < 1e-6) {
    nx = 1; ny = 0; nz = 0;
  } else {
    nx /= nLen; ny /= nLen; nz /= nLen;
  }
  const ht = Math.max(0.04, Number.isFinite(halfThick) ? halfThick : 0.14);
  const rMax = Math.max(0.12, Number.isFinite(reach) ? reach : 0.75);

  let added = 0n;
  for (let z = 0; z < TORSO_N; z++) {
    for (let y = 0; y < TORSO_N; y++) {
      for (let x = 0; x < TORSO_N; x++) {
        const vx = (x + 0.5) / TORSO_N - ox;
        const vy = (y + 0.5) / TORSO_N - oy;
        const vz = (z + 0.5) / TORSO_N - oz;
        const dPlane = Math.abs(vx * nx + vy * ny + vz * nz);
        const dOrig = Math.hypot(vx, vy, vz);
        if (dPlane <= ht && dOrig <= rMax) {
          added |= torsoBit(x, y, z);
        }
      }
    }
  }
  if (!breaksSpine) {
    added &= ~torsoSpineMask(four);
  }
  return (base | added) & TORSO_EMPTY;
}

/**
 * Ragged radial explosion crater in the 4×4×4 torso grid.
 * Preserves spine unless `breaksSpine` is true.
 */
export function blastTorso(
  mask: bigint,
  center: readonly [number, number, number],
  radius: number,
  breaksSpine: boolean,
  four = false,
): bigint {
  const base = mask & TORSO_EMPTY;
  if (!validPoint(center) || !Number.isFinite(radius) || radius <= 0) return base;
  const [cx, cy, cz] = center;
  const rad = Math.max(0.1, Number.isFinite(radius) ? radius : 0.45);
  let added = 0n;
  for (let z = 0; z < TORSO_N; z++) {
    for (let y = 0; y < TORSO_N; y++) {
      for (let x = 0; x < TORSO_N; x++) {
        const d = Math.hypot((x + 0.5) / TORSO_N - cx, (y + 0.5) / TORSO_N - cy, (z + 0.5) / TORSO_N - cz);
        const jag = ((((x * 37 + y * 73 + z * 19 + 5) % 11) / 10) - 0.5) * 0.22 * rad;
        if (d <= rad + jag) {
          added |= torsoBit(x, y, z);
        }
      }
    }
  }
  if (rad >= 0.12) {
    added |= torsoBit(unitCell(cx), unitCell(cy), unitCell(cz));
  }
  if (!breaksSpine) {
    added &= ~torsoSpineMask(four);
  }
  return (base | added) & TORSO_EMPTY;
}

/**
 * Strips all soft belly, flesh, and internal organs while leaving intact ribcage, spine, and pelvis bones.
 * Any prior bone destruction in `mask` is preserved.
 */
export function skeletonizeTorso(mask: bigint, four = false): bigint {
  const softMask = TORSO_EMPTY & ~torsoBoneMask(four);
  return (mask | softMask) & TORSO_EMPTY;
}

export const TorsoGrid = Object.freeze({
  N: TORSO_N,
  FULL: TORSO_FULL,
  EMPTY: TORSO_EMPTY,
  index: torsoIndex,
  bit: torsoBit,
  gone: torsoGone,
  countGone: torsoCountGone,
  intactShare: torsoIntactShare,
  matterAt: torsoMatterAt,
  spineMask: torsoSpineMask,
  boneMask: torsoBoneMask,
  matterCounts: torsoMatterCounts,
  exposedMatter: torsoExposedMatter,
  carve: carveTorso,
  cleave: cleaveTorso,
  blast: blastTorso,
  skeletonize: skeletonizeTorso,
});

/* ═══════════════════════════ 2. WEAPON-SHAPED WOUND PROFILES ═══════════════════════════ */

export type WeaponShape = "bullet" | "slash" | "cleave" | "crush" | "blast";
export const WEAPON_SHAPES: readonly WeaponShape[] = Object.freeze(["bullet", "slash", "cleave", "crush", "blast"]);

export type WeaponShapeProfile = {
  readonly shape: WeaponShape;
  readonly label: string;
  /** Width multiplier relative to base wound hole size. */
  readonly widthScale: number;
  /** Height multiplier relative to base wound hole size. */
  readonly heightScale: number;
  /** Depth multiplier into the struck part. */
  readonly depthScale: number;
  /** Visual width / height aspect ratio. */
  readonly aspectRatio: number;
  /** Multiplier applied to limb-sever force threshold (<1 severs easier, >1 harder). */
  readonly severThresholdMul: number;
  /** How this weapon carves the 4×4×4 voxel torso grid. */
  readonly torsoMode: "carve" | "cleave" | "crush" | "blast";
  /** Minimum impact force required to shatter the spine. */
  readonly breaksSpineMinForce: number;
  /** Blood/tissue spray count multiplier. */
  readonly sprayMultiplier: number;
  /** Bleed-out rate multiplier. */
  readonly bleedMultiplier: number;
};

export const WEAPON_SHAPE_PROFILES: Readonly<Record<WeaponShape, WeaponShapeProfile>> = Object.freeze({
  bullet: Object.freeze({
    shape: "bullet",
    label: "Bullet",
    widthScale: 1.0,
    heightScale: 1.0,
    depthScale: 1.0,
    aspectRatio: 1.0,
    severThresholdMul: 1.0,
    torsoMode: "carve",
    breaksSpineMinForce: 2.2,
    sprayMultiplier: 1.0,
    bleedMultiplier: 1.0,
  }),
  slash: Object.freeze({
    shape: "slash",
    label: "Sword Slash",
    widthScale: 2.0,
    heightScale: 0.42,
    depthScale: 0.78,
    aspectRatio: 2.0 / 0.42,
    severThresholdMul: 0.85,
    torsoMode: "cleave",
    breaksSpineMinForce: 3.6,
    sprayMultiplier: 1.25,
    bleedMultiplier: 1.45,
  }),
  cleave: Object.freeze({
    shape: "cleave",
    label: "Axe Cleave",
    widthScale: 0.56,
    heightScale: 2.05,
    depthScale: 1.65,
    aspectRatio: 0.56 / 2.05,
    severThresholdMul: 0.65,
    torsoMode: "cleave",
    breaksSpineMinForce: 2.0,
    sprayMultiplier: 1.5,
    bleedMultiplier: 1.65,
  }),
  crush: Object.freeze({
    shape: "crush",
    label: "Blunt Crush",
    widthScale: 1.6,
    heightScale: 1.45,
    depthScale: 0.65,
    aspectRatio: 1.6 / 1.45,
    severThresholdMul: 1.45,
    torsoMode: "crush",
    breaksSpineMinForce: 3.2,
    sprayMultiplier: 0.75,
    bleedMultiplier: 0.65,
  }),
  blast: Object.freeze({
    shape: "blast",
    label: "Blast",
    widthScale: 2.1,
    heightScale: 2.0,
    depthScale: 1.85,
    aspectRatio: 2.1 / 2.0,
    severThresholdMul: 0.72,
    torsoMode: "blast",
    breaksSpineMinForce: 2.8,
    sprayMultiplier: 2.0,
    bleedMultiplier: 1.35,
  }),
});

export function weaponShapeOf(name: string, explicit?: WeaponShape): WeaponShape {
  if (explicit && WEAPON_SHAPES.includes(explicit)) return explicit;
  const g = (name ?? "").toLowerCase();
  if (/explosion|grenade|tnt|rocket|rpg|c4|blast(?!er)|mortar/.test(g)) return "blast";
  if (/axe|hatchet|cleaver|halberd/.test(g)) return "cleave";
  if (/sword|katana|sabre|blade|knife|dagger|machete/.test(g)) return "slash";
  if (/hammer|mace|club|maul|(?:^|[^a-z])bat(?:$|[^a-z])|fist|slam|blunt/.test(g)) return "crush";
  return "bullet";
}

/* ═══════════════════════════ 3. CORPSE LIFECYCLE SIMULATOR ═══════════════════════════ */

export type DecayStage = "fresh" | "rotting" | "skeletal" | "dust";

export type CorpseLootItem = {
  id: string;
  label: string;
  count: number;
  requiresTool?: "blade" | "shovel" | "any";
};

export type BloodTrailPoint = {
  x: number;
  y: number;
  z: number;
  radius: number;
  age: number;
  color: string;
};

export type ScavengerMob = {
  id: string;
  kind: string;
  pos: Vec3Tuple;
  hp: number;
  maxHp: number;
  speed?: number;
  biting?: boolean;
  targetCorpseId?: string | null;
};

export type ScavengeEvent = {
  scavengerId: string;
  corpseId: string;
  action: "approach" | "bite";
  healed: number;
};

export type BleedState = {
  active: boolean;
  arterial: boolean;
  rate: number;
  hp: number;
  maxHp: number;
  clotted: boolean;
  clotCount: number;
  dead: boolean;
};

export type CorpseRecord = {
  id: string;
  kind: string;
  massKg: number;
  four: boolean;
  pos: Vec3Tuple;
  vel: Vec3Tuple;
  torsoMask: bigint;
  bleeding: boolean;
  bloodColor: string | null;
  stage: DecayStage;
  ageSeconds: number;
  flyIntensity: number;
  rotTint: number;
  charred: 0 | 1 | 2 | 3;
  burnTimer: number;
  onFire: boolean;
  inWater: boolean;
  buoyancy: number;
  floating: boolean;
  draggedBy: string | null;
  dragSpeedMultiplier: number;
  loot: CorpseLootItem[];
  gutted: boolean;
  removed: boolean;
};

export type CorpseInit = {
  id: string;
  kind: string;
  pos?: readonly [number, number, number];
  massKg?: number;
  four?: boolean;
  torsoMask?: bigint;
  bleeding?: boolean;
  bloodColor?: string | null;
  loot?: readonly CorpseLootItem[];
};

export type FireWaterEnv = {
  inFire?: boolean;
  waterSurfaceY?: number | null;
  waterCurrent?: readonly [number, number, number];
  groundY?: number;
};

/** Default physical mass (kg) by creature kind. */
export function massForMob(kind: string): number {
  const n = kind.toLowerCase();
  if (/mammoth|elephant/.test(n)) return 4500;
  if (/golem|mech|robot|statue/.test(n)) return 1400;
  if (/cow|bull|horse|mooshroom|bear/.test(n)) return 450;
  if (/pig|sheep|goat|hog|deer/.test(n)) return 120;
  if (/wolf|fox|dog|hyena|spider/.test(n)) return 35;
  if (/chicken|rabbit|cat|bird/.test(n)) return 6;
  return 80; // villager, player, zombie, skeleton, humanoid
}

export function isHeavyOrMetalKind(kind: string, massKg: number): boolean {
  return massKg >= 300 || /golem|iron|stone|metal|mech|robot|anvil|statue|skeleton|bone/i.test(kind);
}

export function isScavengerKind(kind: string): boolean {
  return /zombie|drowned|husk|wolf|fox|hyena|ghoul|hound/i.test(kind);
}

/**
 * Speed multiplier while dragging a corpse based on weight:
 *  - 80 kg humanoid  -> 0.85 (-15%)
 *  - 450 kg cow      -> 0.65 (-35%)
 *  - 1400 kg golem   -> 0.45 (-55%)
 */
export function dragSpeedMultiplierForMass(massKg: number): number {
  const m = Math.max(1, Number.isFinite(massKg) ? massKg : 80);
  const stops: readonly [number, number][] = [
    [20, 0.95],
    [80, 0.85],
    [450, 0.65],
    [1400, 0.45],
    [4000, 0.28],
  ];
  if (m <= stops[0]![0]) return stops[0]![1];
  for (let i = 1; i < stops.length; i++) {
    const [m0, s0] = stops[i - 1]!;
    const [m1, s1] = stops[i]!;
    if (m <= m1) {
      const t = (m - m0) / (m1 - m0);
      return Math.round((s0 + (s1 - s0) * t) * 10000) / 10000;
    }
  }
  return 0.25;
}

export function createCorpse(init: CorpseInit): CorpseRecord {
  const kind = init.kind ?? "";
  const massKg = init.massKg && Number.isFinite(init.massKg) && init.massKg > 0 ? init.massKg : massForMob(kind);
  const n = kind.toLowerCase();
  const four = init.four ?? /cow|bull|pig|sheep|wolf|fox|horse|bear|mammoth|spider|goat|cat|dog|croc/.test(n);
  const dryOrHard = /skeleton|bone|golem|stone|zombie|husk|drowned|mummy|anvil|crate/.test(n);
  const defaultBlood = dryOrHard ? null : /creeper/.test(n) ? "#4f9a3d" : /ender/.test(n) ? "#7a2fb0" : "#a3161b";
  const bloodColor = init.bloodColor !== undefined ? init.bloodColor : defaultBlood;
  const bleeding = init.bleeding ?? bloodColor !== null;
  const p = init.pos ?? [0, 0, 0];
  return {
    id: init.id,
    kind,
    massKg,
    four,
    pos: [finite(p[0], 0), finite(p[1], 0), finite(p[2], 0)],
    vel: [0, 0, 0],
    torsoMask: (init.torsoMask ?? TORSO_FULL) & TORSO_EMPTY,
    bleeding,
    bloodColor,
    stage: "fresh",
    ageSeconds: 0,
    flyIntensity: 0,
    rotTint: 0,
    charred: 0,
    burnTimer: 0,
    onFire: false,
    inWater: false,
    buoyancy: 0,
    floating: false,
    draggedBy: null,
    dragSpeedMultiplier: 1,
    loot: (init.loot ?? []).map((item) => ({ ...item })),
    gutted: false,
    removed: false,
  };
}

export function startDrag(corpse: CorpseRecord, draggerId: string): { ok: boolean; speedMultiplier: number; massKg: number } {
  if (!draggerId || (corpse.draggedBy && corpse.draggedBy !== draggerId) || corpse.removed || corpse.stage === "dust") {
    return { ok: false, speedMultiplier: 1, massKg: corpse.massKg };
  }
  corpse.draggedBy = draggerId;
  corpse.dragSpeedMultiplier = dragSpeedMultiplierForMass(corpse.massKg);
  return { ok: true, speedMultiplier: corpse.dragSpeedMultiplier, massKg: corpse.massKg };
}

export function releaseDrag(corpse: CorpseRecord): boolean {
  const was = corpse.draggedBy !== null;
  if (was) corpse.vel = [0, 0, 0];
  corpse.draggedBy = null;
  corpse.dragSpeedMultiplier = 1;
  return was;
}

const MAX_BLOOD_TRAIL = 200;

export function stepDrag(
  corpse: CorpseRecord,
  draggerPos: readonly [number, number, number],
  dt: number,
  bloodTrail?: BloodTrailPoint[],
  canMove?: (x: number, z: number) => boolean,
): { moved: number; speedMultiplier: number; trailAdded: number } {
  if (!validPoint(draggerPos) || !corpse.draggedBy || corpse.removed || !Number.isFinite(dt) || dt <= 0) {
    return { moved: 0, speedMultiplier: 1, trailAdded: 0 };
  }
  const mul = (corpse.dragSpeedMultiplier = dragSpeedMultiplierForMass(corpse.massKg));
  const dx = draggerPos[0] - corpse.pos[0];
  const dz = draggerPos[2] - corpse.pos[2];
  const dist = Math.hypot(dx, dz);
  const leash = 0.85;
  if (dist <= leash) return { moved: 0, speedMultiplier: mul, trailAdded: 0 };
  const pullMax = Math.max(0.5, 6.5 * mul) * dt;
  const move = Math.min(dist - leash, pullMax);
  const ux = dx / dist;
  const uz = dz / dist;
  const prevX = corpse.pos[0];
  const prevZ = corpse.pos[2];
  if (canMove && !canMove(prevX + ux * move, prevZ + uz * move)) {
    releaseDrag(corpse);
    return { moved: 0, speedMultiplier: 1, trailAdded: 0 };
  }
  corpse.pos[0] += ux * move;
  corpse.pos[2] += uz * move;
  corpse.pos[1] = draggerPos[1];
  corpse.vel = [ux * (move / dt), 0, uz * (move / dt)];

  let trailAdded = 0;
  if (
    bloodTrail &&
    move > 0.04 &&
    corpse.bleeding &&
    corpse.bloodColor &&
    corpse.stage !== "skeletal" &&
    corpse.stage !== "dust" &&
    corpse.charred < 3
  ) {
    const steps = Math.max(1, Math.min(4, Math.ceil(move / 0.35)));
    for (let i = 0; i < steps; i++) {
      const f = (i + 1) / steps;
      bloodTrail.push({
        x: prevX + (corpse.pos[0] - prevX) * f,
        y: corpse.pos[1],
        z: prevZ + (corpse.pos[2] - prevZ) * f,
        radius: 0.16 + Math.min(0.14, move * 0.12),
        age: 0,
        color: corpse.bloodColor,
      });
      trailAdded++;
    }
    while (bloodTrail.length > MAX_BLOOD_TRAIL) bloodTrail.shift();
  }
  return { moved: move, speedMultiplier: mul, trailAdded };
}

export function flingCorpse(
  corpse: CorpseRecord,
  dir: readonly [number, number, number],
  power: number,
): Vec3Tuple {
  if (corpse.removed || !validPoint(dir) || !Number.isFinite(power) || power <= 0 || !Math.hypot(...dir)) return [...corpse.vel];
  releaseDrag(corpse);
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const ux = dir[0] / len, uy = dir[1] / len, uz = dir[2] / len;
  const massFactor = Math.sqrt(Math.max(10, corpse.massKg) / 80);
  const speed = (Math.max(0.5, Number.isFinite(power) ? power : 2) * 4.5) / massFactor;
  const lift = Math.max(1.0, uy * speed + 1.8 / massFactor);
  corpse.vel = [ux * speed, lift, uz * speed];
  return [...corpse.vel];
}

/**
 * 4-Stage Corpse Decay: `"fresh" -> "rotting" -> "skeletal" -> "dust"`.
 * Freeze when `decayMinutes <= 0`. Triggers `skeletonizeTorso` at `"skeletal"`.
 */
export function stepDecay(corpse: CorpseRecord, dt: number, decayMinutes: number): DecayStage {
  if (corpse.removed || corpse.stage === "dust") {
    corpse.stage = "dust";
    corpse.flyIntensity = 0;
    corpse.removed = true;
    return "dust";
  }
  if (!Number.isFinite(decayMinutes) || decayMinutes <= 0 || !Number.isFinite(dt) || dt <= 0) {
    return corpse.stage;
  }
  corpse.ageSeconds += dt;
  const totalSec = decayMinutes * 60;
  // Moving the duration slider must not grow a skeleton's flesh back.
  const frac = Math.max(corpse.ageSeconds / totalSec, corpse.stage === "skeletal" ? .68 : corpse.stage === "rotting" ? .30 : 0);
  if (frac >= 1) {
    corpse.stage = "dust";
    corpse.torsoMask = TORSO_EMPTY;
    corpse.flyIntensity = 0;
    corpse.rotTint = 1;
    corpse.bleeding = false;
    corpse.removed = true;
    releaseDrag(corpse);
  } else if (frac >= 0.68) {
    corpse.stage = "skeletal";
    corpse.torsoMask = skeletonizeTorso(corpse.torsoMask, corpse.four);
    corpse.flyIntensity = 0.15;
    corpse.rotTint = 1;
    corpse.bleeding = false;
  } else if (frac >= 0.30) {
    const t = Math.min(1, (frac - 0.30) / 0.38);
    corpse.stage = "rotting";
    corpse.flyIntensity = 0.25 + 0.75 * t;
    corpse.rotTint = 0.2 + 0.65 * t;
  } else {
    corpse.stage = "fresh";
    corpse.flyIntensity = 0;
    corpse.rotTint = (frac / 0.30) * 0.2;
  }
  return corpse.stage;
}

/**
 * Fire charring (`charred: 0 -> 3 -> ash/dust`) and Water buoyancy/current drift.
 * Water immediately extinguishes fire; light fleshy/bloated corpses float & drift while heavy/metal/skeletal bodies sink.
 */
export function stepFireAndWater(corpse: CorpseRecord, dt: number, env: FireWaterEnv = {}): void {
  if (corpse.removed || !Number.isFinite(dt) || dt <= 0) return;
  const groundY = finite(env.groundY, 0);
  const waterY = Number.isFinite(env.waterSurfaceY) ? env.waterSurfaceY! : null;
  const submerged = waterY !== null && corpse.pos[1] <= waterY + 0.05;
  corpse.inWater = submerged;

  if (submerged) {
    // Water extinguishes fire immediately
    corpse.onFire = false;
    const sinks = isHeavyOrMetalKind(corpse.kind, corpse.massKg) || corpse.stage === "skeletal" || corpse.stage === "dust";
    if (sinks) {
      corpse.buoyancy = -Math.min(6, 1.2 + corpse.massKg / 450);
      corpse.floating = false;
      corpse.pos[1] = Math.max(groundY, corpse.pos[1] + corpse.buoyancy * dt);
    } else {
      const bloat = corpse.stage === "rotting" ? 1.8 : 0.9;
      corpse.buoyancy = Math.max(0.4, (300 - corpse.massKg) / 140 + bloat);
      corpse.floating = true;
      const targetY = waterY! - 0.12;
      const diff = targetY - corpse.pos[1];
      corpse.pos[1] += Math.sign(diff) * Math.min(Math.abs(diff), Math.abs(corpse.buoyancy) * dt);
      if (env.waterCurrent && validPoint(env.waterCurrent)) {
        corpse.pos[0] += env.waterCurrent[0] * dt;
        corpse.pos[2] += env.waterCurrent[2] * dt;
      }
    }
    return;
  }

  corpse.buoyancy = 0;
  corpse.floating = false;

  if (env.inFire) corpse.onFire = true;
  if (corpse.onFire) {
    corpse.burnTimer += dt;
    if (corpse.burnTimer >= 14) {
      corpse.charred = 3;
      corpse.stage = "dust";
      corpse.torsoMask = TORSO_EMPTY;
      corpse.onFire = false;
      corpse.bleeding = false;
      corpse.flyIntensity = 0;
      corpse.removed = true;
      releaseDrag(corpse);
    } else if (corpse.burnTimer >= 9) {
      corpse.charred = 3;
      corpse.bleeding = false; // cauterized
    } else if (corpse.burnTimer >= 5) {
      corpse.charred = 2;
    } else if (corpse.burnTimer >= 2) {
      corpse.charred = 1;
    }
  }
}

/**
 * Scavenging AI helper: nearby zombies, wolves, and foxes move toward fresh/rotting corpses,
 * bite to heal themselves, nibble torso flesh, and accelerate decay.
 */
export function stepScavenge(
  scavengers: readonly ScavengerMob[],
  corpses: readonly CorpseRecord[],
  dt: number,
  opts?: { aggroRadius?: number; biteRange?: number; healPerBite?: number; decayBoostSec?: number },
): ScavengeEvent[] {
  if (!Number.isFinite(dt) || dt <= 0) return [];
  const aggro = Math.max(0, finite(opts?.aggroRadius, 14));
  const biteRange = Math.max(0, finite(opts?.biteRange, 1.35));
  const healRate = Math.max(0, finite(opts?.healPerBite, 2));
  const decayBoost = Math.max(0, finite(opts?.decayBoostSec, 12));
  const events: ScavengeEvent[] = [];

  for (const mob of scavengers) {
    if (!mob) continue;
    if (!isScavengerKind(mob.kind) || !validPoint(mob.pos) || !Number.isFinite(mob.hp) ||
        !Number.isFinite(mob.maxHp) || mob.hp <= 0 || mob.maxHp <= 0) {
      mob.biting = false;
      mob.targetCorpseId = null;
      continue;
    }
    let nearest: CorpseRecord | null = null;
    let bestDist = aggro;
    for (const c of corpses) {
      if (!c || c.removed || (c.stage !== "fresh" && c.stage !== "rotting") || c.charred >= 3) continue;
      if (!validPoint(c.pos) || Math.abs(c.pos[1] - mob.pos[1]) > biteRange) continue;
      const d = Math.hypot(c.pos[0] - mob.pos[0], c.pos[1] - mob.pos[1], c.pos[2] - mob.pos[2]);
      if (d <= bestDist) {
        bestDist = d;
        nearest = c;
      }
    }
    if (!nearest) {
      mob.biting = false;
      mob.targetCorpseId = null;
      continue;
    }
    mob.targetCorpseId = nearest.id;
    if (bestDist > biteRange) {
      const step = Math.min(bestDist - biteRange * 0.85, Math.max(0, finite(mob.speed, 3.2)) * dt);
      const dx = nearest.pos[0] - mob.pos[0];
      const dz = nearest.pos[2] - mob.pos[2];
      const len = Math.hypot(dx, dz) || 1;
      mob.pos[0] += (dx / len) * step;
      mob.pos[2] += (dz / len) * step;
      mob.biting = false;
      events.push({ scavengerId: mob.id, corpseId: nearest.id, action: "approach", healed: 0 });
    } else {
      const before = mob.hp;
      mob.hp = Math.max(before, Math.min(mob.maxHp, mob.hp + healRate * dt));
      mob.biting = true;
      nearest.ageSeconds += decayBoost * dt;
      // Nibble soft belly flesh without breaking the spine
      nearest.torsoMask = carveTorso(nearest.torsoMask, [0.5, 0.35, 0.1], [0, 0, 1], 0.8, nearest.four);
      events.push({ scavengerId: mob.id, corpseId: nearest.id, action: "bite", healed: mob.hp - before });
    }
  }
  return events;
}

/**
 * Optional Gut-to-Loot: corpse retains loot inside until opened with a blade or scooped with a shovel.
 */
export function gutCorpse(
  corpse: CorpseRecord,
  tool: "hand" | "blade" | "shovel",
): { ok: boolean; items: CorpseLootItem[]; reason?: string } {
  if (corpse.removed || corpse.stage === "dust") {
    return { ok: false, items: [], reason: "corpse_gone" };
  }
  if (corpse.gutted) {
    return { ok: false, items: [], reason: "already_gutted" };
  }
  if (tool !== "blade" && tool !== "shovel") {
    return { ok: false, items: [], reason: "requires_blade_or_shovel" };
  }
  const matches = (item: CorpseLootItem) => !item.requiresTool || item.requiresTool === "any" || item.requiresTool === tool;
  const items = corpse.loot.filter(matches);
  if (!items.length && corpse.loot.length) return { ok: false, items, reason: "wrong_tool" };
  corpse.loot = corpse.loot.filter(item => !matches(item));
  corpse.gutted = !corpse.loot.length;
  if (tool === "blade") {
    corpse.torsoMask = cleaveTorso(corpse.torsoMask, [0.5, 0.4, 0.25], [1, 0, 0], 0.16, 0.55, false, corpse.four);
  } else {
    corpse.torsoMask = carveTorso(corpse.torsoMask, [0.5, 0.35, 0.1], [0, 0, 1], 1.1, corpse.four);
  }
  return { ok: true, items };
}

/* ─────────────────────────── Arterial Bleed-Out & Emergency Paper Clotting ─────────────────────────── */

export function createBleedState(maxHp = 20, arterial = true, rate = 1.6): BleedState {
  const safeMax = Math.max(1, finite(maxHp, 20));
  return {
    active: true,
    arterial,
    rate: Math.max(0, finite(rate, 1.6)),
    hp: safeMax,
    maxHp: safeMax,
    clotted: false,
    clotCount: 0,
    dead: false,
  };
}

export function stepBleedOut(state: BleedState, dt: number): { drained: number; hp: number; dead: boolean; rate: number } {
  if (!state.active || state.dead || !Number.isFinite(dt) || dt <= 0) {
    return { drained: 0, hp: state.hp, dead: state.dead, rate: state.rate };
  }
  const mult = state.arterial ? 1.5 : 1.0;
  const drain = state.rate * mult * dt;
  const before = state.hp;
  state.hp = Math.max(0, state.hp - drain);
  if (state.hp <= 0) {
    state.hp = 0;
    state.dead = true;
    state.active = false;
  }
  return { drained: before - state.hp, hp: state.hp, dead: state.dead, rate: state.rate };
}

/**
 * Emergency Paper Clotting: cuts bleed rate by 75% (`× 0.25`) and immediately halts arterial drain.
 */
export function clotWithPaper(state: BleedState): { ok: boolean; prevRate: number; nextRate: number; arterialHalted: boolean } {
  if (!state.active || state.dead) {
    return { ok: false, prevRate: state.rate, nextRate: state.rate, arterialHalted: false };
  }
  const prevRate = state.rate;
  const arterialHalted = state.arterial;
  state.rate = Math.round(prevRate * 0.25 * 10000) / 10000;
  state.arterial = false;
  state.clotted = true;
  state.clotCount++;
  if (state.rate < 0.05) state.active = false;
  return { ok: true, prevRate, nextRate: state.rate, arterialHalted };
}

/* ─────────────────────────── Stateful CorpseSim Container ─────────────────────────── */

export type CorpseStepOptions = {
  decayMinutes?: number;
  enableDecay?: boolean;
  enableFireWater?: boolean;
  enableScavenge?: boolean;
  scavengers?: readonly ScavengerMob[];
  fireAt?: (corpse: CorpseRecord) => boolean;
  waterAt?: (x: number, z: number) => number | null;
  currentAt?: (x: number, z: number) => Vec3Tuple;
  groundAt?: (x: number, z: number) => number;
};

export class CorpseSim {
  readonly corpses = new Map<string, CorpseRecord>();
  readonly bloodTrail: BloodTrailPoint[] = [];

  spawn(init: CorpseInit): CorpseRecord {
    const rec = createCorpse(init);
    const old = this.corpses.get(rec.id);
    if (old) { releaseDrag(old); old.removed = true; }
    this.corpses.set(rec.id, rec);
    return rec;
  }

  get(id: string): CorpseRecord | undefined {
    return this.corpses.get(id);
  }

  startDrag(id: string, draggerId: string) {
    const c = this.corpses.get(id);
    if ([...this.corpses.values()].some(other => other !== c && other.draggedBy === draggerId))
      return { ok: false, speedMultiplier: 1, massKg: c?.massKg ?? 0 };
    return c ? startDrag(c, draggerId) : { ok: false, speedMultiplier: 1, massKg: 0 };
  }

  stepDrag(id: string, draggerPos: readonly [number, number, number], dt: number, draggerId?: string,
    canMove?: (x: number, z: number) => boolean) {
    const c = this.corpses.get(id);
    if (c?.draggedBy !== (draggerId ?? null)) return { moved: 0, speedMultiplier: 1, trailAdded: 0 };
    return c ? stepDrag(c, draggerPos, dt, this.bloodTrail, canMove) : { moved: 0, speedMultiplier: 1, trailAdded: 0 };
  }

  flingCorpse(id: string, dir: readonly [number, number, number], power: number, draggerId?: string): Vec3Tuple | null {
    const c = this.corpses.get(id);
    if (c?.draggedBy !== (draggerId ?? null)) return null;
    return c ? flingCorpse(c, dir, power) : null;
  }

  releaseDrag(id: string, draggerId?: string): boolean {
    const c = this.corpses.get(id);
    if (c?.draggedBy !== (draggerId ?? null)) return false;
    return c ? releaseDrag(c) : false;
  }

  ignite(id: string): boolean {
    const c = this.corpses.get(id);
    if (!c || c.removed || c.inWater) return false;
    c.onFire = true;
    return true;
  }

  gutCorpse(id: string, tool: "hand" | "blade" | "shovel") {
    const c = this.corpses.get(id);
    return c ? gutCorpse(c, tool) : { ok: false, items: [], reason: "not_found" };
  }

  step(dt: number, opts: CorpseStepOptions = {}): { scavengeEvents: ScavengeEvent[]; activeCorpses: number } {
    if (!Number.isFinite(dt) || dt <= 0) {
      return { scavengeEvents: [], activeCorpses: [...this.corpses.values()].filter((c) => !c.removed).length };
    }
    const enableDecay = opts.enableDecay ?? true;
    const enableFireWater = opts.enableFireWater ?? true;
    const enableScavenge = opts.enableScavenge ?? true;
    const decayMinutes = opts.decayMinutes ?? 5;

    for (const pt of this.bloodTrail) pt.age += dt;
    while (this.bloodTrail.length > 0 && this.bloodTrail[0]!.age > 120) this.bloodTrail.shift();

    for (const corpse of this.corpses.values()) {
      if (corpse.removed) continue;
      const groundY = finite(opts.groundAt?.(corpse.pos[0], corpse.pos[2]), 0);

      // Integrate ballistic flight when flung and not held
      if (!corpse.draggedBy && (corpse.vel[0] !== 0 || corpse.vel[1] !== 0 || corpse.vel[2] !== 0)) {
        corpse.vel[1] -= 14 * dt;
        corpse.pos[0] += corpse.vel[0] * dt;
        corpse.pos[1] += corpse.vel[1] * dt;
        corpse.pos[2] += corpse.vel[2] * dt;
        if (corpse.pos[1] <= groundY) {
          corpse.pos[1] = groundY;
          corpse.vel[0] *= 0.45;
          corpse.vel[2] *= 0.45;
          corpse.vel[1] = Math.abs(corpse.vel[1]) > 1.8 ? -corpse.vel[1] * 0.25 : 0;
          if (Math.hypot(corpse.vel[0], corpse.vel[2]) < 0.08 && corpse.vel[1] === 0) {
            corpse.vel = [0, 0, 0];
          }
        }
      }

      if (enableFireWater) {
        stepFireAndWater(corpse, dt, {
          inFire: opts.fireAt?.(corpse) ?? false,
          waterSurfaceY: opts.waterAt ? opts.waterAt(corpse.pos[0], corpse.pos[2]) : null,
          waterCurrent: opts.currentAt ? opts.currentAt(corpse.pos[0], corpse.pos[2]) : undefined,
          groundY,
        });
      }

      if (enableDecay && !corpse.removed) {
        stepDecay(corpse, dt, decayMinutes);
      }
    }

    for (const [id, corpse] of this.corpses) {
      if (corpse.removed) { releaseDrag(corpse); this.corpses.delete(id); }
    }
    if (!enableScavenge) for (const mob of opts.scavengers ?? []) {
      if (!mob) continue;
      mob.biting = false;
      mob.targetCorpseId = null;
    }
    const scavengeEvents =
      enableScavenge && opts.scavengers?.length
        ? stepScavenge(opts.scavengers, [...this.corpses.values()], dt,
            enableDecay && decayMinutes > 0 ? undefined : { decayBoostSec: 0 })
        : [];

    const activeCorpses = [...this.corpses.values()].filter((c) => !c.removed).length;
    return { scavengeEvents, activeCorpses };
  }

  clear(): void {
    for (const corpse of this.corpses.values()) { releaseDrag(corpse); corpse.removed = true; }
    this.corpses.clear();
    this.bloodTrail.length = 0;
  }
}
