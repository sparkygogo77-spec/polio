/**
 * 🦖 BEHAVE (J, 7 Dec: "since the builder has no animals for some reason its inaccurately wandering"): simple prey
 * animals in the sandbox, so a hunter has something to look for. Each hunter's sheet (`behave.ts`) names its food; a
 * few of those are kept round it (duckbills for the T-rex, fish for the kraken, clams and carrion for a crab, beetles for
 * the spider). They graze or drift, run from a hunter that comes near, can be hurt and killed; a dead one falls over (on
 * land) or sinks to the bed (in water) and lies there a while as a carcass, then a fresh one comes in further off.
 */
import * as THREE from "three";
import { sheetOf } from "./behave";
import type { Foe, Other } from "./guest";

export type PreyKind = { habitat: "land" | "water"; size: number; speed: number; colour: number; shape: "walker" | "fish" | "shell" | "lump"; hp: number };
/** Sizes are against the hunter's own radius (a duckbill is most of a T-rex, a beetle a scrap for a spider). */
export const KINDS: Record<string, PreyKind> = {
  duckbill: { habitat: "land", size: 0.75, speed: 2.4, colour: 0x8f7d57, shape: "walker", hp: 10 },
  beetle: { habitat: "land", size: 0.3, speed: 1.1, colour: 0x2b3a2a, shape: "lump", hp: 2 },
  fish: { habitat: "water", size: 0.35, speed: 2.6, colour: 0x7f9bb0, shape: "fish", hp: 3 },
  clam: { habitat: "water", size: 0.3, speed: 0, colour: 0xb9ad94, shape: "shell", hp: 2 },
  carrion: { habitat: "water", size: 0.5, speed: 0, colour: 0x7a5a52, shape: "lump", hp: 2 },
};

type World = { ground: (x: number, z: number) => number | null; water: (x: number, z: number) => number | null };
export type Hunter = { id: string; name: string; at: THREE.Vector3; radius: number; dead: boolean };

