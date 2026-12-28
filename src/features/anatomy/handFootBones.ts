/** The separate bones of the hand and foot, and which named part each one belongs to. */
import * as THREE from "three";
import { join } from "./boneSheets.ts";
import { getStructureById } from "./catalog.ts";
import { ankleBone } from "./ankleBones.ts";
import { growFoot, growHand, shrinkFoot } from "./limbSize.ts";

type Part = "carpals" | "scaphoid" | "metacarpals" | "hand-phalanges" | "calcaneus" | "talus" | "tarsals-midfoot" | "metatarsals" | "foot-phalanges";
export interface BonePiece {
  part: Part;
  geo: THREE.BufferGeometry;
}
/** Draws a round shaft along a line; scene.ts passes its own. */
type Sweep = (curve: THREE.CatmullRomCurve3, opts: { tubularSegments: number; radialSegments: number; radiusFn: (u: number) => number }) => THREE.BufferGeometry;
type V3 = readonly [number, number, number];

const ball = (r: number, at: V3, size: V3): THREE.BufferGeometry => new THREE.SphereGeometry(r, 8, 7).scale(...size).translate(...at);

/** A small block with rounded corners. `half` is half its size. */
function block(at: V3, half: V3): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 8, 8);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)] as const;
    const out = Math.pow(p.reduce((sum, n) => sum + Math.pow(Math.abs(n), 5), 0), -0.2);
    pos.setXYZ(i, p[0] * out, p[1] * out, p[2] * out);
  }
  geo.scale(...half).translate(...at);
  geo.computeVertexNormals();
  return geo;
}

/** A small shaft from a to b, wider at both ends. */
function shaft(sweep: Sweep, a: THREE.Vector3, b: THREE.Vector3, radiusFn: (u: number) => number): THREE.BufferGeometry {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return sweep(new THREE.CatmullRomCurve3([a, mid, b]), { tubularSegments: 6, radialSegments: 7, radiusFn });
}

/** Eight wrist bones packed in two rows, 5 metacarpals and 14 finger bones, round the hand's own middle. */
export function handPieces(sx: number, sy: number, sz: number, s: 1 | -1, sweep: Sweep): BonePiece[] {
  const out: BonePiece[] = [];
  for (let i = 0; i < 4; i++) {
    const u = i / 3 - 0.5;
    const arcZ = -u * u * sz * 0.5;
    /* The scaphoid is the one in the first row on the thumb's side. */
    out.push({ part: i === (s === 1 ? 0 : 3) ? "scaphoid" : "carpals", geo: block([(u * 1.01 - s * 0.2) * sx, sy * 0.74, arcZ], [sx * 0.162, sy * 0.079, sz * 0.36]) });
    out.push({ part: "carpals", geo: block([(u * 0.96 - s * 0.08) * sx, sy * 0.573, arcZ], [sx * 0.155, sy * 0.0795, sz * 0.33]) });
  }
  /* Five digits: [xBase, xTipSpread, metaLen, proxLen, midLen, distLen, zCurl, isThumb] */
  const digits: readonly [number, number, number, number, number, number, number, boolean][] = [
    [-s * 0.56, -s * 1.14, 0.42, 0.30, 0.0, 0.22, 0.48, true],   // Thumb (1st)
    [-s * 0.30, -s * 0.46, 0.56, 0.36, 0.24, 0.18, 0.18, false], // Index (2nd)
    [-s * 0.02, -s * 0.02, 0.58, 0.40, 0.28, 0.20, 0.14, false], // Middle (3rd)
    [s * 0.26, s * 0.34, 0.54, 0.36, 0.24, 0.18, 0.18, false],   // Ring (4th)
    [s * 0.52, s * 0.72, 0.48, 0.28, 0.19, 0.16, 0.24, false],   // Pinky (5th)
  ];
  for (const [xB, xT, mLen, pLen, midLen, distLen, zCurl, isThumb] of digits) {
    const rBase = Math.max(0.0022, Math.min(sx, sy) * (isThumb ? 0.088 : 0.068));
    const y0 = sy * 0.46;
    const y1 = y0 - sy * mLen;
    const y2 = y1 - sy * pLen;
    const y3 = isThumb ? y2 : y2 - sy * midLen;
    const y4 = y3 - sy * distLen;
    const p0 = new THREE.Vector3(xB * sx, y0, 0);
    const p1 = new THREE.Vector3(((xB + xT) * 0.5) * sx, y1, zCurl * sz * 0.32);
    const p2 = new THREE.Vector3((xB * 0.2 + xT * 0.8) * sx, y2, zCurl * sz * 0.58);
    const p3 = new THREE.Vector3(xT * sx * 0.96, y3, zCurl * sz * 0.78);
    const p4 = new THREE.Vector3(xT * sx, y4, zCurl * sz * 0.92);
    const segs: readonly [THREE.Vector3, THREE.Vector3, number][] = isThumb
      ? [[p0, p1, rBase * 1.08], [p1, p2, rBase * 0.94], [p2, p4, rBase * 0.76]]
      : [[p0, p1, rBase * 1.02], [p1, p2, rBase * 0.86], [p2, p3, rBase * 0.72], [p3, p4, rBase * 0.56]];
    segs.forEach(([a, b, r], i) => out.push({
      part: i === 0 ? "metacarpals" : "hand-phalanges",
      geo: shaft(sweep, a, b, (u) => r * (0.72 + 0.52 * Math.pow(Math.abs(u - 0.5) * 2, 1.8))),
    }));
  }
  return out;
}

