/**
 * 🌋 DOOM_MOUNTAIN_SIM (J, 20 Dec 2026: "lift an entire mountain top based on my strength … right click that grip sit and
 * highlights the mountain green and if i right click again it explodes from within outward … left click again lifts the
 * mountain up with particles and dirt and iron out from below … holding left click carries it, letting go places it,
 * right clicking again should throw it and i should have settings for control over all of it").
 *
 * Three layers, one file:
 *   1. `MountainLift`: the pure engine (no DOM, no Three): the state machine, the gripped cap's cells and strata (grass /
 *      snow → dirt → stone → raw iron), the implosion, lift / carry / place / throw, the landing crater, flying blocks
 *      and mob kills. It talks to the world only through `LiftTerrain` (read) and `LiftSink` (write), so a test drives it
 *      on `VoxelMountain` and the Builder drives it on the sandbox's real terrain.
 *   2. `MountainLiftView`: what you see (Three.js): the cap as textured blocks, the green grip shell with crackling veins,
 *      flying debris, green energy and the shockwave. Pixel textures are `THREE.DataTexture`s (NearestFilter): no canvas,
 *      so the view builds in Node too.
 *   3. `MountainLiftLab`: the Builder bridge: the PlayKit's world, block edits and creatures, a frame loop and the mouse.
 */
import * as THREE from "three";
import type { PlayKit, PlayCtx, Creature } from "./kit";
import type { HeldItem } from "./hotbar";

/* ───────────────────────────── settings ───────────────────────────── */

export type LiftSettings = {
  /** 1 to 10: the size of the cap you can rip off, its weight, the throw and the crater. */
  strength: number;
  gripRadius: number; gripDepth: number; glow: number;
  chargeTime: number; blastPower: number;
  liftSpeed: number; carryDistance: number; hoverHeight: number;
  throwSpeed: number; throwArc: number; gravityScale: number;
  craterDepth: number; debrisDensity: number;
};

export const LIFT_DEFAULTS: LiftSettings = {
  strength: 5, gripRadius: 1, gripDepth: 1, glow: 1.5,
  chargeTime: 0.25, blastPower: 16,
  liftSpeed: 6, carryDistance: 10, hoverHeight: 6,
  throwSpeed: 30, throwArc: 8, gravityScale: 1,
  craterDepth: 1, debrisDensity: 0.5,
};

/** [label, min, max, step, unit, group] for every dial (the panel draws them from this). */
export const LIFT_RANGES: Record<keyof LiftSettings, [string, number, number, number, string, string]> = {
  strength: ["Strength", 1, 10, 1, "", "Strength"],
  gripRadius: ["Grip radius", 0.5, 1.5, 0.05, "×", "Grip"],
  gripDepth: ["Grip depth", 0.5, 2, 0.05, "×", "Grip"],
  glow: ["Green glow", 0, 3, 0.1, "×", "Grip"],
  chargeTime: ["Implosion charge", 0.1, 2, 0.05, " s", "Implosion"],
  blastPower: ["Blast power", 2, 40, 1, "", "Implosion"],
  liftSpeed: ["Lift speed", 1, 20, 0.5, " b/s", "Lift & carry"],
  carryDistance: ["Carry distance", 0, 40, 1, " b", "Lift & carry"],
  hoverHeight: ["Hover height", 0, 30, 1, " b", "Lift & carry"],
  throwSpeed: ["Throw velocity", 5, 80, 1, " b/s", "Throw"],
  throwArc: ["Throw arc", 0, 30, 1, " b/s", "Throw"],
  gravityScale: ["Gravity", 0.2, 3, 0.05, "×", "Throw"],
  craterDepth: ["Crater depth", 0.25, 3, 0.05, "×", "Landing"],
  debrisDensity: ["Flying debris", 0, 1, 0.05, "×", "Landing"],
};

export const clampSetting = (k: keyof LiftSettings, v: number) => {
  const [, min, max, step] = LIFT_RANGES[k];
  const s = Math.round(Math.min(max, Math.max(min, v)) / step) * step;
  return Math.round(s * 1000) / 1000;
};

/** The cap's radius (blocks): 4 at strength 1 → 22 at strength 10. */
export const radiusFor = (strength: number) => 4 + 2 * (Math.min(10, Math.max(1, Math.round(strength))) - 1);
/** How deep the cap is ripped (blocks under the peak). */
export const depthFor = (strength: number) => Math.round(3 + 1.1 * Math.min(10, Math.max(1, strength)));
/** The most blocks you can hold (a cylinder of your radius and depth): grip dials beyond it thin the cap from below. */
export const maxMassFor = (strength: number) => Math.round(3.2 * radiusFor(strength) ** 2 * depthFor(strength));
export const craterFor = (strength: number, craterDepth: number) => ({
  radius: Math.max(2, Math.round(radiusFor(strength) * 0.6)),
  depth: Math.max(1, Math.round((1.5 + 0.6 * strength) * craterDepth)),
});

/* ───────────────────────────── world contracts ───────────────────────────── */

export type Cell = [number, number, number];
export type V3 = [number, number, number];
export type Kind = "grass_block" | "snow" | "dirt" | "gravel" | "stone" | "iron_ore" | "raw_iron" | "energy";
export const KINDS: Kind[] = ["grass_block", "snow", "dirt", "gravel", "stone", "iron_ore", "raw_iron", "energy"];
export const KIND_HEX: Record<Kind, string> = {
  grass_block: "#5d9b3a", snow: "#eef4f8", dirt: "#866043", gravel: "#857f7b", stone: "#7f7f7f",
  iron_ore: "#9a8a7e", raw_iron: "#d3a684", energy: "#39ff6a",
};

/** What the engine reads. Cells are integer block corners; `heightAt` is the y of the top face of a column. */
export interface LiftTerrain {
  heightAt(x: number, z: number): number;
  solid(x: number, y: number, z: number): boolean;
  /** The surface kind there (grass, snow, sand …), when the world knows it. */
  kindAt?(x: number, y: number, z: number): string;
}
/** What the engine changes. */
export interface LiftSink {
  carve(cells: readonly Cell[]): void;
  place(cells: readonly { at: Cell; kind: Kind }[]): void;
  /** Newly bared blocks shown as what they are under the skin (dirt, stone, raw iron seams). */
  reskin(cells: readonly { at: Cell; kind: Kind }[]): void;
  hurt(id: string, dir: [number, number], amount: number): void;
}
export type MobRef = { id: string; pos: V3; alive: boolean };

export type LiftState = "idle" | "gripped" | "imploding" | "lifting" | "carrying" | "placed" | "thrown" | "impacted";
export type Particle = { p: V3; v: V3; rot: V3; spin: V3; kind: Kind; size: number; life: number; age: number; settled: boolean; drag?: number };
export type Wave = { c: V3; r: number; max: number; t: number; dur: number };
export type ChunkCell = { o: Cell; kind: Kind; surface: boolean; bottom: boolean };
export type Telemetry = {
  state: LiftState; strength: number; radius: number; depth: number; maxMass: number;
  chunk: number; surface: number; ironInChunk: number; dirtInChunk: number; ironExposed: number; underbelly: Record<string, number>;
  killed: number; launched: number; destroyed: number; debrisSpawned: number; debrisLive: number;
  placed: number; craterBlocks: number; impacts: number; lastImpact: { speed: number; at: V3; crater: number; crushed: number } | null;
  height: number; message: string;
};

/* ───────────────────────────── small maths ───────────────────────────── */

const ck = (x: number, z: number) => x + "," + z;
const k3 = (x: number, y: number, z: number) => x + "," + y + "," + z;
/** Deterministic 0..1 noise for a cell (strata, ore veins, pixel grain). */
export function hash3(x: number, y: number, z: number, s = 0) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const len = (v: V3) => Math.hypot(v[0], v[1], v[2]);
const norm = (v: V3): V3 => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** The strata of a block `d` below its column's original surface at height `y` (the same rule for the cap's underside and
 *  the crater it leaves): grass (snow up high) → dirt → stone, raw iron seams in the stone, thick at the cut. */
