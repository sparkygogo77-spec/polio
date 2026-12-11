/**
 * 🦖 BEHAVE (J, 7 Dec: "since the builder has no animals for some reason its inaccurately wandering"): animals in the
 * sandbox, so a hunter has something to look for. They graze or drift, can be hurt and killed; a dead one falls over (on
 * land) or sinks to the bed (in water) and lies there a while as a carcass.
 *
 * 🌫 SANDREAL2 (J, 10 Dec on croc_r3_t1: "the duckbill is way too big have it hunt actual chicken or cow mobs that exist";
 * "i expect real mob spawns and EVERYTHING"): the animals are the game's own mobs at the game's own sizes (cow, pig,
 * sheep, chicken on land; cod, salmon, squid in water), blocky with pixel skins, and they come the game's way: when a
 * chunk (16 x 16 blocks) is first loaded round a creature, one time in ten a pack of four of one kind is set in it (plains
 * weights: sheep 12, pig 10, chicken 10, cow 8), and every 20 s more come back 24 to 64 blocks off while fewer than ten
 * are about (the passive cap). Like the game's animals they stroll (about one walk in six seconds, up to 10 blocks) and
 * only run when hurt (panic for 5 s, at the game's panic speed). The made-up duckbill and fish are gone; a hunter's
 * sheet (`behave.ts`) names which mobs it eats. Clams, carrion and beetles (no mob in the game) are still set round the
 * hunters that eat them.
 */
import * as THREE from "three";
import { sheetOf } from "./behave";
import type { Foe, Other } from "./guest";

export type PreyKind = { habitat: "land" | "water"; size: number; speed: number; colour: number; shape: "walker" | "fish" | "shell" | "lump"; hp: number };
/** Not a mob in the game: set round the hunters that eat them; sizes are against the hunter's own radius. */
export const KINDS: Record<string, PreyKind> = {
  beetle: { habitat: "land", size: 0.3, speed: 1.1, colour: 0x2b3a2a, shape: "lump", hp: 2 },
  clam: { habitat: "water", size: 0.3, speed: 0, colour: 0xb9ad94, shape: "shell", hp: 2 },
  carrion: { habitat: "water", size: 0.5, speed: 0, colour: 0x7a5a52, shape: "lump", hp: 2 },
};

/** A mob of the game: its hitbox in blocks, its health, its walk and panic speeds (blocks a second), how many come in a pack. */
export type Mob = { habitat: "land" | "water"; w: number; h: number; long: number; hp: number; walk: number; panic: number; pack: [number, number]; weight: number };
export const MOBS: Record<string, Mob> = {
  cow: { habitat: "land", w: 0.9, h: 1.4, long: 1.13, hp: 10, walk: 1.0, panic: 2.0, pack: [4, 4], weight: 8 },
  pig: { habitat: "land", w: 0.9, h: 0.9, long: 1.0, hp: 10, walk: 1.25, panic: 1.56, pack: [4, 4], weight: 10 },
  sheep: { habitat: "land", w: 0.9, h: 1.3, long: 1.13, hp: 8, walk: 1.15, panic: 1.44, pack: [4, 4], weight: 12 },
  chicken: { habitat: "land", w: 0.4, h: 0.7, long: 0.5, hp: 4, walk: 1.25, panic: 1.75, pack: [4, 4], weight: 10 },
  cod: { habitat: "water", w: 0.5, h: 0.3, long: 0.6, hp: 3, walk: 1.0, panic: 2.0, pack: [3, 6], weight: 15 },
  salmon: { habitat: "water", w: 0.7, h: 0.4, long: 0.8, hp: 3, walk: 1.2, panic: 2.4, pack: [1, 5], weight: 5 },
  squid: { habitat: "water", w: 0.8, h: 0.8, long: 0.8, hp: 10, walk: 0.8, panic: 1.6, pack: [1, 4], weight: 4 },
};
/** The game's numbers: a chunk, the chance a new chunk gets a pack, the passive and water caps, the refill time. */
export const SPAWN = { chunk: 16, chance: 0.1, near: 4, landCap: 10, waterCap: 10, every: 20, min: 24, max: 64, panicFor: 5, show: 96 };

