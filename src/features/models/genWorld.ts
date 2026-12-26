/**
 * 🌊 SIMVIEW part 2 (J: "I should have an entire optimally generated sea"): the endless block world drawn round what the
 * camera looks at (`creatures/terrain.ts` decides every block). Cheap by build: one InstancedMesh of blocks and one of
 * plants per 32 × 32 chunk (2 draw calls a chunk, 25 chunks), built once when it comes into reach and dropped (freed)
 * when it is two chunks out; three.js culls the chunks out of view; blocks receive the sun's shadow but cast none.
 * 🌍 SANDWORLD (J, note 64: "the water seems to be a level that bleeds over the entire generated world"): water is a
 * square on each wet column of a chunk, built with it, never one plane riding under the whole map and past its edge.
 *
 * 🌍 ONEWORLD: a drawer of one `World` (`world/world.ts` genWorld): every question about ground and water goes there.
 */
import * as THREE from "three";
import { CHUNK, COLOURS, LAND_WATER, RADIUS, blockAt, chunksAround, plantsOf, type Ground } from "@/features/creatures/terrain";
import { BLOCK_SHADED, FLOWERS, GRASS_BLOCK, LOG_BOX, blockMaterial, flowerMaterial, leafMaterial } from "./mcLook";
import { LOOK } from "./gameLook";
import { genWorld, inTreeZone, worldTrees, type TreeZone, type World } from "@/features/world/world";
import { CROSS, WATER_TOP, dropChunk, plantMaterial, waterMaterial, wobble } from "@/features/world/mesh";
/* 🌍 ONEWORLD: the water look and the plant cross live once in `world/mesh.ts` (placeWorld.ts shares them) */
export { WATER, waterMaterial } from "@/features/world/mesh";

const PLANT_COLOUR: Record<string, string> = { kelp: "#3f7a2e", seagrass: "#5aa042", grass: "#6fae46", bush: "#3e7a2c", tallgrass: "#68a842", poppy: "#d8352a", dandelion: "#f2d33a", cornflower: "#4a6fe0", oxeye: "#eeeee6" };
/** 🖼 SHOWCASE: logs and leaves of the game's oak and birch. */
const TREE_COLOUR = { oak: { log: "#6b5233", leaf: "#4c8a2a" }, birch: { log: "#d9d5c9", leaf: "#6c9c45" } } as const;
const UNDER: Record<string, string> = { sand: "#c4b47a", gravel: "#6f6a66", clay: "#878f9c", grass: "#7a5636", dirt: "#6b4a2e", stone: "#6c6c6c" };

// One terrain seed per page, shared by inspection and generated Play worlds.
function pageSeed() {
  if (typeof window === "undefined") return 5;
  const fixed = new URLSearchParams(window.location.search).get("seed");
  if (fixed && /^\d{1,9}$/.test(fixed)) return Number(fixed);
  return crypto.getRandomValues(new Uint32Array(1))[0]! % 1000000000;
}
export const builderSeed = pageSeed();

export class GenWorld {
  readonly group = new THREE.Group();
  private chunks = new Map<string, THREE.Object3D>();
  /* 🖼 SHOWCASE: the game's cube look (`mcLook.ts`): face light in the vertex colours, matte */
  private blockMat = blockMaterial();
  /* 🌿 SHADELOOK: cut-out leaves that sway and cast leafy shadows; tufts and flowers cut out too */
  private leafMat = leafMaterial();
  private plantMat = plantMaterial();
  private flowerMat = flowerMaterial();
  /** 🌍 SANDWORLD: one water look shared by every chunk's water squares (named gen_water). */
  private waterMat = waterMaterial();
  private at = "";
  /** ⚡ ROWSONLY: far chunks still to build, nearest last: one a frame, so crossing a border does not hold a frame for five. */
  private waiting: string[] = [];
  /** Put away for good: nothing is built after this (a late frame would leave chunks nobody frees). */
  private disposed = false;
  built = 0;
  /** 🌊 SIMVIEW2 (J, 2 Dec: "generate as big of an area as i need"): how many chunks out from the middle are built. */
  radius = RADIUS;

  /** 🌍 ONEWORLD: the one World this draws (the player and the creatures ask it). */
  readonly world: World;
  private clearZones: readonly TreeZone[] = [];
  private foliageClearZones: readonly TreeZone[] = [];

