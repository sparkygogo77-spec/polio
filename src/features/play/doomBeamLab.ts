/**
 * 🎭 DOOM_BEAM_LAB (J, 20 Dec 2026):
 *   Tweak A: "the floating black crackle dots formed quickly then shrank in size in different formations, shrinking as it goes
 *   down the lance or around or absorbed into the gauntlet or dissipating into the beam from the air around it … so the cubes
 *   dont just rotate around the beam".
 *   Tweak B: "double gauntlets … both get the initial twirling cube sorcery parts but just over the gauntlet, but the beams
 *   disconnected from them both and forms from a beam in the air … forward and above … how delayed it follows your crosshair
 *   … a beam that grows bigger with distance slightly … the beginning orb is big enough to see and guide but doesnt cover my
 *   whole screen and looks bigger in 3rd person".
 *   "a wall of real iron blocks and a simulated doom shooting one beam through it, two beams through one behind that one, the
 *   sphere while mobs are passing".
 *
 * Three parts, each testable without a browser (tests/doom-beam-lab.mjs):
 *   - AirBeam: the orb in the air (forward and above your eye), its lagged aim toward the crosshair, its width growing with
 *     distance, its size in first and third person.
 *   - CrackleSwarm: the black crackle cubes. Each one forms fast, then shrinks while it falls in: down the lance, into a
 *     gauntlet, or from the air into the beam. Four formations (ring, helix, spiral, scatter) take turns.
 *   - ironWallCells / DoomBeamLab: two real iron walls of the sandbox's own blocks, and the sandbox driver that draws the orb,
 *     the beam and the crackle and breaks what the air-beam touches.
 * Plain imports only (three, types and rend.ts, which has the same), so Node runs it with its types stripped.
 */
import * as THREE from "three";
import type { World } from "../world/world.ts";
import { BeamCut, isEarth } from "../skins/doom/rend.ts";

type V3 = [number, number, number];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), AHEAD = new THREE.Vector3(0, 0, 1);
/* Scratch, so firing makes no new maths objects per frame, mote, chip or creature. Each is filled and read by the one
   function named here and never kept; a function's own set is apart from those of what it calls. */
const restF = new THREE.Vector3(), restRight = new THREE.Vector3(), restUp = new THREE.Vector3(); // AirBeam.rest
const stepWant = new THREE.Vector3(), stepLook = new THREE.Vector3(); // AirBeam.step
const sampleE1 = new THREE.Vector3(), sampleE2 = new THREE.Vector3(); // CrackleSwarm.sample
const frameLook = new THREE.Vector3(); // DoomBeamLab.frame
const burnBox = new THREE.Box3(), burnMid = new THREE.Vector3(), burnNear = new THREE.Vector3(), burnSize = new THREE.Vector3(), burnKick = new THREE.Vector3(); // burn, and the chips of carve
const drawM = new THREE.Matrix4(), drawQ = new THREE.Quaternion(), drawE = new THREE.Euler(), drawS = new THREE.Vector3(), drawP = new THREE.Vector3(); // draw

/* ───────────────────────── the air-beam ───────────────────────── */

export type AirSettings = {
  /** seconds the aim takes to catch most of the way up to the crosshair (0: locked on) */
  aimDelay: number;
  /** degrees the orb sits above your line of sight: the angle it shoots down toward the crosshair from */
  angle: number;
  /** blocks in front of your eye */
  forward: number;
  /** blocks to the right (negative: left) */
  side: number;
  /** the orb's radius in first person, and in third */
  orb1P: number;
  orb3P: number;
  /** how bright the orb and beam are in first person (0..1) */
  visibility: number;
  /** the beam's radius where it leaves the orb */
  width: number;
  /** how much wider per block it travels (0.06: 6% wider each block) */
  widen: number;
  /** how far it reaches */
  reach: number;
};
export const AIR_DEFAULTS: AirSettings = { aimDelay: 0.16, angle: 14, forward: 2.6, side: 0, orb1P: 0.16, orb3P: 0.42, visibility: 0.85, width: 0.13, widen: 0.06, reach: 90 };
/** [min, max, step, label] for each dial. */
export const AIR_RANGES: Record<keyof AirSettings, [number, number, number, string]> = {
  aimDelay: [0, 0.8, 0.02, "Aim delay (s)"], angle: [0, 35, 1, "Shoot angle (°)"], forward: [1.2, 6, 0.1, "Orb forward"], side: [-2, 2, 0.1, "Orb side"],
  orb1P: [0.06, 0.4, 0.01, "Orb size 1P"], orb3P: [0.15, 1.2, 0.01, "Orb size 3P"], visibility: [0.2, 1, 0.05, "1P visibility"],
  width: [0.05, 0.4, 0.01, "Beam width"], widen: [0, 0.15, 0.005, "Widen per block"], reach: [20, 140, 5, "Reach"],
};
export function clampAir(s: Partial<AirSettings>): AirSettings {
  const out = { ...AIR_DEFAULTS };
  for (const k of Object.keys(AIR_RANGES) as (keyof AirSettings)[]) { const v = s[k]; if (typeof v === "number" && Number.isFinite(v)) out[k] = clamp(v, AIR_RANGES[k][0], AIR_RANGES[k][1]); }
  return out;
}