type World = { ground: (x: number, z: number) => number | null; water: (x: number, z: number) => number | null; onMap?: (x: number, z: number) => boolean };
export type Hunter = { id: string; name: string; at: THREE.Vector3; radius: number; dead: boolean };

/* ---- the mobs' looks: boxes in sixteenths of a block, a pixel skin on each ---- */
const mats = new Map<string, THREE.Material>();
function skin(base: string, spot?: string, share = 0, clump = 1): THREE.Material {
  const key = `${base}|${spot}|${share}|${clump}`;
  let m = mats.get(key);
  if (m) return m;
  let map: THREE.Texture | null = null;
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas"), N = 16;
    c.width = c.height = N;
    const x = c.getContext("2d");
    if (x) {
      let s = key.length * 7919;
      const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const cells = new Map<string, boolean>();
      const col = new THREE.Color();
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const ck = `${Math.floor(i / clump)},${Math.floor(j / clump)}`;
        if (!cells.has(ck)) cells.set(ck, r() < share);
        col.set(spot && cells.get(ck) ? spot : base).multiplyScalar(0.88 + r() * 0.2);
        x.fillStyle = `#${col.getHexString()}`; x.fillRect(i, j, 1, 1);
      }
      map = new THREE.CanvasTexture(c);
      map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace;
    }
  }
  m = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : base, map, roughness: 0.9 });
  m.userData.shared = true;
  mats.set(key, m);
  return m;
}
const P = 1 / 16;
function cube(to: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w * P, h * P, d * P), m);
  b.position.set(x * P, y * P, z * P); b.castShadow = b.receiveShadow = true;
  to.add(b);
  return b;
}
/** A leg hung from its hip, so it can swing. */
function leg(to: THREE.Object3D, legs: THREE.Object3D[], m: THREE.Material, w: number, h: number, x: number, z: number) {
  const hip = new THREE.Group();
  hip.position.set(x * P, h * P, z * P);
  cube(hip, m, w, h, w, 0, -h / 2, 0);
  to.add(hip); legs.push(hip);
}
/** The game's models, near enough: feet at 0, nose to +z. */
function mobBody(kind: string, g: THREE.Group, legs: THREE.Object3D[]) {
  if (kind === "cow") {
    const hide = skin("#443626", "#d8d2c6", 0.35, 3), hoof = skin("#3a2c20", "#d8d2c6", 0.3, 2), horn = skin("#d9d2bd"), nose = skin("#b8aa98"), udder = skin("#e2a3a3");
    cube(g, hide, 12, 10, 18, 0, 17, -1);
    cube(g, hide, 8, 8, 6, 0, 18, 10);
    cube(g, nose, 4, 3, 1, 0, 15.5, 13.5);
    for (const s of [-1, 1]) cube(g, horn, 1, 3, 1, s * 4.5, 23.5, 10);
    cube(g, udder, 4, 1, 6, 0, 11.5, -5);
    for (const [x, z] of [[-3, 6], [3, 6], [-3, -7], [3, -7]]) leg(g, legs, hoof, 4, 12, x!, z!);
  } else if (kind === "pig") {
    const pink = skin("#efa3a3", "#e39494", 0.25), snout = skin("#e07f8a");
    cube(g, pink, 10, 8, 16, 0, 10, -1);
    cube(g, pink, 8, 8, 8, 0, 12, 10);
    cube(g, snout, 4, 3, 1, 0, 10.5, 14.5);
    for (const [x, z] of [[-3, 5], [3, 5], [-3, -7], [3, -7]]) leg(g, legs, pink, 4, 6, x!, z!);
  } else if (kind === "sheep") {
    const wool = skin("#e9ebe8", "#d6d8d4", 0.3), face = skin("#d4b495", "#c4a383", 0.2);
    cube(g, wool, 12, 10, 18, 0, 16, -1);
    cube(g, face, 6, 6, 8, 0, 17, 10);
    cube(g, wool, 7, 2, 6, 0, 20.5, 9);
    for (const [x, z] of [[-3, 6], [3, 6], [-3, -7], [3, -7]]) leg(g, legs, face, 4, 12, x!, z!);
  } else if (kind === "chicken") {
    const white = skin("#f4f4f2", "#e0e0dc", 0.2), beak = skin("#e8a92c"), wattle = skin("#c42020");
    cube(g, white, 6, 6, 8, 0, 8, -1);
    cube(g, white, 4, 6, 3, 0, 12, 4);
    cube(g, beak, 4, 2, 2, 0, 12.5, 6.5);
    cube(g, wattle, 2, 2, 1, 0, 10.5, 6);
    for (const s of [-1, 1]) cube(g, white, 1, 4, 6, s * 3.5, 8.5, -1);
    for (const x of [-1.5, 1.5]) leg(g, legs, beak, 1.5, 5, x, 0);
  } else if (kind === "cod") {
    const body = skin("#b49b6c", "#8c7a52", 0.35), belly = skin("#ddd0b0"), fin = skin("#8c7a52");
    cube(g, body, 2, 4, 7, 0, 0, 0);
    cube(g, belly, 2.1, 1, 6, 0, -1.6, 0);
    cube(g, body, 2, 3, 3, 0, 0, 5);
    cube(g, fin, 0.5, 4, 3, 0, 0, -5);
  } else if (kind === "salmon") {
    const body = skin("#a8402f", "#5f7a45", 0.25), fin = skin("#7b2f24");
    cube(g, body, 3, 5, 8, 0, 0, 1);
    cube(g, body, 3, 4, 5, 0, 0, -5.5);
    cube(g, body, 3, 4, 3, 0, 0, 6.5);
    cube(g, fin, 0.5, 4, 3, 0, 0, -9.5);
    cube(g, fin, 0.5, 2, 3, 0, 3.5, 1);
  } else {
    const ink = skin("#2f4f6c", "#22394f", 0.3);
    cube(g, ink, 12, 16, 12, 0, 8, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; leg(g, legs, ink, 2, 14, Math.sin(a) * 5, Math.cos(a) * 5); }
    for (const l of legs) l.position.y = 0;
  }
}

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
  /** Seconds of panic left (the game: an animal runs for 5 s after a hit). */
  panic = 0;
  /** The game's mob it is, or null for a hunter's own small food. */
  readonly mob: Mob | null;
  private legs: THREE.Object3D[] = [];
  private stride = 0;
  readonly k: PreyKind;
  constructor(readonly id: string, readonly kind: string, k: PreyKind | null, readonly radius: number, readonly owner: string, x: number, y: number, z: number) {
    this.mob = MOBS[kind] ?? null;
    const m = this.mob;
    this.k = k ?? { habitat: m!.habitat, size: 1, speed: m!.walk, colour: 0xffffff, shape: m!.habitat === "water" ? "fish" : "walker", hp: m!.hp };
    this.hp = this.k.hp;
    this.mesh.name = `prey_${kind}`;
    this.mesh.position.set(x, y, z);
    if (m) { mobBody(kind, this.mesh, this.legs); return; }
    const mat = new THREE.MeshStandardMaterial({ color: this.k.colour, roughness: 0.85 }), dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.k.colour).multiplyScalar(0.6), roughness: 0.9 });
    const box = (w: number, h: number, l: number, x0: number, y0: number, z0: number, mm = mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mm); b.position.set(x0, y0, z0); b.castShadow = b.receiveShadow = true; this.mesh.add(b); return b; };
    const r = radius;
    if (this.k.shape === "shell") {
      box(r * 1.1, r * 0.3, r * 0.9, 0, r * 0.15, 0);
      box(r * 1.0, r * 0.12, r * 0.8, 0, r * 0.36, 0, dark);
    } else {
      box(r * 1.1, r * 0.55, r * 1.3, 0, r * 0.28, 0);
      box(r * 0.5, r * 0.3, r * 0.4, 0, r * 0.3, r * 0.75, dark);
    }
  }
  get at(): THREE.Vector3 { return this.mesh.position; }
  /** A blow: true when it kills it. A mob panics (runs) for 5 s after it. */
  hurt(by: number): boolean {
    if (this.dead) return false;
    this.hp -= Math.max(0.5, by);
    if (this.hp > 0) { this.fleeing = true; this.panic = SPAWN.panicFor; this.goal = null; this.pause = 0; return false; }
    this.dead = true; this.spin = 0.4; this.vy = 0; this.goal = null;
    return true;
  }
  /**
   * One frame of its life. Alive: a mob strolls now and then (the game's random stroll) and panics when hurt; a
   * hunter's small food runs from a hunter near it. Dead: topples onto its side (land), or sinks to the bed (water).
   */
  step(dt: number, w: World, hunters: readonly Hunter[], r: () => number) {
    const p = this.mesh.position, g = w.ground(p.x, p.z) ?? p.y, top = w.water(p.x, p.z);
    if (this.dead) {
      this.deadFor += dt;
      /* Its weight tips it on: a fall that speeds up (θ'' ∝ sin θ) and stops with a small bounce on the ground. */
      if (this.tip < 1) { this.spin += (2.5 + 9 * Math.sin(this.tip * Math.PI / 2)) * dt; this.tip = Math.min(1, this.tip + this.spin * dt); if (this.tip >= 1 && this.spin > 1.5) { this.tip = 0.93; this.spin *= -0.25; } }
      if (this.k.habitat === "water") { this.vy = Math.max(-1.5, this.vy - 2 * dt); p.y = Math.max(g, p.y + this.vy * dt); }
      this.mesh.rotation.set(0, this.heading, (Math.PI / 2) * Math.min(1, this.tip));
      for (const l of this.legs) l.rotation.x *= 0.9;
      /* It lies on what is under it: its lowest corner on the ground. */
      if (this.k.habitat === "land" || p.y <= g + 0.01) { this.mesh.updateMatrixWorld(true); const low = new THREE.Box3().setFromObject(this.mesh).min.y; p.y += Math.max(-dt * 12, Math.min(dt * 12, g - low)); }
      return;
    }
    let speed = 0;
    const m = this.mob;
    if (m) {
      this.panic = Math.max(0, this.panic - dt);
      this.fleeing = this.panic > 0;
      if (this.fleeing) {
        /* The game's panic: a new spot up to 5 blocks off whenever it gets there, at its panic speed. */
        if (!this.goal) { const a = r() * Math.PI * 2, d = 2 + r() * 3; this.goal = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d]; }
        speed = m.panic;
      } else {
        /* The game's random stroll: about one walk in 6 s (1 in 120 ticks), to a spot up to 10 blocks off. */
        if (!this.goal && r() < dt / 6) { const a = r() * Math.PI * 2, d = 2 + r() * 8; this.goal = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d]; }
        if (this.goal) speed = m.walk;
      }
    } else {
      const near = hunters.filter((h) => !h.dead && Math.hypot(h.at.x - p.x, h.at.z - p.z) < 8 + h.radius * 3).sort((a, b) => Math.hypot(a.at.x - p.x, a.at.z - p.z) - Math.hypot(b.at.x - p.x, b.at.z - p.z))[0];
      this.fleeing = !!near && this.k.speed > 0;
      if (this.fleeing && near) {
        const dx = p.x - near.at.x, dz = p.z - near.at.z, d = Math.max(0.1, Math.hypot(dx, dz));
        this.goal = [p.x + (dx / d) * 10, p.z + (dz / d) * 10]; speed = this.k.speed * this.radius;
      } else if (this.k.speed > 0) {
        if (this.pause > 0) this.pause -= dt;
        else if (!this.goal) { const a = r() * Math.PI * 2, d = 3 + r() * 6 * this.radius; this.goal = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d]; }
        speed = this.k.speed * this.radius * 0.3;
      }
    }
    let moved = 0;
    if (this.goal && speed > 0) {
      const dx = this.goal[0] - p.x, dz = this.goal[1] - p.z, d = Math.hypot(dx, dz);
      if (d < 0.4) { this.goal = null; this.pause = 2 + r() * 5; }
      else {
        const want = Math.atan2(dx, dz); let turn = want - this.heading; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2;
        this.heading += Math.max(-4 * dt, Math.min(4 * dt, turn));
        const nx = p.x + Math.sin(this.heading) * speed * dt, nz = p.z + Math.cos(this.heading) * speed * dt, wet = w.water(nx, nz), gn = w.ground(nx, nz);
        const depth = wet === null || gn === null ? 0 : wet - gn;
        const onMap = gn !== null && (!w.onMap || w.onMap(nx, nz));
        /* It keeps to its own place: a land animal out of the water and up steps of a block at most (the game's jump),
           a water one in water deep enough. */
        const ok = onMap && (this.k.habitat === "land" ? depth < 0.4 && gn! - g <= 1.01 : depth > (m ? m.h * 1.5 : this.radius * 1.5));
        if (ok) { p.x = nx; p.z = nz; moved = speed; } else { this.goal = null; this.pause = 0.5; }
      }
    }
    const g2 = w.ground(p.x, p.z) ?? g, t2 = w.water(p.x, p.z) ?? top;
    if (this.k.habitat === "water" && t2 !== null) p.y += (g2 + (t2 - g2) * (m ? 0.5 : 0.4) - p.y) * Math.min(1, dt * 2);
    else p.y += (g2 - p.y) * Math.min(1, dt * 8);
    this.mesh.rotation.set(0, this.heading, 0);
    /* Legs swing with the walk (a squid's arms pulse), and come to rest when it stops. */
    this.stride += dt * (moved ? 2 + moved * 4 : 0);
    const swing = moved ? Math.sin(this.stride) * Math.min(0.7, 0.35 + moved * 0.15) : 0;
    this.legs.forEach((l, i) => {
      const want = this.kind === "squid" ? 0.15 + Math.sin(this.stride * 0.6 + 0.5) * 0.25 : (i % 2 === (i >> 1) % 2 ? swing : -swing);
      l.rotation.x += (want - l.rotation.x) * Math.min(1, dt * 12);
    });
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.geometry.dispose(); const mat = mm.material as THREE.Material; if (!mat.userData.shared) mat.dispose(); } });
  }
}