export function strataAt(x: number, y: number, z: number, d: number, nearCut: boolean, snowLine = 60, surface?: string): Kind {
  if (d <= 0) return surface === "sand" ? "dirt" : y >= snowLine ? "snow" : "grass_block";
  if (d <= 2) return nearCut && hash3(x, y, z, 3) < 0.22 ? "raw_iron" : hash3(x, y, z, 1) < 0.1 ? "gravel" : "dirt";
  const seam = ((x + 2 * y + z) % 5 + 5) % 5 === 0 || ((x - z + y) % 7 + 7) % 7 === 0;
  const n = hash3(x, y, z, 2);
  if (nearCut) return seam || n < 0.3 ? "raw_iron" : n < 0.5 ? "iron_ore" : n < 0.62 ? "dirt" : "stone";
  return seam && n < 0.55 ? "iron_ore" : n < 0.05 ? "raw_iron" : "stone";
}

/* ───────────────────────────── the engine ───────────────────────────── */

const G = 20;
export const MAX_DEBRIS = 2600;

export class MountainLift {
  settings: LiftSettings = { ...LIFT_DEFAULTS };
  state: LiftState = "idle";
  /** The cap held (original cells). */
  chunk: ChunkCell[] = [];
  /** Where the cap was gripped: the peak column and the cut (lowest y). */
  peak: V3 = [0, 0, 0];
  pivot: V3 = [0, 0, 0];
  /** The cap's move from where it grew, and its velocity. */
  off: V3 = [0, 0, 0];
  vel: V3 = [0, 0, 0];
  /** Its tumble while thrown (radians), drawn only. */
  tumble: V3 = [0, 0, 0];
  particles: Particle[] = [];
  /** Where the oldest particle sits once the list is full (0 while it is not: then they lie oldest first). */
  private oldest = 0;
  waves: Wave[] = [];
  /** The blocks bared under the cap (the crater it left). */
  cavity: { at: Cell; kind: Kind }[] = [];
  aim: { eye: V3; dir: V3 } = { eye: [0, 80, 0], dir: [0, -1, 0] };
  /** Seconds in this state. */
  t = 0;
  /** Bumps whenever the cap's cell list changes (the view rebuilds). */
  version = 0;
  tel: Telemetry;
  private ground = new Map<string, number>();
  private seed = 1;
  private cutAt = new Map<string, number>();
  private surfaceAt = new Map<string, number>();

  constructor(public terrain: LiftTerrain, public sink: LiftSink, public mobs: () => MobRef[] = () => [], settings?: Partial<LiftSettings>) {
    Object.assign(this.settings, settings);
    this.tel = this.blankTel();
  }

  private blankTel(): Telemetry {
    const s = this.settings.strength;
    return { state: "idle", strength: s, radius: radiusFor(s), depth: depthFor(s), maxMass: maxMassFor(s), chunk: 0, surface: 0, ironInChunk: 0,
      dirtInChunk: 0, ironExposed: 0, underbelly: {}, killed: 0, launched: 0, destroyed: 0, debrisSpawned: 0, debrisLive: 0, placed: 0,
      craterBlocks: 0, impacts: 0, lastImpact: null, height: 0, message: "Right-click a mountain to grip its top." };
  }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private say(m: string) { this.tel.message = m; }

  /** The ground's top there, edits counted (cached until the terrain changes). */
  groundAt(x: number, z: number) {
    const bx = Math.floor(x), bz = Math.floor(z), k = ck(bx, bz);
    let h = this.ground.get(k);
    if (h === undefined) { h = this.terrain.heightAt(bx, bz); this.ground.set(k, h); }
    return h;
  }
  private touched() { this.ground.clear(); }
  private carve(cells: Cell[]) { if (!cells.length) return; this.sink.carve(cells); this.touched(); }
  private place(cells: { at: Cell; kind: Kind }[]) { if (!cells.length) return; this.sink.place(cells); this.touched(); this.tel.placed += cells.length; }

  set(patch: Partial<LiftSettings>) {
    const before = this.settings.strength;
    for (const [k, v] of Object.entries(patch) as [keyof LiftSettings, number][]) if (Number.isFinite(v)) this.settings[k] = clampSetting(k, v);
    const s = this.settings.strength;
    Object.assign(this.tel, { strength: s, radius: radiusFor(s), depth: depthFor(s), maxMass: maxMassFor(s) });
    /* the scroll while gripping grows or shrinks the grip on the same peak */
    if (this.state === "gripped" && (before !== s || "gripRadius" in patch || "gripDepth" in patch)) this.select(this.peak[0], this.peak[2], true);
  }
  /** One strength step up or down (the scroll wheel). */
  scroll(steps: number) { this.set({ strength: this.settings.strength + Math.sign(steps) }); return this.settings.strength; }

  /** The first solid block along the aim (up to 200 blocks). */
  raycast(eye = this.aim.eye, dir = this.aim.dir, max = 200): Cell | null {
    const d = norm(dir);
    for (let s = 0.5; s < max; s += 0.35) {
      const x = Math.floor(eye[0] + d[0] * s), y = Math.floor(eye[1] + d[1] * s), z = Math.floor(eye[2] + d[2] * s);
      if (this.terrain.solid(x, y, z)) return [x, y, z];
    }
    return null;
  }

  /* — the mouse — */
  rightDown() {
    switch (this.state) {
      case "idle": case "placed": case "impacted": return this.grip();
      case "gripped": return this.implode();
      case "lifting": case "carrying": return this.throwIt();
      default: return false;
    }
  }
  leftDown() { return this.state === "gripped" ? this.lift() : false; }
  leftUp() { return this.state === "lifting" || this.state === "carrying" ? this.putDown() : false; }

