/**
 * 🌳 BIOMES: a real Minecraft place in the sandbox (from `public/places/<id>.json`, see `creatures/place.ts`). Drawn like
 * the generated world: per 16 × 16 chunk one InstancedMesh of the blocks you can see (a face open to air, water or a
 * plant), one of leaves, one of plants (crossed planes) and one of water tops. It answers the same questions as
 * `GenWorld` (ground, water, nearest wet or dry spot), so creatures live in it the same way.
 *
 * 🌍 ONEWORLD: a drawer of one place `World` (`world/world.ts` placeWorld); the plant cross, water top and water look
 * come from the shared mesher (`world/mesh.ts`).
 */
import * as THREE from "three";
import { Place, colourOf, type PlaceFile } from "@/features/creatures/place";
import { STANDIN_KINDS, Standins } from "@/features/creatures/standins";
import { CROSS, WATER_TOP as TOP, dropChunk, plantMaterial, waterMaterial, wobble } from "@/features/world/mesh";
import { placeWorld, type World } from "@/features/world/world";
import { BLOCK_SHADED, GRASS_BLOCK, LOG_BOX, blockMaterial, flowerMaterial, leafMaterial } from "./mcLook";
import { LOOK } from "./gameLook";
import { GLOW } from "@/features/creatures/deepsea";
/** 🌿 SHADELOOK: block names drawn as flowers (stem + coloured head) rather than grass tufts. */
const FLOWER_NAME = /poppy|dandelion|cornflower|daisy|tulip|allium|orchid|bluet|lily_of|rose_bush|sunflower|lilac|peony/;