/** The animals of one sandbox: the game's mobs spawned the game's way, and the hunters' own small food round them. */
export class PreyField {
  readonly group = new THREE.Group();
  list: PreyAnimal[] = [];
  private n = 0;
  private seed = 1;
  private r = () => { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; };
  /** Chunks already loaded once (their first pack, if any, is out). */
  private seen = new Set<string>();
  private clock = 0;
  private lastLand = 0;
  private lastWater = 0;
  /** How many of each small food a hunter keeps round it. */
  static PER = 3;
  constructor() { this.group.name = "sim_prey"; }

  /** Loads the chunks round each creature (their packs come in) and keeps the hunters' small food topped up. */
  sync(hunters: readonly Hunter[], w: World) {
    for (const p of [...this.list]) if (p.dead && p.deadFor > 60) { p.dispose(); this.list = this.list.filter((x) => x !== p); }
    const live = hunters.filter((h) => !h.dead);
    /* The game's chunk spawns: each chunk the first time it is near a creature. */
    const C = SPAWN.chunk;
    for (const h of live) {
      const cx = Math.floor(h.at.x / C), cz = Math.floor(h.at.z / C);
      for (let i = -SPAWN.near; i <= SPAWN.near; i++) for (let j = -SPAWN.near; j <= SPAWN.near; j++) {
        const key = `${cx + i},${cz + j}`;
        if (this.seen.has(key)) continue;
        const x0 = (cx + i) * C, z0 = (cz + j) * C;
        if (w.onMap && !w.onMap(x0 + C / 2, z0 + C / 2)) continue;
        this.seen.add(key);
        if (this.chunkRand(cx + i, cz + j) < SPAWN.chance) this.pack("land", x0 + this.r() * C, z0 + this.r() * C, w);
        if (this.chunkRand(cz + j, cx + i) < SPAWN.chance * 2) this.pack("water", x0 + this.r() * C, z0 + this.r() * C, w);
      }
    }
    /* The game's natural spawns: every 20 s while fewer than the cap are about, a pack 24 to 64 blocks off a creature. */
    if (live.length) {
      const about = (hab: "land" | "water") => this.list.filter((p) => !p.dead && p.mob?.habitat === hab && live.some((h) => Math.hypot(h.at.x - p.at.x, h.at.z - p.at.z) < 128)).length;
      for (const hab of ["land", "water"] as const) {
        const last = hab === "land" ? this.lastLand : this.lastWater;
        if (this.clock - last < SPAWN.every || about(hab) >= (hab === "land" ? SPAWN.landCap : SPAWN.waterCap)) continue;
        if (hab === "land") this.lastLand = this.clock; else this.lastWater = this.clock;
        const h = live[Math.floor(this.r() * live.length)]!;
        for (let t = 0; t < 8; t++) {
          const a = this.r() * Math.PI * 2, d = SPAWN.min + this.r() * (SPAWN.max - SPAWN.min);
          if (this.pack(hab, h.at.x + Math.sin(a) * d, h.at.z + Math.cos(a) * d, w)) break;
        }
      }
    }
    /* A hunter's small food that is no mob (beetles, clams, carrion): a few round it, as before. */
    for (const h of live) {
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
  /** The same chunk always rolls the same (a world seed of 1). */
  private chunkRand(a: number, b: number): number {
    let s = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ 0x5bd1e995) >>> 0;
    s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0; s = Math.imul(s ^ (s >>> 13), 3266489909) >>> 0;
    return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
  }
  /** The kind for a pack, by the game's weights for where it is. */
  private pick(hab: "land" | "water"): string {
    const list = Object.entries(MOBS).filter(([, m]) => m.habitat === hab), sum = list.reduce((a, [, m]) => a + m.weight, 0);
    let roll = this.r() * sum;
    for (const [k, m] of list) { roll -= m.weight; if (roll <= 0) return k; }
    return list[0]![0];
  }
  /** A pack round (x, z), the game's way: each one a few blocks from the one before, only where its kind can be. */
  private pack(hab: "land" | "water", x: number, z: number, w: World): boolean {
    const kind = this.pick(hab), m = MOBS[kind]!;
    const size = m.pack[0] + Math.floor(this.r() * (m.pack[1] - m.pack[0] + 1));
    let px = x, pz = z, made = 0;
    for (let i = 0; i < size * 4 && made < size; i++) {
      const g = w.ground(px, pz), top = w.water(px, pz);
      const fits = g !== null && (!w.onMap || w.onMap(px, pz)) && (hab === "land" ? top === null || top - g < 0.2 : top !== null && top - g > m.h * 2);
      if (fits) {
        const y = hab === "land" ? g! : g! + (top! - g!) * 0.5;
        const p = new PreyAnimal(`prey:${kind}:${++this.n}`, kind, null, Math.max(m.w, m.long) / 2, "world", px, y, pz);
        p.heading = this.r() * Math.PI * 2;
        this.group.add(p.mesh); this.list.push(p); made++;
      }
      px += Math.floor(this.r() * 5) - Math.floor(this.r() * 5); pz += Math.floor(this.r() * 5) - Math.floor(this.r() * 5);
    }
    return made > 0;
  }
  /** Somewhere for a hunter's small food: 18 to 40 blocks (and a few body lengths) from it, where its kind lives. */
  private spotFor(h: Hunter, k: PreyKind, w: World): [number, number, number] | null {
    for (let t = 0; t < 24; t++) {
      const a = this.r() * Math.PI * 2, d = 18 + h.radius * 3 + this.r() * 22;
      const x = h.at.x + Math.sin(a) * d, z = h.at.z + Math.cos(a) * d, g = w.ground(x, z), top = w.water(x, z);
      if (g === null || (w.onMap && !w.onMap(x, z))) continue;
      const depth = top === null ? 0 : top - g;
      if (k.habitat === "land" ? depth < 0.2 : depth > Math.max(1.5, h.radius * k.size * 2)) return [x, g, z];
    }
    return null;
  }
  /** One frame for all; `eye` (the camera) hides those far off, like the game's render distance. */
  step(dt: number, w: World, hunters: readonly Hunter[], eye?: { x: number; z: number }) {
    this.clock += dt;
    for (const p of this.list) {
      p.step(dt, w, hunters, this.r);
      if (eye) p.mesh.visible = Math.hypot(p.at.x - eye.x, p.at.z - eye.z) < SPAWN.show;
    }
  }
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
  dispose() { for (const p of this.list) p.dispose(); this.list = []; this.seen.clear(); this.group.removeFromParent(); }
  /** 💬 SANDWORDS: a new place is loaded: the animals of the old ground go, and its chunks load afresh (their packs come in). */
  reset() { for (const p of this.list) { this.group.remove(p.mesh); p.dispose(); } this.list = []; this.seen.clear(); }
}

/** One field per sandbox scene. */
const fields = new WeakMap<THREE.Object3D, PreyField>();
export function preyFieldOf(scene: THREE.Object3D): PreyField {
  let f = fields.get(scene);
  if (!f) { f = new PreyField(); fields.set(scene, f); scene.add(f.group); }
  return f;
}
