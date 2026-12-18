/**
 * ⚙ PHYSICS: the shared contract (J, 3 Dec: "I need a full physics engine"). Types and the settings table only: no
 * imports, so Node, 🦴 RIGBENCH and 🎛 LIVETUNE can read it without loading the engine. They import this file and
 * never edit it; the engine behind it is `engine.ts` (`createPhysics()`, Rapier underneath: why is in
 * `handovers/open/physics.md`).
 *
 * Units: 1 = one block, seconds, y is up (the same as `playtest/physics.ts` and `sensesContact.ts`).
 * A weight is "times water": density 1 hangs in water, 0.5 floats half out, 3 sinks.
 */

export type Vec3 = [number, number, number];
/** A rotation, [x, y, z, w]. */
export type Quat = [number, number, number, number];

export type BodyId = number;
export type JointId = number;

/** dynamic: pushed about by everything. fixed: never moves. kinematic: moved only by `moveKinematic`, pushes others. */
export type BodyKind = "dynamic" | "fixed" | "kinematic";

/** One solid part of a body, in the body's own space. A capsule runs a to b (the same as 🥊 CONTACT's `Cap`). */
export type Shape =
  | { kind: "ball"; radius: number; at?: Vec3 }
  | { kind: "capsule"; a: Vec3; b: Vec3; radius: number }
  | { kind: "box"; half: Vec3; at?: Vec3; rot?: Quat };

export type ColliderSpec = {
  shape: Shape;
  /** Times water (default 1). */
  density?: number;
  /** Left out: follows the live `friction` / `bounciness` settings. */
  friction?: number;
  bounce?: number;
  /** Feels touches but blocks nothing. */
  sensor?: boolean;
  /** Free words for whoever reads a hit ("head", "claw", …). */
  tag?: string;
};

export type BodySpec = {
  kind: BodyKind;
  at: Vec3;
  rot?: Quat;
  vel?: Vec3;
  colliders: ColliderSpec[];
  /** Whose it is (a creature's id). Bodies of one owner never collide with each other. */
  owner?: string;
  name?: string;
  /** Slowing with no cause, per second (0 = none). */
  linearDamping?: number;
  angularDamping?: number;
  /** 0 = gravity does not pull it. */
  gravityScale?: number;
  /** Fast and small: never tunnels through a wall. */
  bullet?: boolean;
  /** Its touches are reported through `on`. */
  events?: boolean;
};

export type BodyState = { at: Vec3; rot: Quat; vel: Vec3; spin: Vec3; asleep: boolean; mass: number };

/**
 * Two bodies held together at `at` (world, where they are when the joint is made).
 * ball: turns any way, up to `swing` radians off its rest line and `twist` round it.
 * hinge: turns round `axis` (world, at making) only, between `min` and `max` radians from rest.
 * fixed: welded.
 */
export type JointSpec =
  | { kind: "ball"; a: BodyId; b: BodyId; at: Vec3; swing?: number; twist?: number; stiffness?: number }
  | { kind: "hinge"; a: BodyId; b: BodyId; at: Vec3; axis: Vec3; min?: number; max?: number; stiffness?: number }
  | { kind: "fixed"; a: BodyId; b: BodyId; at: Vec3 };

/** How far a joint is bent now (radians from rest) and how far it may go. `over` > 0: past its limit by that much. */
export type JointState = { kind: JointSpec["kind"]; swing: number; twist: number; angle: number; over: number };

/** One bone of a skeleton at rest: a to b in the creature's own space (feet at 0, facing its heading 0). */
export type BoneSpec = {
  /** Compensate for overlapping volumes on imported ragdoll rigs. Root only. */
  balanceMass?: boolean;
  name: string;
  /** Index of its parent bone in the list (-1: the root). A parent comes before its children. */
  parent: number;
  a: Vec3;
  b: Vec3;
  radius: number;
  /** How it hangs off its parent when ragdolled (default ball, swing 0.9, twist 0.6). */
  joint?: "ball" | "hinge" | "fixed";
  swing?: number;
  twist?: number;
  /** Hinge only: the axis in the creature's space, and its range. */
  axis?: Vec3;
  min?: number;
  max?: number;
  tag?: string;
  /**
   * 🦴 RIGBENCH resizes a part (J, 3 Dec: "I should be able to resize any part of a model ... ITS HITBOX SHOULD MATCH
   * IN THE RIGGING SYSTEM"): one number for the whole part, or [along the bone, across it]. The same numbers the
   * bone's own scale has on the model. Its joint (a) stays; everything hanging off it moves with its tip and grows
   * with it, as children of a scaled bone do.
   */
  scale?: number | [number, number];
};