export class PreyAnimal {
  readonly mesh = new THREE.Group();
  heading = 0;
  hp: number;
  dead = false;
  /** Seconds since it died (a carcass is cleared after a while). */
  deadFor = 0;
  /** How far it has toppled (0 standing, 1 on its side) and how fast. */
  tip = 0;
  private spin = 0;
  vy = 0;
  goal: [number, number] | null = null;
  pause = 0;
  fleeing = false;
  constructor(readonly id: string, readonly kind: string, readonly k: PreyKind, readonly radius: number, readonly owner: string, x: number, y: number, z: number) {
    this.hp = k.hp;
    this.mesh.name = `prey_${kind}`;
    this.mesh.position.set(x, y, z);
    const mat = new THREE.MeshStandardMaterial({ color: k.colour, roughness: 0.85 }), dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(k.colour).multiplyScalar(0.6), roughness: 0.9 });
    const box = (w: number, h: number, l: number, x0: number, y0: number, z0: number, m = mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x0, y0, z0); b.castShadow = b.receiveShadow = true; this.mesh.add(b); return b; };
    const r = radius;
    if (k.shape === "walker") {
      /* A duckbill: body, tail, neck and head, two strong hind legs and two short front ones. */
      box(r * 0.7, r * 0.6, r * 1.2, 0, r * 0.95, 0);
      box(r * 0.3, r * 0.3, r * 1.0, 0, r * 0.95, -r * 1.05, dark);
      box(r * 0.25, r * 0.5, r * 0.25, 0, r * 1.25, r * 0.65);
      box(r * 0.3, r * 0.22, r * 0.5, 0, r * 1.5, r * 0.85, dark);
      for (const s of [-1, 1]) { box(r * 0.18, r * 0.7, r * 0.22, s * r * 0.22, r * 0.35, -r * 0.15, dark); box(r * 0.1, r * 0.35, r * 0.1, s * r * 0.2, r * 0.5, r * 0.45, dark); }
    } else if (k.shape === "fish") {
      box(r * 0.4, r * 0.5, r * 1.4, 0, 0, 0);
      box(r * 0.08, r * 0.45, r * 0.35, 0, 0, -r * 0.85, dark);
    } else if (k.shape === "shell") {
      box(r * 1.1, r * 0.3, r * 0.9, 0, r * 0.15, 0);
      box(r * 1.0, r * 0.12, r * 0.8, 0, r * 0.36, 0, dark);
    } else {
      box(r * 1.1, r * 0.55, r * 1.3, 0, r * 0.28, 0);
      box(r * 0.5, r * 0.3, r * 0.4, 0, r * 0.3, r * 0.75, dark);
    }
  }
  get at(): THREE.Vector3 { return this.mesh.position; }
  /** A blow: true when it kills it. */
  hurt(by: number): boolean {
    if (this.dead) return false;
    this.hp -= Math.max(0.5, by);
    if (this.hp > 0) { this.fleeing = true; return false; }
    this.dead = true; this.spin = 0.4; this.vy = 0; this.goal = null;
    return true;
  }
  /**
   * One frame of its life. Alive: grazes from spot to spot near where it was set out, and runs from a hunter near it.
   * Dead: topples under its own weight onto its side (land), or sinks and settles on the bed (water).
   */
  step(dt: number, w: World, hunters: readonly Hunter[], r: () => number) {
    const p = this.mesh.position, g = w.ground(p.x, p.z) ?? p.y, top = w.water(p.x, p.z);
    if (this.dead) {
      this.deadFor += dt;
      /* Its weight tips it on: a fall that speeds up (θ'' ∝ sin θ) and stops with a small bounce on the ground. */
      if (this.tip < 1) { this.spin += (2.5 + 9 * Math.sin(this.tip * Math.PI / 2)) * dt; this.tip = Math.min(1, this.tip + this.spin * dt); if (this.tip >= 1 && this.spin > 1.5) { this.tip = 0.93; this.spin *= -0.25; } }
      if (this.k.habitat === "water") { this.vy = Math.max(-1.5, this.vy - 2 * dt); p.y = Math.max(g, p.y + this.vy * dt); }
      this.mesh.rotation.set(0, this.heading, (Math.PI / 2) * Math.min(1, this.tip));
      /* It lies on what is under it: its lowest corner on the ground. */
      if (this.k.habitat === "land" || p.y <= g + 0.01) { this.mesh.updateMatrixWorld(true); const low = new THREE.Box3().setFromObject(this.mesh).min.y; p.y += Math.max(-dt * 12, Math.min(dt * 12, g - low)); }
      return;
    }
    const near = hunters.filter((h) => !h.dead && Math.hypot(h.at.x - p.x, h.at.z - p.z) < 8 + h.radius * 3).sort((a, b) => Math.hypot(a.at.x - p.x, a.at.z - p.z) - Math.hypot(b.at.x - p.x, b.at.z - p.z))[0];
    this.fleeing = !!near && this.k.speed > 0;
    let speed = 0;
    if (this.fleeing && near) {
      const dx = p.x - near.at.x, dz = p.z - near.at.z, d = Math.max(0.1, Math.hypot(dx, dz));
      this.goal = [p.x + (dx / d) * 10, p.z + (dz / d) * 10]; speed = this.k.speed * this.radius;
    } else if (this.k.speed > 0) {
      if (this.pause > 0) this.pause -= dt;
      else if (!this.goal) { const a = r() * Math.PI * 2, d = 3 + r() * 6 * this.radius; this.goal = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d]; }
      speed = this.k.speed * this.radius * 0.3;
    }
    if (this.goal && speed > 0) {
      const dx = this.goal[0] - p.x, dz = this.goal[1] - p.z, d = Math.hypot(dx, dz);
      if (d < 0.5) { this.goal = null; this.pause = 2 + r() * 5; }
      else {
        const want = Math.atan2(dx, dz); let turn = want - this.heading; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2;
        this.heading += Math.max(-3 * dt, Math.min(3 * dt, turn));
        const nx = p.x + Math.sin(this.heading) * speed * dt, nz = p.z + Math.cos(this.heading) * speed * dt, wet = w.water(nx, nz), gn = w.ground(nx, nz);
        const depth = wet === null || gn === null ? 0 : wet - gn;
        /* It keeps to its own place: a land animal out of the water, a fish in it. */
        if (this.k.habitat === "land" ? depth < 0.4 : depth > this.radius * 1.5) { p.x = nx; p.z = nz; } else { this.goal = null; this.pause = 0.5; }
      }
    }
    const g2 = w.ground(p.x, p.z) ?? g, t2 = w.water(p.x, p.z) ?? top;
    if (this.k.habitat === "water" && this.k.shape === "fish" && t2 !== null) p.y += (g2 + (t2 - g2) * 0.4 - p.y) * Math.min(1, dt * 2);
    else p.y += (g2 - p.y) * Math.min(1, dt * 8);
    this.mesh.rotation.set(0, this.heading, 0);
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}

