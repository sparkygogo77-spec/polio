/** The four broad trunk muscles, each a thin curved slab that bends round the trunk just under the skin. */
import * as THREE from "three";
import type { TrunkSheet } from "./types.ts";

export type Knots = readonly (readonly number[])[];

/** Reads column `col` of a table sorted by its first column, with smooth joins between rows. */
export function read(knots: Knots, at: number, col = 1): number {
  const last = knots.length - 1;
  const flip = knots[0]![0]! > knots[last]![0]!;
  const key = (i: number): number => (flip ? -knots[i]![0]! : knots[i]![0]!);
  const x = Math.min(key(last), Math.max(key(0), flip ? -at : at));
  let i = 0;
  while (i < last - 1 && x > key(i + 1)) i++;
  const value = (k: number): number => knots[Math.min(last, Math.max(0, k))]![col]!;
  const slope = (k: number): number => {
    const a = Math.max(0, k - 1);
    const b = Math.min(last, k + 1);
    return (value(b) - value(a)) / (key(b) - key(a));
  };
  const w = key(i + 1) - key(i);
  const t = (x - key(i)) / w;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    value(i) * (2 * t3 - 3 * t2 + 1) + slope(i) * w * (t3 - 2 * t2 + t) +
    value(i + 1) * (3 * t2 - 2 * t3) + slope(i + 1) * w * (t3 - t2)
  );
}

/** The trunk under the skin at each height: half its width, and how far forward and back it reaches. */
const HALF_WIDTH: Knots = [
  [0.88, 0.15], [0.99, 0.145], [1.05, 0.155], [1.14, 0.147], [1.23, 0.159], [1.325, 0.182], [1.4, 0.198],
  [1.43, 0.186], [1.445, 0.155], [1.47, 0.08], [1.5, 0.067], [1.57, 0.062],
];
const FRONT: Knots = [
  [0.88, 0.082], [0.95, 0.096], [1.02, 0.103], [1.09, 0.1], [1.15, 0.1], [1.21, 0.107], [1.3, 0.118], [1.38, 0.115], [1.42, 0.107],
];
const BACK: Knots = [
  [0.98, 0.099], [1.03, 0.104], [1.1, 0.1], [1.15, 0.1], [1.215, 0.108], [1.3, 0.115], [1.4, 0.106], [1.45, 0.092], [1.5, 0.078], [1.57, 0.073],
];

interface Slab {
  nu: number;
  nv: number;
  front: boolean;
  side: 1 | -1;
  thick: number;
  /** How far under the trunk's surface the outer face sits. */
  under: number | ((y: number, u: number) => number);
  /** Where a point of the sheet is: the angle round the trunk from the middle line, and the height. */
  at: (u: number, v: number) => { angle: number; y: number };
  /** Relief of the outer face, 1 = full thickness. */
  relief: (u: number, v: number, y: number) => number;
}

/** Turns a closed skin the right way round if it holds a negative volume. */
export function faceOut(verts: Float32Array, index: number[]): void {
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromArray(verts, index[i]! * 3);
    b.fromArray(verts, index[i + 1]! * 3);
    c.fromArray(verts, index[i + 2]! * 3);
    volume += a.dot(b.cross(c));
  }
  if (volume < 0) index.reverse();
}

/** Front face, back face and a closed rim. */
function buildSlab(s: Slab): THREE.BufferGeometry {
  const { nu, nv } = s;
  const across = nu + 1;
  const layer = across * (nv + 1);
  const verts = new Float32Array(layer * 2 * 3);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const v = j / nv;
      const { angle, y } = s.at(u, v);
      const wide = read(HALF_WIDTH, y);
      const deep = read(s.front ? FRONT : BACK, y);
      const edge = Math.pow(1 - Math.pow(Math.abs(2 * u - 1), 6), 0.5) * Math.pow(1 - Math.pow(Math.abs(2 * v - 1), 6), 0.5);
      const swell = 0.25 + 0.75 * edge;
      const under = typeof s.under === "number" ? s.under : s.under(y, u);
      const outer = under + s.thick * (1 - swell * s.relief(u, v, y)) * 0.5;
      const inner = under + s.thick * (0.5 + 0.5 * swell);
      for (const [k, down] of [[0, outer], [1, inner]] as const) {
        const at = (k * layer + j * across + i) * 3;
        verts[at] = s.side * (wide - down) * Math.sin(angle);
        verts[at + 1] = y;
        verts[at + 2] = (s.front ? 1 : -1) * (deep - down) * Math.cos(angle);
      }
    }
  }
  return closeSheet(verts, nu, nv);
}