/**
 * The bones as they are once every part's `scale` is applied: what the engine builds its hitboxes from, and what a
 * drawn hitbox should show. A bone's scale also reaches its children (a scaled bone scales what hangs off it).
 */
export function sizedBones(bones: BoneSpec[]): BoneSpec[] {
  if (!bones.some((b) => b.scale !== undefined)) return bones;
  const out: BoneSpec[] = [], grow: [number, number][] = [];
  bones.forEach((b, i) => {
    const p = b.parent >= 0 && b.parent < i ? b.parent : -1, own: [number, number] = typeof b.scale === "number" ? [b.scale, b.scale] : b.scale ?? [1, 1];
    const pg = p >= 0 ? grow[p]! : [1, 1] as [number, number], g: [number, number] = [pg[0] * own[0], pg[1] * own[1]];
    grow.push(g);
    /* Where its joint is now: carried by its parent (offsets from the parent's joint grow with the parent). */
    let a = b.a;
    if (p >= 0) { const pa = bones[p]!.a, na = out[p]!.a; a = [na[0] + (b.a[0] - pa[0]) * pg[0], na[1] + (b.a[1] - pa[1]) * pg[0], na[2] + (b.a[2] - pa[2]) * pg[0]]; }
    out.push({ ...b, a, b: [a[0] + (b.b[0] - b.a[0]) * g[0], a[1] + (b.b[1] - b.a[1]) * g[0], a[2] + (b.b[2] - b.a[2]) * g[0]], radius: b.radius * g[1], scale: undefined });
  });
  return out;
}

export type CreatureSpec = {
  id: string;
  /** Its feet. */
  at: Vec3;
  /** Radians round y. */
  heading?: number;
  bones: BoneSpec[];
  /** Times water (default 0.95: it floats low, as animals do). */
  density?: number;
};

/** Where one bone is now: its two ends (world) and the turn that takes its rest pose (heading 0) to now. */
export type BonePose = { name: string; a: Vec3; b: Vec3; rot: Quat; body: BodyId };

/**
 * One creature in the engine. Alive it is ONE body shaped by all its bones' capsules, upright, walked with `move`;
 * nothing passes through it. Ragdolled it is one body per bone, jointed, limp.
 */
export interface Creature {
  readonly id: string;
  readonly ragdolled: boolean;
  /** Put it somewhere (no sweep: a teleport). */
  place(at: Vec3, heading?: number): void;
  /**
   * Alive: the speed it wants (blocks a second). Blocks and other creatures stop it. With `y` given, its height is
   * yours (it stands where you say, gravity off: a brain that already knows the ground); without, gravity has it.
   */
  move(vel: Vec3, heading?: number, y?: number): void;
  at(): Vec3;
  heading(): number;
  vel(): Vec3;
  /** Something solid just under its feet. */
  grounded(): boolean;
  /** Limp (true) or back on its feet where it lies (false). `impulse` throws it as it falls (at `at`, world). */
  ragdoll(on: boolean, hit?: { impulse: Vec3; at?: Vec3 }): void;
  /** Every bone now (ragdolled: from its own body; alive: the rest pose where it stands). */
  bones(): BonePose[];
  /** Its joints' state, in bone order (ragdolled only; the root has none). */
  joints(): JointState[];
  /** New capsules for the same bones (the animation moved them); alive only. */
  reshape(bones: BoneSpec[]): void;
  /** Resize one part by name (see `BoneSpec.scale`); its hitbox follows at once (ragdolled: when it next stands). */
  resize(bone: string, scale: number | [number, number]): void;
  bodies(): BodyId[];
}

/** A box of water: `max[1]` is its surface. */
export type Water = { min: Vec3; max: Vec3 };

export type RayHit = { point: Vec3; normal: Vec3; distance: number; body: BodyId | null; owner?: string; tag?: string };
export type RayOptions = { skipOwners?: string[]; skipBody?: BodyId; /** Also stop at sensors. */ sensors?: boolean };

export type PhysicsEvent =
  | { type: "touch"; started: boolean; a: BodyId | null; b: BodyId | null; ownerA?: string; ownerB?: string; tagA?: string; tagB?: string }
  | { type: "splash"; into: boolean; body: BodyId; owner?: string; at: Vec3; speed: number }
  | { type: "ragdoll"; owner: string; on: boolean };

/* ───────────────────────── The settings J changes live ───────────────────────── */

export type Settings = {
  /** Blocks/s², down. */
  gravity: number;
  /** 1 = real time, 0.25 = slow motion, 0 = frozen. */
  timeScale: number;
  friction: number;
  bounciness: number;
  /** Times water: 1 is water, 0 switches floating off, 2 floats nearly everything. */
  waterDensity: number;
  /** 0 = limp ragdolls, 1 = they hold their pose. */
  jointStiffness: number;
};
export type SettingKey = keyof Settings;

