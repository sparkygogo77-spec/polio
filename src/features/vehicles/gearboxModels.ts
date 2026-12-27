/**
 * The works inside each gearbox on /vehicles, for the 3D view. No browser needed.
 * Pieces that never move apart are joined into one shape, so a whole gearbox is only a few pieces to draw.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type V3 = [number, number, number];
type Axis = "x" | "z";

/** Join shapes that move as one, and free the parts. */
export function joined(list: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const plain = list.map((g) => { const p = g.index ? g.toNonIndexed() : g; p.deleteAttribute("uv"); return p; });
  const out = mergeGeometries(plain);
  for (const g of new Set([...list, ...plain])) g.dispose();
  return out;
}

const laid = (g: THREE.BufferGeometry, axis: Axis, at: V3) => (axis === "x" ? g.rotateZ(-Math.PI / 2) : g.rotateX(Math.PI / 2)).translate(...at);

export function rodShape(radius: number, length: number, axis: Axis, at: V3, sides = 10): THREE.BufferGeometry {
  return laid(new THREE.CylinderGeometry(radius, radius, length, sides), axis, at);
}

/** Teeth stand this far each side of the size the gear rolls at. */
export const TOOTH = 0.003;

/** A gear wheel. `radius` is where it meets the next gear, so two that mesh stand exactly their two radii apart. */
export function gearShape(radius: number, width: number, axis: Axis, at: V3): THREE.BufferGeometry {
  const sides = Math.max(8, Math.round((radius * 2) / 0.014)) * 2, g = new THREE.CylinderGeometry(radius, radius, width, sides), p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), far = Math.hypot(x, z);
    if (far < 1e-6) continue;
    const step = Math.round((Math.atan2(x, z) / (Math.PI * 2)) * sides), k = (radius + (step % 2 ? TOOTH : -TOOTH)) / far;
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return laid(g, axis, at);
}

/** A flat hoop lying round x. */
function hoopShape(inner: number, outer: number, width: number, x: number): THREE.BufferGeometry {
  const w = width / 2, cut = [[inner, -w], [outer, -w], [outer, w], [inner, w], [inner, -w]].map(([r, y]) => new THREE.Vector2(r, y));
  return laid(new THREE.LatheGeometry(cut, 20), "x", [x, 0, 0]);
}

export type OpenSide = "+z" | "-z" | "+y" | "-y";
/** A box with walls and one or two sides cut away. Its top may be smaller, like the solid box it replaces. */
export function openCase(size: V3, at: V3, open: readonly OpenSide[], wall = 0.012, taper: { rear: number; side: number } = { rear: 0, side: 0 }): THREE.BufferGeometry {
  const [l, h, w] = size;
  const corner = (sx: number, sy: number, sz: number, inside: boolean): THREE.Vector3 => {
    const off = (axis: OpenSide | "") => (inside && !open.includes(axis as OpenSide) ? wall : 0);
    const y = sy * (h / 2 - (sy > 0 ? off("+y") : off("-y"))), up = (y + h / 2) / h;
    const x = sx * (l / 2 - off("")) + (sx < 0 ? taper.rear * up : 0);
    return new THREE.Vector3(x, y, sz * (w / 2 - taper.side * up - (sz > 0 ? off("+z") : off("-z"))));
  };
  const points: number[] = [], quad = (c: THREE.Vector3[], out: THREE.Vector3) => {
    const n = new THREE.Vector3().subVectors(c[1]!, c[0]!).cross(new THREE.Vector3().subVectors(c[2]!, c[0]!));
    if (n.lengthSq() < 1e-14) return;
    const [a, b, d, e] = n.dot(out) < 0 ? [c[0]!, c[3]!, c[2]!, c[1]!] : [c[0]!, c[1]!, c[2]!, c[3]!];
    for (const v of [a, b, d, a, d, e]) points.push(v!.x, v!.y, v!.z);
  };
  const faces: { id: string; out: V3; ring: V3[] }[] = [];
  for (const [i, name] of (["x", "y", "z"] as const).entries()) for (const s of [1, -1]) {
    const ring = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([p, q]) => { const c: V3 = [0, 0, 0]; c[i] = s; c[(i + 1) % 3] = p; c[(i + 2) % 3] = q; return c; });
    const out: V3 = [0, 0, 0];
    out[i] = s;
    faces.push({ id: `${s > 0 ? "+" : "-"}${name}`, out, ring });
  }
  for (const f of faces) {
    const out = new THREE.Vector3(...f.out), outer = f.ring.map((c) => corner(...c, false)), inner = f.ring.map((c) => corner(...c, true));
    if (!open.includes(f.id as OpenSide)) { quad(outer, out); quad(inner, out.clone().negate()); continue; }
    /* The cut edge of the walls round the opening. */
    for (let k = 0; k < 4; k++) quad([outer[k]!, outer[(k + 1) % 4]!, inner[(k + 1) % 4]!, inner[k]!], out);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g.translate(...at);
}