/** 🌋 GODWALK: how many blocks across each drawn piece is. A wide place in pieces of 16 was 1300 draw calls a frame and took 15 of its 21 ms: past 200 blocks it is drawn in pieces of 64. */
export const pieceSize = (w: number) => (w > 200 ? 64 : 16);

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
  /* 🌿 SHADELOOK: cut-out leaves that sway and cast leafy shadows; tufts and flowers cut out too */
  private leafMat = leafMaterial();
  private plantMat = plantMaterial();
  private flowerMat = flowerMaterial();
  /* 🖼 SHOWCASE: the ocean sandbox's own water (`genWorld.ts` WATER), not a darker copy */
  private waterMat = waterMaterial();
  /* 🌊 DEEPSEA2 (J: "deep dark sea"): magma, lava, sea lanterns, froglights, sea pickles, glow lichen are drawn unlit, so
     far down where the water is near black they are the light, seen through the murk (only made when a place has them) */
  private glowMat: THREE.MeshBasicMaterial | null = null;
  private glowPlantMat: THREE.MeshBasicMaterial | null = null;

  readonly mobs: Standins;
  /** 🌍 ONEWORLD: the one World this draws (the player and the creatures ask it). */
  readonly world: World;
  /** `mobs`: who lives here (seeded places carry their own); the stand-in kinds walk about, the rest are J's models. */
  constructor(file: PlaceFile, kinds?: string[]) {
    this.place = new Place(file, (file as PlaceFile & { cells?: Uint16Array }).cells);
    this.world = placeWorld(this.place, (file as PlaceFile & { seed?: number }).seed ?? 0, y => this.addSupport(y));
    this.group.name = `place_${file.id}`;
    this.radius = Math.ceil(this.place.half / 32);
    const p = this.place, CH = pieceSize(p.w);
    for (let ck = 0; ck * CH < p.d; ck++) for (let ci = 0; ci * CH < p.w; ci++) { const c = this.build(ci, ck); this.chunks.push(c); this.group.add(c); }
    const own = (file as PlaceFile & { mobs?: { kind: string; x: number; z: number }[] }).mobs;
    let spots = (own ?? []).filter(m => STANDIN_KINDS.some(k => k === m.kind)).map(m => {
      const [x, z] = this.nearestDry(m.x, m.z);
      return { kind: m.kind, x, z };
    });
    if (!own && kinds?.length) {
      /* a real place: its kinds set down on dry ground round the middle, two of each */
      spots = kinds.filter(kind => STANDIN_KINDS.some(k => k === kind)).flatMap((kind, n) => [0, 1].map((t) => { const a = n * 1.9 + t * 3.1, r = 10 + t * 8 + n * 2; const at = this.nearestDry(Math.cos(a) * r, Math.sin(a) * r); return { kind, x: at[0], z: at[1] }; }));
    }
    this.mobs = new Standins(spots, (x, z) => this.groundAt(x, z), (x, z) => this.waterAt(x, z) !== null, (x, z) => this.inside(x, z, 2), (x,z) => this.waterAt(x,z));
    this.group.add(this.mobs.group);
  }
  /** Who lives here, by kind (stand-ins and J's creatures). */
  get lives(): string[] { const own = (this.place.f as PlaceFile & { mobs?: { kind: string }[] }).mobs; return [...new Set((own ?? []).map((m) => m.kind))]; }
  step(dt: number, person: { x: number; z: number }, big: { x: number; z: number }[], eye: { x: number; z: number }) { this.mobs.step(dt, person, big, eye); }

  get id() { return this.place.f.id; }
  /** A place has its own size: the slider leaves it. */
  setRadius(_r: number, _x: number, _z: number): boolean { return false; }
  follow(_x: number, _z: number): boolean { return false; }
  groundAt(x: number, z: number): number { return this.world.heightAt(x, z); }
  waterAt(x: number, z: number): number | null { return this.world.waterAt(x, z); }
  /** Inside the place (with a margin), so walkers turn back at its edge. */
  inside(x: number, z: number, margin = 2): boolean { return this.world.inside(x, z, margin); }
  /** 🧹 SANDFIX: is this spot on the place's drawn ground? */
  onMap(x: number, z: number): boolean { return this.world.inside(x, z, 0); }
  nearestWater(x: number, z: number, deep = 2): [number, number] | null { return this.world.nearestWater(x, z, deep); }
  nearestDry(x: number, z: number): [number, number] { return this.world.nearestDry(x, z); }

  private centerWater?: { mesh: THREE.InstancedMesh; index: number };
  private addSupport(y: number) {
    if (this.centerWater) {
      const { mesh, index } = this.centerWater;
      mesh.setMatrixAt(index, new THREE.Matrix4().makeScale(0, 0, 0));
      mesh.instanceMatrix.needsUpdate = true;
    }
    const block = new THREE.InstancedMesh(BLOCK_SHADED, this.blockMat, 1);
    block.name = "place_blocks";
    block.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0.5, y + 0.5, 0.5));
    block.setColorAt(0, new THREE.Color(colourOf("minecraft:stone")));
    block.receiveShadow = true;
    this.chunks.push(block);
    this.group.add(block);
  }

  private build(ci: number, ck: number): THREE.Object3D {
    const p = this.place, g = new THREE.Group(), CH = pieceSize(p.w);
    g.name = `place_chunk_${ci}_${ck}`;
    const open = (i: number, j: number, k: number) => { const kd = p.kind(i, j, k); return kd !== "solid"; };
    const glow: number[] = [], glowPlants: number[] = [], solid: number[] = [], logs: number[] = [], flowers: number[] = [], leaves: number[] = [], plants: number[] = [], water: number[] = [], grassTops: number[] = [];
    const i1 = Math.min(p.w, (ci + 1) * CH), k1 = Math.min(p.d, (ck + 1) * CH);
    // One exposed top per wet column, including seagrass and kelp at the surface.
    for (let k = ck * CH; k < k1; k++) for (let i = ci * CH; i < i1; i++) {
      const top = this.waterAt(i - p.ox, k - p.oz);
      if (top !== null) water.push(i, top - p.yOf(0) - 1, k);
    }
    for (let j = 0; j < p.h; j++) for (let k = ck * CH; k < k1; k++) for (let i = ci * CH; i < i1; i++) {
      const kd = p.kind(i, j, k);
      if (kd === "air" || kd === "water") continue;
      const cell = [i, j, k];
      if (kd === "plant") {
        const nm = p.name(i, j, k);
        /* Avoid stacking detached duplicate grass/fern cross-tufts on top of each other (kelp stays segmented). */
        if (/tall_grass|fern|short_grass|grass$/.test(nm) && !/kelp|seagrass/.test(nm) && p.kind(i, j - 1, k) === "plant" && /tall_grass|fern|grass/.test(p.name(i, j - 1, k))) continue;
        (GLOW.test(nm) ? glowPlants : FLOWER_NAME.test(nm) ? flowers : plants).push(...cell);
      }
      else if (kd === "leaves") { if (open(i + 1, j, k) || open(i - 1, j, k) || open(i, j + 1, k) || open(i, j - 1, k) || open(i, j, k + 1) || open(i, j, k - 1)) leaves.push(...cell); }
      else {
        /* the place's bottom and outer walls stay closed (a cut, not a cliff of open faces): only faces inside count */
        const edge = (a: number, b: number, c: number) => a < 0 || c < 0 || a >= p.w || c >= p.d || b < 0 ? false : open(a, b, c);
        if (edge(i + 1, j, k) || edge(i - 1, j, k) || edge(i, j + 1, k) || (j + 1 >= p.h) || edge(i, j - 1, k) || edge(i, j, k + 1) || edge(i, j, k - 1)) (p.name(i, j, k) === "minecraft:grass_block" && p.kind(i, j + 1, k) !== "solid" ? grassTops : /_(log|wood|stem)$/.test(p.name(i, j, k)) ? logs : GLOW.test(p.name(i, j, k)) ? glow : solid).push(...cell);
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
        if (geo === TOP && x === 0 && z === 0) this.centerWater = { mesh: im, index: q };
        m.makeTranslation(x + 0.5, y + yOff, z + 0.5);
        im.setMatrixAt(q, m);
        if (!tint) continue;
        const nm = p.name(i, j, k);
        c.set(colourOf(nm)).offsetHSL(0, 0, wobble(i, j, k));
        /* grass tops: the side of a grass block reads as dirt under its top */
        if (nm === "minecraft:grass_block" && p.kind(i, j + 1, k) === "solid") c.set("#7a5636");
        im.setColorAt(q, c);
      }
      im.name = name;
      im.receiveShadow = true;
      /* 🌿 SHADELOOK: trees cast (leafy shadows); ground and plants only take */
      im.castShadow = (name === "place_leaves" || name === "place_logs") && LOOK.leafShadows;
      im.computeBoundingSphere();
      g.add(im);
    };
    make(BLOCK_SHADED, this.blockMat, solid, "place_blocks", 0.5);
    make(GRASS_BLOCK, this.blockMat, grassTops, "place_grass", 0.5, false);
    make(LOG_BOX, this.blockMat, logs, "place_logs", 0.5);
    make(BLOCK_SHADED, this.leafMat, leaves, "place_leaves", 0.5);
    make(CROSS, this.plantMat, plants, "place_plants", 0);
    make(CROSS, this.flowerMat, flowers, "place_flowers", 0);
    if (glow.length) make(BLOCK_SHADED, (this.glowMat ??= new THREE.MeshBasicMaterial({ color: 0xffffff, map: this.blockMat.map, vertexColors: true, toneMapped: false, fog: false })), glow, "place_glow", 0.5);
    if (glowPlants.length) make(CROSS, (this.glowPlantMat ??= new THREE.MeshBasicMaterial({ color: 0xffffff, map: this.plantMat.map, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false, fog: false })), glowPlants, "place_glow_plants", 0);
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
    for (const o of this.chunks) dropChunk(o);
    this.chunks = [];
    this.mobs.dispose();
    this.blockMat.dispose(); this.leafMat.dispose(); this.plantMat.dispose(); this.flowerMat.dispose(); this.waterMat.dispose(); this.glowMat?.dispose(); this.glowPlantMat?.dispose();
    this.group.removeFromParent();
  }
}


