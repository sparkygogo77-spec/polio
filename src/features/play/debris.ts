/**
 * 💥 BLAST96: the pieces a shot or a blast throws: blocky chips in the colour of what broke, one instanced mesh for all of
 * them (one draw, whatever is flying), falling, tumbling, bouncing off the ground and the blocks by their material, then
 * shrinking away. Bounded: past `max` the oldest piece is reused, so a long fight never grows the scene.
 */
import * as THREE from "three";
import type { Material } from "./shred.ts";

type Piece = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; spin: THREE.Vector3; size: number; age: number; life: number; bounce: number; still: boolean };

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
  throw(at: THREE.Vector3, push: THREE.Vector3, material: Material, n: number, scatter = 1.6, colour?: THREE.Color | string) {
    const col = this.c.set(colour ?? material.colour);
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (this.next + 1) % this.max;
      if (!this.pieces[k]) this.live++;
      const size = material.size * (0.55 + Math.random() * 0.9);
      this.pieces[k] = {
        p: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)),
        v: push.clone().add(new THREE.Vector3((Math.random() - 0.5) * scatter * 2, Math.random() * scatter * 1.2, (Math.random() - 0.5) * scatter * 2)),
        r: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
        spin: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18),
        size, age: 0, life: material.life * (0.7 + Math.random() * 0.6), bounce: material.bounce, still: false,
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
        if (Math.abs(d.v.y) < 0.15 && d.v.x * d.v.x + d.v.z * d.v.z < 0.02 && (d.p.y - fl < 0.02 || (solid && solid(Math.floor(d.p.x), Math.floor(d.p.y - d.size), Math.floor(d.p.z))))) d.still = true;
        d.r.x += d.spin.x * dt; d.r.y += d.spin.y * dt; d.r.z += d.spin.z * dt;
      }
      const fade = Math.min(1, (d.life - d.age) / 0.4);
      this.q.setFromEuler(d.r); this.s.setScalar(d.size * fade);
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