/** The orb and where it points. Pure maths: hand it the eye, the look and how far the crosshair lands. */
export class AirBeam {
  settings: AirSettings;
  readonly orb = new THREE.Vector3();
  /** where the beam points now (unit), lagging behind `target` */
  readonly aim = new THREE.Vector3(0, 0, -1);
  /** where the crosshair is from the orb (unit) */
  readonly target = new THREE.Vector3(0, 0, -1);
  readonly cross = new THREE.Vector3();
  third = false;
  /** 0..1: the orb forming (grows in), and fading when you let go */
  k = 0;
  firing = false;
  private placed = false;
  constructor(settings: Partial<AirSettings> = {}) { this.settings = clampAir(settings); }
  set(s: Partial<AirSettings>) { this.settings = clampAir({ ...this.settings, ...s }); }

  /** Where the orb wants to be for this eye and look: forward, raised by the shoot angle, and to the side. */
  rest(eye: THREE.Vector3, look: THREE.Vector3, out = new THREE.Vector3()) {
    const s = this.settings, f = restF.copy(look).normalize();
    const right = restRight.crossVectors(f, UP); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); right.normalize();
    const up = restUp.crossVectors(right, f).normalize();
    return out.copy(eye).addScaledVector(f, s.forward).addScaledVector(up, s.forward * Math.tan(THREE.MathUtils.degToRad(s.angle))).addScaledVector(right, s.side);
  }

  /** One step. `crossDist`: how far along the look the crosshair lands (the first thing it meets, or the reach). */
  step(dt: number, eye: THREE.Vector3, look: THREE.Vector3, crossDist: number, third = false) {
    this.third = third;
    const want = this.rest(eye, look, stepWant);
    if (!this.placed) { this.orb.copy(want); this.placed = true; } else this.orb.lerp(want, damp(22, dt));
    this.cross.copy(eye).addScaledVector(stepLook.copy(look).normalize(), Math.max(2, crossDist));
    this.target.copy(this.cross).sub(this.orb).normalize();
    const delay = this.settings.aimDelay;
    if (delay <= 1e-3) this.aim.copy(this.target);
    else this.aim.lerp(this.target, damp(1 / delay, dt)).normalize();
    this.k = clamp(this.k + (this.firing ? dt / 0.18 : -dt / 0.3), 0, 1);
  }
  /** Snap the aim onto the crosshair (a fresh shot starts where you look). */
  snap() { this.aim.copy(this.target); }
  /** Degrees between where it points and the crosshair. */
  lag() { return THREE.MathUtils.radToDeg(this.aim.angleTo(this.target)); }
  /** The beam's radius `d` blocks out from the orb. */
  radiusAt(d: number) { return this.settings.width * (1 + this.settings.widen * Math.max(0, d)); }
  /** The orb's radius now (bigger in third person). */
  orbRadius(third = this.third) { return third ? this.settings.orb3P : this.settings.orb1P; }
  /** How much of a view `fovDeg` tall the orb fills, seen from `eye` (0..1). */
  screenShare(eye: THREE.Vector3, fovDeg: number, third = this.third) {
    const d = Math.max(0.01, this.orb.distanceTo(eye)), ang = 2 * Math.atan(this.orbRadius(third) / d);
    return THREE.MathUtils.radToDeg(ang) / fovDeg;
  }
}

/* ───────────────────────── the crackle ───────────────────────── */

