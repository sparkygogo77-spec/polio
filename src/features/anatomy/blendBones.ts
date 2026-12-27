/** One closed bone out of balls and tapered rods that melt into each other. The surface is found on a small grid, then set exactly. */
import * as THREE from "three";
import { solid, type P3 } from "./boneSheets.ts";

/** How far a point is outside a shape, in metres; below 0 is inside. */
export type Field = (x: number, y: number, z: number) => number;

/** An egg shape. The distance is close to true near its surface. */
export function egg([cx, cy, cz]: P3, [rx, ry, rz]: P3): Field {
  return (x, y, z) => {
    const a = (x - cx) / rx;
    const b = (y - cy) / ry;
    const c = (z - cz) / rz;
    /* Math.hypot is many times slower, and this runs tens of thousands of times. */
    const k = Math.sqrt(a * a + b * b + c * c);
    const slope = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2);
    return slope < 1e-9 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / slope;
  };
}

/** A round rod from a to b with its own radius at each end. */
export function limb(a: P3, b: P3, ra: number, rb: number): Field {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const long = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / long));
    return Math.sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) - (ra + (rb - ra) * t);
  };
}

/** Joins two shapes; `soft` is how far from the join the corner is filled. */
export function melt(a: Field, b: Field, soft: number): Field {
  return (x, y, z) => {
    const p = a(x, y, z);
    const q = b(x, y, z);
    const h = Math.max(0, soft - Math.abs(p - q));
    return Math.min(p, q) - (h * h) / (4 * soft);
  };
}

/** Cuts away whatever is closer than `gap` to another shape, with the edge of the cut rounded by `soft`. */
export function clearOf(a: Field, other: Field, gap: number, soft: number): Field {
  return (x, y, z) => {
    const p = a(x, y, z);
    const q = gap - other(x, y, z);
    const h = Math.max(0, soft - Math.abs(p - q));
    return Math.max(p, q) + (h * h) / (4 * soft);
  };
}

/** The surface of a shape inside a box, as one mesh with a point about every `step`. */
export function surface(field: Field, low: P3, high: P3, step: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((k) => Math.ceil((high[k]! - low[k]!) / step) + 1) as [number, number, number];
  const [nx, ny, nz] = n;
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const value = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; ) {
    const d = field(low[0] + i * step, low[1] + j * step, low[2] + k * step);
    /* Far from the surface the next few points lie on the same side of it. */
    const same = Math.max(1, Math.floor((Math.abs(d) / step) * 0.7));
    value.fill(d, at(i, j, k), at(Math.min(nx, i + same), j, k));
    i += same;
  }
  const verts: number[] = [];
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const h = 1e-5;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    /* Most boxes of the grid are wholly inside or outside. */
    let inside = 0;
    for (let c = 0; c < 8; c++) if (value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]! < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    let [count, sx, sy, sz] = [0, 0, 0, 0];
    for (let axis = 0; axis < 3; axis++) for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) {
      const from: [number, number, number] = axis === 0 ? [0, p, q] : axis === 1 ? [p, 0, q] : [p, q, 0];
      const to: [number, number, number] = [from[0], from[1], from[2]];
      to[axis] = 1;
      const a = value[at(i + from[0], j + from[1], k + from[2])]!;
      const b = value[at(i + to[0], j + to[1], k + to[2])]!;
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      count++;
      sx += from[0] + (to[0] - from[0]) * t;
      sy += from[1] + (to[1] - from[1]) * t;
      sz += from[2] + (to[2] - from[2]) * t;
    }
    let [x, y, z] = [low[0] + (i + sx / count) * step, low[1] + (j + sy / count) * step, low[2] + (k + sz / count) * step];
    /* A few steps along the slope put the point on the surface itself. */
    for (let turn = 0; turn < 4; turn++) {
      const d = field(x, y, z);
      if (Math.abs(d) < 2e-6) break;
      const [gx, gy, gz] = [field(x + h, y, z) - d, field(x, y + h, z) - d, field(x, y, z + h) - d] as const;
      const square = (gx * gx + gy * gy + gz * gz) / h;
      if (square < 1e-12) break;
      const move = Math.max(-step / 2, Math.min(step / 2, d / Math.sqrt(square / h))) / Math.sqrt(square * h);
      x -= gx * move; y -= gy * move; z -= gz * move;
    }
    cell[at(i, j, k)] = verts.length / 3;
    verts.push(x, y, z);
  }
  const index: number[] = [];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = value[at(i, j, k)]! < 0;
    const quad = (next: number, a: number, b: number, c: number, d: number): void => {
      if (here === value[next]! < 0) return;
      const [p, q, r, s] = [cell[a]!, cell[b]!, cell[c]!, cell[d]!] as const;
      if (here) index.push(p, q, r, p, r, s);
      else index.push(p, r, q, p, s, r);
    };
    quad(at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k));
    quad(at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1));
    quad(at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
  }
  return solid(new Float32Array(verts), index);
}
