/**
 * 🌳 BIOMES: a real Minecraft place in the sandbox (from `public/places/<id>.json`, see `creatures/place.ts`). Drawn like
 * the generated world: per 16 × 16 chunk one InstancedMesh of the blocks you can see (a face open to air, water or a
 * plant), one of leaves, one of plants (crossed planes) and one of water tops. It answers the same questions as
 * `GenWorld` (ground, water, nearest wet or dry spot), so creatures live in it the same way.
 */
import * as THREE from "three";
import { Place, colourOf, type PlaceFile } from "@/features/creatures/place";
import { Standins } from "@/features/creatures/standins";
import { waterMaterial } from "./genWorld";
import { BLOCK_SHADED, GRASS_BLOCK, blockMaterial } from "./mcLook";

/** 🖼 SHOWCASE: a water top: one flat square at the water's surface (no sides, so neighbours never stack into a dark grid). */
const TOP = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const CROSS = (() => {
  const a = new THREE.PlaneGeometry(0.9, 1).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a.attributes.position!.array, ...b.attributes.position!.array], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([...a.attributes.normal!.array, ...b.attributes.normal!.array], 3));
  const idx = Array.from(a.index!.array as ArrayLike<number>), n = a.attributes.position!.count;
  g.setIndex([...idx, ...idx.map((i) => i + n)]);
  return g;
})();
const CH = 16;

export class PlaceWorld {
  readonly group = new THREE.Group();
  readonly ground = "place";
  readonly place: Place;
  readonly water: THREE.Mesh | null = null;
  surface = 0;
  radius: number;
  built = 0;
  private chunks: THREE.Object3D[] = [];
  /* 🖼 SHOWCASE (J, 22:55: "more realistic looking landscape like in the game"): the game's cube look (`mcLook.ts`) */
  private blockMat = blockMaterial();
  private leafMat = blockMaterial({ transparent: true, opacity: 0.94 });
  private plantMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  /* 🖼 SHOWCASE: the ocean sandbox's own water (`genWorld.ts` WATER), not a darker copy */
  private waterMat = waterMaterial();

  readonly mobs: Standins;
  /** `mobs`: who lives here (seeded places carry their own); the stand-in kinds walk about, the rest are J's models. */
  constructor(file: PlaceFile, kinds?: string[]) {
    this.place = new Place(file, (file as PlaceFile & { cells?: Uint16Array }).cells);
    this.group.name = `place_${file.id}`;
    this.radius = Math.ceil(this.place.half / 32);
    const p = this.place;
    for (let ck = 0; ck * CH < p.d; ck++) for (let ci = 0; ci * CH < p.w; ci++) { const c = this.build(ci, ck); this.chunks.push(c); this.group.add(c); }
    const own = (file as PlaceFile & { mobs?: { kind: string; x: number; z: number }[] }).mobs;
    let spots = own ?? [];
    if (!own && kinds?.length) {
      /* a real place: its kinds set down on dry ground round the middle, two of each */
      spots = kinds.flatMap((kind, n) => [0, 1].map((t) => { const a = n * 1.9 + t * 3.1, r = 10 + t * 8 + n * 2; const at = this.nearestDry(Math.cos(a) * r, Math.sin(a) * r); return { kind, x: at[0], z: at[1] }; }));
    }
    this.mobs = new Standins(spots, (x, z) => this.groundAt(x, z), (x, z) => this.waterAt(x, z) !== null, (x, z) => this.inside(x, z, 2));
    this.group.add(this.mobs.group);
  }
  /** Who lives here, by kind (stand-ins and J's creatures). */
  get lives(): string[] { const own = (this.place.f as PlaceFile & { mobs?: { kind: string }[] }).mobs; return [...new Set((own ?? []).map((m) => m.kind))]; }
  step(dt: number, person: { x: number; z: number }, big: { x: number; z: number }[], eye: { x: number; z: number }) { this.mobs.step(dt, person, big, eye); }

  get id() { return this.place.f.id; }
  /** A place has its own size: the slider leaves it. */
  setRadius(_r: number, _x: number, _z: number): boolean { return false; }
  follow(_x: number, _z: number): boolean { return false; }
  groundAt(x: number, z: number): number { return this.place.groundAt(x, z); }
  waterAt(x: number, z: number): number | null { return this.place.waterAt(x, z); }
  /** Inside the place (with a margin), so walkers turn back at its edge. */
  inside(x: number, z: number, margin = 2): boolean { const h = this.place.half - margin; return Math.abs(x) < h && Math.abs(z) < h; }
  nearestWater(x: number, z: number, deep = 2): [number, number] | null {
    return this.spiral(x, z, (a, b) => { const t = this.waterAt(a, b); return t !== null && t - this.groundAt(a, b) >= deep; });
  }
  nearestDry(x: number, z: number): [number, number] {
    return this.spiral(x, z, (a, b) => this.waterAt(a, b) === null && this.inside(a, b, 3)) ?? [0, 0];
  }
  private spiral(x: number, z: number, ok: (x: number, z: number) => boolean): [number, number] | null {
    const R = Math.ceil(this.place.half);
    for (let r = 0; r <= R * 2; r++) for (let a = -r; a <= r; a++) for (const [dx, dz] of [[a, -r], [a, r], [-r, a], [r, a]] as const) {
      const px = Math.floor(x) + dx + 0.5, pz = Math.floor(z) + dz + 0.5;
      if (!this.inside(px, pz, 1)) continue;
      if (ok(px, pz)) return [px, pz];
    }
    return null;
  }