export type CrackleMode = "lance" | "absorb" | "dissipate";
export const FORMATIONS = ["ring", "helix", "spiral", "scatter"] as const;
export type Formation = (typeof FORMATIONS)[number];
export type Mote = { mode: CrackleMode; form: Formation; anchor: number; age: number; life: number; seed: number; theta: number; r0: number; size0: number; along0: number; slot: number };
/** A line the motes live along: `from`, unit `dir`, `len` blocks. */
export type Anchor = { from: THREE.Vector3; dir: THREE.Vector3; len: number };

/** How big a mote is through its life (u: 0..1): it forms in the first eighth, then shrinks away. */
export function moteSize(u: number) { return u < 0.12 ? u / 0.12 : Math.pow(Math.max(0, 1 - (u - 0.12) / 0.88), 1.4); }
/** How far from its line a mote is through its life, as a share of where it started: it falls in, never holds a radius. */
export function moteRadius(mode: CrackleMode, u: number) {
  return mode === "absorb" ? Math.pow(1 - u, 2) : mode === "dissipate" ? Math.pow(1 - u, 1.5) : Math.pow(1 - u, 1.2);
}
/** How far along its line a mote is (0: the start, 1: the end). Lance motes run down it; absorbed ones fall back into the hand. */
export function moteAlong(m: Pick<Mote, "mode" | "along0">, u: number) {
  return m.mode === "lance" ? clamp(m.along0 + (1 - m.along0) * u, 0, 1) : m.mode === "absorb" ? m.along0 * (1 - u) : clamp(m.along0 + 0.08 * u, 0, 1);
}

export class CrackleSwarm {
  readonly motes: Mote[] = [];
  private seed = 1;
  private turn = 0;
  private slots = 0;
  readonly max: number;
  constructor(max = 720) { this.max = max; }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** `n` motes on anchor `anchor` in `mode`; the formation takes turns unless given. */
  spawn(mode: CrackleMode, anchor: number, n: number, form?: Formation) {
    const f = form ?? FORMATIONS[this.turn++ % FORMATIONS.length]!, phase = this.rnd() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      if (this.motes.length >= this.max) this.motes.shift();
      const r = this.rnd();
      this.motes.push({
        mode, form: f, anchor, age: 0, seed: r, slot: this.slots++,
        life: mode === "lance" ? 0.45 + r * 0.35 : mode === "absorb" ? 0.5 + r * 0.3 : 0.6 + r * 0.4,
        theta: f === "ring" ? phase + (i / n) * Math.PI * 2 : f === "scatter" ? this.rnd() * Math.PI * 2 : phase + i * 0.7,
        r0: mode === "dissipate" ? 0.9 + r * 0.9 : mode === "absorb" ? 0.32 + r * 0.2 : 0.22 + r * 0.25,
        size0: mode === "dissipate" ? 0.07 + r * 0.05 : 0.05 + r * 0.05,
        along0: mode === "lance" ? (f === "helix" ? i / Math.max(1, n) * 0.5 : r * 0.35) : mode === "absorb" ? 0.35 + r * 0.25 : this.rnd(),
      });
    }
  }
  step(dt: number) {
    for (const m of this.motes) m.age += dt;
    let w = 0;
    for (const m of this.motes) if (m.age < m.life) this.motes[w++] = m;
    this.motes.length = w;
  }
  clear() { this.motes.length = 0; }
  /** Where a mote is and how big, on its anchor. */
  sample(m: Mote, a: Anchor, out = new THREE.Vector3()) {
    const u = clamp(m.age / m.life, 0, 1), r = m.r0 * moteRadius(m.mode, u), along = moteAlong(m, u);
    let th = m.theta;
    if (m.form === "helix") th += along * 14; else if (m.form === "spiral") th += u * 9; else if (m.form === "ring") th += u * 2.2; else th += Math.sin(m.seed * 40 + u * 6) * 0.6;
    const e1 = sampleE1.crossVectors(a.dir, Math.abs(a.dir.y) > 0.95 ? SIDE : UP).normalize(), e2 = sampleE2.crossVectors(a.dir, e1).normalize();
    out.copy(a.from).addScaledVector(a.dir, along * a.len).addScaledVector(e1, Math.cos(th) * r).addScaledVector(e2, Math.sin(th) * r);
    return { at: out, size: m.size0 * moteSize(u), r, u, along };
  }
}

/* ───────────────────────── the iron test wall ───────────────────────── */