/** The middle of the left foot in the data. */
const FOOT_MIDDLE: V3 = [0.102, 0.038, 0.044];

/** Heel, ankle, the arch of the midfoot, 5 metatarsals and 14 toe bones, round the foot's own middle. */
export function footPieces(sx: number, sy: number, sz: number, s: 1 | -1, sweep: Sweep): BonePiece[] {
  const out: BonePiece[] = (["calcaneus", "talus"] as const).map((part) => {
    /* Drawn at adult size in the body, so taken back to this foot's own middle and size first. */
    const geo = ankleBone(part);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = shrinkFoot([pos.getX(i), pos.getY(i), pos.getZ(i)]);
      pos.setXYZ(i, x - FOOT_MIDDLE[0], y - FOOT_MIDDLE[1], z - FOOT_MIDDLE[2]);
    }
    return { part, geo: join([geo], s) };
  });
  /* The midfoot from the big toe's side out: middle and half length along the foot. The outer one reaches back to the heel bone. */
  const middles: readonly (readonly [number, number])[] = [[-0.045, 0.118], [-0.045, 0.12], [-0.136, 0.15], [-0.225, 0.225]];
  const tarsalR = Math.max(0.0045, sx * 0.22);
  middles.forEach(([mid, half], i) => {
    const u = i / 3;
    out.push({ part: "tarsals-midfoot", geo: ball(tarsalR, [-s * sx * 0.42 + s * sx * 0.88 * u, sy * (0.24 - Math.abs(u - 0.35) * 0.32), sz * mid], [0.95, 0.88, (sz * half) / tarsalR]) });
  });
  /* Each toe: [x, metatarsal, first bone, end bone, isBigToe]. The four small toes split the end length into a middle and an end bone. */
  const toes: readonly [number, number, number, number, boolean][] = [
    [-s * 0.44, 0.52, 0.22, 0.18, true],  // Hallux (1st, medial)
    [-s * 0.18, 0.56, 0.20, 0.16, false], // 2nd
    [s * 0.06, 0.54, 0.18, 0.14, false],  // 3rd
    [s * 0.28, 0.50, 0.16, 0.12, false],  // 4th
    [s * 0.50, 0.46, 0.14, 0.10, false],  // 5th (lateral)
  ];
  for (const [xRel, mLen, pLen, dLen, isHallux] of toes) {
    const r = Math.max(0.0026, sx * (isHallux ? 0.145 : 0.095));
    const z0 = -sz * 0.04;
    const z1 = z0 + sz * mLen;
    const z2 = z1 + sz * pLen;
    const z3 = z2 + sz * dLen;
    const y0 = sy * 0.12 - Math.abs(xRel) * sy * 0.24;
    const y1 = -sy * 0.34;
    const p0 = new THREE.Vector3(xRel * sx * 0.78, y0, z0);
    const p1 = new THREE.Vector3(xRel * sx, y1, z1);
    const p2 = new THREE.Vector3(xRel * sx * 1.02, y1 + sy * 0.02, z2);
    const p3 = new THREE.Vector3(xRel * sx * 1.04, y1 - sy * 0.02, z3);
    const segs: [THREE.Vector3, THREE.Vector3, number][] = [[p0, p1, r], [p1, p2, r * 0.84]];
    if (isHallux) segs.push([p2, p3, r * 0.66]);
    else {
      const half = p2.clone().lerp(p3, 0.52);
      segs.push([p2, half, r * 0.7], [half, p3, r * 0.62]);
    }
    segs.forEach(([a, b, rad], i) => out.push({
      part: i === 0 ? "metatarsals" : "foot-phalanges",
      geo: shaft(sweep, a, b, (u) => rad * (0.74 + 0.48 * Math.pow(Math.abs(u - 0.5) * 2, 1.8))),
    }));
  }
  return out;
}

export const joinPieces = (pieces: readonly BonePiece[]): THREE.BufferGeometry => join(pieces.map((p) => p.geo));

const HAND: ReadonlySet<string> = new Set(["hand", "carpals", "scaphoid", "metacarpals", "hand-phalanges"]);
const FOOT: ReadonlySet<string> = new Set(["foot", "calcaneus", "talus", "tarsals-midfoot", "metatarsals", "foot-phalanges"]);

/** One named part of the hand or foot in body coordinates, or all of it for bone-hand-* and bone-foot-*. Null for any other id. */
export function buildHandFootBone(id: string, sweep: Sweep): THREE.BufferGeometry | null {
  const [, part, sideName] = /^bone-(.+)-(left|right)$/.exec(id) ?? [];
  const whole = part && (HAND.has(part) ? "hand" : FOOT.has(part) ? "foot" : null);
  const shape = whole && getStructureById(`bone-${whole}-${sideName}`)?.organShape;
  if (!shape) return null;
  const pieces = (whole === "hand" ? handPieces : footPieces)(...shape.scale, sideName === "right" ? -1 : 1, sweep);
  const own = pieces.filter((p) => part === whole || p.part === part);
  for (const p of pieces) if (!own.includes(p)) p.geo.dispose();
  const geo = joinPieces(own).translate(...shape.center);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const grow = whole === "hand" ? growHand : growFoot;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...grow([pos.getX(i), pos.getY(i), pos.getZ(i)]));
  geo.computeVertexNormals();
  return geo;
}
