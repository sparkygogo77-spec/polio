/** Bounded instanced block shards, dust and glints for shots and blasts. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { atlasUv, TILE } from "../models/gameLook.ts";
import { GRASS_TOP, shadedBox } from "../models/mcLook.ts";
import { materialOf, type Material } from "./shred.ts";

const dirt = materialOf("dirt").colour;
const capped = (name: string) => /^(?:gen_)?(?:grass|snowy[ _-]?grass|mycelium|podzol)(?:_block)?$/i.test(name);

/** One vertex-coloured copy of each soil material, kept for as long as the material it copies. */
const soilMaterials = new Map<string, THREE.Material>();
function soilMaterial(base: THREE.Material) {
  let copy = soilMaterials.get(base.uuid);
  if (!copy) {
    const made = copy = base.clone();
    soilMaterials.set(base.uuid, made);
    const gone = () => { base.removeEventListener("dispose", gone); soilMaterials.delete(base.uuid); made.dispose(); };
    base.addEventListener("dispose", gone);
  } else if (copy.userData.soilOf === base.version) return copy;
  else copy.copy(base);
  copy.vertexColors = true;
  copy.userData.soilOf = base.version;
  copy.needsUpdate = true;
  return copy;
}

/** Crop each face to its place in the original cube, in Three's +X,-X,+Y,-Y,+Z,-Z order. */
function soilBox(matrix: THREE.Matrix4, origin: THREE.Vector3, textured: boolean, cap: string) {
  const center = new THREE.Vector3().setFromMatrixPosition(matrix).sub(origin).addScalar(.5);
  const half = new THREE.Vector3().setFromMatrixScale(matrix).multiplyScalar(.5);
  const lo = center.clone().sub(half), hi = center.add(half);
  const side = lo.y >= .75 ? TILE.grassSide : TILE.dirt;
  const tiles = [hi.x === 1 ? side : TILE.dirt, lo.x === 0 ? side : TILE.dirt,
    hi.y === 1 ? TILE.grassTop : TILE.dirt, TILE.dirt,
    hi.z === 1 ? side : TILE.dirt, lo.z === 0 ? side : TILE.dirt];
  const g = shadedBox(tiles.map(tile => {
    if (tile === TILE.grassTop) return cap;
    if (textured) return null;
    return tile === TILE.dirt ? dirt : cap;
  }));
  g.applyMatrix4(matrix);
  const uv = g.attributes.uv!, p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - origin.x + .5, y = p.getY(i) - origin.y + .5, z = p.getZ(i) - origin.z + .5;
    const face = Math.floor(i / 4);
    uv.setXY(i, face === 0 ? 1 - z : face === 1 ? z : face === 5 ? 1 - x : x,
      face === 2 ? 1 - z : face === 3 ? z : y);
  }
  return textured ? atlasUv(g, tiles) : g;
}

type Piece = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; spin: THREE.Vector3; size: number; shape: THREE.Vector3; age: number; life: number; bounce: number; still: boolean; /** Which throw this is: slots are written over, so the object alone does not say. */ born: number };

// Reused by synchronous cuts so shotgun pellets do not allocate a list per hit.
const gaps = new Float64Array(16 ** 3);

export class ChipVolume {
  readonly cut = new Uint8Array(16 ** 3);
  remaining = this.cut.length;
  get collapsed() { return this.remaining / this.cut.length <= 0.10; }