/** The prey of one sandbox: set out round each hunter by its sheet, kept topped up. */
export class PreyField {
  readonly group = new THREE.Group();
  list: PreyAnimal[] = [];
  private n = 0;
  private seed = 1;
  private r = () => { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; };
  /** How many of each food a hunter keeps round it. */
  static PER = 3;
  constructor() { this.group.name = "sim_prey"; }

  /** Sets out prey for each hunter whose sheet names a food (and clears carcasses a minute old). */
  sync(hunters: readonly Hunter[], w: World) {
    for (const p of [...this.list]) if (p.dead && p.deadFor > 60) { p.dispose(); this.list = this.list.filter((x) => x !== p); }
    for (const h of hunters) {
      if (h.dead) continue;
      const sh = sheetOf(h.name);
      if (!sh || sh.hunter < 0.3) continue;
      for (const food of sh.food) {
        const k = KINDS[food];
        if (!k) continue;
        const mine = this.list.filter((p) => p.owner === h.id && p.kind === food && !p.dead).length;
        for (let i = mine; i < PreyField.PER; i++) {
          const spot = this.spotFor(h, k, w);
          if (!spot) break;
          const radius = Math.max(0.25, h.radius * k.size);
          const p = new PreyAnimal(`prey:${food}:${++this.n}`, food, k, radius, h.id, spot[0], spot[1], spot[2]);
          p.heading = this.r() * Math.PI * 2;
          this.group.add(p.mesh); this.list.push(p);
        }
      }
    }
  }
  /** Somewhere for a new one: 18 to 40 blocks (and a few body lengths) from its hunter, where its kind lives. */
  private spotFor(h: Hunter, k: PreyKind, w: World): [number, number, number] | null {
    for (let t = 0; t < 24; t++) {
      const a = this.r() * Math.PI * 2, d = 18 + h.radius * 3 + this.r() * 22;
      const x = h.at.x + Math.sin(a) * d, z = h.at.z + Math.cos(a) * d, g = w.ground(x, z), top = w.water(x, z);
      if (g === null) continue;
      const depth = top === null ? 0 : top - g;
      if (k.habitat === "land" ? depth < 0.2 : depth > Math.max(1.5, h.radius * k.size * 2)) return [x, k.shape === "fish" && top !== null ? g + (top - g) * 0.4 : g, z];
    }
    return null;
  }
  step(dt: number, w: World, hunters: readonly Hunter[]) { for (const p of this.list) p.step(dt, w, hunters, this.r); }
  /** As the others see them (a carcass is dead). */
  others(): Other[] { return this.list.map((p) => ({ id: p.id, name: p.kind, at: p.at.clone(), radius: p.radius, dead: p.dead, hunter: 0 })); }
  foe(id: string): Foe | null {
    const p = this.list.find((x) => x.id === id);
    if (!p) return null;
    return { id, at: () => (this.list.includes(p) ? p.at.clone() : null), radius: () => p.radius, hurt: (by) => p.hurt(by), dead: () => p.dead, parts: () => ["body"] };
  }
  /** Tests and the pane: how many, alive and dead, by kind. */
  census(): Record<string, { alive: number; dead: number }> {
    const o: Record<string, { alive: number; dead: number }> = {};
    for (const p of this.list) { const c = (o[p.kind] ??= { alive: 0, dead: 0 }); if (p.dead) c.dead++; else c.alive++; }
    return o;
  }
  dispose() { for (const p of this.list) p.dispose(); this.list = []; this.group.removeFromParent(); }
}

/** One field per sandbox scene. */
const fields = new WeakMap<THREE.Object3D, PreyField>();
export function preyFieldOf(scene: THREE.Object3D): PreyField {
  let f = fields.get(scene);
  if (!f) { f = new PreyField(); fields.set(scene, f); scene.add(f.group); }
  return f;
}