export const IRON = { id: "iron_block", label: "Iron block", kind: "block" as const, colour: "#cfd3d6", top: "#e4e7ea" };
export type WallPlan = { cells: V3[]; walls: { at: number; cells: V3[] }[]; axis: "x" | "z"; sign: 1 | -1 };
/**
 * Two iron walls across where you look: the first `near` blocks ahead (one beam through it), the second `far` (two beams
 * through the one behind it). Each `width` wide, `height` tall, `thick` deep, standing on the ground of each column.
 */
export function ironWallCells(eye: THREE.Vector3, look: THREE.Vector3, groundAt: (x: number, z: number) => number, o: { near?: number; far?: number; width?: number; height?: number; thick?: number } = {}): WallPlan {
  const near = o.near ?? 9, far = o.far ?? 16, width = o.width ?? 9, height = o.height ?? 6, thick = o.thick ?? 2;
  const axis: "x" | "z" = Math.abs(look.x) > Math.abs(look.z) ? "x" : "z", sign: 1 | -1 = (axis === "x" ? look.x : look.z) >= 0 ? 1 : -1;
  const ex = Math.floor(eye.x), ez = Math.floor(eye.z), walls: WallPlan["walls"] = [], cells: V3[] = [];
  for (const dist of [near, far]) {
    const list: V3[] = [];
    for (let d = 0; d < thick; d++) for (let w = -Math.floor(width / 2); w < Math.ceil(width / 2); w++) {
      const x = axis === "x" ? ex + sign * (dist + d) : ex + w, z = axis === "z" ? ez + sign * (dist + d) : ez + w;
      const g = Math.floor(groundAt(x + 0.5, z + 0.5));
      for (let h = 0; h < height; h++) list.push([x, g + h, z]);
    }
    walls.push({ at: dist, cells: list }); cells.push(...list);
  }
  return { cells, walls, axis, sign };
}

/* ───────────────────────── the sandbox driver ───────────────────────── */

type Touch = { at: V3; dist: number; kind: string; face?: V3 };
export type LabBlocks = {
  target(w: World, eye: THREE.Vector3, dir: THREE.Vector3, reach?: number): Touch | null;
  breakAt(w: World, at: V3, kind?: string, quiet?: boolean): void;
  solid(w: Pick<World, "solid">, x: number, y: number, z: number): boolean;
  kindOf(w: Pick<World, "blockAt">, x: number, y: number, z: number): string;
  index(root: THREE.Object3D | null, near: THREE.Vector3): void;
  place(t: { at: V3; face: V3; dist: number; kind: string } | null, item: { id: string; label: string; kind: "block"; colour?: string; top?: string }, body: { x: number; feet: number; z: number }): boolean;
};
type Chip = { p: THREE.Vector3; v: THREE.Vector3; t: number; c: THREE.Color };
type Being = { id: string; root: THREE.Object3D; hurt: (dir: [number, number], by?: number) => void; alive?: () => boolean; ignite?: (where?: string) => void };
export type LabFrame = {
  dt: number; camera: THREE.PerspectiveCamera; scene: THREE.Scene; eye: THREE.Vector3; world: World; worldRoot: THREE.Object3D | null;
  blocks: LabBlocks; creatures: () => Being[]; palms: [THREE.Vector3, THREE.Vector3]; third: boolean;
  /** the first thing a line really meets, going on through what was shot out of a block (absent: a cut block counts as whole) */
  hit?: (from: THREE.Vector3, dir: THREE.Vector3, reach: number) => Touch | null;
  /** what is in your hands: the air-beam, the single lance (its beam drawn by DoomHands), or nothing of this lab */
  mode: "air" | "lance" | null;
  /** the lance's beam now (from the palm to its tip) and how far it is on (0..1) */
  lance?: { from: THREE.Vector3; to: THREE.Vector3; k: number } | null;
};
/** ☄️ C131DOOMBEAM: blocks burst either side of the beam's line (a ravine's width near, wider far out), and the most in one frame. */
export const AIR_CUT = { half: 1, most: 260 };