/** One line per setting, in the shape 🎛 LIVETUNE's registry reads (name, plain label, range, default, owner file). */
export type SettingInfo = { key: SettingKey; label: string; hint: string; min: number; max: number; step: number; unit: string; default: number; owner: string };

const OWNER = "src/features/physics/api.ts";
export const SETTINGS: SettingInfo[] = [
  { key: "gravity", label: "Gravity", hint: "How hard things fall. 32 is Minecraft's; 5 is the moon.", min: 0, max: 80, step: 0.5, unit: "blocks/s²", default: 32, owner: OWNER },
  { key: "timeScale", label: "Time", hint: "Slow motion below 1, frozen at 0.", min: 0, max: 2, step: 0.05, unit: "×", default: 1, owner: OWNER },
  { key: "friction", label: "Grip", hint: "0 is ice, 1 is rubber.", min: 0, max: 1.5, step: 0.05, unit: "", default: 0.7, owner: OWNER },
  { key: "bounciness", label: "Bounce", hint: "0 lands dead, 1 bounces back as high as it fell.", min: 0, max: 1, step: 0.05, unit: "", default: 0.05, owner: OWNER },
  { key: "waterDensity", label: "Water lift", hint: "How strongly water holds things up. 1 is water, 0 lets everything sink.", min: 0, max: 3, step: 0.05, unit: "× water", default: 1, owner: OWNER },
  { key: "jointStiffness", label: "Joint stiffness", hint: "0 is a limp ragdoll, 1 holds its pose.", min: 0, max: 1, step: 0.05, unit: "", default: 0.15, owner: OWNER },
];
export const DEFAULT_SETTINGS: Settings = Object.fromEntries(SETTINGS.map((s) => [s.key, s.default])) as Settings;
/** A value brought inside its setting's range (what `set` does). */
export function clampSetting(key: SettingKey, value: number): number {
  const s = SETTINGS.find((x) => x.key === key);
  return s && Number.isFinite(value) ? Math.max(s.min, Math.min(s.max, value)) : s?.default ?? value;
}

/* ───────────────────────── The engine ───────────────────────── */

export type Stats = { bodies: number; colliders: number; joints: number; creatures: number; boxes: number; stepMs: number; steps: number };

export interface Physics {
  /* Settings: `set` clamps to the table above and takes hold on the next step. */
  readonly settings: Readonly<Settings>;
  set(key: SettingKey, value: number): void;

  /* Bodies */
  addBody(spec: BodySpec): BodyId;
  removeBody(id: BodyId): void;
  body(id: BodyId): BodyState | null;
  setBody(id: BodyId, to: Partial<Pick<BodyState, "at" | "rot" | "vel" | "spin">>): void;
  /** A kinematic body's next place; it sweeps there over the next step and pushes what is in the way. */
  moveKinematic(id: BodyId, at: Vec3, rot?: Quat): void;
  /** A shove (mass × speed), at a world point or at its centre. */
  push(id: BodyId, impulse: Vec3, at?: Vec3): void;

  /* Joints */
  addJoint(spec: JointSpec): JointId;
  removeJoint(id: JointId): void;
  joint(id: JointId): JointState | null;

  /* The still world. Each call replaces what the same call set before. */
  /** Flat ground with its top at y (null: none). */
  setGround(y: number | null): void;
  /** Every solid block inside min..max (whole blocks, max not included) becomes a static collider. */
  setBlocks(solid: (x: number, y: number, z: number) => boolean, min: Vec3, max: Vec3): void;
  /** Smooth ground: heights[z * nx + x] at (origin[0] + x·cell, origin[1] + z·cell); nx × nz points (null: none). */
  setHeights(field: { origin: [number, number]; cell: number; nx: number; nz: number; heights: ArrayLike<number> } | null): void;
  setWater(waters: Water[]): void;

  /* Creatures */
  addCreature(spec: CreatureSpec): Creature;
  removeCreature(id: string): void;
  creature(id: string): Creature | null;

  /** Moves time on by dt seconds (× the time setting), in fixed 1/60 s steps. Returns how many steps it took. */
  step(dt: number): number;

  /* Looking */
  raycast(from: Vec3, dir: Vec3, range: number, opts?: RayOptions): RayHit | null;
  /** Nothing solid between the two points (sight). */
  clear(from: Vec3, to: Vec3, opts?: RayOptions): boolean;

  /** Touches, splashes and ragdoll switches, as they happen during `step`. Returns the unsubscribe. */
  on(fn: (e: PhysicsEvent) => void): () => void;
  stats(): Stats;
  dispose(): void;
}
