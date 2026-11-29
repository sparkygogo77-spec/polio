/**
 * 🎯 MARK3D: THE MODEL'S SURFACE, FOR STROKES TO STICK TO.
 *
 * A stroke drawn on the Models view is ray-cast onto the mesh point by point. three.js's own ray test walks
 * every triangle of a mesh, and a Lantern pass is one mesh of fifty thousand triangles, so a loop's few hundred
 * rays would hold the page for seconds. This keeps every visible triangle once, in model space, in a uniform
 * grid, and walks a ray through the grid cell by cell (Amanatides and Woo), testing only the triangles in the
 * cells it passes. Built once when a model opens; nothing in the scene is changed.
 *
 * Model space is the glTF file's own: three.js world space, since the model sits at the origin unmoved.
 */
import * as THREE from "three";

export type SurfaceHit = {
  point: THREE.Vector3;
  /** The face's normal, turned to face the ray's start. */
  normal: THREE.Vector3;
  mesh: THREE.Mesh;
  /** The triangle's index in its mesh (its glTF primitive's triangle order). */
  tri: number;
  t: number;
};

const EPS = 1e-9;

export class Surface {
  readonly meshes: THREE.Mesh[];
  readonly box = new THREE.Box3();
  readonly triangles: number;
  /** Nine numbers a triangle: its three corners in model space. */
  private pos: Float32Array;
  /** Which mesh, and which triangle of it, each triangle is. */
  private owner: Uint16Array;
  private local: Uint32Array;
  /** Where each mesh's triangles start in the list. */
  private offsets: number[] = [];
  private res: [number, number, number] = [1, 1, 1];
  private cell = new THREE.Vector3();
  private start: Uint32Array = new Uint32Array(2);
  private items: Uint32Array = new Uint32Array(0);

  constructor(all: THREE.Mesh[]) {
    /* What a stroke lands on is what J sees as solid: a see-through overlay (a glow shell) is skipped while anything opaque is there. */
    const shown = all.filter((m) => visible(m) && m.geometry?.attributes?.position);
    const opaque = shown.filter((m) => !transparent(m));
    this.meshes = (opaque.length ? opaque : shown).slice(0, 65535);
    let count = 0;
    for (const m of this.meshes) count += triCount(m.geometry);
    this.triangles = count;
    this.pos = new Float32Array(count * 9);
    this.owner = new Uint16Array(count);
    this.local = new Uint32Array(count);
    const v = new THREE.Vector3();
    let k = 0;
    this.meshes.forEach((m, mi) => {
      this.offsets[mi] = k;
      m.updateWorldMatrix(true, false);
      const g = m.geometry, p = g.attributes.position as THREE.BufferAttribute, idx = g.index;
      const n = triCount(g);
      for (let t = 0; t < n; t++) {
        for (let c = 0; c < 3; c++) {
          const vi = idx ? idx.getX(t * 3 + c) : t * 3 + c;
          v.fromBufferAttribute(p, vi).applyMatrix4(m.matrixWorld);
          this.pos[k * 9 + c * 3] = v.x;
          this.pos[k * 9 + c * 3 + 1] = v.y;
          this.pos[k * 9 + c * 3 + 2] = v.z;
          this.box.expandByPoint(v);
        }
        this.owner[k] = mi;
        this.local[k] = t;
        k++;
      }
    });
    this.build();
  }