export class DoomBeamLab {
  readonly air = new AirBeam();
  readonly swarm = new CrackleSwarm();
  readonly group = new THREE.Group();
  stats = { broke: 0, iron: 0, struck: 0, shots: 0, walls: 0, wallCells: 0 };
  /** the iron the lab placed, so Clear takes it away again */
  readonly wall: V3[] = [];
  private anchors: Anchor[] = [0, 1, 2, 3].map(() => ({ from: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), len: 1 }));
  private readonly blade = new BeamCut();
  private hurtAt = new Map<string, number>();
  private time = 0; private tick = 0; private still = -9; private hitDist = 0; private last: Touch | null = null;
  private rate: Record<string, number> = {};
  private chips: Chip[] = [];
  /** chips that have gone, kept to be thrown again */
  private spare: Chip[] = [];
  /* the drawn parts (made on first use, so Node tests never build them) */
  private drawn: { orb: THREE.Mesh; orbCore: THREE.Mesh; orbGlow: THREE.Mesh; beam: THREE.Mesh; core: THREE.Mesh; base: Float32Array; black: THREE.InstancedMesh; green: THREE.InstancedMesh; chip: THREE.InstancedMesh; lamp: THREE.PointLight; hit: THREE.PointLight } | null = null;

  constructor() { this.group.name = "doom_beam_lab"; }

  use(down: boolean) {
    if (down === this.air.firing) return;
    this.air.firing = down;
    if (down) { this.stats.shots++; this.blade.rest(); this.air.snap(); for (const i of [0, 1]) this.swarm.spawn("absorb", i, 14, "ring"); }
  }

  /** Two walls of real iron across where you look (one for the single beam, one behind it for the twin). */
  spawnWall(blocks: LabBlocks, world: World, eye: THREE.Vector3, look: THREE.Vector3, o?: Parameters<typeof ironWallCells>[3]) {
    const plan = ironWallCells(eye, look, (x, z) => { const h = world.heightAt(x, z); return Number.isFinite(h) ? h : eye.y - 1.62; }, o);
    const far = { x: 1e9, feet: 1e9, z: 1e9 };
    let n = 0;
    for (const at of plan.cells) if (blocks.place({ at, face: [0, 0, 0], dist: 0, kind: "block" }, IRON, far)) { this.wall.push(at); n++; }
    this.stats.walls += plan.walls.length; this.stats.wallCells = this.wall.length;
    return { placed: n, plan };
  }
  /** Takes the lab's iron away (whatever is left of it). */
  clearWall(blocks: LabBlocks, world: World) {
    let n = 0;
    for (const at of this.wall) if (/iron/.test(blocks.kindOf(world, ...at))) { blocks.breakAt(world, at, "block", true); n++; }
    this.wall.length = 0; this.stats.wallCells = 0;
    return n;
  }

  private ensure(scene: THREE.Scene) {
    if (this.group.parent !== scene) scene.add(this.group);
    if (this.drawn) return this.drawn;
    const add = (c: string, o: number, extra: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, ...extra });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), add("#1fd65a", 0.85));
    const orbCore = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#020403", toneMapped: false }));
    const orbGlow = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), add("#1fd65a", 0.22, { side: THREE.BackSide }));
    /* the beam: an open tube one long, its far ring widened each frame (it grows with distance) */
    const tube = (r: number) => { const g = new THREE.CylinderGeometry(r, r, 1, 10, 1, true); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2); return g; };
    const beam = new THREE.Mesh(tube(1), add("#1fd65a", 0.5, { side: THREE.DoubleSide })), core = new THREE.Mesh(tube(1), add("#e9ffd8", 0.85));
    const base = new Float32Array((beam.geometry.getAttribute("position") as THREE.BufferAttribute).array);
    const black = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#030504", toneMapped: false }), this.swarm.max);
    const green = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), add("#2bff6a", 0.38), this.swarm.max);
    const chip = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial({ color: "#ffffff" }), 160);
    const lamp = new THREE.PointLight("#2bff6a", 0, 9, 1.6), hit = new THREE.PointLight("#2bff6a", 0, 12, 1.6);
    for (const m of [orb, orbCore, orbGlow, beam, core, black, green, chip]) { m.frustumCulled = false; m.visible = false; }
    black.count = green.count = chip.count = 0;
    orb.renderOrder = 5; orbCore.renderOrder = 4; beam.renderOrder = 3; core.renderOrder = 4; green.renderOrder = 6; black.renderOrder = 7;
    this.group.add(orbGlow, orb, orbCore, beam, core, black, green, chip, lamp, hit);
    return (this.drawn = { orb, orbCore, orbGlow, beam, core, base, black, green, chip, lamp, hit });
  }
  private shapeTube(mesh: THREE.Mesh, base: Float32Array, from: THREE.Vector3, dir: THREE.Vector3, len: number, r0: number, r1: number) {
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, a = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) { const z = base[i * 3 + 2]!, far = z > 0.5 ? 1 : 0, r = far ? r1 : r0; a[i * 3] = base[i * 3]! * r; a[i * 3 + 1] = base[i * 3 + 1]! * r; a[i * 3 + 2] = z * len; }
    pos.needsUpdate = true; mesh.geometry.computeBoundingSphere();
    mesh.position.copy(from); mesh.quaternion.setFromUnitVectors(AHEAD, dir); mesh.visible = len > 0.05;
  }

  /** One drawn frame. True while any of it still shows. */
  frame(c: LabFrame): boolean {
    const dt = c.dt, t = (this.time += dt), look = c.camera.getWorldDirection(frameLook);
    const air = c.mode === "air", lance = c.mode === "lance" && !!c.lance && c.lance.k > 0.02;
    if (!air) this.air.firing = false;
    /* where the crosshair lands: the first block on the look (the beam reaches it, the orb aims at it) */
    if (air) {
      this.tick -= dt;
      if (this.tick <= 0) { this.tick = 0.05; c.blocks.index(c.worldRoot, c.eye); const h = this.meets(c, c.eye, look); this.hitDist = h ? h.dist : this.air.settings.reach; }
      this.air.step(dt, c.eye, look, this.hitDist, c.third);
    } else this.air.k = Math.max(0, this.air.k - dt / 0.3);
    /* the anchors: 0/1 your gauntlets (pointing to the orb or along the look), 2 the beam, 3 the air round the orb */
    const [R, L] = c.palms;
    for (const i of [0, 1] as const) { const p = i ? L : R, a = this.anchors[i]!; a.from.copy(p); if (air) a.dir.copy(this.air.orb).sub(p).normalize(); else a.dir.copy(look); a.len = 0.6; }
    const beamA = this.anchors[2]!, airA = this.anchors[3]!;
    let beamLen = 0;
    if (air && this.air.k > 0) {
      if (this.air.firing || this.blade.lines.length) this.carve(c);
      beamLen = this.air.firing ? this.reachAlong(c) : 0;
      beamA.from.copy(this.air.orb); beamA.dir.copy(this.air.aim); beamA.len = Math.max(0.5, beamLen);
      airA.from.copy(this.air.orb).addScaledVector(this.air.aim, -0.6); airA.dir.copy(this.air.aim); airA.len = Math.min(6, Math.max(1.5, beamLen * 0.25));
    } else if (lance && c.lance) {
      beamA.from.copy(c.lance.from); beamA.dir.copy(c.lance.to).sub(c.lance.from).normalize(); beamA.len = c.lance.from.distanceTo(c.lance.to);
      airA.from.copy(c.lance.from); airA.dir.copy(beamA.dir); airA.len = Math.min(8, beamA.len * 0.4);
    }
    /* the crackle: idle twirl over the gauntlets while held; while it pours, every kind */
    const pour = (air && this.air.firing) || lance, emit = (key: string, perSec: number, mode: CrackleMode, anchor: number, burst: number) => {
      let v = (this.rate[key] ?? 0) + perSec * dt; while (v >= burst) { v -= burst; this.swarm.spawn(mode, anchor, burst); } this.rate[key] = v;
    };
    if (air) { emit("absorbR", pour ? 70 : 22, "absorb", 0, 6); emit("absorbL", pour ? 70 : 22, "absorb", 1, 6); }
    if (lance) emit("absorbR", 40, "absorb", 0, 6);
    if (pour) { emit("lance", 110, "lance", 2, 9); emit("dissipate", 80, "dissipate", 3, 8); }
    this.swarm.step(dt);
    if (air && this.air.firing && beamLen > 0) this.burn(c, beamLen);
    this.stepChips(dt);
    this.draw(c, beamLen, air);
    const busy = this.air.k > 0 || this.swarm.motes.length > 0 || this.chips.length > 0 || pour;
    if (busy) this.still = t;
    return busy || t - this.still < 0.2;
  }
  private meets(c: LabFrame, from: THREE.Vector3, dir: THREE.Vector3) {
    const reach = this.air.settings.reach;
    return c.hit ? c.hit(from, dir, reach) : c.blocks.target(c.world, from, dir, reach);
  }
  private reachAlong(c: LabFrame) {
    /* the beam stops at the first block on its own line (what it could break has burst already this frame) */
    const h = this.meets(c, this.air.orb, this.air.aim);
    this.last = h;
    return h ? h.dist : this.air.settings.reach;
  }
  /** What the air-beam touches: mobs along it are hurt (what it breaks is `carve`). */
  private burn(c: LabFrame, len: number) {
    const from = this.air.orb, dir = this.air.aim, box = burnBox, mid = burnMid;
    for (const b of c.creatures()) {
      if (b.alive && !b.alive()) continue;
      box.setFromObject(b.root); if (box.isEmpty()) continue; box.getCenter(mid);
      const s = clamp(burnNear.copy(mid).sub(from).dot(dir), 0, len), near = burnNear.copy(from).addScaledVector(dir, s);
      if (near.distanceTo(mid) > this.air.radiusAt(s) + 0.45 + box.getSize(burnSize).length() * 0.3) continue;
      if (this.time - (this.hurtAt.get(b.id) ?? -9) < 0.22) continue;
      this.hurtAt.set(b.id, this.time); const n = Math.hypot(dir.x, dir.z) || 1; b.hurt([dir.x / n, dir.z / n], 3); b.ignite?.("torso"); this.stats.struck++;
    }
  }
  /** ☄️ C131DOOMBEAM: everything the beam touches bursts the frame it touches it, iron too, right through a wall; a sweep skips nothing. */
  private carve(c: LabFrame) {
    const s = this.air.settings, dir = this.air.aim, feet = c.eye.y - 1.5, w = c.world, b = c.blocks;
    if (this.air.firing) { this.blade.look(b, c.worldRoot, this.air.orb, dir, s.reach); this.blade.aim(this.air.orb, dir, s.reach); } else this.blade.rest();
    const half = Math.max(AIR_CUT.half, Math.min(3, Math.round(this.air.radiusAt(this.last?.dist ?? 0))));
    const n = this.blade.run(b, w, half, AIR_CUT.most, (p) => {
      if (!b.solid(w, ...p) || (p[1] + 1 <= feet && Math.hypot(p[0] + 0.5 - c.eye.x, p[2] + 0.5 - c.eye.z) < 1.7)) return false; // never the ground you stand on
      const isIron = /iron/.test(b.kindOf(w, ...p));
      b.breakAt(w, p, "block", true); if (b.solid(w, ...p)) return false;
      this.stats.broke++; if (isIron) this.stats.iron++;
      if (this.chips.length < 150) { // a chip comes from the spare pile, so a burst makes no new maths objects (the night's guard)
        const ch = this.spare.pop() ?? { p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, c: new THREE.Color() };
        ch.p.set(p[0] + 0.5, p[1] + 0.5, p[2] + 0.5); ch.t = 0; ch.c.set(isIron ? "#cfd3d6" : "#7d7d7d");
        ch.v.copy(dir).multiplyScalar(-3 - Math.random() * 4).add(burnKick.set((Math.random() - 0.5) * 6, 3 + Math.random() * 5, (Math.random() - 0.5) * 6));
        this.chips.push(ch);
      }
      return true;
    }, (t) => (isEarth(t.kind, t.at[1], w.heightAt(t.at[0] + 0.5, t.at[2] + 0.5)) ? "once" : "go"));
    if (n) for (let i = 0; i < 6; i++) this.swarm.spawn("dissipate", 2, 1, "scatter");
  }
  private stepChips(dt: number) {
    let w = 0;
    for (const ch of this.chips) { ch.t += dt; ch.v.y -= 22 * dt; ch.p.addScaledVector(ch.v, dt); if (ch.t < 1.4) this.chips[w++] = ch; else this.spare.push(ch); }
    this.chips.length = w;
  }
  private draw(c: LabFrame, beamLen: number, air: boolean) {
    if (!this.drawn && !this.swarm.motes.length && !this.air.k && !this.chips.length) return;
    const D = this.ensure(c.scene), m4 = drawM, q = drawQ, s = drawS, p = drawP;
    const vis = c.third ? 1 : this.air.settings.visibility, k = this.air.k;
    /* the orb: emerald facets round a black core, bigger in third person */
    const show = air && k > 0.01, r = this.air.orbRadius(c.third) * (0.35 + 0.65 * k) * (1 + Math.sin(this.time * 23) * 0.04);
    for (const m of [D.orb, D.orbCore, D.orbGlow]) { m.visible = show; m.position.copy(this.air.orb); }
    if (show) {
      D.orb.scale.setScalar(r); D.orb.rotation.set(this.time * 1.7, this.time * 2.3, 0); (D.orb.material as THREE.MeshBasicMaterial).opacity = 0.85 * vis * k;
      D.orbCore.scale.setScalar(r * 0.95); D.orbCore.rotation.set(-this.time * 2.9, this.time * 1.1, this.time);
      D.orbGlow.scale.setScalar(r * (1.9 + 0.2 * Math.sin(this.time * 9))); (D.orbGlow.material as THREE.MeshBasicMaterial).opacity = 0.22 * vis * k;
    }
    /* the beam: widens with distance */
    const on = show && beamLen > 0.05;
    if (on) {
      const r0 = this.air.radiusAt(0) * (0.6 + 0.4 * k), r1 = this.air.radiusAt(beamLen) * (0.6 + 0.4 * k);
      this.shapeTube(D.beam, D.base, this.air.orb, this.air.aim, beamLen, r0, r1); this.shapeTube(D.core, D.base, this.air.orb, this.air.aim, beamLen, r0 * 0.35, r1 * 0.35);
      (D.beam.material as THREE.MeshBasicMaterial).opacity = 0.5 * vis; (D.core.material as THREE.MeshBasicMaterial).opacity = 0.85 * vis;
    } else D.beam.visible = D.core.visible = false;
    D.lamp.position.copy(this.air.orb); D.lamp.intensity = show ? 2.2 * k * vis : 0;
    if (on && this.last) { D.hit.position.copy(this.air.orb).addScaledVector(this.air.aim, Math.max(0, beamLen - 0.6)); D.hit.intensity = 6 * k; } else D.hit.intensity = 0;
    /* the crackle cubes */
    let n = 0;
    for (const mote of this.swarm.motes) {
      const a = this.anchors[mote.anchor]!, smp = this.swarm.sample(mote, a, p);
      if (smp.size < 0.004) continue;
      q.setFromEuler(drawE.set(mote.seed * 9 + mote.age * 5, mote.seed * 13 + mote.age * 7, 0));
      m4.compose(smp.at, q, s.setScalar(smp.size)); D.black.setMatrixAt(n, m4); D.green.setMatrixAt(n, m4); n++;
    }
    D.black.count = D.green.count = n; D.black.visible = D.green.visible = n > 0; D.black.instanceMatrix.needsUpdate = D.green.instanceMatrix.needsUpdate = true;
    /* chips of what it broke */
    let ci = 0;
    for (const ch of this.chips) { m4.compose(ch.p, q.setFromEuler(drawE.set(ch.t * 7, ch.t * 5, 0)), s.setScalar(Math.max(0.05, 1 - ch.t / 1.4))); D.chip.setMatrixAt(ci, m4); D.chip.setColorAt(ci, ch.c); ci++; }
    D.chip.count = ci; D.chip.visible = ci > 0; D.chip.instanceMatrix.needsUpdate = true; if (D.chip.instanceColor) D.chip.instanceColor.needsUpdate = true;
  }

  info() {
    const r = (v: number) => Math.round(v * 1000) / 1000, a = this.air;
    const modes = { lance: 0, absorb: 0, dissipate: 0 };
    for (const m of this.swarm.motes) modes[m.mode]++;
    return {
      firing: a.firing, k: r(a.k), orb: a.orb.toArray().map(r), aim: a.aim.toArray().map(r), lag: r(a.lag()), third: a.third,
      orbRadius: r(a.orbRadius()), widthNear: r(a.radiusAt(0)), widthFar: r(a.radiusAt(this.last?.dist ?? a.settings.reach)), motes: this.swarm.motes.length, modes,
      on: this.last?.kind ?? "", ...this.stats, settings: { ...a.settings },
    };
  }
  dispose() {
    this.group.removeFromParent();
    const D = this.drawn; if (!D) return;
    for (const m of [D.orb, D.orbCore, D.orbGlow, D.beam, D.core, D.black, D.green, D.chip]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    D.lamp.dispose(); D.hit.dispose(); this.drawn = null;
  }
}