  /** Right-click #1: lock on the mountain top under the crosshair, sized by strength, and light it green. */
  grip(at?: Cell | null) {
    const hit = at ?? this.raycast();
    if (!hit) { this.say("Nothing under the crosshair: aim at a mountain."); return false; }
    /* the peak: the highest column within reach of where you look */
    const R = Math.round(radiusFor(this.settings.strength) * this.settings.gripRadius);
    let px = hit[0], pz = hit[2], ph = -Infinity;
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      if (dx * dx + dz * dz > R * R) continue;
      const h = this.groundAt(hit[0] + dx, hit[2] + dz);
      if (h > ph + 0.01 || (Math.abs(h - ph) < 0.01 && dx * dx + dz * dz < (px - hit[0]) ** 2 + (pz - hit[2]) ** 2)) { ph = h; px = hit[0] + dx; pz = hit[2] + dz; }
    }
    if (!Number.isFinite(ph)) { this.say("No ground there."); return false; }
    return this.select(px, pz, false);
  }

  /** Chooses the cap's cells round a peak column. */
  private select(px: number, pz: number, again: boolean) {
    const s = this.settings, R = Math.max(2, Math.round(radiusFor(s.strength) * s.gripRadius));
    const D = Math.max(2, Math.round(depthFor(s.strength) * s.gripDepth));
    const ph = this.groundAt(px, pz), cut = ph - D, maxMass = maxMassFor(s.strength);
    const cells: ChunkCell[] = [];
    this.cutAt.clear(); this.surfaceAt.clear();
    /* the cut is a bowl: deepest under the peak, rising to the rim, so the cap's underside bulges (its iron shows) */
    let lift = 0;
    const plan = () => {
      cells.length = 0; this.cutAt.clear(); this.surfaceAt.clear();
      for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > R + 0.01) continue;
        const x = px + dx, z = pz + dz, h = this.groundAt(x, z);
        const c = cut + lift + Math.floor(D * 0.6 * (d / R) ** 2);
        if (!Number.isFinite(h) || h <= c) continue;
        this.cutAt.set(ck(x, z), c); this.surfaceAt.set(ck(x, z), h);
        const surf = this.terrain.kindAt?.(x, h - 1, z);
        for (let y = c; y < h; y++) {
          if (!this.terrain.solid(x, y, z)) continue;
          cells.push({ o: [x, y, z], kind: strataAt(x, y, z, h - 1 - y, y - c < 2, ph - 6, surf), surface: false, bottom: y === c });
        }
      }
    };
    plan();
    /* heavier than your strength can hold: the cut rises (a thinner cap) */
    while (cells.length > maxMass && lift < D - 1) { lift++; plan(); }
    if (!cells.length) { this.say("That ground is flat: aim at a peak."); return false; }
    const set = new Set(cells.map((c) => k3(...c.o)));
    for (const c of cells) {
      const [x, y, z] = c.o;
      c.surface = !set.has(k3(x + 1, y, z)) || !set.has(k3(x - 1, y, z)) || !set.has(k3(x, y + 1, z)) || !set.has(k3(x, y - 1, z)) || !set.has(k3(x, y, z + 1)) || !set.has(k3(x, y, z - 1));
    }
    this.chunk = cells;
    this.peak = [px, ph, pz];
    this.pivot = [px + 0.5, cut + lift, pz + 0.5];
    this.off = [0, 0, 0]; this.vel = [0, 0, 0]; this.tumble = [0, 0, 0];
    this.state = "gripped"; this.t = 0; this.version++;
    const count = (k: Kind[]) => cells.filter((c) => k.includes(c.kind)).length;
    const under: Record<string, number> = {};
    for (const c of cells) if (c.bottom || c.o[1] - (this.cutAt.get(ck(c.o[0], c.o[2])) ?? 0) < 2) under[c.kind] = (under[c.kind] ?? 0) + 1;
    Object.assign(this.tel, { state: this.state, chunk: cells.length, surface: cells.filter((c) => c.surface).length, ironInChunk: count(["raw_iron", "iron_ore"]),
      dirtInChunk: count(["dirt", "gravel"]), underbelly: under, height: 0 });
    this.say(`${again ? "Re-gripped" : "Gripped"} ${cells.length} blocks (radius ${R}). Right-click: implode · hold left: rip it up.`);
    return true;
  }

  /** The blocks bared once the cap is gone: each column's new top, and the walls, as dirt / stone / raw iron. */
  private bare() {
    const out: { at: Cell; kind: Kind }[] = [];
    for (const [key, c] of this.cutAt) {
      const [x, z] = key.split(",").map(Number) as [number, number];
      const h = this.surfaceAt.get(key) ?? c;
      for (const y of [c - 1, c - 2]) if (this.terrain.solid(x, y, z)) out.push({ at: [x, y, z], kind: strataAt(x, y, z, h - 1 - y, true, Infinity) });
    }
    this.cavity = out;
    this.tel.ironExposed = out.filter((b) => b.kind === "raw_iron" || b.kind === "iron_ore").length;
    if (out.length) this.sink.reskin(out);
    return out;
  }

  /** The cap's centre (world), moved. */
  core(): V3 {
    if (!this.chunk.length) return [...this.pivot];
    let x = 0, y = 0, z = 0;
    for (const c of this.chunk) { x += c.o[0]; y += c.o[1]; z += c.o[2]; }
    const n = this.chunk.length;
    return [x / n + 0.5 + this.off[0], y / n + 0.5 + this.off[1], z / n + 0.5 + this.off[2]];
  }

  /** Right-click #2: a short inward pull, then the cap bursts from within. */
  implode() {
    if (this.state !== "gripped") return false;
    this.state = "imploding"; this.t = 0; this.tel.state = this.state;
    this.say("Imploding…");
    return true;
  }

  private detonate() {
    const s = this.settings, core = this.core(), cells = this.chunk;
    this.carve(cells.map((c) => c.o));
    this.tel.destroyed += cells.length;
    this.bare();
    /* hundreds of blocks fly from the core outward */
    const want = Math.min(MAX_DEBRIS - this.particles.length, Math.max(Math.min(cells.length, 150), Math.round(cells.length * s.debrisDensity)));
    const step = Math.max(1, cells.length / Math.max(1, want));
    for (let i = 0, n = 0; i < cells.length && n < want; i += step, n++) {
      const c = cells[Math.floor(i)]!;
      const p: V3 = [c.o[0] + 0.5, c.o[1] + 0.5, c.o[2] + 0.5];
      const out = norm([p[0] - core[0] + (this.rnd() - 0.5), Math.max(0.15, p[1] - core[1] + 0.6), p[2] - core[2] + (this.rnd() - 0.5)]);
      const sp = s.blastPower * (0.5 + this.rnd() * 0.8);
      this.spawn(p, [out[0] * sp, out[1] * sp + 4 + this.rnd() * 8, out[2] * sp], c.kind, 0.5 + this.rnd() * 0.5, 4 + this.rnd() * 3);
    }
    for (let i = 0; i < 220 * Math.min(2, s.glow) + 40; i++) {
      const d = norm([this.rnd() - 0.5, this.rnd() - 0.3, this.rnd() - 0.5]), sp = s.blastPower * (1 + this.rnd());
      this.spawn([...core], [d[0] * sp, d[1] * sp, d[2] * sp], "energy", 0.25 + this.rnd() * 0.35, 0.6 + this.rnd() * 0.6, 2.5);
    }
    this.waves.push({ c: core, r: 0, max: radiusFor(s.strength) * s.gripRadius * 2.6, t: 0, dur: 0.9 });
    /* everything on or in the cap dies; round it, it is thrown */
    const R = radiusFor(s.strength) * s.gripRadius;
    const top = this.peak[1] + 6, bottom = this.pivot[1] - 2;
    for (const m of this.mobs()) {
      if (!m.alive) continue;
      const dx = m.pos[0] - core[0], dz = m.pos[2] - core[2], d = Math.hypot(dx, dz) || 1;
      const inside = d <= R + 1.5 && m.pos[1] >= bottom && m.pos[1] <= top;
      if (inside) { this.sink.hurt(m.id, [dx / d, dz / d], 1000); this.tel.killed++; this.tel.launched++; }
      else if (d <= R * 2.6 && Math.abs(m.pos[1] - core[1]) < R * 2) { this.sink.hurt(m.id, [dx / d, dz / d], Math.round(s.blastPower / 2)); this.tel.launched++; }
    }
    this.chunk = []; this.version++;
    this.state = "impacted"; this.t = 0;
    this.say(`Implosion: ${this.tel.destroyed} blocks destroyed, ${this.tel.killed} mobs killed.`);
  }

  /** Left press while gripped: tear the cap out and raise it. */
  lift() {
    if (this.state !== "gripped") return false;
    const cells = this.chunk;
    this.carve(cells.map((c) => c.o));
    this.bare();
    this.state = "lifting"; this.t = 0; this.vel = [0, 0, 0]; this.tel.state = this.state;
    /* the tear: dirt, gravel and iron chunks burst up off the seam, green wisps rise */
    const seam = cells.filter((c) => c.bottom && c.surface);
    for (let i = 0; i < Math.min(320, seam.length * 3); i++) {
      const c = seam[Math.floor(this.rnd() * seam.length)]!;
      const k: Kind = this.rnd() < 0.55 ? "dirt" : this.rnd() < 0.5 ? "gravel" : this.rnd() < 0.6 ? "raw_iron" : "stone";
      this.spawn([c.o[0] + this.rnd(), c.o[1] + 0.2, c.o[2] + this.rnd()], [(this.rnd() - 0.5) * 4, 3 + this.rnd() * 7, (this.rnd() - 0.5) * 4], k, 0.2 + this.rnd() * 0.35, 2 + this.rnd() * 2);
    }
    for (let i = 0; i < 80; i++) {
      const c = seam[Math.floor(this.rnd() * seam.length)] ?? cells[0]!;
      this.spawn([c.o[0] + 0.5, c.o[1], c.o[2] + 0.5], [(this.rnd() - 0.5) * 2, 4 + this.rnd() * 4, (this.rnd() - 0.5) * 2], "energy", 0.18, 1.2, 1.5);
    }
    this.say("Ripped out: hold left to carry, let go to place, right-click to throw.");
    return true;
  }

  /** Where the cap must sit to rest on the ground with its pivot over (x, z) (whole blocks). */
  private restOff(x: number, z: number): V3 {
    const ox = Math.round(x - this.pivot[0]), oz = Math.round(z - this.pivot[2]);
    const low = new Map<string, number>();
    for (const c of this.chunk) { const k = ck(c.o[0], c.o[2]), l = low.get(k); if (l === undefined || c.o[1] < l) low.set(k, c.o[1]); }
    let oy = -Infinity;
    for (const [k, y] of low) {
      const [cx, cz] = k.split(",").map(Number) as [number, number];
      const g = this.groundAt(cx + ox, cz + oz);
      if (Number.isFinite(g)) oy = Math.max(oy, g - y);
    }
    return [ox, Number.isFinite(oy) ? oy : 0, oz];
  }

  /** Release left: set it down where you aim. */
  putDown() {
    if (this.state !== "lifting" && this.state !== "carrying") return false;
    const off = this.restOff(this.pivot[0] + this.off[0], this.pivot[2] + this.off[2]);
    this.off = off;
    this.place(this.chunk.map((b) => ({ at: [b.o[0] + off[0], b.o[1] + off[1], b.o[2] + off[2]] as Cell, kind: b.kind })));
    /* dust settles round its foot */
    for (const b of this.chunk) if (b.bottom && b.surface && this.rnd() < 0.5) {
      this.spawn([b.o[0] + off[0] + this.rnd(), b.o[1] + off[1] + 0.1, b.o[2] + off[2] + this.rnd()], [(this.rnd() - 0.5) * 5, 1 + this.rnd() * 2, (this.rnd() - 0.5) * 5], this.rnd() < 0.7 ? "dirt" : "gravel", 0.15 + this.rnd() * 0.2, 1.2);
    }
    this.chunk = []; this.version++;
    this.state = "placed"; this.t = 0; this.vel = [0, 0, 0];
    this.say(`Placed ${this.tel.placed} blocks.`);
    return true;
  }

  /** Right-click while carrying: throw it along the aim. */
  throwIt() {
    if (this.state !== "lifting" && this.state !== "carrying") return false;
    const s = this.settings, d = norm(this.aim.dir), sp = s.throwSpeed * (0.6 + 0.08 * s.strength);
    this.vel = [this.vel[0] * 0.3 + d[0] * sp, this.vel[1] * 0.3 + d[1] * sp + s.throwArc, this.vel[2] * 0.3 + d[2] * sp];
    this.tumble = [0, 0, 0];
    this.state = "thrown"; this.t = 0; this.tel.state = this.state;
    this.say("Thrown!");
    return true;
  }

  private impact(speed: number) {
    const s = this.settings, off = this.off;
    /* where it hit: under its centre */
    const c = this.core(), cx = Math.floor(c[0]), cz = Math.floor(c[2]);
    const gy = this.groundAt(cx, cz);
    const cr = craterFor(s.strength, s.craterDepth), power = Math.min(2, Math.max(0.3, 0.3 + speed / 60));
    const r = Math.max(2, Math.round(cr.radius * power)), depth = Math.max(1, Math.round(cr.depth * power));
    /* the crater: a bowl under the landing, its blocks flying */
    const crater: Cell[] = [], fly: { at: Cell; kind: Kind }[] = [];
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > r) continue;
      const x = cx + dx, z = cz + dz, top = this.groundAt(x, z), n = Math.ceil(depth * (1 - (d * d) / (r * r)));
      for (let i = 0; i < n; i++) {
        const y = top - 1 - i;
        if (!this.terrain.solid(x, y, z)) continue;
        crater.push([x, y, z]); fly.push({ at: [x, y, z], kind: strataAt(x, y, z, i, i > 1, Infinity, this.terrain.kindAt?.(x, y, z)) });
      }
    }
    this.carve(crater);
    this.tel.craterBlocks += crater.length;
    const want = Math.min(MAX_DEBRIS - this.particles.length, Math.round((fly.length + this.chunk.length * 0.5) * s.debrisDensity) + 60);
    const pool = [...fly, ...this.chunk.map((b) => ({ at: [b.o[0] + off[0], b.o[1] + off[1], b.o[2] + off[2]] as Cell, kind: b.kind }))];
    const stepN = Math.max(1, pool.length / Math.max(1, want));
    for (let i = 0, n = 0; i < pool.length && n < want; i += stepN, n++) {
      const b = pool[Math.floor(i)]!, p: V3 = [b.at[0] + 0.5, b.at[1] + 0.8, b.at[2] + 0.5];
      const out = norm([p[0] - c[0] + (this.rnd() - 0.5), 0.8, p[2] - c[2] + (this.rnd() - 0.5)]), sp = (6 + speed * 0.5) * (0.5 + this.rnd());
      this.spawn(p, [out[0] * sp + this.vel[0] * 0.15, out[1] * sp + 5 + this.rnd() * 6, out[2] * sp + this.vel[2] * 0.15], b.kind, 0.35 + this.rnd() * 0.55, 3 + this.rnd() * 3);
    }
    for (let i = 0; i < 90; i++) {
      const d = norm([this.rnd() - 0.5, 0.2 + this.rnd() * 0.3, this.rnd() - 0.5]);
      this.spawn([c[0], gy + 0.5, c[2]], [d[0] * 18, d[1] * 8, d[2] * 18], "energy", 0.22, 0.6, 3);
    }
    this.waves.push({ c: [c[0], gy + 0.3, c[2]], r: 0, max: r * 2.5, t: 0, dur: 0.7 });
    /* mobs under it are crushed */
    let crushed = 0;
    for (const m of this.mobs()) {
      if (!m.alive) continue;
      const dx = m.pos[0] - c[0], dz = m.pos[2] - c[2], d = Math.hypot(dx, dz) || 1;
      if (d <= Math.max(r * 1.6, radiusFor(s.strength) * s.gripRadius) && Math.abs(m.pos[1] - gy) < 8) { this.sink.hurt(m.id, [dx / d, dz / d], 1000); crushed++; this.tel.killed++; }
      else if (d <= r * 3) { this.sink.hurt(m.id, [dx / d, dz / d], 6); this.tel.launched++; }
    }
    /* what did not shatter settles into the crater as rubble */
    const keep = Math.max(0, 1 - Math.min(0.85, speed / 60));
    this.chunk = this.chunk.filter((b) => hash3(b.o[0], b.o[1], b.o[2], 9) < keep);
    if (this.chunk.length) {
      const rest = this.restOff(this.pivot[0] + this.off[0], this.pivot[2] + this.off[2]);
      this.off = rest;
      this.place(this.chunk.map((b) => ({ at: [b.o[0] + rest[0], b.o[1] + rest[1], b.o[2] + rest[2]] as Cell, kind: b.kind })));
    }
    this.tel.impacts++;
    this.tel.lastImpact = { speed: Math.round(speed * 10) / 10, at: [cx, gy, cz], crater: crater.length, crushed };
    this.chunk = []; this.version++;
    this.state = "impacted"; this.t = 0; this.vel = [0, 0, 0];
    this.say(`Impact at ${Math.round(speed)} b/s: crater ${crater.length} blocks, ${crushed} crushed.`);
  }

  spawn(p: V3, v: V3, kind: Kind, size: number, life: number, drag = 0) {
    const q: Particle = { p, v, kind, size, life, age: 0, settled: false, drag,
      rot: [this.rnd() * 6, this.rnd() * 6, this.rnd() * 6], spin: [(this.rnd() - 0.5) * 10, (this.rnd() - 0.5) * 10, (this.rnd() - 0.5) * 10] };
    /* full: the new one takes the oldest one's place, and the next oldest is the one after it */
    if (this.particles.length >= MAX_DEBRIS) { this.particles[this.oldest] = q; this.oldest = (this.oldest + 1) % MAX_DEBRIS; }
    else this.particles.push(q);
    this.tel.debrisSpawned++;
  }

  /** The bottom of the cap now (world y). */
  private bottomY() { let m = Infinity; for (const c of this.chunk) if (c.o[1] < m) m = c.o[1]; return m + this.off[1]; }

  /** One tick. */
  step(dt: number) {
    if (!Number.isFinite(dt)) dt = 0;
    dt = Math.min(0.05, Math.max(0, dt));
    const s = this.settings, g = G * s.gravityScale;
    this.t += dt;
    if (this.state === "gripped") {
      /* crackling green: sparks off the shell */
      const shell = this.chunk.filter((c) => c.surface);
      const n = Math.min(8, Math.round(dt * 60 * s.glow));
      for (let i = 0; i < n && shell.length; i++) {
        const c = shell[Math.floor(this.rnd() * shell.length)]!;
        this.spawn([c.o[0] + this.rnd(), c.o[1] + 1, c.o[2] + this.rnd()], [(this.rnd() - 0.5) * 1.5, 1 + this.rnd() * 2, (this.rnd() - 0.5) * 1.5], "energy", 0.12, 0.5, 2);
      }
    } else if (this.state === "imploding") {
      /* suction: green pulled into the core */
      const core = this.core(), R = radiusFor(s.strength) * s.gripRadius;
      for (let i = 0; i < 10; i++) {
        const a = this.rnd() * Math.PI * 2, e = (this.rnd() - 0.3) * 1.2, r = R * (0.8 + this.rnd() * 0.6);
        const p: V3 = [core[0] + Math.cos(a) * r, core[1] + e * r * 0.5, core[2] + Math.sin(a) * r];
        const v = norm([core[0] - p[0], core[1] - p[1], core[2] - p[2]]), sp = r / Math.max(0.1, s.chargeTime);
        this.spawn(p, [v[0] * sp, v[1] * sp, v[2] * sp], "energy", 0.2, Math.max(0.1, s.chargeTime), 0);
      }
      if (this.t >= s.chargeTime) this.detonate();
    } else if (this.state === "lifting" || this.state === "carrying") {
      const e = this.aim.eye, d = norm(this.aim.dir), R = radiusFor(s.strength) * s.gripRadius;
      const reach = R + s.carryDistance;
      /* where it should hang: along the aim, but never lower than hover height over the ground there */
      const tx = e[0] + d[0] * reach, tz = e[2] + d[2] * reach;
      const minRel = this.bottomY() - this.off[1] - this.pivot[1];
      const under = Math.max(this.groundAt(tx, tz), this.groundAt(tx + R, tz), this.groundAt(tx - R, tz), this.groundAt(tx, tz + R), this.groundAt(tx, tz - R));
      const ty = Math.max(e[1] + d[1] * reach, under + s.hoverHeight - minRel);
      let target: V3 = [tx - this.pivot[0], ty - this.pivot[1], tz - this.pivot[2]];
      if (this.state === "lifting") {
        /* straight up first */
        const rise = Math.min(this.off[1] + s.liftSpeed * dt, Math.max(s.hoverHeight, 1));
        target = [this.off[0], rise, this.off[2]];
        this.off[1] = rise; this.vel = [0, s.liftSpeed, 0];
        if (rise >= Math.max(s.hoverHeight, 1) - 1e-6) { this.state = "carrying"; this.t = 0; this.say("Carrying: let go of left to place, right-click to throw."); }
      } else {
        /* a weighty spring: the heavier the cap for your strength, the slower it follows */
        const heavy = 0.5 + this.chunk.length / Math.max(1, maxMassFor(s.strength));
        const k = (14 * s.liftSpeed) / 6 / heavy, damp = 2 * Math.sqrt(k);
        for (const i of [0, 1, 2] as const) {
          this.vel[i] += ((target[i] - this.off[i]) * k - this.vel[i] * damp) * dt;
          this.off[i] += this.vel[i] * dt;
        }
      }
      if (this.rnd() < dt * 20) {
        const c = this.chunk[Math.floor(this.rnd() * this.chunk.length)];
        if (c?.bottom) this.spawn([c.o[0] + this.off[0] + this.rnd(), c.o[1] + this.off[1], c.o[2] + this.off[2] + this.rnd()], [(this.rnd() - 0.5) * 2, -1, (this.rnd() - 0.5) * 2], this.rnd() < 0.6 ? "dirt" : "gravel", 0.15 + this.rnd() * 0.2, 2);
      }
    } else if (this.state === "thrown") {
      this.vel[1] -= g * dt;
      for (const i of [0, 1, 2] as const) this.off[i] += this.vel[i] * dt;
      this.tumble[0] += dt * 0.8; this.tumble[2] += dt * 0.5;
      /* the underside meets the ground → impact */
      let hit = false;
      const bottoms = this.chunk.filter((c) => c.bottom || c.surface);
      const stepB = Math.max(1, Math.floor(bottoms.length / 220));
      for (let i = 0; i < bottoms.length; i += stepB) {
        const c = bottoms[i]!, x = c.o[0] + this.off[0] + 0.5, y = c.o[1] + this.off[1], z = c.o[2] + this.off[2] + 0.5;
        if (y < this.groundAt(x, z)) { hit = true; break; }
      }
      if (hit || this.t > 12 || this.bottomY() < -200) this.impact(len(this.vel));
    }
    this.tel.height = Math.round(this.off[1] * 10) / 10;
    /* debris: the live ones close up over the spent ones in one pass, in order */
    const all = this.particles, total = all.length, seam = this.oldest;
    let live = 0;
    for (let i = 0; i < total; i++) {
      const q = all[i]!;
      q.age += dt;
      if (q.age >= q.life) { if (i < seam) this.oldest--; continue; }
      all[live++] = q;
      if (q.settled) continue;
      if (q.kind === "energy") {
        const f = Math.max(0, 1 - (q.drag ?? 0) * dt);
        q.v = [q.v[0] * f, q.v[1] * f + dt * 1.5, q.v[2] * f];
      } else q.v[1] -= g * dt;
      q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt;
      q.rot[0] += q.spin[0] * dt; q.rot[1] += q.spin[1] * dt; q.rot[2] += q.spin[2] * dt;
      if (q.kind === "energy") continue;
      const gy = this.groundAt(q.p[0], q.p[2]);
      if (q.p[1] - q.size / 2 < gy) {
        /* into a wall (a step higher than its fall): it bounces back off the face */
        if (gy - (q.p[1] - q.size / 2) > 1 + Math.max(0, -q.v[1] * dt)) { q.v[0] *= -0.4; q.v[2] *= -0.4; }
        q.p[1] = gy + q.size / 2;
        if (q.v[1] > 0) q.v[1] = 0;
        q.v = [q.v[0] * 0.55, -q.v[1] * 0.32, q.v[2] * 0.55];
        q.spin = [q.spin[0] * 0.5, q.spin[1] * 0.5, q.spin[2] * 0.5];
        if (Math.abs(q.v[1]) < 1.2) { q.settled = true; q.rot = [0, q.rot[1], 0]; }
      }
    }
    all.length = live;
    /* room again: back to oldest first, so new ones can go on the end */
    if (live < MAX_DEBRIS && this.oldest > 0) { all.push(...all.splice(0, this.oldest)); this.oldest = 0; }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]!;
      w.t += dt; w.r = w.max * Math.min(1, w.t / w.dur);
      if (w.t >= w.dur) this.waves.splice(i, 1);
    }
    this.tel.state = this.state;
    this.tel.debrisLive = this.particles.length;
  }

  /** Back to nothing held (the terrain is the sink's to restore). */
  reset() {
    this.chunk = []; this.particles = []; this.oldest = 0; this.waves = []; this.cavity = [];
    this.state = "idle"; this.t = 0; this.off = [0, 0, 0]; this.vel = [0, 0, 0]; this.version++;
    this.touched();
    this.tel = this.blankTel();
  }
}