/** Joins an outer grid of points and the inner grid that follows it into one closed skin that faces out. */
export function closeSheet(verts: Float32Array, nu: number, nv: number): THREE.BufferGeometry {
  const across = nu + 1;
  const layer = across * (nv + 1);
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number): void => {
    index.push(a, b, c, a, c, d);
  };
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * across + i;
      quad(a, a + 1, a + across + 1, a + across);
      quad(layer + a, layer + a + across, layer + a + across + 1, layer + a + 1);
    }
  }
  const rim: number[] = [];
  for (let i = 0; i < nu; i++) rim.push(i);
  for (let j = 0; j < nv; j++) rim.push(j * across + nu);
  for (let i = nu; i > 0; i--) rim.push(nv * across + i);
  for (let j = nv; j > 0; j--) rim.push(j * across);
  rim.forEach((a, k) => {
    const b = rim[(k + 1) % rim.length]!;
    quad(a, layer + a, layer + b, b);
  });
  faceOut(verts, index);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

const DEG = Math.PI / 180;
const ridges = (at: number, count: number): number => 0.9 + 0.1 * Math.cos(at * count * Math.PI * 2);

/** Share of the way out to the arm, then the upper and lower edge of the chest muscle. */
const PEC_EDGES: Knots = [
  [0, 1.392, 1.27], [0.2, 1.403, 1.262], [0.5, 1.402, 1.283], [0.8, 1.388, 1.322], [1, 1.37, 1.342],
];
/** Height, then the outer edge in metres from the middle line. */
const TRAPEZIUS_EDGE: Knots = [
  [1.56, 0.022], [1.5, 0.036], [1.47, 0.056], [1.448, 0.112], [1.428, 0.166], [1.405, 0.158], [1.37, 0.106],
  [1.32, 0.066], [1.25, 0.034], [1.195, 0.009],
];
/** Height, then the inner and outer edge in degrees round from the spine. */
const LAT_EDGES: Knots = [
  [0.995, 5, 26], [1.06, 5, 50], [1.13, 6, 72], [1.2, 10, 84], [1.26, 36, 91], [1.31, 66, 96], [1.35, 86, 101],
];
const BELLY_EDGE: Knots = [
  [1.285, 0.072], [1.25, 0.067], [1.215, 0.063], [1.15, 0.062], [1.06, 0.061], [0.98, 0.05], [0.92, 0.034], [0.886, 0.02],
];
export const BELLY_CREASES = [1.158, 1.107, 1.056] as const;
/** Half of the thin line between the two belly straps. */
const LINEA_ALBA = 0.0014;

const angleOf = (x: number, y: number): number => Math.asin(Math.min(1, x / read(HALF_WIDTH, y)));

/** Builds in body coordinates. The belly has both straps; the others are one side. */
export function buildTrunkSheet(sheet: TrunkSheet, side: 1 | -1): THREE.BufferGeometry[] {
  switch (sheet) {
    case "pectoralis":
      return [buildSlab({
        nu: 18, nv: 24, front: true, side, thick: 0.017, under: 0.001,
        at: (u, v) => {
          const top = read(PEC_EDGES, u, 1);
          return { angle: (5 + 79 * u) * DEG, y: top + (read(PEC_EDGES, u, 2) - top) * v };
        },
        relief: (_u, v) => ridges(v, 6),
      })];
    case "rectus":
      return ([1, -1] as const).map((s) => buildSlab({
        nu: 10, nv: 52, front: true, side: s, thick: 0.013,
        /* The top runs up behind the lower edge of the chest, so no gap shows between them. */
        under: (y) => 0.001 + 0.007 * Math.min(1, Math.max(0, (y - 1.27) / 0.01)),
        at: (u, v) => {
          const y = 1.285 - 0.399 * v;
          return { angle: angleOf(LINEA_ALBA + (read(BELLY_EDGE, y) - LINEA_ALBA) * u, y), y };
        },
        relief: (u, _v, y) => {
          const crease = BELLY_CREASES.reduce((sum, at) => sum + Math.exp(-Math.pow((y - at) / 0.006, 2)), 0);
          /* Smooth at the top, where the rib ends lie close under it. */
          const low = Math.min(1, Math.max(0, (1.225 - y) / 0.02));
          return (1 + (ridges(u, 2.5) - 1) * low) * (1 - 0.75 * Math.min(1, crease));
        },
      }));
    case "trapezius":
      return [buildSlab({
        nu: 16, nv: 30, front: false, side, thick: 0.01, under: 0.0005,
        at: (u, v) => {
          const y = 1.56 - 0.365 * v;
          return { angle: angleOf(0.002 + (read(TRAPEZIUS_EDGE, y) - 0.002) * u, y), y };
        },
        /* The fibres fan out from the shoulder tip. */
        relief: (u, v) => ridges(v + (0.36 - v) * u * 0.7, 9),
      })];
    case "latissimus":
      return [buildSlab({
        nu: 18, nv: 26, front: false, side, thick: 0.012, under: 0.004,
        at: (u, v) => {
          const y = 0.995 + 0.355 * v;
          const inner = read(LAT_EDGES, y, 1);
          return { angle: (inner + (read(LAT_EDGES, y, 2) - inner) * u) * DEG, y };
        },
        relief: (u, v) => ridges(u - v * 0.4, 5),
      })];
  }
}