  /** Walk cell boundaries exactly. Entry and distance are in sixteenths, like carve. */
  traceHole(entry: THREE.Vector3, dir: THREE.Vector3) {
    if (!dir.lengthSq()) return null;
    const d = dir.clone().normalize();
    const cell = entry.clone().clampScalar(0, 16).addScaledVector(d, 1e-9).floor();
    const normal = new THREE.Vector3();
    const next = new THREE.Vector3();
    const axes = ["x", "y", "z"] as const;
    for (const a of axes) {
      if ((entry[a] <= 1e-9 && d[a] > 0) || (entry[a] >= 16 - 1e-9 && d[a] < 0))
        normal[a] = -Math.sign(d[a]);
      next[a] = d[a] ? (cell[a] + Number(d[a] > 0) - entry[a]) / d[a] : Infinity;
    }
    if (!normal.lengthSq()) normal.copy(d).negate();
    let distance = 0;
    while (axes.every(a => cell[a] >= 0 && cell[a] < 16)) {
      if (!this.cut[cell.x + cell.y * 16 + cell.z * 256])
        return { entry: entry.clone().addScaledVector(d, distance), normal: normal.normalize(), distance };
      distance = Math.min(next.x, next.y, next.z);
      normal.setScalar(0);
      // Cross tied planes together so a corner touch cannot stop the round.
      for (const a of axes) if (next[a] <= distance + 1e-10) {
        cell[a] += Math.sign(d[a]);
        next[a] += Math.abs(1 / d[a]);
        normal[a] = -Math.sign(d[a]);
      }
    }
    return null;
  }

  carve(entry: THREE.Vector3, dir: THREE.Vector3, energy: number, damage: number, mat: Material) {
    const coarse = mat.name === "stone" || mat.name === "ore";
    const step = Math.min(4, (energy < 1.2 ? 1 : energy < 2.5 ? 2 : 4) * (coarse ? 2 : 1));
    const radius = Math.max(step * .9, Math.min(4, 1.2 + 1.3 * energy));
    const rim = radius * (coarse ? 1.8 : 1 + mat.brittle * .8);
    const depth = Math.min(14, 16 * damage / mat.hp);
    const delta = new THREE.Vector3();
    // Measure distance to the channel for each intact chunk. A repeat down
    // an empty bore takes the next layer off its walls.
    let nearest = Infinity;
    for (let z = 0; z < 16; z += step) for (let y = 0; y < 16; y += step) for (let x = 0; x < 16; x += step) {
      delta.set(x, y, z).addScalar(step / 2).sub(entry);
      const along = THREE.MathUtils.clamp(delta.dot(dir), 0, depth);
      const gap = Math.min(delta.length() - rim, delta.addScaledVector(dir, -along).length() - radius);
      for (let k = z; k < z + step; k++) for (let j = y; j < y + step; j++) {
        const start = x + j * 16 + k * 256;
        for (let i = start; i < start + step; i++) {
          if (this.cut[i]) continue;
          nearest = Math.min(nearest, gap);
          gaps[i] = gap;
        }
      }
    }
    const limit = nearest <= 0 ? 0 : nearest + Math.max(.5, radius * .4);
    for (let i = 0; i < this.cut.length; i++) {
      if (this.cut[i] || gaps[i]! > limit) continue;
      this.cut[i] = 1;
      this.remaining--;
    }
  }
}

/** Like ChipGrid, cut aligned sixteenths and pack the remainder into boxes. The original
 * instance holds the first box so BlockEdits can still index and break it normally.
 * The other boxes borrow its geometry, texture and lighting in one extra draw. */
const waiting = new Set<ChippedBlock>();
/** Every block cut since the last frame, rebuilt once however many pellets hit it. */
function rebuildCuts() {
  if (!waiting.size) return;
  for (const cut of waiting) cut.rebuild();
  waiting.clear();
}

export class ChippedBlock {
  readonly volume: ChipVolume;
  private original = new THREE.Matrix4();
  private first = new THREE.Matrix4();
  private rest?: THREE.InstancedMesh;
  private soil?: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private source: THREE.InstancedMesh;
  private index: number;
  private mat: Material | null = null;
  private group: THREE.Group | null = null;

  constructor(source: THREE.InstancedMesh, index: number, volume = new ChipVolume()) {
    this.volume = volume;
    this.source = source;
    this.index = index;
    source.getMatrixAt(index, this.original);
    this.first.copy(this.original);
  }

  /** A redraw can recycle a slot for an entirely different block. */
  intact() {
    return this.index < this.source.count && this.first.equals(TMP.fromArray(this.source.instanceMatrix.array, this.index * 16));
  }

  chip(at: THREE.Vector3, dir: THREE.Vector3, energy: number, damage: number, mat: Material, group: THREE.Group) {
    const entry = at.clone().sub(new THREE.Vector3().setFromMatrixPosition(this.original)).addScalar(.5).multiplyScalar(16);
    this.volume.carve(entry, dir, energy, damage, mat);
    const drawn = this.draw(mat, group);
    if (waiting.delete(this)) this.rebuild();
    return drawn;
  }

