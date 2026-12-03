/**
 * 🌊 SIMVIEW part 2 (J: "I should have an entire optimally generated sea"): the endless block world drawn round what the
 * camera looks at (`creatures/terrain.ts` decides every block). Cheap by build: one InstancedMesh of blocks and one of
 * plants per 32 × 32 chunk (2 draw calls a chunk, 25 chunks), built once when it comes into reach and dropped (freed)
 * when it is two chunks out; three.js culls the chunks out of view; blocks receive the sun's shadow but cast none; the
 * water is one plane that rides with the camera.
 */
import * as THREE from "three";
import { CHUNK, COLOURS, LAND_WATER, RADIUS, blockAt, chunksAround, columnDepth, heightAt, nearestDry, nearestWater, plantsOf, treesOf, waterAt, type Ground } from "@/features/creatures/terrain";
import { BLOCK_SHADED, GRASS_BLOCK, blockMaterial } from "./mcLook";

/**
 * 🖼 SHOWCASE (J, 2 Dec ~22:45: "also the water isnt the same"): the one water look, the ocean sandbox's, used by every
 * world (the generated sea and land, and every Load place): see-through blue, smooth on top, seen from both sides.
 */
export const WATER = { color: "#2f7fb0", opacity: 0.55, roughness: 0.15 } as const;
export const waterMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: WATER.color, transparent: true, opacity: WATER.opacity, roughness: WATER.roughness, side: THREE.DoubleSide, depthWrite: false });
/** Two crossed planes, 1 block, standing on y 0. */
const CROSS = (() => {
  const a = new THREE.PlaneGeometry(0.9, 1).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2);
  const g = new THREE.BufferGeometry();
  const pos = [...a.attributes.position!.array, ...b.attributes.position!.array], nor = [...a.attributes.normal!.array, ...b.attributes.normal!.array];
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  const idx = Array.from(a.index!.array as ArrayLike<number>), n = a.attributes.position!.count;
  g.setIndex([...idx, ...idx.map((i) => i + n)]);
  return g;
})();
const PLANT_COLOUR: Record<string, string> = { kelp: "#3f7a2e", seagrass: "#5aa042", grass: "#6fae46", bush: "#3e7a2c", tallgrass: "#68a842", poppy: "#d8352a", dandelion: "#f2d33a", cornflower: "#4a6fe0", oxeye: "#eeeee6" };
/** 🖼 SHOWCASE: logs and leaves of the game's oak and birch. */
const TREE_COLOUR = { oak: { log: "#6b5233", leaf: "#4c8a2a" }, birch: { log: "#d9d5c9", leaf: "#6c9c45" } } as const;
const UNDER: Record<string, string> = { sand: "#c4b47a", gravel: "#6f6a66", clay: "#878f9c", grass: "#7a5636", dirt: "#6b4a2e", stone: "#6c6c6c" };

export class GenWorld {
  readonly group = new THREE.Group();
  private chunks = new Map<string, THREE.Object3D>();
  /* 🖼 SHOWCASE: the game's cube look (`mcLook.ts`): face light in the vertex colours, matte */
  private blockMat = blockMaterial();
  private leafMat = blockMaterial();
  private plantMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  readonly water: THREE.Mesh | null = null;
  private at = "";
  built = 0;
  /** 🌊 SIMVIEW2 (J, 2 Dec: "generate as big of an area as i need"): how many chunks out from the middle are built. */
  radius = RADIUS;