/** Share of the way back from the belly straps, then the upper and lower edge of the side belly muscle. */
const OBLIQUE_EDGES: Knots = [[0, 1.272, 0.9], [0.3, 1.262, 0.925], [0.6, 1.24, 0.962], [0.85, 1.224, 0.992], [1, 1.218, 1.004]];
/** Share of the way back from under the chest muscle, then the upper and lower edge of the muscle over the side ribs. */
const SERRATUS_EDGES: Knots = [[0, 1.34, 1.2], [0.4, 1.356, 1.19], [0.75, 1.35, 1.182], [1, 1.335, 1.182]];

/** Height, then how far round the side belly muscle runs, in degrees from the front: in under the broad back muscle. */
const OBLIQUE_BACK: Knots = [[0.9, 106], [1.0, 118], [1.05, 136], [1.09, 129], [1.13, 119], [1.17, 106], [1.24, 106]];
/** How deep it goes there, to clear the back muscle's inner face. */
const UNDER_LAT = 0.0145;
/** 0 to 1 over the length of a step. */
const ramp = (t: number): number => Math.min(1, Math.max(0, t));

/** The two flat muscles at the side of the trunk. They run in under the chest, the belly straps and the back. */
export function buildSideSheet(sheet: "serratus" | "oblique", side: 1 | -1): THREE.BufferGeometry {
  if (sheet === "serratus") {
    return buildSlab({
      nu: 18, nv: 18, front: true, side, thick: 0.006,
      /* Behind the chest muscle at the top, just under the skin below it, fuller over the seventh rib, and its hem behind the side belly muscle. */
      under: (y) => 0.002 - 0.0052 * Math.exp(-Math.pow((y - 1.237) / 0.017, 2)) + 0.0065 * ramp((y - 1.29) / 0.03) + 0.005 * ramp((1.221 - y) / 0.01),
      at: (u, v) => {
        const top = read(SERRATUS_EDGES, u, 1);
        return { angle: (24 + 80 * u) * DEG, y: top + (read(SERRATUS_EDGES, u, 2) - top) * v };
      },
      /* A finger to each rib, slanting down to the front. */
      relief: (u, v) => 0.86 + 0.14 * Math.cos((v + (1 - u) * -0.3) * 5 * Math.PI * 2),
    });
  }
  const angleAt = (u: number, y: number): number => {
    const from = angleOf(Math.max(0.012, read(BELLY_EDGE, y) - 0.008), y);
    return from + (read(OBLIQUE_BACK, y) * DEG - from) * u;
  };
  return buildSlab({
    nu: 22, nv: 20, front: true, side, thick: 0.007,
    /* Fuller over the lower ribs, the liver and the stomach, where the skin leaves room. */
    under: (y, u) => 0.001 - 0.0065 * Math.exp(-Math.pow((y - 1.165) / 0.06, 2)) * Math.min(1, u / 0.12) +
      UNDER_LAT * ramp((1.19 - y) / 0.03) * ramp((angleAt(u, y) / DEG - (180 - read(LAT_EDGES, y, 2)) + 3) / 6),
    at: (u, v) => {
      const top = read(OBLIQUE_EDGES, u, 1);
      const y = top + (read(OBLIQUE_EDGES, u, 2) - top) * v;
      return { angle: angleAt(u, y), y };
    },
    relief: (u, v) => ridges(v + u * 0.45, 8),
  });
}

/** Moves one point to at least `down` under the trunk's surface. Fades out towards the arm. True if it had to move. */
export function pressUnderTrunk(p: THREE.Vector3, down: number): boolean {
  const hold = Math.min(1, Math.max(0, (0.18 - Math.abs(p.x)) / 0.04));
  if (hold === 0 || p.y < 0.88 || p.y > 1.57) return false;
  const reach = Math.hypot(p.x / (read(HALF_WIDTH, p.y) - down), p.z / (read(p.z >= 0 ? FRONT : BACK, p.y) - down));
  if (reach <= 1) return false;
  const pull = 1 + (1 / reach - 1) * hold;
  p.set(p.x * pull, p.y, p.z * pull);
  return true;
}

/** Presses a deeper trunk muscle in until it lies `down` metres under the trunk's surface, moving no point more than `most`. */
export function tuckUnderTrunk(geo: THREE.BufferGeometry, down: number, place?: THREE.Matrix4, most = Infinity): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  if (!pos || down <= 0) return geo;
  const back = place?.clone().invert();
  const p = new THREE.Vector3();
  const was = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos as THREE.BufferAttribute, i);
    if (place) p.applyMatrix4(place);
    was.copy(p);
    if (!pressUnderTrunk(p, down)) continue;
    p.sub(was).clampLength(0, most).add(was);
    if (back) p.applyMatrix4(back);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  return geo;
}
