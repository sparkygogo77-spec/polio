/** Muscles wrapped round a curved bone: the forehead, temple and eye ring on the skull, and the cap of the shoulder. */
import * as THREE from "three";
import { outsideSkin } from "./bodyOutline.ts";
import { closeSheet, faceOut, read, type Knots } from "./trunkMuscles.ts";

const DEG = Math.PI / 180;

/** The skull with its thin cover of muscle at each height: half its width, and how far forward it reaches. */
export const HEAD_WIDTH: Knots = [
  [1.585, 0.06], [1.61, 0.067], [1.64, 0.071], [1.66, 0.076], [1.68, 0.076], [1.7, 0.068], [1.715, 0.056], [1.725, 0.045],
];
export const HEAD_FRONT: Knots = [
  [1.585, 0.08], [1.64, 0.083], [1.652, 0.088], [1.665, 0.0895], [1.68, 0.0865], [1.7, 0.074], [1.715, 0.06], [1.725, 0.048],
];

/** Share of the way out from the middle line, then the upper and lower edge of the forehead sheet. */
const FOREHEAD_EDGES: Knots = [[0, 1.706, 1.654], [0.4, 1.716, 1.651], [0.75, 1.71, 1.65], [1, 1.692, 1.654]];
/** Height, then the front and back edge of the temple fan in degrees round from the nose. */
const TEMPLE_EDGES: Knots = [
  [1.704, 72, 96], [1.69, 57, 112], [1.665, 51, 116], [1.64, 53, 106], [1.615, 59, 90], [1.59, 63, 79],
];

export type HeadSheet = "frontalis" | "temporalis";

export function buildHeadSheet(sheet: HeadSheet, side: 1 | -1): THREE.BufferGeometry {
  const forehead = sheet === "frontalis";
  const [nu, nv, thick] = forehead ? [16, 12, 0.0042] : [14, 18, 0.005];
  const across = nu + 1;
  const layer = across * (nv + 1);
  const verts = new Float32Array(layer * 6);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const v = j / nv;
      let y: number;
      let angle: number;
      if (forehead) {
        const top = read(FOREHEAD_EDGES, u, 1);
        y = top + (read(FOREHEAD_EDGES, u, 2) - top) * v;
        angle = (1.2 + 46 * u) * DEG;
      } else {
        y = 1.704 - 0.114 * v;
        const front = read(TEMPLE_EDGES, y, 1);
        angle = (front + (read(TEMPLE_EDGES, y, 2) - front) * u) * DEG;
      }
      const edge = Math.sqrt((1 - Math.pow(Math.abs(2 * u - 1), forehead ? 24 : 6)) * (1 - Math.pow(Math.abs(2 * v - 1), 6)));
      const fibres = 0.86 + 0.14 * Math.cos(u * (forehead ? 6 : 7) * Math.PI * 2);
      const outer = thick * 0.6 * (1 - edge * fibres);
      for (const [k, down] of [[0, outer], [1, thick]] as const) {
        const at = (k * layer + j * across + i) * 3;
        verts[at] = side * (read(HEAD_WIDTH, y) - down) * Math.sin(angle);
        verts[at + 1] = y;
        verts[at + 2] = (read(HEAD_FRONT, y) - down) * Math.cos(angle);
      }
    }
  }
  return closeSheet(verts, nu, nv);
}

/** The eye socket's middle, and the ring's middle line and half its width. */
export const EYE_RING = { x: 0.0315, y: 1.627, rx: 0.0185, ry: 0.0155, half: 0.0058 } as const;

/** A flat ring with no ends, bent back towards the temple as the socket's rim is. */
export function buildEyeRing(side: 1 | -1): THREE.BufferGeometry {
  const around = 40;
  const section = 10;
  const verts = new Float32Array(around * section * 3);
  const index: number[] = [];
  for (let i = 0; i < around; i++) {
    const a = (i / around) * Math.PI * 2;
    for (let j = 0; j < section; j++) {
      const b = (j / section) * Math.PI * 2;
      const out = EYE_RING.half * Math.cos(b);
      const x = EYE_RING.x + (EYE_RING.rx + out) * Math.cos(a);
      const rim = 0.0805 - 4.6 * x * x;
      const at = (i * section + j) * 3;
      verts[at] = side * x;
      verts[at + 1] = EYE_RING.y + (EYE_RING.ry + out) * Math.sin(a);
      verts[at + 2] = rim + 0.0026 * Math.sin(b) * (1 + 0.12 * Math.cos(b * 5));
      const ni = ((i + 1) % around) * section;
      const nj = (j + 1) % section;
      index.push(i * section + j, ni + j, ni + nj, i * section + j, ni + nj, i * section + nj);
    }
  }
  faceOut(verts, index);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** The middle of the upper arm bone's head, and where the shoulder cap ends on the shaft. */
const HEAD_OF_ARM = new THREE.Vector3(0.208, 1.392, -0.006);
const CAP_END = new THREE.Vector3(0.236, 1.262, -0.004);

/** The shoulder cap: over the top of the arm bone, then down its outer side to a point. */
export function buildShoulderCap(side: 1 | -1): THREE.BufferGeometry {
  const [nu, nv] = [22, 22];
  const across = nu + 1;
  const layer = across * (nv + 1);
  const verts = new Float32Array(layer * 6);
  const from = new THREE.Vector3();
  const way = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const over = Math.min(1, v / 0.4);
    const down = Math.max(0, (v - 0.4) / 0.6);
    from.copy(HEAD_OF_ARM).lerp(CAP_END, down);
    const lift = (1 - over) * 89 * DEG;
    const spread = 118 * DEG * (1 - 0.8 * Math.pow(down, 1.3));
    const most = 0.047 - 0.012 * down;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const round = (2 * u - 1) * spread;
      way.set(Math.cos(round) * Math.cos(lift), Math.sin(lift), Math.sin(round) * Math.cos(lift));
      /* As far out as the skin allows, up to a full cap. */
      let near = 0.01;
      let far = most;
      const fits = (r: number): boolean => (outsideSkin(p.copy(from).addScaledVector(way, r)) ?? -1) <= -0.0004;
      if (fits(far)) near = far;
      for (let step = 0; step < 14 && far - near > 1e-5; step++) {
        const mid = (near + far) / 2;
        if (fits(mid)) near = mid;
        else far = mid;
      }
      const edge = Math.sqrt(1 - Math.pow(Math.abs(2 * u - 1), 6)) * Math.sqrt(1 - Math.pow(down, 8));
      const fibres = 0.0008 * over * (1 - Math.cos(u * 7 * Math.PI * 2));
      const outer = near - fibres - 0.004 * (1 - edge) * over;
      for (const [k, r] of [[0, outer], [1, outer - 0.004 - 0.008 * edge]] as const) {
        p.copy(from).addScaledVector(way, r);
        verts.set([side * p.x, p.y, p.z], (k * layer + j * across + i) * 3);
      }
    }
  }
  return closeSheet(verts, nu, nv);
}