  /** Marks the block for the next `Debris.step`, which runs after the frame's shots and before it is drawn. */
  draw(mat: Material, group: THREE.Group) {
    if (this.volume.collapsed) return false;
    this.mat = mat;
    this.group = group;
    waiting.add(this);
    return true;
  }

  rebuild() {
    const { mat, group } = this;
    if (!mat || !group || this.volume.collapsed || !this.intact()) return;
    const surface = capped(mat.name) || capped(this.source.name);
    const boxes = this.boxes(surface);
    if (!boxes.length) return;
    // Keep a zero-area line at the cell centre. BlockEdits skips fully zeroed slots.
    if (surface) this.first.makeScale(0, 1/16, 0).copyPosition(this.original);
    else this.first.copy(boxes[0]!);
    this.source.setMatrixAt(this.index, this.first);
    this.source.instanceMatrix.needsUpdate = true;
    if (surface) {
      const base = Array.isArray(this.source.material) ? this.source.material[0]! : this.source.material;
      const textured = "map" in base && !!base.map;
      const origin = new THREE.Vector3().setFromMatrixPosition(this.original);
      const cap = mat.name === "grass" ? GRASS_TOP : mat.colour;
      const geometry = mergeGeometries(boxes.map(box => soilBox(box, origin, textured, cap)));
      // The block's own tint goes in the vertices, so every cut can share one material.
      if (this.source.instanceColor) {
        this.source.getColorAt(this.index, TINT);
        const paint = geometry.attributes.color!;
        for (let i = 0; i < paint.count; i++) paint.setXYZ(i, paint.getX(i) * TINT.r, paint.getY(i) * TINT.g, paint.getZ(i) * TINT.b);
      }
      if (this.soil) {
        this.soil.geometry.dispose();
        this.soil.geometry = geometry;
      } else {
        this.soil = new THREE.Mesh(geometry, soilMaterial(base));
        this.soil.name = "chipped_block";
        this.soil.receiveShadow = this.source.receiveShadow;
        group.add(this.soil);
      }
      return;
    }
    if (!this.rest || this.rest.instanceMatrix.count < boxes.length - 1) {
      this.rest?.removeFromParent();
      this.rest?.dispose();
      this.rest = new THREE.InstancedMesh(this.source.geometry, this.source.material, boxes.length * 2);
      this.rest.name = "chipped_block";
      this.rest.receiveShadow = this.source.receiveShadow;
      group.add(this.rest);
    }
    const colour = TINT.setRGB(1, 1, 1);
    if (this.source.instanceColor) this.source.getColorAt(this.index, colour);
    this.rest.count = boxes.length - 1;
    for (let i = 1; i < boxes.length; i++) {
      this.rest.setMatrixAt(i - 1, boxes[i]!);
      this.rest.setColorAt(i - 1, colour);
    }
    this.rest.instanceMatrix.needsUpdate = true;
    if (this.rest.instanceColor) this.rest.instanceColor.needsUpdate = true;
    this.rest.computeBoundingSphere();
  }

  private boxes(surface: boolean) {
    const used = this.volume.cut.slice(), boxes: THREE.Matrix4[] = [];
    for (let z = 0; z < 16; z++) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (used[x + 16 * y + 256 * z]) continue;
      let endX = x + 1, endY = y + 1, endZ = z + 1;
      while (endX < 16 && !used[endX + 16 * y + 256 * z]) endX++;
      const free = (j: number, k: number) => {
        for (let i = x; i < endX; i++) if (used[i + j * 16 + k * 256]) return false;
        return true;
      };
      const ceiling = surface && y < 12 ? 12 : 16;
      while (endY < ceiling && free(endY, z)) endY++;
      grow: while (endZ < 16) {
        for (let j = y; j < endY; j++) if (!free(j, endZ)) break grow;
        endZ++;
      }
      for (let k = z; k < endZ; k++) for (let j = y; j < endY; j++) {
        const row = j * 16 + k * 256;
        used.fill(1, row + x, row + endX);
      }
      boxes.push(new THREE.Matrix4().makeScale((endX - x) / 16, (endY - y) / 16, (endZ - z) / 16)
        .setPosition((x + endX - 16) / 32, (y + endY - 16) / 32, (z + endZ - 16) / 32).premultiply(this.original));
    }
    return boxes;
  }

  dispose() {
    waiting.delete(this);
    if (this.intact()) {
      this.source.setMatrixAt(this.index, this.original);
      this.source.instanceMatrix.needsUpdate = true;
    }
    this.rest?.removeFromParent();
    this.rest?.dispose();
    this.soil?.removeFromParent();
    this.soil?.geometry.dispose();
  }
}
const TMP = new THREE.Matrix4();
const TINT = new THREE.Color();