  /** Trees (including their crowns) stay within their owning chunk in treesOf.
   * Revisit both footprints so moving or removing a hull restores the old forest. */
  setClearZones(zones: readonly TreeZone[]) {
    const previous = this.clearZones;
    this.clearZones = zones;
    for (const [key, chunk] of this.chunks) {
      const [cx, cz] = key.split(",").map(Number) as [number, number];
      const x = cx * CHUNK, z = cz * CHUNK;
      if (!inTreeZone(previous, x, z, CHUNK) && !inTreeZone(zones, x, z, CHUNK)) continue;
      this.drop(chunk);
      this.add(key);
    }
  }

  /** Clear tall grass, bushes and flowers inside staged showcase footprints (e.g. anvil gun rounds) without removing ground blocks. */
  setFoliageClearZones(zones: readonly TreeZone[]) {
    const previous = this.foliageClearZones;
    /* A -> B -> C asks for the same footprint each time: nothing to build again. */
    if (previous.length === zones.length && previous.every((p, i) => { const z = zones[i]!; return p.minX === z.minX && p.maxX === z.maxX && p.minZ === z.minZ && p.maxZ === z.maxZ; })) return;
    this.foliageClearZones = zones;
    if (this.disposed) return;
    for (const [key, chunk] of this.chunks) {
      const [cx, cz] = key.split(",").map(Number) as [number, number];
      const x = cx * CHUNK, z = cz * CHUNK;
      if (!inTreeZone(previous, x, z, CHUNK) && !inTreeZone(zones, x, z, CHUNK)) continue;
      this.drop(chunk);
      this.add(key);
    }
  }