  /** The grid: about two triangles a cell, cells cut in proportion to the model's sides. */
  private build() {
    const size = this.box.getSize(new THREE.Vector3());
    const pad = Math.max(size.x, size.y, size.z, 1e-6) * 1e-4;
    this.box.expandByScalar(pad);
    this.box.getSize(size);
    const cells = Math.max(1, this.triangles / 2);
    const vol = Math.max(size.x * size.y * size.z, 1e-18);
    const side = Math.cbrt(vol / cells);
    const r = (s: number) => Math.max(1, Math.min(160, Math.round(s / side)));
    this.res = [r(size.x), r(size.y), r(size.z)];
    this.cell.set(size.x / this.res[0], size.y / this.res[1], size.z / this.res[2]);
    const total = this.res[0] * this.res[1] * this.res[2];
    const counts = new Uint32Array(total + 1);
    const span = (t: number, f: (i: number) => void) => {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let c = 0; c < 3; c++) {
        const x = this.pos[t * 9 + c * 3]!, y = this.pos[t * 9 + c * 3 + 1]!, z = this.pos[t * 9 + c * 3 + 2]!;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
        x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
      }
      const [a0, b0, c0] = this.cellOf(x0, y0, z0), [a1, b1, c1] = this.cellOf(x1, y1, z1);
      for (let c = c0; c <= c1; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) f(a + this.res[0] * (b + this.res[1] * c));
    };
    for (let t = 0; t < this.triangles; t++) span(t, (i) => counts[i + 1]!++);
    for (let i = 0; i < total; i++) counts[i + 1]! += counts[i]!;
    this.start = counts;
    this.items = new Uint32Array(counts[total]!);
    const fill = counts.slice(0, total);
    for (let t = 0; t < this.triangles; t++) span(t, (i) => { this.items[fill[i]!++] = t; });
  }

  private cellOf(x: number, y: number, z: number): [number, number, number] {
    const c = (v: number, lo: number, s: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v - lo) / s)));
    return [c(x, this.box.min.x, this.cell.x, this.res[0]), c(y, this.box.min.y, this.cell.y, this.res[1]), c(z, this.box.min.z, this.cell.z, this.res[2])];
  }

  /**
   * 💡 LIGHTLOOP: how far a point is from the surface (the nearest point of any triangle within `within`), or
   * Infinity. Walks only the grid cells round the point.
   */
  distance(p: THREE.Vector3, within: number): number {
    const [a0, b0, c0] = this.cellOf(p.x - within, p.y - within, p.z - within), [a1, b1, c1] = this.cellOf(p.x + within, p.y + within, p.z + within);
    const tri = new THREE.Triangle(), q = new THREE.Vector3(), seen = new Set<number>();
    let best = Infinity;
    for (let c = c0; c <= c1; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const i = a + this.res[0] * (b + this.res[1] * c);
      for (let k = this.start[i]!; k < this.start[i + 1]!; k++) {
        const t = this.items[k]!;
        if (seen.has(t)) continue;
        seen.add(t);
        const o = t * 9, P = this.pos;
        tri.a.set(P[o]!, P[o + 1]!, P[o + 2]!); tri.b.set(P[o + 3]!, P[o + 4]!, P[o + 5]!); tri.c.set(P[o + 6]!, P[o + 7]!, P[o + 8]!);
        best = Math.min(best, tri.closestPointToPoint(p, q).distanceTo(p));
      }
    }
    return best;
  }

  /** The nearest triangle the ray meets, or null. */
  raycast(ray: THREE.Ray, far = Infinity): SurfaceHit | null {
    const o = ray.origin, d = ray.direction;
    const enter = new THREE.Vector3();
    let t0 = 0;
    if (!this.box.containsPoint(o)) {
      if (!ray.intersectBox(this.box, enter)) return null;
      t0 = enter.distanceTo(o);
    }
    const p = o.clone().addScaledVector(d, t0);
    let [cx, cy, cz] = this.cellOf(p.x, p.y, p.z);
    const step = [Math.sign(d.x), Math.sign(d.y), Math.sign(d.z)];
    const dir = [d.x, d.y, d.z], org = [o.x, o.y, o.z];
    const min = [this.box.min.x, this.box.min.y, this.box.min.z], cs = [this.cell.x, this.cell.y, this.cell.z];
    const at = [cx, cy, cz];
    const tMax = [0, 0, 0], tDelta = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(dir[a]!) < EPS) { tMax[a] = Infinity; tDelta[a] = Infinity; continue; }
      const edge = min[a]! + (at[a]! + (step[a]! > 0 ? 1 : 0)) * cs[a]!;
      tMax[a] = (edge - org[a]!) / dir[a]!;
      tDelta[a] = cs[a]! / Math.abs(dir[a]!);
    }
    let best = -1, bestT = far, bu = 0, bv = 0;
    const seen = new Set<number>();
    for (let guard = 0; guard < 2000; guard++) {
      const ci = cx + this.res[0] * (cy + this.res[1] * cz);
      const cellExit = Math.min(tMax[0]!, tMax[1]!, tMax[2]!);
      for (let j = this.start[ci]!; j < this.start[ci + 1]!; j++) {
        const t = this.items[j]!;
        if (seen.has(t)) continue;
        seen.add(t);
        const h = this.hitTri(t, org, dir);
        if (h && h[0] < bestT && h[0] > 1e-7) { bestT = h[0]; best = t; bu = h[1]; bv = h[2]; }
      }
      if (best >= 0 && bestT <= cellExit + 1e-9) break;
      if (cellExit > bestT) break;
      const a = tMax[0]! < tMax[1]! ? (tMax[0]! < tMax[2]! ? 0 : 2) : tMax[1]! < tMax[2]! ? 1 : 2;
      if (a === 0) cx += step[0]!; else if (a === 1) cy += step[1]!; else cz += step[2]!;
      tMax[a]! += tDelta[a]!;
      if (cx < 0 || cy < 0 || cz < 0 || cx >= this.res[0] || cy >= this.res[1] || cz >= this.res[2]) break;
    }
    if (best < 0) return null;
    void bu; void bv;
    const normal = this.normalOf(best);
    if (normal.dot(d) > 0) normal.negate();
    return { point: o.clone().addScaledVector(d, bestT), normal, mesh: this.meshes[this.owner[best]!]!, tri: this.local[best]!, t: bestT };
  }

  /** Möller and Trumbore, both sides: [t, u, v] or null. */
  private hitTri(t: number, o: number[], d: number[]): [number, number, number] | null {
    const P = this.pos, i = t * 9;
    const e1x = P[i + 3]! - P[i]!, e1y = P[i + 4]! - P[i + 1]!, e1z = P[i + 5]! - P[i + 2]!;
    const e2x = P[i + 6]! - P[i]!, e2y = P[i + 7]! - P[i + 1]!, e2z = P[i + 8]! - P[i + 2]!;
    const px = d[1]! * e2z - d[2]! * e2y, py = d[2]! * e2x - d[0]! * e2z, pz = d[0]! * e2y - d[1]! * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-14) return null;
    const inv = 1 / det;
    const sx = o[0]! - P[i]!, sy = o[1]! - P[i + 1]!, sz = o[2]! - P[i + 2]!;
    const u = (sx * px + sy * py + sz * pz) * inv;
    if (u < 0 || u > 1) return null;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = (d[0]! * qx + d[1]! * qy + d[2]! * qz) * inv;
    if (v < 0 || u + v > 1) return null;
    return [(e2x * qx + e2y * qy + e2z * qz) * inv, u, v];
  }

  private normalOf(t: number): THREE.Vector3 {
    const P = this.pos, i = t * 9;
    const a = new THREE.Vector3(P[i], P[i + 1], P[i + 2]);
    const b = new THREE.Vector3(P[i + 3], P[i + 4], P[i + 5]).sub(a);
    const c = new THREE.Vector3(P[i + 6], P[i + 7], P[i + 8]).sub(a);
    return b.cross(c).normalize();
  }

  /** Every triangle's middle, normal and area, in model space (the zones the model has). */
  forEachTriangle(f: (centre: THREE.Vector3, normal: THREE.Vector3, area: number) => void) {
    const P = this.pos, c = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let t = 0; t < this.triangles; t++) {
      const i = t * 9;
      c.set((P[i]! + P[i + 3]! + P[i + 6]!) / 3, (P[i + 1]! + P[i + 4]! + P[i + 7]!) / 3, (P[i + 2]! + P[i + 5]! + P[i + 8]!) / 3);
      a.set(P[i + 3]! - P[i]!, P[i + 4]! - P[i + 1]!, P[i + 5]! - P[i + 2]!);
      b.set(P[i + 6]! - P[i]!, P[i + 7]! - P[i + 1]!, P[i + 8]! - P[i + 2]!);
      const n = a.cross(b);
      const area = n.length() / 2;
      if (area > 0) f(c, n.normalize(), area);
    }
  }

  /** A triangle's middle and (outward-agnostic) normal, by its mesh and its index there. */
  triangle(mesh: THREE.Mesh, tri: number): { centre: THREE.Vector3; normal: THREE.Vector3 } | null {
    const mi = this.meshes.indexOf(mesh);
    if (mi < 0) return null;
    const t = this.offsets[mi]! + tri;
    if (t >= this.triangles || this.owner[t] !== mi) return null;
    const P = this.pos, i = t * 9;
    return { centre: new THREE.Vector3((P[i]! + P[i + 3]! + P[i + 6]!) / 3, (P[i + 1]! + P[i + 4]! + P[i + 7]!) / 3, (P[i + 2]! + P[i + 5]! + P[i + 8]!) / 3), normal: this.normalOf(t) };
  }
}

function triCount(g: THREE.BufferGeometry): number {
  return Math.floor((g.index ? g.index.count : g.attributes.position!.count) / 3);
}

function visible(o: THREE.Object3D): boolean {
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (!x.visible) return false;
  return true;
}

function transparent(m: THREE.Mesh): boolean {
  const mats = Array.isArray(m.material) ? m.material : [m.material];
  return mats.every((x) => x && (x as THREE.Material).transparent);
}

/**
 * Whether a mesh was written as quads split in two (four corners a face, two triangles a face, in order): then
 * triangle t is quad t >> 1, which is the quad's index in the generator's own list (a Lantern pass's `quads`).
 */
export function quadBuilt(m: THREE.Mesh): boolean {
  const g = m.geometry, n = g.attributes.position?.count ?? 0;
  if (!g.index || !n || n % 4 || g.index.count !== n * 1.5) return false;
  /* The first few faces use corners 4q..4q+3 only. */
  for (let q = 0; q < Math.min(8, n / 4); q++) for (let c = 0; c < 6; c++) { const v = g.index.getX(q * 6 + c); if (v < q * 4 || v > q * 4 + 3) return false; }
  return true;
}