type Case = { p: THREE.Vector3; r: THREE.Euler; v: THREE.Vector3; spin: THREE.Vector3; t: number; bounced: number; still: boolean };
const CASE_AT = new THREE.Matrix4();
/** The spent cases on their way down and on the ground: one draw however many there are, and the oldest goes when it is full. */
export class SpentCases {
  readonly mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private list: Case[] = []; private spare: Case[] = [];
  /** Seconds gone by since the last step with every case lying still (nothing is drawn for them then). */
  private asleep = 0;
  constructor(readonly limit = 120, private life = 6) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.065),
      new THREE.MeshStandardMaterial({ color: 0xd1a54a, metalness: 0.85, roughness: 0.32 }), limit);
    this.mesh.name = "spent_cases"; this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  get count() { return this.list.length; }
  throw(at: THREE.Vector3, turn: THREE.Vector3, vel: THREE.Vector3, spin: THREE.Vector3) {
    for (const c of this.list) c.t += this.asleep;
    this.asleep = 0;
    if (this.list.length >= this.limit) this.spare.push(this.list.shift()!);
    const c = this.spare.pop() ?? { p: new THREE.Vector3(), r: new THREE.Euler(), v: new THREE.Vector3(), spin: new THREE.Vector3(), t: 0, bounced: 0, still: false };
    c.still = false; c.p.copy(at); c.r.set(turn.x, turn.y, turn.z); c.v.copy(vel); c.spin.copy(spin); c.t = c.bounced = 0;
    this.list.push(c); this.write();
  }
  /** Called every turn, drawn or not: the time the still ones lie there. True once the oldest is due to be taken away. */
  rest(dt: number) {
    if (!this.list.length || this.list.some(c => !c.still)) return false;
    this.asleep += dt;
    return this.list[0]!.t + this.asleep >= this.life;
  }
  /** Falls, bounces and lies there; true while one still moves. `rang`: one met the ground for the first time, hard enough to hear. */
  step(dt: number, floor: (x: number, z: number) => number, rang: (at: THREE.Vector3) => void): boolean {
    if (!this.list.length) return false;
    let kept = 0, moving = false;
    const aged = this.asleep || dt;
    this.asleep = 0;
    for (const c of this.list) {
      c.t += aged;
      if (c.t >= this.life) { this.spare.push(c); continue; }
      this.list[kept++] = c;
      if (c.still && Math.abs(floor(c.p.x, c.p.z) + 0.015 - c.p.y) < 1e-3) continue;
      c.still = false; moving = true;
      c.v.y -= 9.8 * dt;
      c.p.addScaledVector(c.v, dt);
      c.r.x += c.spin.x * dt; c.r.y += c.spin.y * dt; c.r.z += c.spin.z * dt;
      const ground = floor(c.p.x, c.p.z) + 0.015;
      if (!(c.p.y < ground && c.v.y < 0)) continue;
      c.p.y = ground;
      c.v.set(c.v.x * 0.55, -c.v.y * 0.35, c.v.z * 0.55);
      c.spin.multiplyScalar(0.5);
      if (!c.bounced && Math.abs(c.v.y) > 0.25) rang(c.p.clone());
      c.bounced++;
      if (Math.abs(c.v.y) < 0.1) { c.v.y = 0; c.spin.set(0, 0, 0); if (Math.hypot(c.v.x, c.v.z) < 0.01) { c.v.set(0, 0, 0); c.still = true; } }
    }
    this.list.length = kept;
    this.write();
    return moving;
  }
  private write() {
    this.list.forEach((c, i) => this.mesh.setMatrixAt(i, CASE_AT.makeRotationFromEuler(c.r).setPosition(c.p)));
    this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.list.length = this.asleep = 0; this.mesh.count = 0; }
  dispose() { this.clear(); this.spare.length = 0; this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

type Solid = ((x: number, y: number, z: number) => boolean) | null;
type Floor = ((x: number, z: number) => number) | null;
const dusty = new Set(["stone", "dirt", "grass", "sand", "gravel", "brick", "plaster", "clay", "wood", "log"]);
const glints = new Set(["steel", "ore", "bedrock", "glass"]);
const rand = THREE.MathUtils.randFloat;
const axis = new THREE.Vector3(1, 0, 0);
const CUBE = new THREE.Vector3(1, 1, 1), STREAK = new THREE.Vector3(4, 1, 1), CHUNK = new THREE.Vector3(1, .85, 1);
const SPLINTER = new THREE.Vector3(1, .3, .4), FLAKE = new THREE.Vector3(1, .75, .18);
/** A colour written as text, read once. */
const named = new Map<string, THREE.Color>();
function colourOf(c: THREE.Color | string) {
  if (typeof c !== "string") return c;
  let hit = named.get(c);
  if (!hit) named.set(c, hit = new THREE.Color(c));
  return hit;
}

/** Neutral linear grain multiplies the instance tint. Keep texture generation independent of gameplay RNG. */
function grainTexture(dust: boolean) {
  const pixels = new Uint8Array(16 * 16 * 4);
  const noise = (i: number) => ((Math.imul(i + 17, 0x45d9f3b) ^ Math.imul(i * i, 0x27d4eb2d)) >>> 24) / 255;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const i = y * 16 + x;
    const clump = noise((x >> 1) + 8 * (y >> 1));
    const edge = x === 0 || y === 15 ? 20 : x === 15 || y === 0 ? -32 : 0;
    const shade = Math.min(255, 158 + 66 * clump + 34 * noise(i + 64) + edge);
    const density = 1 - Math.hypot(x - 7.5, y - 7.5) / 10;
    pixels.fill(shade, i * 4, i * 4 + 3);
    pixels[i * 4 + 3] = !dust ? 255 : noise(i + 320) < density ? 220 : 0;
  }
  const map = new THREE.DataTexture(pixels, 16, 16);
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  return map;
}

