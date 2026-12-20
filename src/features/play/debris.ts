/**
 * 💥 BLAST96: the pieces a shot or a blast throws: blocky chips in the colour of what broke, one instanced mesh for all of
 * them (one draw, whatever is flying), falling, tumbling, bouncing off the ground and the blocks by their material, then
 * shrinking away. Bounded: past `max` the oldest piece is reused, so a long fight never grows the scene.
 */
import * as THREE from "three";
import type { Material } from "./shred.ts";

type Piece = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; spin: THREE.Vector3; size: number; shape: THREE.Vector3; age: number; life: number; bounce: number; still: boolean };

/** Like ChipGrid, cut aligned sixteenths and pack the remainder into boxes. The original
 * instance holds the first box so BlockEdits can still index and break it normally.
 * The other boxes borrow its geometry, texture and lighting in one extra draw. */
export class ChippedBlock {
  private cut = new Uint8Array(16 ** 3);
  private original = new THREE.Matrix4();
  private first = new THREE.Matrix4();
  private rest?: THREE.InstancedMesh;
  private source: THREE.InstancedMesh;
  private index: number;

  constructor(source: THREE.InstancedMesh, index: number) {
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
    const coarse = mat.name === "stone" || mat.name === "ore";
    const step = Math.min(4, (energy < 1.2 ? 1 : energy < 2.5 ? 2 : 4) * (coarse ? 2 : 1));
    const radius = Math.max(step * .9, Math.min(4, 1.2 + 1.3 * energy));
    const rim = radius * (coarse ? 1.8 : 1 + mat.brittle * .8);
    const depth = Math.min(14, 16 * damage / mat.hp);
    const delta = new THREE.Vector3();
    for (let z = 0; z < 16; z += step) for (let y = 0; y < 16; y += step) for (let x = 0; x < 16; x += step) {
      delta.set(x, y, z).addScalar(step / 2).sub(entry);
      const along = THREE.MathUtils.clamp(delta.dot(dir), 0, depth);
      if (delta.lengthSq() > rim * rim && delta.addScaledVector(dir, -along).lengthSq() > radius * radius) continue;
      for (let k = z; k < z + step; k++) for (let j = y; j < y + step; j++) {
        const start = x + j * 16 + k * 256;
        this.cut.fill(1, start, start + step);
      }
    }
    const boxes = this.boxes();
    if (!boxes.length) return false;
    this.first.copy(boxes[0]!);
    this.source.setMatrixAt(this.index, this.first);
    this.source.instanceMatrix.needsUpdate = true;
    if (!this.rest || this.rest.instanceMatrix.count < boxes.length - 1) {
      this.rest?.removeFromParent();
      this.rest?.dispose();
      this.rest = new THREE.InstancedMesh(this.source.geometry, this.source.material, boxes.length * 2);
      this.rest.name = "chipped_block";
      this.rest.receiveShadow = this.source.receiveShadow;
      group.add(this.rest);
    }
    const colour = new THREE.Color();
    if (this.source.instanceColor) this.source.getColorAt(this.index, colour);
    this.rest.count = boxes.length - 1;
    for (let i = 1; i < boxes.length; i++) {
      this.rest.setMatrixAt(i - 1, boxes[i]!);
      this.rest.setColorAt(i - 1, colour);
    }
    this.rest.instanceMatrix.needsUpdate = true;
    if (this.rest.instanceColor) this.rest.instanceColor.needsUpdate = true;
    this.rest.computeBoundingSphere();
    return true;
  }

  private boxes() {
    const used = this.cut.slice(), boxes: THREE.Matrix4[] = [];
    for (let z = 0; z < 16; z++) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (used[x + 16 * y + 256 * z]) continue;
      let endX = x + 1, endY = y + 1, endZ = z + 1;
      while (endX < 16 && !used[endX + 16 * y + 256 * z]) endX++;
      const free = (j: number, k: number) => {
        for (let i = x; i < endX; i++) if (used[i + j * 16 + k * 256]) return false;
        return true;
      };
      while (endY < 16 && free(endY, z)) endY++;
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
    if (this.intact()) {
      this.source.setMatrixAt(this.index, this.original);
      this.source.instanceMatrix.needsUpdate = true;
    }
    this.rest?.removeFromParent();
    this.rest?.dispose();
  }
}
const TMP = new THREE.Matrix4();