  constructor(readonly ground: Ground, readonly seed = builderSeed, private readonly preview = false) {
    // In the held-item yard the world scrolls around the player at the origin.
    // Ease short foliage down in both camera sightlines without rebuilding chunks.
    if (preview) for (const mat of [this.plantMat, this.flowerMat]) {
      const wind = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + "-preview";
      mat.onBeforeCompile = (shader,renderer) => {
        wind(shader,renderer);
        shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `
          #ifdef USE_INSTANCING
            vec3 anchor = (modelMatrix * instanceMatrix[3]).xyz;
            float meadow = smoothstep(2.5, 5.8, length(anchor.xz));
            transformed.y *= mix(0.092, 1.0, meadow);
            transformed.xz *= mix(0.48, 1.0, meadow);
          #endif
          #include <project_vertex>`);
      };
    }
    this.world = genWorld(ground, seed, () => this.clearZones);
    this.group.name = `gen_${ground}`;
    /* 🌊 SIMVIEW3: the land has lakes; their top (the water squares are built per chunk, 🌍 SANDWORLD) */
    this.surface = ground === "sea" ? 0 : LAND_WATER;
  }

  /** A bigger or smaller area: chunks out from the middle (1 to 12); built at once round the last spot. */
  setRadius(r: number, x: number, z: number): boolean {
    if (this.disposed || Number.isNaN(r) || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const n = Math.max(1, Math.min(12, Math.round(r)));
    if (n === this.radius) return false;
    this.radius = n;
    this.at = "";
    this.follow(x, z);
    while (this.buildNext());
    return true;
  }

  /** 🗺 MAP2: the square of ground that is built, in metres (the chunks round the one the camera is in), or null before the first build. */
  extent(): { x0: number; z0: number; x1: number; z1: number } | null {
    if (!this.at) return null;
    const [a, b] = this.at.split(",").map(Number) as [number, number], r = this.radius;
    return { x0: (a - r) * CHUNK, z0: (b - r) * CHUNK, x1: (a + r + 1) * CHUNK, z1: (b + r + 1) * CHUNK };
  }

  /** 🧹 SANDFIX (J, 6 Dec: fish "all the way outside the rendered world size area"): is this spot on a chunk that is built and drawn? */
  onMap(x: number, z: number): boolean { const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`; return this.chunks.has(k) || this.waiting.includes(k); }
  /** The ground's top under a spot (a block's top face; whole blocks). */
  groundAt(x: number, z: number): number { return this.world.heightAt(x, z); }
  /** 🌊 SIMVIEW3: the water's top (y) everywhere it is wet. */
  surface = 0;
  /** The water's top over a spot, or null where it is dry. */
  waterAt(x: number, z: number): number | null { return this.world.waterAt(x, z); }
  /** The nearest spot with at least `deep` blocks of water (null: none near). */
  nearestWater(x: number, z: number, deep = 2): [number, number] | null { return this.world.nearestWater(x, z, deep); }
  nearestDry(x: number, z: number): [number, number] {
    const at = this.world.nearestDry(x, z);
    // The held preview adds its own half-block offset to the returned cell.
    return this.preview ? [Math.floor(at[0]), Math.floor(at[1])] : at;
  }

  /** Chunks round this spot built (water with them), far ones freed. Cheap when the spot stays in its chunk. */
  follow(x: number, z: number, whole = false): boolean {
    /* A broken spot (NaN, endless) keeps the ground that is there instead of dropping it all. */
    if (this.disposed || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    if (key === this.at) return this.buildNext();
    this.at = key;
    const first = whole || !this.chunks.size;
    const want = new Set(chunksAround(x, z, this.radius).map(([a, b]) => `${a},${b}`));
    for (const [k, o] of this.chunks) {
      const [a, b] = k.split(",").map(Number) as [number, number];
      const [ca, cb] = key.split(",").map(Number) as [number, number];
      if (Math.max(Math.abs(a - ca), Math.abs(b - cb)) > this.radius + 1) { this.drop(o); this.chunks.delete(k); }
    }
    const [ca, cb] = key.split(",").map(Number) as [number, number];
    const out = (k: string) => { const [a, b] = k.split(",").map(Number) as [number, number]; return Math.max(Math.abs(a - ca), Math.abs(b - cb)); };
    const missing = [...want].filter((k) => !this.chunks.has(k));
    /* The first build, and the ground round the spot itself (a jump far off), are there at once. */
    for (const k of missing) if (first || out(k) <= 1) this.add(k);
    this.waiting = first ? [] : missing.filter((k) => out(k) > 1).sort((a, b) => out(b) - out(a));
    this.buildNext();
    return true;
  }
  private add(k: string) { if (this.disposed) return; const [a, b] = k.split(",").map(Number) as [number, number]; const c = this.build(a, b); this.chunks.set(k, c); this.group.add(c); }
  private buildNext(): boolean {
    if (this.disposed) return false;
    const k = this.waiting.pop();
    if (k === undefined) return false;
    this.add(k);
    return true;
  }

  private build(cx: number, cz: number): THREE.Object3D {
    const g = new THREE.Group();
    g.name = `gen_chunk_${cx}_${cz}`;
    const cols: { x: number; z: number; h: number; d: number; top: string; under: string; wet: number | null }[] = [];
    let n = 0;
    const height = this.world.heightAt;
    for (let i = 0; i < CHUNK; i++) for (let k = 0; k < CHUNK; k++) {
      const x = cx * CHUNK + i, z = cz * CHUNK + k, h = height(x, z), b = blockAt(this.ground, x, z, this.seed);
      const low = Math.min(height(x - 1, z), height(x + 1, z), height(x, z - 1), height(x, z + 1));
      const d = Math.max(1, h - low + 1);
      const t = this.world.waterAt(x + 0.5, z + 0.5);
      cols.push({ x, z, h, d, top: COLOURS[b], under: UNDER[b] ?? COLOURS[b], wet: t !== null && t > h ? t : null });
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
    /* 🌍 SANDWORLD (note 64): a water square on each wet column only, at its water's top */
    const wet = cols.filter((col) => col.wet !== null);
    if (wet.length) {
      const wm = new THREE.InstancedMesh(WATER_TOP, this.waterMat, wet.length);
      wet.forEach((col, i) => { m.makeTranslation(col.x + 0.5, col.wet!, col.z + 0.5); wm.setMatrixAt(i, m); });
      wm.receiveShadow = true; wm.castShadow = false; wm.renderOrder = 1; wm.computeBoundingSphere(); wm.name = "gen_water";
      g.add(wm);
    }
    const trees = worldTrees(this.ground, cx, cz, this.seed, this.clearZones);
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
    const clearPlant = (x: number, z: number) => this.foliageClearZones.length > 0 && inTreeZone(this.foliageClearZones, x, z, 1);
    const plants = plantsOf(this.ground, cx, cz, this.seed).filter(p => p.y === height(p.x, p.z) && !clearPlant(p.x, p.z));
    if (this.preview) for (const p of plants) if (p.kind === "tallgrass" || p.kind === "bush") p.tall = 1;
    /* 🌿 SHADELOOK (his game's fields are full of short grass): a tuft on about one grass block in five that has nothing on it */
    if (this.ground === "land") {
      const taken = new Set(plants.map((p) => `${p.x},${p.z}`));
      for (const t of trees) for (const [x, , z] of t.logs) taken.add(`${x},${z}`);
      for (const col of cols) {
        if (col.top !== COLOURS.grass || taken.has(`${col.x},${col.z}`) || clearPlant(col.x, col.z)) continue;
        const hsh = ((col.x * 73856093) ^ (col.z * 19349663) ^ this.seed * 83492791) >>> 0;
        if (hsh % 100 < (this.preview ? 8 : 20)) plants.push({ kind: "grass", x: col.x, y: col.h, z: col.z, tall: 1 });
      }
    }
    const scale = new THREE.Vector3();
    for (const [mat, pick, name] of [[this.plantMat, (k: string) => !FLOWERS.has(k), "gen_plants"], [this.flowerMat, (k: string) => FLOWERS.has(k), "gen_flowers"]] as const) {
      const mine = plants.filter((p) => pick(p.kind));
      const segs = mine.reduce((s, p) => s + (p.kind === "kelp" ? p.tall : 1), 0);
      if (!segs) continue;
      const pm = new THREE.InstancedMesh(CROSS, mat, segs);
      let q = 0;
      for (const p of mine) {
        if (p.kind === "kelp") {
          for (let s = 0; s < p.tall; s++) {
            const wob = ((p.x * 31 + p.z * 17 + s * 7) % 9) / 40;
            m.makeTranslation(p.x + 0.5 + wob, p.y + s, p.z + 0.5 - wob);
            pm.setMatrixAt(q, m);
            c.set(PLANT_COLOUR[p.kind] ?? "#4a8a3a").offsetHSL(0, 0, s * 0.01 + wobble(p.x, s, p.z, 0.02));
            pm.setColorAt(q++, c);
          }
        } else {
          /* Root multi-block tall grass/bush as ONE continuous scaled tuft instead of stacking detached floating copies! */
          const wob = ((p.x * 31 + p.z * 17) % 9) / 40;
          m.makeTranslation(p.x + 0.5 + wob, p.y, p.z + 0.5 - wob);
          if (p.kind === "seagrass" || p.kind === "grass") m.scale(scale.set(0.82, 0.72, 0.82));
          else if (p.kind === "tallgrass") m.scale(scale.set(0.95, Math.min(1.65, p.tall * 0.78), 0.95));
          else if (p.kind === "bush") m.scale(scale.set(1.12, Math.min(1.55, p.tall * 0.72), 1.12));
          else if (FLOWERS.has(p.kind)) m.scale(scale.set(0.7, 0.75, 0.7));
          pm.setMatrixAt(q, m);
          c.set(PLANT_COLOUR[p.kind] ?? "#4a8a3a").offsetHSL(0, 0, wobble(p.x, 0, p.z, 0.02));
          pm.setColorAt(q++, c);
        }
      }
      pm.computeBoundingSphere();
      pm.name = name;
      g.add(pm);
    }
    this.built++;
    return g;
  }

  private drop(o: THREE.Object3D) { dropChunk(o); /* im.dispose() for each instanced mesh */ }

  stats() { return { chunks: this.chunks.size, built: this.built, calls: this.chunks.size * 3 }; }

  dispose() {
    this.disposed = true;
    this.waiting.length = 0;
    this.foliageClearZones = [];
    this.at = "";
    for (const o of this.chunks.values()) this.drop(o);
    this.chunks.clear();
    this.blockMat.dispose(); this.leafMat.dispose(); this.plantMat.dispose(); this.flowerMat.dispose();
    this.waterMat.dispose();
    this.group.removeFromParent();
  }
}