  private build(ci: number, ck: number): THREE.Object3D {
    const p = this.place, g = new THREE.Group();
    g.name = `place_chunk_${ci}_${ck}`;
    const open = (i: number, j: number, k: number) => { const kd = p.kind(i, j, k); return kd !== "solid"; };
    const solid: number[] = [], leaves: number[] = [], plants: number[] = [], water: number[] = [], grassTops: number[] = [];
    const i1 = Math.min(p.w, (ci + 1) * CH), k1 = Math.min(p.d, (ck + 1) * CH);
    for (let j = 0; j < p.h; j++) for (let k = ck * CH; k < k1; k++) for (let i = ci * CH; i < i1; i++) {
      const kd = p.kind(i, j, k);
      if (kd === "air") continue;
      const cell = [i, j, k];
      if (kd === "plant") plants.push(...cell);
      else if (kd === "water") { if (p.kind(i, j + 1, k) !== "water" && !(p.kind(i, j + 1, k) === "plant")) water.push(...cell); }
      else if (kd === "leaves") { if (open(i + 1, j, k) || open(i - 1, j, k) || open(i, j + 1, k) || open(i, j - 1, k) || open(i, j, k + 1) || open(i, j, k - 1)) leaves.push(...cell); }
      else {
        /* the place's bottom and outer walls stay closed (a cut, not a cliff of open faces): only faces inside count */
        const edge = (a: number, b: number, c: number) => a < 0 || c < 0 || a >= p.w || c >= p.d || b < 0 ? false : open(a, b, c);
        if (edge(i + 1, j, k) || edge(i - 1, j, k) || edge(i, j + 1, k) || (j + 1 >= p.h) || edge(i, j - 1, k) || edge(i, j, k + 1) || edge(i, j, k - 1)) (p.name(i, j, k) === "minecraft:grass_block" && p.kind(i, j + 1, k) !== "solid" ? grassTops : solid).push(...cell);
      }
    }
    const m = new THREE.Matrix4(), c = new THREE.Color();
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, cells: number[], name: string, yOff = 0, tint = true) => {
      const n = cells.length / 3;
      if (!n) return;
      const im = new THREE.InstancedMesh(geo, mat, n);
      for (let q = 0; q < n; q++) {
        const i = cells[q * 3]!, j = cells[q * 3 + 1]!, k = cells[q * 3 + 2]!;
        const x = i - p.ox, y = p.yOf(j), z = k - p.oz;
        m.makeTranslation(x + 0.5, y + yOff, z + 0.5);
        im.setMatrixAt(q, m);
        if (!tint) continue;
        const nm = p.name(i, j, k);
        c.set(colourOf(nm)).offsetHSL(0, 0, ((((i * 7 + k * 13 + j * 5) % 5) + 5) % 5 - 2) * 0.012);
        /* grass tops: the side of a grass block reads as dirt under its top */
        if (nm === "minecraft:grass_block" && p.kind(i, j + 1, k) === "solid") c.set("#7a5636");
        im.setColorAt(q, c);
      }
      im.name = name;
      im.receiveShadow = true;
      im.castShadow = false;
      im.computeBoundingSphere();
      g.add(im);
    };
    make(BLOCK_SHADED, this.blockMat, solid, "place_blocks", 0.5);
    make(GRASS_BLOCK, this.blockMat, grassTops, "place_grass", 0.5, false);
    make(BLOCK_SHADED, this.leafMat, leaves, "place_leaves", 0.5);
    make(CROSS, this.plantMat, plants, "place_plants", 0);
    /* 🖼 SHOWCASE: water tops at the block's top, untinted (the block colour times the water's blue made it navy) */
    make(TOP, this.waterMat, water, "place_water", 1, false);
    this.built++;
    return g;
  }

  stats() {
    let calls = 0;
    for (const c of this.chunks) calls += c.children.length;
    return { chunks: this.chunks.length, built: this.built, calls };
  }

  /** Tests: what kinds of blocks this place holds (block name → count). */
  census() { return this.place.census(); }

  dispose() {
    for (const o of this.chunks) { o.removeFromParent(); o.traverse((x) => { const im = x as THREE.InstancedMesh; if (im.isInstancedMesh) im.dispose(); }); }
    this.chunks = [];
    this.mobs.dispose();
    this.blockMat.dispose(); this.leafMat.dispose(); this.plantMat.dispose(); this.waterMat.dispose();
    this.group.removeFromParent();
  }
}