function layer(geometry: THREE.BoxGeometry, material: THREE.Material, capacity: number, name: string) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = name;
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color());
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  return { mesh, slots: new Array<Piece | null>(capacity).fill(null), spare: new Array<Piece | null>(capacity).fill(null), next: 0, live: 0 };
}
type Layer = ReturnType<typeof layer>;
/** The piece that belongs to slot `k`, made the first time and written over from then on. */
function pieceAt(pool: Layer, k: number) {
  return pool.slots[k] = pool.spare[k] ??= {
    p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), spin: new THREE.Vector3(), shape: new THREE.Vector3(),
    size: 0, age: 0, life: 0, bounce: 0, still: false, born: 0,
  };
}

function move(d: Piece, dt: number, solid: Solid, floor: Floor) {
  // Subdivide long frames so a fast streak can't skip a whole voxel.
  const steps = Math.max(1, Math.ceil(dt * Math.max(30, d.v.length() * 2)));
  const h = dt / steps, { p, v, spin, r } = d;
  for (let i = 0; i < steps; i++) {
    v.y -= 14.5 * h;
    const x = p.x + v.x * h, y = p.y + v.y * h, z = p.z + v.z * h;
    let landed = false;
    // Probe the leading edge vertically, so resting chips don't fall half a
    // chip into the voxel and gain that height again on every bounce.
    const cellY = Math.floor(y + Math.sign(v.y) * d.size * .5);
    if (solid && solid(Math.floor(x), cellY, Math.floor(z))) {
      if (solid(Math.floor(p.x), cellY, Math.floor(p.z))) {
        landed = v.y < 0;
        if (landed) p.y = cellY + 1 + d.size * .5;
        else v.y *= -d.bounce;
      } else if (solid(Math.floor(x), Math.floor(p.y), Math.floor(p.z))) v.x *= -d.bounce;
      else v.z *= -d.bounce;
      if (!landed) spin.multiplyScalar(.6);
    } else p.set(x, y, z);
    if (floor) {
      const height = floor(p.x, p.z) + d.size * .5;
      if (p.y <= height) {
        p.y = height;
        landed = v.y <= 0;
      }
    }
    if (landed) {
      v.y *= -d.bounce;
      v.x *= .55;
      v.z *= .55;
      spin.multiplyScalar(.5);
      if (v.y < .3 && v.x * v.x + v.z * v.z < .02) {
        d.still = true;
        v.setScalar(0);
        spin.setScalar(0);
        break;
      }
    }
    r.x += spin.x * h;
    r.y += spin.y * h;
    r.z += spin.z * h;
  }
}