/* ---- automatic: a torque converter and a row of planetary sets, all on the middle line of the box ---- */

/** Sizes of one planetary set, metres. The ring is as big as the box allows. Drawn sizes, not a real car's teeth. */
export const EPI = { sun: 0.036, planet: 0.034, ring: 0.104, sets: 4, planets: 3 } as const;
const SET_X = [0.09, -0.01, -0.11, -0.21] as const;

export function autoShapes(): { sun: THREE.BufferGeometry; carrier: THREE.BufferGeometry; planet: THREE.BufferGeometry; ring: THREE.BufferGeometry; planetAt: (n: number) => V3 } {
  const reach = EPI.sun + EPI.planet, x0 = SET_X[0], end = SET_X[SET_X.length - 1]!;
  const at = (n: number): V3 => { const a = (n / EPI.planets) * Math.PI * 2; return [0, Math.cos(a) * reach, Math.sin(a) * reach]; };
  /* The converter is a fat round drum with ribs, at the engine's end. */
  const drum = [rodShape(0.112, 0.06, "x", [0.205, 0, 0], 18), rodShape(0.075, 0.1, "x", [0.205, 0, 0], 14)];
  for (let i = 0; i < 6; i++) drum.push(new THREE.BoxGeometry(0.066, 0.03, 0.012).translate(0.205, 0.095, 0).rotateX((i * Math.PI) / 3));
  return {
    sun: joined([...drum, rodShape(0.012, 0.2 - end, "x", [(0.2 + end) / 2, 0, 0], 8), ...SET_X.map((x) => gearShape(EPI.sun, 0.05, "x", [x, 0, 0]))]),
    carrier: joined([
      ...SET_X.map((x) => rodShape(reach + 0.01, 0.006, "x", [x - 0.031, 0, 0], 12)),
      ...Array.from({ length: EPI.planets }, (_, n) => { const p = at(n); return rodShape(0.008, x0 - end + 0.08, "x", [(x0 + end) / 2, p[1], p[2]], 6); }),
      rodShape(0.02, 0.07, "x", [end - 0.06, 0, 0], 8),
    ]),
    planet: joined(SET_X.map((x) => gearShape(EPI.planet, 0.045, "x", [x, 0, 0]))),
    ring: joined(SET_X.map((x) => hoopShape(EPI.ring, EPI.ring + 0.008, 0.018, x))),
    planetAt: at,
  };
}

/* ---- manual: an upper line of loose gears over a lower shaft of fixed ones ---- */

export interface ManualLayout { /** Between the two shafts. */ apart: number; upperY: number; lowerY: number; /** The pair that is always turning, from the engine to the lower shaft. */ input: number; lay: number; pairs: { x: number; upper: number; lower: number }[] }

/** Gear sizes from the car's own ratios: engine speed / upper gear speed is exactly the ratio of that gear. */
export function manualLayout(ratios: readonly number[]): ManualLayout {
  const apart = 0.104, first = Math.sqrt(ratios[0]! * ratios[ratios.length - 1]!), input = apart / (1 + first);
  return {
    apart, upperY: 0.056, lowerY: 0.056 - apart, input, lay: apart - input,
    pairs: ratios.map((ratio, n) => { const lower = apart / (1 + ratio / first); return { x: 0.135 - n * 0.074, upper: apart - lower, lower }; }),
  };
}

export function manualShapes(m: ManualLayout): { input: THREE.BufferGeometry; lay: THREE.BufferGeometry; output: THREE.BufferGeometry; uppers: THREE.BufferGeometry[] } {
  const x = 0.21, wide = 0.034;
  return {
    input: joined([rodShape(0.014, 0.07, "x", [0.227, 0, 0], 8), gearShape(m.input, wide, "x", [x, 0, 0])]),
    lay: joined([rodShape(0.011, 0.5, "x", [0, 0, 0], 8), gearShape(m.lay, wide, "x", [x, 0, 0]), ...m.pairs.map((p) => gearShape(p.lower, wide, "x", [p.x, 0, 0]))]),
    output: joined([rodShape(0.011, 0.46, "x", [-0.055, 0, 0], 8), new THREE.BoxGeometry(0.46, 0.006, 0.006).translate(-0.055, 0.011, 0)]),
    uppers: m.pairs.map((p) => gearShape(p.upper, wide, "x", [0, 0, 0])),
  };
}

/* ---- belt box: two cone pulleys ---- */

/** Metres. `slope` is how much a cone opens for each metre out, about 11 degrees. */
export const BELT = { slope: 0.2, halfWide: 0.022, thick: 0.01, least: 0.04, cones: [0.12, 0.108], points: 72 } as const;