/* ───────────────────────────── a test mountain ───────────────────────────── */

/** A blocky mountain (a cone with ridges) for tests and offline runs: a height field with carved and placed edits. */
export class VoxelMountain implements LiftTerrain, LiftSink {
  readonly broken = new Set<string>();
  readonly placed = new Map<string, Kind>();
  readonly skins = new Map<string, Kind>();
  readonly hurts: { id: string; dir: [number, number]; amount: number }[] = [];
  readonly mobs: MobRef[] = [];
  constructor(public size = 128, public peak = 56, public base = 8) {}
  /** The ground's own height (no edits). */
  natural(x: number, z: number) {
    const c = this.size / 2, d = Math.hypot(x - c, z - c);
    return Math.floor(this.base + Math.max(0, this.peak - this.base - d * 0.95) + hash3(x, 0, z, 5) * 1.5);
  }
  solid(x: number, y: number, z: number) {
    const k = k3(x, y, z);
    if (this.placed.has(k)) return true;
    if (this.broken.has(k)) return false;
    return y >= 0 && y < this.natural(x, z);
  }
  heightAt(x: number, z: number) {
    let top = this.natural(x, z) + 64;
    for (let y = top; y > -2; y--) if (this.solid(x, y - 1, z)) return y;
    return 0;
  }
  kindAt(x: number, y: number, z: number) {
    const k = k3(x, y, z);
    return this.placed.get(k) ?? this.skins.get(k) ?? (y >= this.natural(x, z) - 1 ? "grass" : "stone");
  }
  carve(cells: readonly Cell[]) { for (const [x, y, z] of cells) { const k = k3(x, y, z); this.placed.delete(k); this.broken.add(k); } }
  place(cells: readonly { at: Cell; kind: Kind }[]) { for (const { at, kind } of cells) { const k = k3(...at); this.broken.delete(k); this.placed.set(k, kind); } }
  reskin(cells: readonly { at: Cell; kind: Kind }[]) { for (const { at, kind } of cells) this.skins.set(k3(...at), kind); }
  hurt(id: string, dir: [number, number], amount: number) {
    this.hurts.push({ id, dir, amount });
    const m = this.mobs.find((q) => q.id === id);
    if (m && amount >= 20) m.alive = false;
  }
}