  constructor(readonly ground: Ground, readonly seed = 5) {
    this.group.name = `gen_${ground}`;
    /* 🌊 SIMVIEW3: the land has lakes now, so its water plane is drawn too (under dry ground it never shows). */
    this.surface = ground === "sea" ? 0 : LAND_WATER;
    {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(CHUNK, CHUNK).rotateX(-Math.PI / 2), waterMaterial());
      m.name = "gen_water";
      m.scale.set(RADIUS * 2 + 3, 1, RADIUS * 2 + 3);
      this.water = m;
      this.group.add(m);
    }
  }

  /** A bigger or smaller area: chunks out from the middle (1 to 12); built at once round the last spot. */
  setRadius(r: number, x: number, z: number): boolean {
    const n = Math.max(1, Math.min(12, Math.round(r)));
    if (n === this.radius) return false;
    this.radius = n;
    this.water?.scale.set(n * 2 + 3, 1, n * 2 + 3);
    this.at = "";
    return this.follow(x, z);
  }

  /** The ground's top under a spot (a block's top face; whole blocks). */
  groundAt(x: number, z: number): number { return this.top(Math.floor(x), Math.floor(z)); }
  /* 🕷 SPIDERACT (J, 3 Dec: "spit an acidic venom that melts the ground"): blocks eaten off a column's top, by column.
     The ground everything stands on and the drawn blocks both follow it; the scorched top takes the venom's colour. */
  private dug = new Map<string, number>();
  private stale = new Set<string>();
  scorch = "#4a4f22";
  private top(x: number, z: number): number { const h = heightAt(this.ground, x, z, this.seed); return this.dug.size ? h - (this.dug.get(`${x},${z}`) ?? 0) : h; }
  /** How many blocks are eaten off this column. */
  meltedAt(x: number, z: number): number { return this.dug.get(`${Math.floor(x)},${Math.floor(z)}`) ?? 0; }
  /** Eats `by` blocks off a column's top (8 at most in all); drawn at the next `flush`. */
  melt(x: number, z: number, by = 1): boolean {
    const i = Math.floor(x), k = Math.floor(z), key = `${i},${k}`, was = this.dug.get(key) ?? 0;
    if (was >= 8) return false;
    this.dug.set(key, Math.min(8, was + by));
    for (const [a, b] of [[i, k], [i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]] as const) this.stale.add(`${Math.floor(a / CHUNK)},${Math.floor(b / CHUNK)}`);
    return true;
  }
  /** Redraws the chunks whose ground was eaten since the last call; true when any was. */
  flush(): boolean {
    if (!this.stale.size) return false;
    for (const k of this.stale) {
      const old = this.chunks.get(k);
      if (!old) continue;
      const [a, b] = k.split(",").map(Number) as [number, number];
      this.drop(old);
      const c = this.build(a, b); this.chunks.set(k, c); this.group.add(c);
    }
    this.stale.clear();
    return true;
  }
  /** 🌊 SIMVIEW3: the water's top (y) everywhere it is wet. */
  surface = 0;
  /** The water's top over a spot, or null where it is dry. */
  waterAt(x: number, z: number): number | null { return waterAt(this.ground, x, z, this.seed); }
  /** The nearest spot with at least `deep` blocks of water (null: none near). */
  nearestWater(x: number, z: number, deep = 2): [number, number] | null { return nearestWater(this.ground, x, z, deep, 160, this.seed); }
  /** The nearest dry spot (itself when dry). */
  nearestDry(x: number, z: number): [number, number] { return nearestDry(this.ground, x, z, 120, this.seed); }

  /** Chunks round this spot built, far ones freed; the water follows. Cheap when the spot stays in its chunk. */
  follow(x: number, z: number): boolean {
    if (this.water) this.water.position.set(Math.round(x), this.surface, Math.round(z));
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    if (key === this.at) return false;
    this.at = key;
    const want = new Set(chunksAround(x, z, this.radius).map(([a, b]) => `${a},${b}`));
    for (const [k, o] of this.chunks) {
      const [a, b] = k.split(",").map(Number) as [number, number];
      const [ca, cb] = key.split(",").map(Number) as [number, number];
      if (Math.max(Math.abs(a - ca), Math.abs(b - cb)) > this.radius + 1) { this.drop(o); this.chunks.delete(k); }
    }
    for (const k of want) if (!this.chunks.has(k)) { const [a, b] = k.split(",").map(Number) as [number, number]; const c = this.build(a, b); this.chunks.set(k, c); this.group.add(c); }
    return true;
  }

  private build(cx: number, cz: number): THREE.Object3D {
    const g = new THREE.Group();
    g.name = `gen_chunk_${cx}_${cz}`;
    const cols: { x: number; z: number; h: number; d: number; top: string; under: string }[] = [];
    let n = 0;
    for (let i = 0; i < CHUNK; i++) for (let k = 0; k < CHUNK; k++) {
      const x = cx * CHUNK + i, z = cz * CHUNK + k, b = blockAt(this.ground, x, z, this.seed);
      let h = heightAt(this.ground, x, z, this.seed), d = columnDepth(this.ground, x, z, this.seed), top: string = COLOURS[b];
      if (this.dug.size) {
        /* An eaten column: its top lower and scorched, drawn down to its lowest neighbour as it is now (the hole's walls). */
        const own = this.dug.get(`${x},${z}`) ?? 0, low = Math.min(this.top(x + 1, z), this.top(x - 1, z), this.top(x, z + 1), this.top(x, z - 1));
        const bottom = Math.min(h - d, low - 1);
        h -= own; d = Math.max(1, h - bottom);
        if (own) top = this.scorch;
      }
      cols.push({ x, z, h, d, top, under: UNDER[b] ?? COLOURS[b] });
      n += d;
    }
    /* 🖼 SHOWCASE: a grass top is a real grass block (green top, dirt sides); every other block takes its colour */
    const grassN = cols.filter((c) => c.top === COLOURS.grass).length;
    const blocks = new THREE.InstancedMesh(BLOCK_SHADED, this.blockMat, n - grassN);
    const grass = new THREE.InstancedMesh(GRASS_BLOCK, this.blockMat, Math.max(1, grassN));
    grass.count = grassN;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    let j = 0, q = 0;
    for (const col of cols) for (let d = 0; d < col.d; d++) {
      m.makeTranslation(col.x + 0.5, col.h - 0.5 - d, col.z + 0.5);
      if (d === 0 && col.top === COLOURS.grass) { grass.setMatrixAt(q, m); grass.setColorAt(q++, c.set("#ffffff").offsetHSL(0, 0, (((col.x * 7 + col.z * 13) % 5) - 2) * 0.008)); continue; }
      blocks.setMatrixAt(j, m);
      c.set(d === 0 ? col.top : col.under).offsetHSL(0, 0, (((col.x * 7 + col.z * 13) % 5) - 2) * 0.012);
      blocks.setColorAt(j++, c);
    }
    blocks.receiveShadow = true;
    blocks.castShadow = false;
    blocks.computeBoundingSphere();
    blocks.name = "gen_blocks";
    g.add(blocks);
    grass.receiveShadow = true; grass.computeBoundingSphere(); grass.name = "gen_grass";
    g.add(grass);
    const trees = treesOf(this.ground, cx, cz, this.seed).filter((t) => !this.dug.size || !this.dug.has(`${t.x},${t.z}`));
    if (trees.length) {
      const logN = trees.reduce((s, t) => s + t.logs.length, 0), leafN = trees.reduce((s, t) => s + t.leaves.length, 0);
      const logs = new THREE.InstancedMesh(BLOCK_SHADED, this.blockMat, logN), leaves = new THREE.InstancedMesh(BLOCK_SHADED, this.leafMat, leafN);
      let a = 0, b = 0;
      for (const t of trees) {
        for (const [x, y, z] of t.logs) { m.makeTranslation(x + 0.5, y + 0.5, z + 0.5); logs.setMatrixAt(a, m); logs.setColorAt(a++, c.set(TREE_COLOUR[t.kind].log)); }
        for (const [x, y, z] of t.leaves) { m.makeTranslation(x + 0.5, y + 0.5, z + 0.5); leaves.setMatrixAt(b, m); leaves.setColorAt(b++, c.set(TREE_COLOUR[t.kind].leaf).offsetHSL(0, 0, ((((x * 5 + y * 3 + z * 7) % 5) + 5) % 5 - 2) * 0.02)); }
      }
      for (const [im, name] of [[logs, "gen_logs"], [leaves, "gen_leaves"]] as const) { im.castShadow = false; im.receiveShadow = true; /* no shadow pass for trees: frames stay as fast as before */ im.computeBoundingSphere(); im.name = name; g.add(im); }
    }
    const plants = plantsOf(this.ground, cx, cz, this.seed).filter((p) => !this.dug.size || !this.dug.has(`${p.x},${p.z}`));
    const segs = plants.reduce((s, p) => s + p.tall, 0);
    if (segs) {
      const pm = new THREE.InstancedMesh(CROSS, this.plantMat, segs);
      let q = 0;
      for (const p of plants) for (let s = 0; s < p.tall; s++) {
        const wob = ((p.x * 31 + p.z * 17 + s * 7) % 9) / 40;
        m.makeTranslation(p.x + 0.5 + wob, p.y + s, p.z + 0.5 - wob);
        if (p.kind === "seagrass" || p.kind === "grass") m.scale(new THREE.Vector3(0.8, 0.7, 0.8));
        else if (p.kind === "poppy" || p.kind === "dandelion" || p.kind === "cornflower" || p.kind === "oxeye") m.scale(new THREE.Vector3(0.45, 0.6, 0.45));
        pm.setMatrixAt(q, m);
        c.set(PLANT_COLOUR[p.kind] ?? "#4a8a3a").offsetHSL(0, 0, s * 0.01);
        pm.setColorAt(q++, c);
      }
      pm.computeBoundingSphere();
      pm.name = "gen_plants";
      g.add(pm);
    }
    this.built++;
    return g;
  }

  private drop(o: THREE.Object3D) {
    o.removeFromParent();
    o.traverse((x) => { const im = x as THREE.InstancedMesh; if (im.isInstancedMesh) im.dispose(); });
  }

  stats() { return { chunks: this.chunks.size, built: this.built, calls: this.chunks.size * 2 + (this.water ? 1 : 0) }; }

  dispose() {
    for (const o of this.chunks.values()) this.drop(o);
    this.chunks.clear();
    this.blockMat.dispose(); this.leafMat.dispose(); this.plantMat.dispose();
    if (this.water) { this.water.geometry.dispose(); (this.water.material as THREE.Material).dispose(); }
    this.group.removeFromParent();
  }
}
