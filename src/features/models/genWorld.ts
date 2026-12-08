/**
 * 🌊 SIMVIEW part 2 (J: "I should have an entire optimally generated sea"): the endless block world drawn round what the
 * camera looks at (`creatures/terrain.ts` decides every block). Cheap by build: one InstancedMesh of blocks and one of
 * plants per 32 × 32 chunk (2 draw calls a chunk, 25 chunks), built once when it comes into reach and dropped (freed)
 * when it is two chunks out; three.js culls the chunks out of view; blocks receive the sun's shadow but cast none; the
 * water is one plane that rides with the camera.
 *
 * 🌍 ONEWORLD: a drawer of one `World` (`world/world.ts` genWorld): every question about ground and water goes there.
 */
import * as THREE from "three";
import { CHUNK, COLOURS, LAND_WATER, RADIUS, blockAt, chunksAround, columnDepth, heightAt, plantsOf, treesOf, type Ground } from "@/features/creatures/terrain";
import { BLOCK_SHADED, FLOWERS, GRASS_BLOCK, LOG_BOX, blockMaterial, flowerMaterial, leafMaterial } from "./mcLook";
import { LOOK } from "./gameLook";
import { genWorld, type World } from "@/features/world/world";
import { CROSS, dropChunk, plantMaterial, waterMaterial, wobble } from "@/features/world/mesh";
/* 🌍 ONEWORLD: the water look and the plant cross live once in `world/mesh.ts` (placeWorld.ts shares them) */
export { WATER, waterMaterial } from "@/features/world/mesh";

const PLANT_COLOUR: Record<string, string> = { kelp: "#3f7a2e", seagrass: "#5aa042", grass: "#6fae46", bush: "#3e7a2c", tallgrass: "#68a842", poppy: "#d8352a", dandelion: "#f2d33a", cornflower: "#4a6fe0", oxeye: "#eeeee6" };
/** 🖼 SHOWCASE: logs and leaves of the game's oak and birch. */
const TREE_COLOUR = { oak: { log: "#6b5233", leaf: "#4c8a2a" }, birch: { log: "#d9d5c9", leaf: "#6c9c45" } } as const;
const UNDER: Record<string, string> = { sand: "#c4b47a", gravel: "#6f6a66", clay: "#878f9c", grass: "#7a5636", dirt: "#6b4a2e", stone: "#6c6c6c" };

export class GenWorld {
  readonly group = new THREE.Group();
  private chunks = new Map<string, THREE.Object3D>();
  /* 🖼 SHOWCASE: the game's cube look (`mcLook.ts`): face light in the vertex colours, matte */
  private blockMat = blockMaterial();
  /* 🌿 SHADELOOK: cut-out leaves that sway and cast leafy shadows; tufts and flowers cut out too */
  private leafMat = leafMaterial();
  private plantMat = plantMaterial();
  private flowerMat = flowerMaterial();
  readonly water: THREE.Mesh | null = null;
  private at = "";
  built = 0;
  /** 🌊 SIMVIEW2 (J, 2 Dec: "generate as big of an area as i need"): how many chunks out from the middle are built. */
  radius = RADIUS;

  /** 🌍 ONEWORLD: the one World this draws (the player and the creatures ask it). */
  readonly world: World;