export class Debris {
  private geometry = new THREE.BoxGeometry();
  private grain = grainTexture(false);
  private dither = grainTexture(true);
  private shards: Layer;
  private dust: Layer;
  private sparks: Layer;
  private layers: Layer[];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  private normal = new THREE.Vector3();
  /** Cumulative shard count across resets. */
  thrown = 0;
  readonly max: number;
  constructor(max = 512, name = "blast_debris") {
    this.max = max;
    this.shards = layer(this.geometry, new THREE.MeshLambertMaterial({ map: this.grain }), max, name);
    this.dust = layer(this.geometry, new THREE.MeshLambertMaterial({
      map: this.dither, transparent: true, opacity: .72, depthWrite: false,
    }), Math.ceil(max / 2), name + "_dust");
    this.sparks = layer(this.geometry, new THREE.MeshBasicMaterial({
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
    }), max, name + "_sparks");
    this.layers = [this.shards, this.dust, this.sparks];
    // Hundreds of moving chips would redraw the shadow map for specks nobody sees a shadow under.
    this.mesh.castShadow = false;
    this.mesh.add(this.dustMesh, this.sparkMesh);
  }
  get mesh() { return this.shards.mesh; }
  get dustMesh() { return this.dust.mesh; }
  get sparkMesh() { return this.sparks.mesh; }
  private get pieces() { return this.shards.slots; }
  get count() { return this.shards.live; }
  get dustCount() { return this.dust.live; }
  get sparkCount() { return this.sparks.live; }

  throw(at: THREE.Vector3, push: THREE.Vector3, material: Material, n: number, scatter = 1.6, colour?: THREE.Color | string, chip = false) {
    if (!this.max || n <= 0) return;
    const { name } = material;
    const normal = this.normal.copy(push).normalize();
    // GunPlay offsets chips .06 along the face normal. Sample just inside the struck cell.
    const y = at.y - .06001 * normal.y;
    const soil = capped(name);
    const top = soil && (!chip || y - Math.floor(y) >= .75);
    const base = colourOf(soil ? dirt : colour ?? material.colour);
    const blast = !chip && (push.lengthSq() >= 25 || scatter >= 3);
    this.emit(this.shards, n, at, push, material, scatter, base, top, chip);
    if (!chip || soil || dusty.has(name)) this.emit(this.dust, Math.ceil(n / 2), at, push, material, scatter, base, top, chip);
    if (blast || glints.has(name)) this.emit(this.sparks, Math.ceil(n * .75), at, push, material, scatter, base, top, chip);
  }

