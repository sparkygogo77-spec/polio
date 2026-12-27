/** Small tools for building fitted bones: a thin closed sheet between four edges, a rod, and joining the pieces. */
import * as THREE from "three";
import { closeSheet, faceOut } from "./trunkMuscles.ts";

export type P3 = readonly [number, number, number];
export type Edge = (t: number) => THREE.Vector3;

/** A smooth line through the points, read evenly from 0 to 1. */
export function edge(...points: readonly P3[]): Edge {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  return (t) => line.getPointAt(Math.min(1, Math.max(0, t)));
}

/** Fills the space between four edges. Top and bottom run with u, left and right run with v, and they meet at the corners. */
export function between(top: Edge, bottom: Edge, left: Edge, right: Edge): (u: number, v: number) => THREE.Vector3 {
  const [a, b, c, d] = [top(0), top(1), bottom(0), bottom(1)] as const;
  return (u, v) =>
    top(u).multiplyScalar(1 - v).addScaledVector(bottom(u), v)
      .addScaledVector(left(v), 1 - u).addScaledVector(right(v), u)
      .addScaledVector(a, -(1 - u) * (1 - v)).addScaledVector(b, -u * (1 - v))
      .addScaledVector(c, -(1 - u) * v).addScaledVector(d, -u * v);
}

/**
 * A closed sheet: `at` gives its outer face, and it is `thick` deep on the side of `core`.
 * `gap` keeps its rim that share short of the edges, which leaves a thin seam to the next bone.
 */
export function sheet(
  nu: number, nv: number, thick: number | ((u: number, v: number) => number),
  core: P3 | ((p: THREE.Vector3) => THREE.Vector3), at: (u: number, v: number) => THREE.Vector3, gap = 0.008
): THREE.BufferGeometry {
  const layer = (nu + 1) * (nv + 1);
  const verts = new Float32Array(layer * 6);
  const middle = typeof core === "function" ? null : new THREE.Vector3(...core);
  const [du, dv, out, home] = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = gap + (1 - 2 * gap) * (i / nu);
      const v = gap + (1 - 2 * gap) * (j / nv);
      const p = at(u, v);
      const h = 0.01;
      du.copy(at(Math.min(1, u + h), v)).sub(at(Math.max(0, u - h), v));
      dv.copy(at(u, Math.min(1, v + h))).sub(at(u, Math.max(0, v - h)));
      out.crossVectors(du, dv).normalize();
      home.copy(middle ?? (core as (p: THREE.Vector3) => THREE.Vector3)(p)).sub(p);
      if (out.lengthSq() < 0.5) out.copy(home).normalize().negate();
      if (out.dot(home) > 0) out.negate();
      const deep = typeof thick === "number" ? thick : thick(u, v);
      /* The outer face rolls over at the rim. */
      const rim = i === 0 || j === 0 || i === nu || j === nv ? deep * 0.22 : 0;
      const a = (j * (nu + 1) + i) * 3;
      verts.set([p.x - out.x * rim, p.y - out.y * rim, p.z - out.z * rim], a);
      verts.set([p.x - out.x * deep, p.y - out.y * deep, p.z - out.z * deep], a + layer * 3);
    }
  }
  return closeSheet(verts, nu, nv);
}

/** A rounded rod along a line. `size` gives half its width and half its height; it closes at both ends. */
export function rod(line: Edge, rings: number, round: number, size: (t: number) => readonly [number, number], up: P3 = [0, 1, 0]): THREE.BufferGeometry {
  const verts = new Float32Array((rings + 1) * round * 3 + 6);
  const index: number[] = [];
  const [along, side, tall] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const p = line(t);
    along.copy(line(t + 0.01)).sub(line(t - 0.01)).normalize();
    side.crossVectors(along, tall.set(...up)).normalize();
    tall.crossVectors(side, along).normalize();
    const end = Math.sqrt(1 - Math.pow(Math.abs(2 * t - 1), 10)) * 0.65 + 0.35;
    const [w, h] = size(t);
    for (let k = 0; k < round; k++) {
      const a = (k / round) * Math.PI * 2;
      const [c, s] = [Math.cos(a) * w * end, Math.sin(a) * h * end];
      verts.set([p.x + side.x * c + tall.x * s, p.y + side.y * c + tall.y * s, p.z + side.z * c + tall.z * s], (i * round + k) * 3);
      if (i === rings) continue;
      const [n, q] = [i * round + ((k + 1) % round), i * round + k];
      index.push(q, n, n + round, q, n + round, q + round);
    }
  }
  const first = (rings + 1) * round;
  verts.set(line(0).toArray(), first * 3);
  verts.set(line(1).toArray(), first * 3 + 3);
  for (let k = 0; k < round; k++) {
    const n = (k + 1) % round;
    index.push(first, n, k, first + 1, rings * round + k, rings * round + n);
  }
  return solid(verts, index);
}

export function solid(verts: Float32Array, index: number[]): THREE.BufferGeometry {
  faceOut(verts, index);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** An egg shape. */
export function knob(at: P3, size: P3): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 14, 10).scale(...size).translate(...at);
  geo.deleteAttribute("uv");
  return geo;
}

/** One geometry from many, the other side of the body if `side` is -1. Frees the pieces. */
export function join(parts: readonly THREE.BufferGeometry[], side: 1 | -1 = 1): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (const part of parts) {
    const from = position.length / 3;
    const { position: p, normal: n } = part.attributes;
    for (let i = 0; i < p!.count; i++) {
      position.push(p!.getX(i) * side, p!.getY(i), p!.getZ(i));
      normal.push(n!.getX(i) * side, n!.getY(i), n!.getZ(i));
    }
    const ix = part.index!;
    for (let i = 0; i < ix.count; i += 3) {
      const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
      index.push(from + a, from + (side === 1 ? b : c), from + (side === 1 ? c : b));
    }
    part.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geo.setIndex(index);
  return geo;
}

/** Makes a half that starts at the middle line whole: u runs from the right side, through the middle, to the left. */
export function bothSides(half: (u: number, v: number) => THREE.Vector3): (u: number, v: number) => THREE.Vector3 {
  return (u, v) => {
    const s = 2 * u - 1;
    const p = half(Math.abs(s), v);
    if (s < 0) p.x = -p.x;
    return p;
  };
}

/** One slice of a loft: its middle, half its width (x), and half its size the other way. */
export type Ring = readonly [number, number, number, number, number];

/** A closed solid through flat oval slices. They lie level and run down the body, or with "z" stand up and run forwards. */
export function loft(rings: readonly Ring[], round: number, along: "y" | "z" = "y"): THREE.BufferGeometry {
  const verts: number[] = [];
  const index: number[] = [];
  rings.forEach(([x, y, z, wide, deep], i) => {
    for (let k = 0; k < round; k++) {
      const a = (k / round) * Math.PI * 2;
      const other = Math.sin(a) * deep;
      verts.push(x + Math.cos(a) * wide, y + (along === "z" ? other : 0), z + (along === "z" ? 0 : other));
      if (i === rings.length - 1) continue;
      const [q, n] = [i * round + k, i * round + ((k + 1) % round)];
      index.push(q, n, n + round, q, n + round, q + round);
    }
  });
  const end = rings.length * round;
  verts.push(...rings[0]!.slice(0, 3), ...rings[rings.length - 1]!.slice(0, 3));
  for (let k = 0; k < round; k++) {
    const n = (k + 1) % round;
    index.push(end, n, k, end + 1, end - round + k, end - round + n);
  }
  return solid(new Float32Array(verts), index);
}