  constructor(readonly ground: Ground, readonly seed = 5) {
    this.world = genWorld(ground, seed);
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

  /** 🗺 MAP2: the square of ground that is built, in metres (the chunks round the one the camera is in), or null before the first build. */
  extent(): { x0: number; z0: number; x1: number; z1: number } | null {
    if (!this.at) return null;
    const [a, b] = this.at.split(",").map(Number) as [number, number], r = this.radius;
    return { x0: (a - r) * CHUNK, z0: (b - r) * CHUNK, x1: (a + r + 1) * CHUNK, z1: (b + r + 1) * CHUNK };
  }

  /** 🧹 SANDFIX (J, 6 Dec: fish "all the way outside the rendered world size area"): is this spot on a chunk that is built and drawn? */
  onMap(x: number, z: number): boolean { return this.chunks.has(`${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`); }
  /** The ground's top under a spot (a block's top face; whole blocks). */
  groundAt(x: number, z: number): number { return this.world.heightAt(x, z); }
  /** 🌊 SIMVIEW3: the water's top (y) everywhere it is wet. */
  surface = 0;
  /** The water's top over a spot, or null where it is dry. */
  waterAt(x: number, z: number): number | null { return this.world.waterAt(x, z); }
  /** The nearest spot with at least `deep` blocks of water (null: none near). */
  nearestWater(x: number, z: number, deep = 2): [number, number] | null { return this.world.nearestWater(x, z, deep); }
  /** The nearest dry spot (itself when dry). */
  nearestDry(x: number, z: number): [number, number] { return this.world.nearestDry(x, z); }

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
      const x = cx * CHUNK + i, z = cz * CHUNK + k, h = heightAt(this.ground, x, z, this.seed), d = columnDepth(this.ground, x, z, this.seed), b = blockAt(this.ground, x, z, this.seed);
      cols.push({ x, z, h, d, top: COLOURS[b], under: UNDER[b] ?? COLOURS[b] });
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
    const trees = treesOf(this.ground, cx, cz, this.seed);
    if (trees.length) {
      const logN = trees.reduce((s, t) => s + t.logs.length, 0), leafN = trees.reduce((s, t) => s + t.leaves.length, 0);
      const logs = new THREE.InstancedMesh(LOG_BOX, this.blockMat, logN), leaves = new THREE.InstancedMesh(BLOCK_SHADED, this.leafMat, leafN);
      let a = 0, b = 0;
      for (const t of trees) {
        for (const [x, y, z] of t.logs) { m.makeTranslation(x + 0.5, y + 0.5, z + 0.5); logs.setMatrixAt(a, m); logs.setColorAt(a++, c.set(TREE_COLOUR[t.kind].log)); }
        for (const [x, y, z] of t.leaves) { m.makeTranslation(x + 0.5, y + 0.5, z + 0.5); leaves.setMatrixAt(b, m); leaves.setColorAt(b++, c.set(TREE_COLOUR[t.kind].leaf).offsetHSL(0, 0, ((((x * 5 + y * 3 + z * 7) % 5) + 5) % 5 - 2) * 0.02)); }
      }
      /* 🌿 SHADELOOK (J wants his game's tree shade back): trees cast again; when frames run slow the look steps down and leaves stop casting */
      for (const [im, name] of [[logs, "gen_logs"], [leaves, "gen_leaves"]] as const) { im.castShadow = LOOK.leafShadows; im.receiveShadow = true; im.computeBoundingSphere(); im.name = name; g.add(im); }
    }
    const plants: { kind: string; x: number; y: number; z: number; tall: number }[] = [...plantsOf(this.ground, cx, cz, this.seed)];
    /* 🌿 SHADELOOK (his game's fields are full of short grass): a tuft on about one grass block in five that has nothing on it */
    if (this.ground === "land") {
      const taken = new Set(plants.map((p) => `${p.x},${p.z}`));
      for (const t of trees) for (const [x, , z] of t.logs) taken.add(`${x},${z}`);
      for (const col of cols) {
        if (col.top !== COLOURS.grass || taken.has(`${col.x},${col.z}`)) continue;
        const hsh = ((col.x * 73856093) ^ (col.z * 19349663) ^ this.seed * 83492791) >>> 0;
        if (hsh % 100 < 20) plants.push({ kind: "grass", x: col.x, y: col.h, z: col.z, tall: 1 });
      }
    }
    for (const [mat, pick, name] of [[this.plantMat, (k: string) => !FLOWERS.has(k), "gen_plants"], [this.flowerMat, (k: string) => FLOWERS.has(k), "gen_flowers"]] as const) {
      const mine = plants.filter((p) => pick(p.kind));
      const segs = mine.reduce((s, p) => s + p.tall, 0);
      if (!segs) continue;
      const pm = new THREE.InstancedMesh(CROSS, mat, segs);
      let q = 0;
      for (const p of mine) for (let s = 0; s < p.tall; s++) {
        const wob = ((p.x * 31 + p.z * 17 + s * 7) % 9) / 40;
        m.makeTranslation(p.x + 0.5 + wob, p.y + s, p.z + 0.5 - wob);
        if (p.kind === "seagrass" || p.kind === "grass") m.scale(new THREE.Vector3(0.8, 0.7, 0.8));
        else if (FLOWERS.has(p.kind)) m.scale(new THREE.Vector3(0.7, 0.75, 0.7));
        pm.setMatrixAt(q, m);
        c.set(PLANT_COLOUR[p.kind] ?? "#4a8a3a").offsetHSL(0, 0, s * 0.01 + wobble(p.x, s, p.z, 0.02));
        pm.setColorAt(q++, c);
      }
      pm.computeBoundingSphere();
      pm.name = name;
      g.add(pm);
    }
    this.built++;
    return g;
  }

  private drop(o: THREE.Object3D) { dropChunk(o); /* im.dispose() for each instanced mesh */ }

  stats() { return { chunks: this.chunks.size, built: this.built, calls: this.chunks.size * 2 + (this.water ? 1 : 0) }; }

  dispose() {
    for (const o of this.chunks.values()) this.drop(o);
    this.chunks.clear();
    this.blockMat.dispose(); this.leafMat.dispose(); this.plantMat.dispose(); this.flowerMat.dispose();
    if (this.water) { this.water.geometry.dispose(); (this.water.material as THREE.Material).dispose(); }
    this.group.removeFromParent();
  }
}