/** Length of a belt round two pulleys `apart` from each other. */
export function beltLength(a: number, b: number, apart: number): number {
  const lean = Math.asin((a - b) / apart);
  return 2 * apart * Math.cos(lean) + a * (Math.PI + 2 * lean) + b * (Math.PI - 2 * lean);
}

/** Where the belt rides on each pulley for a ratio (second / first), so its length never changes. */
export function beltRadii(ratio: number, apart: number, lowest: number): { first: number; second: number } {
  const length = beltLength(BELT.least, BELT.least * lowest, apart);
  let low = 0.01, high = 0.2;
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (beltLength(mid, mid * ratio, apart) < length) low = mid; else high = mid;
  }
  return { first: low, second: low * ratio };
}

/** How far each half of a pulley stands from the belt's middle: the wider they stand, the deeper the belt sits. */
export const coneShift = (radius: number) => BELT.halfWide - radius * BELT.slope;

/** One half of a pulley, its cone facing -z when `side` is 1. */
export function coneShape(radius: number, side: 1 | -1): THREE.BufferGeometry {
  const hub = 0.016, deep = (radius - hub) * BELT.slope, back = radius * BELT.slope;
  const parts = [
    new THREE.CylinderGeometry(radius, hub, deep, 18).rotateX(Math.PI / 2).translate(0, 0, (hub * BELT.slope + back) / 2),
    new THREE.CylinderGeometry(radius, radius, 0.006, 18).rotateX(Math.PI / 2).translate(0, 0, back + 0.003),
    new THREE.BoxGeometry(radius * 1.6, 0.018, 0.006).translate(0, 0, back + 0.008),
  ];
  const g = joined(parts);
  return side > 0 ? g : g.rotateX(Math.PI);
}

/** A belt of little blocks. Its points are moved, never remade. */
export function beltShape(): THREE.BufferGeometry {
  const n = BELT.points, g = new THREE.BufferGeometry(), index: number[] = [];
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 12), 3));
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = ((i + 1) % n) * 4 + k, d = ((i + 1) % n) * 4 + ((k + 1) % 4);
    index.push(a, c, b, b, c, d);
  }
  g.setIndex(index);
  return g;
}

/** Lay the belt round both pulleys. `gone` is how far it has run, metres, so its blocks travel with the pulleys. */
export function layBelt(g: THREE.BufferGeometry, a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }, gone: number): void {
  const p = g.getAttribute("position") as THREE.BufferAttribute, n = BELT.points;
  const dx = b.x - a.x, dy = b.y - a.y, apart = Math.hypot(dx, dy), along = Math.atan2(dy, dx), phi = Math.acos((a.r - b.r) / apart);
  const straight = apart * Math.sin(phi), roundA = a.r * (Math.PI * 2 - 2 * phi), roundB = b.r * 2 * phi, total = 2 * straight + roundA + roundB;
  const pitch = total / n, shift = ((gone % (pitch * 2)) + pitch * 2) % (pitch * 2);
  for (let i = 0; i < n; i++) {
    let s = (i * pitch + shift) % total, angle: number, x: number, y: number;
    if (s < roundA) { angle = along + phi + s / a.r; x = a.x + Math.cos(angle) * a.r; y = a.y + Math.sin(angle) * a.r; }
    else if ((s -= roundA) < straight) {
      angle = along - phi;
      const k = s / straight, c = Math.cos(angle), d = Math.sin(angle);
      x = (a.x + c * a.r) * (1 - k) + (b.x + c * b.r) * k; y = (a.y + d * a.r) * (1 - k) + (b.y + d * b.r) * k;
    } else if ((s -= straight) < roundB) { angle = along - phi + s / b.r; x = b.x + Math.cos(angle) * b.r; y = b.y + Math.sin(angle) * b.r; }
    else {
      s -= roundB;
      angle = along + phi;
      const k = s / straight, c = Math.cos(angle), d = Math.sin(angle);
      x = (b.x + c * b.r) * (1 - k) + (a.x + c * a.r) * k; y = (b.y + d * b.r) * (1 - k) + (a.y + d * a.r) * k;
    }
    const c = Math.cos(angle), d = Math.sin(angle), out = BELT.thick * (i % 2 ? 0.5 : 0.2), w = BELT.halfWide * 0.95;
    p.setXYZ(i * 4, x - c * BELT.thick * 0.5, y - d * BELT.thick * 0.5, -w);
    p.setXYZ(i * 4 + 1, x + c * out, y + d * out, -w);
    p.setXYZ(i * 4 + 2, x + c * out, y + d * out, w);
    p.setXYZ(i * 4 + 3, x - c * BELT.thick * 0.5, y - d * BELT.thick * 0.5, w);
  }
  p.needsUpdate = true;
}