  private emit(pool: Layer, amount: number, at: THREE.Vector3, push: THREE.Vector3, material: Material, scatter: number, base: THREE.Color, top: boolean, chip: boolean) {
    const { name } = material, { normal } = this;
    const dust = pool === this.dust, spark = pool === this.sparks;
    const fine = name === "sand" || name === "gravel";
    const shape = dust ? CUBE : spark ? STREAK : name === "wood" || name === "log" ? SPLINTER : name === "glass" || name === "steel" ? FLAKE : CHUNK;
    const spread = chip ? .025 : .15;
    for (let i = 0; i < amount; i++) {
      const k = pool.next;
      pool.next = (k + 1) % pool.slots.length;
      if (!pool.slots[k]) pool.live++;
      const d = pieceAt(pool, k), { v } = d;
      d.p.copy(at).add(this.s.random().subScalar(.5).multiplyScalar(2 * spread));
      // Scatter in the tangent plane to keep chips moving out of the struck face.
      v.randomDirection();
      v.addScaledVector(normal, -v.dot(normal)).multiplyScalar(scatter * (spark ? 2 : 1));
      v.addScaledVector(push, rand(.8, 1.2));
      v.y += rand(.6, 1.4);
      if (dust) {
        v.clampLength(0, 3).multiplyScalar(.65);
        v.y = Math.abs(v.y) + .35;
      } else if (spark) v.addScaledVector(normal, rand(3, 6));
      d.size = dust ? rand(.12, .24) : spark ? rand(.018, .04)
        : rand(1, fine ? 1.35 : chip ? 2.25 : 3) / 16;
      d.shape.copy(shape);
      d.r.set(rand(0, 3), rand(0, 3), rand(0, 3));
      d.spin.randomDirection().multiplyScalar(rand(5, 13));
      d.age = 0;
      d.life = dust ? rand(.45, .85) : spark ? rand(.25, .55) : material.life * rand(.7, 1.3);
      d.bounce = spark ? .65 : material.bounce;
      d.still = false;
      d.born++;
      if (spark) this.c.set(name === "glass" ? 0xcfffff : i % 2 ? 0xffae42 : 0xfff4da);
      else this.c.copy(top && i % 2 === 0 ? colourOf(material.colour) : base).offsetHSL(0, 0, rand(-.055, .055));
      pool.mesh.setColorAt(k, this.c);
      if (pool === this.shards) this.thrown++;
    }
    pool.mesh.instanceColor!.needsUpdate = true;
  }

  step(dt: number, solid: Solid, floor: Floor) {
    rebuildCuts();
    for (const pool of this.layers) {
      if (!pool.live) continue;
      const { mesh, slots } = pool;
      let top = 0;
      for (let k = 0; k < slots.length; k++) {
        const d = slots[k];
        if (!d) continue;
        d.age += dt;
        if (d.age >= d.life) {
          slots[k] = null;
          pool.live--;
          mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0));
          continue;
        }
        top = k + 1;
        const t = d.age / d.life;
        let scale = d.size * (1 - THREE.MathUtils.smoothstep(t, .75, 1));
        if (pool === this.dust) {
          const drag = Math.exp(-6 * dt);
          d.p.addScaledVector(d.v, (1 - drag) / 6);
          d.v.multiplyScalar(drag);
          d.p.y += .32 * dt;
          scale = d.size * (1 + t) * (1 - THREE.MathUtils.smoothstep(t, .5, 1));
        } else if (!d.still) move(d, dt, solid, floor);
        if (pool === this.sparks) {
          if (d.v.lengthSq() > 1e-6) this.q.setFromUnitVectors(axis, this.s.copy(d.v).normalize());
          else this.q.identity();
          mesh.getColorAt(k, this.c);
          this.c.multiplyScalar(Math.exp(-3 * dt));
          this.c.b *= Math.exp(-4 * dt);
          mesh.setColorAt(k, this.c);
          scale *= 1 - t;
        } else this.q.setFromEuler(d.r);
        this.s.copy(d.shape).multiplyScalar(scale);
        mesh.setMatrixAt(k, this.m.compose(d.p, this.q, this.s));
      }
      mesh.count = top;
      mesh.instanceMatrix.needsUpdate = true;
      if (pool === this.sparks) mesh.instanceColor!.needsUpdate = true;
    }
    return this.count + this.dustCount + this.sparkCount > 0;
  }

  reset() {
    for (const pool of this.layers) {
      pool.slots.fill(null);
      pool.live = pool.next = pool.mesh.count = 0;
    }
  }

  dispose() {
    this.reset();
    for (const { mesh } of this.layers) {
      mesh.removeFromParent();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.geometry.dispose();
    this.grain.dispose();
    this.dither.dispose();
  }
}