export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private pieces: (Piece | null)[] = [];
  private next = 0;
  private live = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  /** Pieces thrown so far (tests read it). */
  thrown = 0;
  readonly max: number;
  constructor(max = 320, name = "blast_debris") {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), max);
    this.mesh.name = name; this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.c.set(0xffffff));
    this.pieces = new Array(max).fill(null);
  }
  /** Pieces flying or lying now. */
  get count() { return this.live; }
  /** `n` pieces of `material` from `at`, pushed along `push` (blocks a second) and scattered by `scatter`. */
  throw(at: THREE.Vector3, push: THREE.Vector3, material: Material, n: number, scatter = 1.6, colour?: THREE.Color | string, chip = false) {
    const col = this.c.set(colour ?? material.colour);
    const shape = material.name === "wood" || material.name === "log" ? new THREE.Vector3(1.65, .45, .55)
      : material.name === "glass" || material.name === "steel" ? new THREE.Vector3(1.3, .85, .27)
      : new THREE.Vector3(1, .85, 1);
    const spread = chip ? .05 : .3;
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (this.next + 1) % this.max;
      if (!this.pieces[k]) this.live++;
      const size = material.size * (chip ? .55 : 1) * (0.55 + Math.random() * 0.9);
      this.pieces[k] = {
        p: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)),
        v: push.clone().add(new THREE.Vector3((Math.random() - 0.5) * scatter * 2, Math.random() * scatter * 1.2, (Math.random() - 0.5) * scatter * 2)),
        r: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
        spin: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18),
        size, shape, age: 0, life: material.life * (0.7 + Math.random() * 0.6), bounce: material.bounce, still: false,
      };
      this.mesh.setColorAt(k, col.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.12));
      this.thrown++;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  /**
   * Moves every piece `dt` on. `solid(x,y,z)` (cells, may be null) and `floor(x,z)` (a height) are what they land on.
   * True while any piece is left.
   */
  step(dt: number, solid: ((x: number, y: number, z: number) => boolean) | null, floor: ((x: number, z: number) => number) | null) {
    let top = 0;
    for (let k = 0; k < this.max; k++) {
      const d = this.pieces[k];
      if (!d) continue;
      d.age += dt;
      if (d.age >= d.life) { this.pieces[k] = null; this.live--; continue; }
      top = k + 1;
      if (!d.still) {
        d.v.y -= 9.8 * dt;
        const nx = d.p.x + d.v.x * dt, ny = d.p.y + d.v.y * dt, nz = d.p.z + d.v.z * dt;
        /* into a block: bounce off the face it came through */
        if (solid && solid(Math.floor(nx), Math.floor(ny), Math.floor(nz))) {
          if (solid(Math.floor(d.p.x), Math.floor(ny), Math.floor(d.p.z))) { d.v.y = -d.v.y * d.bounce; d.v.x *= 0.6; d.v.z *= 0.6; }
          else if (solid(Math.floor(nx), Math.floor(d.p.y), Math.floor(d.p.z))) d.v.x = -d.v.x * d.bounce;
          else d.v.z = -d.v.z * d.bounce;
          d.spin.multiplyScalar(0.6);
        } else d.p.set(nx, ny, nz);
        const fl = floor ? floor(d.p.x, d.p.z) + d.size * 0.5 : -Infinity;
        if (d.p.y < fl) { d.p.y = fl; d.v.y = Math.abs(d.v.y) * d.bounce; d.v.x *= 0.6; d.v.z *= 0.6; d.spin.multiplyScalar(0.5); }
        if (Math.abs(d.v.y) < 0.15 && d.v.x * d.v.x + d.v.z * d.v.z < 0.02 && (d.p.y - fl < 0.02 || (solid && solid(Math.floor(d.p.x), Math.floor(d.p.y - d.size), Math.floor(d.p.z))))) {
          d.still = true;
          d.v.setScalar(0);
          d.spin.setScalar(0);
        }
        d.r.x += d.spin.x * dt; d.r.y += d.spin.y * dt; d.r.z += d.spin.z * dt;
      }
      const fade = Math.min(1, (d.life - d.age) / 0.4);
      this.q.setFromEuler(d.r); this.s.copy(d.shape).multiplyScalar(d.size * fade);
      this.mesh.setMatrixAt(k, this.m.compose(d.p, this.q, this.s));
    }
    /* empty slots past the last live piece are not drawn; ones inside are drawn at nothing */
    for (let k = 0; k < top; k++) if (!this.pieces[k]) this.mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0));
    this.mesh.count = top;
    this.mesh.instanceMatrix.needsUpdate = true;
    return this.live > 0;
  }
  reset() { this.pieces.fill(null); this.live = 0; this.next = 0; this.mesh.count = 0; }
  dispose() { this.reset(); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