/* ───────────────────────────── pixel textures ───────────────────────────── */

const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const TEX_CACHE = new Map<Kind, THREE.DataTexture>();
/** The 16×16 pixel face of a block (raw iron blotches, ore specks, grass over dirt …): a DataTexture, NearestFilter. */
export function blockTexture(kind: Kind): THREE.DataTexture {
  const hit = TEX_CACHE.get(kind);
  if (hit) return hit;
  const N = 16, data = new Uint8Array(N * N * 4);
  const put = (x: number, y: number, c: [number, number, number], j = 0) => {
    const i = (y * N + x) * 4, f = 1 + j;
    data[i] = Math.max(0, Math.min(255, c[0] * f)); data[i + 1] = Math.max(0, Math.min(255, c[1] * f)); data[i + 2] = Math.max(0, Math.min(255, c[2] * f)); data[i + 3] = 255;
  };
  const stone = rgb("#7f7f7f"), dirt = rgb("#866043"), grass = rgb("#5d9b3a"), snow = rgb("#eef4f8");
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = hash3(x, y, KINDS.indexOf(kind), 11), j = (n - 0.5) * 0.28;
    /* 2×2 chunky blobs for ore and raw iron */
    const blob = hash3(x >> 1, y >> 1, KINDS.indexOf(kind), 12);
    switch (kind) {
      case "grass_block": y < 4 + (hash3(x, 0, 1, 13) < 0.5 ? 1 : 0) ? put(x, y, grass, j) : put(x, y, dirt, j); break;
      case "snow": y < 5 ? put(x, y, snow, j * 0.4) : put(x, y, dirt, j); break;
      case "dirt": put(x, y, dirt, j + (blob < 0.12 ? -0.25 : 0)); break;
      case "gravel": put(x, y, blob < 0.33 ? rgb("#6b6461") : blob < 0.66 ? rgb("#958f8b") : rgb("#a9a39e"), j * 0.5); break;
      case "stone": put(x, y, stone, j); break;
      case "iron_ore": blob < 0.24 ? put(x, y, blob < 0.1 ? rgb("#e2c0a0") : rgb("#b48a6c"), j * 0.5) : put(x, y, stone, j); break;
      case "raw_iron": put(x, y, blob < 0.3 ? rgb("#a7795a") : blob > 0.8 ? rgb("#eacdb2") : rgb("#d3a684"), j * 0.5); break;
      case "energy": put(x, y, rgb("#39ff6a"), (blob - 0.5) * 0.5); break;
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.name = "mountain_" + kind;
  TEX_CACHE.set(kind, t);
  return t;
}

/* ───────────────────────────── the view ───────────────────────────── */

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const GRIP_GREEN = 0x39ff6a;

/** What you see: the cap's blocks, its green shell and veins, flying blocks, green energy, the shockwave and a green light. */
export class MountainLiftView {
  readonly group = new THREE.Group();
  private box = new THREE.BoxGeometry(1, 1, 1);
  private mats = new Map<Kind, THREE.Material>();
  private chunkMeshes = new Map<Kind, THREE.InstancedMesh>();
  private chunkGroup = new THREE.Group();
  readonly shell: THREE.InstancedMesh;
  readonly shellMat: THREE.MeshBasicMaterial;
  readonly veins: THREE.LineSegments;
  private debris = new Map<Kind, THREE.InstancedMesh>();
  private ring: THREE.InstancedMesh;
  readonly light = new THREE.PointLight(GRIP_GREEN, 0, 60, 1.6);
  private built = -1;
  private veinClock = 0;
  /** The veins' points, written over in place: up to 60 veins of 5 pieces, two ends each. */
  private veinBuf = new Float32Array(60 * 5 * 2 * 3);
  private veinAttr = new THREE.BufferAttribute(this.veinBuf, 3).setUsage(THREE.DynamicDrawUsage);
  private tops: ChunkCell[] = [];
  private debrisCounts = new Map<Kind, number>();
  constructor(cap = MAX_DEBRIS) {
    this.group.name = "doom_mountain_lift";
    this.chunkGroup.name = "mountain_cap";
    for (const k of KINDS) this.mats.set(k, k === "energy"
      ? new THREE.MeshBasicMaterial({ color: GRIP_GREEN, map: blockTexture(k), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
      : new THREE.MeshLambertMaterial({ map: blockTexture(k) }));
    this.shellMat = new THREE.MeshBasicMaterial({ color: GRIP_GREEN, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    this.shell = new THREE.InstancedMesh(this.box, this.shellMat, 1); this.shell.count = 0; this.shell.name = "grip_shell"; this.shell.frustumCulled = false;
    this.veins = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9dffb4, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.veins.geometry.setAttribute("position", this.veinAttr); this.veins.geometry.setDrawRange(0, 0);
    this.veins.name = "grip_veins"; this.veins.frustumCulled = false;
    for (const k of KINDS) {
      const m = new THREE.InstancedMesh(this.box, this.mats.get(k)!, cap); m.count = 0; m.frustumCulled = false; m.name = "debris_" + k;
      this.debris.set(k, m); this.group.add(m);
    }
    this.ring = new THREE.InstancedMesh(this.box, this.mats.get("energy")!, 160); this.ring.count = 0; this.ring.frustumCulled = false; this.ring.name = "shockwave";
    this.group.add(this.chunkGroup, this.shell, this.veins, this.ring, this.light);
  }

  private rebuild(e: MountainLift) {
    this.built = e.version;
    for (const m of this.chunkMeshes.values()) { m.removeFromParent(); m.dispose(); }
    this.chunkMeshes.clear();
    const by = new Map<Kind, ChunkCell[]>();
    for (const c of e.chunk) { const l = by.get(c.kind); if (l) l.push(c); else by.set(c.kind, [c]); }
    for (const [k, list] of by) {
      const m = new THREE.InstancedMesh(this.box, this.mats.get(k)!, list.length); m.name = "cap_" + k;
      list.forEach((c, i) => { M4.makeTranslation(c.o[0] + 0.5 - e.pivot[0], c.o[1] + 0.5 - e.pivot[1], c.o[2] + 0.5 - e.pivot[2]); m.setMatrixAt(i, M4); });
      m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
      this.chunkMeshes.set(k, m); this.chunkGroup.add(m);
    }
    const surf = e.chunk.filter((c) => c.surface);
    if (this.shell.instanceMatrix.count < surf.length) {
      this.group.remove(this.shell); this.shell.dispose();
      (this as { shell: THREE.InstancedMesh }).shell = new THREE.InstancedMesh(this.box, this.shellMat, Math.max(16, surf.length * 2));
      this.shell.name = "grip_shell"; this.shell.frustumCulled = false; this.group.add(this.shell);
    }
    this.shell.count = surf.length;
    S.setScalar(1.08);
    surf.forEach((c, i) => { M4.compose(P.set(c.o[0] + 0.5 - e.pivot[0], c.o[1] + 0.5 - e.pivot[1], c.o[2] + 0.5 - e.pivot[2]), Q.identity(), S); this.shell.setMatrixAt(i, M4); });
    this.shell.instanceMatrix.needsUpdate = true;
  }

  /** Crackling veins: jagged green lines over the top of the gripped cap, new every few frames. */
  private crackle(e: MountainLift) {
    const tops = this.tops, buf = this.veinBuf;
    tops.length = 0;
    for (const c of e.chunk) if (c.surface) tops.push(c);
    let write = 0;
    const n = Math.min(60, Math.max(8, Math.round(tops.length / 12)));
    for (let i = 0; i < n && tops.length; i++) {
      const c = tops[Math.floor(Math.random() * tops.length)]!;
      let x = c.o[0] + 0.5 - e.pivot[0], y = c.o[1] + 1.03 - e.pivot[1], z = c.o[2] + 0.5 - e.pivot[2];
      for (let s = 0; s < 5; s++) {
        const nx = x + (Math.random() - 0.5) * 2.4, nz = z + (Math.random() - 0.5) * 2.4, ny = y + (Math.random() - 0.5) * 0.8;
        buf[write++] = x; buf[write++] = y; buf[write++] = z; buf[write++] = nx; buf[write++] = ny; buf[write++] = nz;
        x = nx; y = ny; z = nz;
      }
    }
    const geo = this.veins.geometry;
    geo.setDrawRange(0, write / 3);
    if (write) { this.veinAttr.needsUpdate = true; geo.computeBoundingSphere(); }
    tops.length = 0;
  }

  update(e: MountainLift, dt: number) {
    if (!Number.isFinite(dt)) dt = 0;
    dt = Math.min(0.05, Math.max(0, dt));
    if (this.built !== e.version) this.rebuild(e);
    const s = e.settings, st = e.state, held = st === "lifting" || st === "carrying" || st === "thrown";
    const gripped = st === "gripped" || st === "imploding";
    this.chunkGroup.visible = held || st === "imploding";
    this.chunkGroup.position.set(e.pivot[0] + e.off[0], e.pivot[1] + e.off[1], e.pivot[2] + e.off[2]);
    this.chunkGroup.rotation.set(e.tumble[0] * 0.15, 0, e.tumble[2] * 0.15);
    /* the inward pull: the cap shrinks a little toward its core, then bursts */
    const pull = st === "imploding" ? 1 - 0.12 * Math.min(1, e.t / Math.max(0.05, s.chargeTime)) : 1;
    this.chunkGroup.scale.setScalar(pull);
    this.shell.visible = gripped || held;
    this.shell.position.copy(this.chunkGroup.position); this.shell.rotation.copy(this.chunkGroup.rotation); this.shell.scale.copy(this.chunkGroup.scale);
    const flicker = 0.75 + 0.25 * Math.sin(performance.now() * 0.025) * Math.sin(performance.now() * 0.011);
    this.shellMat.opacity = Math.min(0.85, (gripped ? 0.22 : 0.08) * s.glow * flicker + (st === "imploding" ? 0.3 * e.t / Math.max(0.05, s.chargeTime) : 0));
    this.veins.visible = gripped || held;
    this.veins.position.copy(this.chunkGroup.position); this.veins.rotation.copy(this.chunkGroup.rotation); this.veins.scale.copy(this.chunkGroup.scale);
    (this.veins.material as THREE.LineBasicMaterial).opacity = Math.min(1, 0.4 * s.glow * flicker);
    this.veinClock -= dt;
    if ((gripped || held) && this.veinClock <= 0) { this.veinClock = 0.07; this.crackle(e); }
    /* the green light at the core */
    const core = e.core();
    this.light.position.set(core[0], core[1] + 2, core[2]);
    this.light.intensity = (gripped ? 40 : held ? 15 : 0) * s.glow * flicker + (e.waves.length ? 400 * s.glow : 0);
    this.light.distance = radiusFor(s.strength) * 4;
    /* debris and energy */
    const counts = this.debrisCounts;
    counts.clear();
    for (const q of e.particles) {
      const m = this.debris.get(q.kind)!, i = counts.get(q.kind) ?? 0;
      if (i >= m.instanceMatrix.count) continue;
      const fade = q.kind === "energy" ? 1 - q.age / q.life : Math.min(1, (q.life - q.age) / 0.6);
      E.set(q.rot[0], q.rot[1], q.rot[2]); Q.setFromEuler(E);
      M4.compose(P.set(q.p[0], q.p[1], q.p[2]), Q, S.setScalar(Math.max(0.01, q.size * fade)));
      m.setMatrixAt(i, M4); counts.set(q.kind, i + 1);
    }
    for (const [k, m] of this.debris) { m.count = counts.get(k) ?? 0; m.instanceMatrix.needsUpdate = true; }
    /* the shockwave: a ring of green blocks racing outward */
    let r = 0;
    for (const w of e.waves) {
      const n = Math.min(80, Math.max(24, Math.round(w.r * 3))), size = 0.9 * (1 - w.t / w.dur) + 0.2;
      for (let i = 0; i < n && r < this.ring.instanceMatrix.count; i++) {
        const a = (i / n) * Math.PI * 2;
        M4.compose(P.set(w.c[0] + Math.cos(a) * w.r, w.c[1] + 0.4, w.c[2] + Math.sin(a) * w.r), Q.setFromEuler(E.set(0, -a, 0)), S.set(size * 1.6, size, size * 0.6));
        this.ring.setMatrixAt(r++, M4);
      }
    }
    this.ring.count = r; this.ring.instanceMatrix.needsUpdate = true;
  }

  /** Blocks drawn now (tests). */
  stats() {
    let cap = 0; for (const m of this.chunkMeshes.values()) cap += m.count;
    let debris = 0; for (const m of this.debris.values()) debris += m.count;
    return { cap, shell: this.shell.count, debris, ring: this.ring.count, veins: this.veins.geometry.drawRange.count / 2, kinds: [...this.chunkMeshes.keys()] };
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of this.chunkMeshes.values()) m.dispose();
    for (const m of this.debris.values()) m.dispose();
    this.shell.dispose(); this.ring.dispose(); this.veins.geometry.dispose(); (this.veins.material as THREE.Material).dispose();
    this.box.dispose(); this.shellMat.dispose();
    for (const m of this.mats.values()) m.dispose();
  }
}

/* ───────────────────────────── the Builder bridge ───────────────────────────── */

type Edits = PlayKit["edits"];
/** The PlayKit keeps its frame's context private; the lab reads it (it changes nothing there). */
const ctxOf = (kit: PlayKit) => (kit as unknown as { ctx: PlayCtx | null }).ctx;
/** Draws the block layer now (after recolouring the blocks a lift bared). */
const redraw = (edits: Edits) => { const f = (edits as unknown as { drawOwn?: () => void }).drawOwn; if (typeof f === "function") f.call(edits); };

/** Runs the engine on the sandbox you Play in: its terrain, its block edits, its creatures, its mouse. */
export class MountainLiftLab {
  readonly engine: MountainLift;
  readonly view = new MountainLiftView();
  private raf = 0;
  private last = 0;
  private mine = new Map<string, Cell>();
  private topPlaced = -Infinity;
  private mouseOn = false;
  onChange: (() => void) | null = null;

  constructor(readonly kit: PlayKit, settings?: Partial<LiftSettings>) {
    const terrain: LiftTerrain = {
      heightAt: (x, z) => {
        const c = ctxOf(this.kit); if (!c) return 0;
        const h = c.world.heightAt(x + 0.5, z + 0.5), base = Number.isFinite(h) ? Math.floor(h) : 0;
        const top = Math.max(base + 2, Number.isFinite(this.topPlaced) ? this.topPlaced + 1 : -Infinity);
        for (let y = top; y > base - 64; y--) if (this.kit.edits.solid(c.world, x, y - 1, z)) return y;
        return base - 64;
      },
      solid: (x, y, z) => { const c = ctxOf(this.kit); return !!c && this.kit.edits.solid(c.world, x, y, z); },
      kindAt: (x, y, z) => { const c = ctxOf(this.kit); if (!c) return "stone"; const k = this.kit.edits.kindOf(c.world, x, y, z); return /snow/.test(k) ? "snow" : /sand/.test(k) ? "sand" : /grass/.test(k) ? "grass" : k; },
    };
    const sink: LiftSink = {
      carve: (cells) => {
        const c = ctxOf(this.kit); if (!c) return;
        /* each column as one undoable dig (Reset puts it back), top down */
        const cols = new Map<string, number[]>();
        for (const [x, y, z] of cells) { const k = ck(x, z), l = cols.get(k); if (l) l.push(y); else cols.set(k, [y]); }
        for (const [k, ys] of cols) {
          const [x, z] = k.split(",").map(Number) as [number, number];
          ys.sort((a, b) => b - a);
          let top = ys[0]!, run = 1;
          const dig = () => { this.kit.edits.dropCrater(c.world, [x, top, z], { radius: 1, depth: run, rim: false, layers: false, debris: 0 }); };
          for (let i = 1; i < ys.length; i++) { if (ys[i] === ys[i - 1]! - 1) run++; else { dig(); top = ys[i]!; run = 1; } }
          dig();
          for (const y of ys) this.mine.delete(k3(x, y, z));
        }
      },
      place: (cells) => {
        const far = { x: 1e9, feet: 1e9, z: 1e9 };
        for (const { at, kind } of cells) {
          const item: HeldItem = { id: kind === "grass_block" ? "grass_block" : kind, label: kind, kind: "block", colour: KIND_HEX[kind], top: kind === "grass_block" ? "#5d9b3a" : undefined };
          if (this.kit.edits.place({ at, face: [0, 0, 0], dist: 0, kind: "block" }, item, far)) { this.mine.set(k3(...at), at); this.topPlaced = Math.max(this.topPlaced, at[1]); }
        }
      },
      reskin: (cells) => {
        for (const { at, kind } of cells) { const o = this.kit.edits.own.get(k3(...at)); if (o && !o.placed) { o.kind = kind; o.colour = KIND_HEX[kind]; o.top = undefined; } }
        redraw(this.kit.edits);
      },
      hurt: (id, dir, amount) => { const c = ctxOf(this.kit); c?.creatures().find((q) => q.id === id)?.hurt(dir, amount); },
    };
    const mobs = (): MobRef[] => {
      const c = ctxOf(this.kit); if (!c) return [];
      return c.creatures().map((q: Creature) => { const p = q.root.getWorldPosition(new THREE.Vector3()); return { id: q.id, pos: [p.x, p.y, p.z] as V3, alive: q.alive?.() ?? true }; });
    };
    this.engine = new MountainLift(terrain, sink, mobs, settings);
  }

  /** In Play? (the lab needs the sandbox's world and camera) */
  get live() { return !!ctxOf(this.kit); }

  start() {
    if (this.raf) return;
    this.last = performance.now();
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      const c = ctxOf(this.kit);
      if (!c) return;
      if (this.view.group.parent !== c.scene) c.scene.add(this.view.group);
      const eye = c.camera.getWorldPosition(new THREE.Vector3()), dir = c.camera.getWorldDirection(new THREE.Vector3());
      this.engine.aim = { eye: [eye.x, eye.y, eye.z], dir: [dir.x, dir.y, dir.z] };
      this.engine.step(dt);
      this.view.update(this.engine, dt);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  /* — the mouse, while the pointer is locked to the sandbox (Play) — */
  private locked() { return typeof document !== "undefined" && !!document.pointerLockElement; }
  private onDown = (e: PointerEvent) => {
    if (!this.locked() || (e.button !== 0 && e.button !== 2)) return;
    const used = e.button === 2 ? this.engine.rightDown() : this.engine.leftDown();
    if (used || e.button === 2 || this.engine.state === "gripped") { e.preventDefault(); e.stopImmediatePropagation(); }
    this.onChange?.();
  };
  private onMove = (e: PointerEvent) => {
    /* chorded presses (a second button while one is held) come as pointermove */
    if (!this.locked() || (e.button !== 0 && e.button !== 2)) return;
    const bit = e.button === 0 ? 1 : 2;
    if (e.buttons & bit) this.onDown(e); else this.onUp(e);
  };
  private onUp = (e: PointerEvent) => {
    if (e.button === 0 && this.engine.leftUp()) this.onChange?.();
  };
  private onWheel = (e: WheelEvent) => {
    if (!this.locked()) return;
    const st = this.engine.state;
    if (st === "gripped") { this.engine.scroll(-e.deltaY); e.preventDefault(); e.stopImmediatePropagation(); this.onChange?.(); }
    else if (st === "carrying") { this.engine.set({ carryDistance: this.engine.settings.carryDistance - Math.sign(e.deltaY) * 2 }); e.preventDefault(); e.stopImmediatePropagation(); this.onChange?.(); }
  };
  private noMenu = (e: Event) => { if (this.locked()) e.preventDefault(); };
  mouse(on: boolean) {
    if (on === this.mouseOn || typeof window === "undefined") return;
    this.mouseOn = on;
    const f = on ? window.addEventListener.bind(window) : window.removeEventListener.bind(window);
    f("pointerdown", this.onDown as EventListener, { capture: true });
    f("pointermove", this.onMove as EventListener, { capture: true });
    f("pointerup", this.onUp as EventListener, { capture: true });
    f("wheel", this.onWheel as EventListener, { capture: true, passive: false } as AddEventListenerOptions);
    f("contextmenu", this.noMenu, { capture: true });
  }

  /** Puts the mountain back: the blocks it placed go, the holes it dug fill. */
  resetTerrain() {
    const c = ctxOf(this.kit);
    for (const [k] of this.mine) this.kit.edits.own.delete(k);
    this.mine.clear(); this.topPlaced = -Infinity;
    redraw(this.kit.edits);
    if (c) this.kit.edits.resetTerrain();
    this.engine.reset();
  }

  dispose() { this.stop(); this.mouse(false); this.view.dispose(); }
}
