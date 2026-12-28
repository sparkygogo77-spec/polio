/**
 * The skin's outline as arithmetic, so muscles can be built to fill it without poking through.
 * The outline is the translucent body shell plus the skin caps on the face, chest, belly and back.
 */
import * as THREE from "three";
import { ADULT_BODY_SEGMENTS } from "./data/organs.ts";
import { INTEGUMENTARY_STRUCTURES } from "./data/integumentary.ts";
import type { BodySegmentSpec } from "./types.ts";

/** Radius and height pairs (height runs -0.52..0.52 of the length) for the lathed parts of the body shell. Null: hands and feet. */
export function segmentProfile(seg: BodySegmentSpec): { rows: [number, number][]; stretch: number } | null {
  const descending = seg.from[1] > seg.to[1];
  const top = Math.max(0.008, descending ? seg.radiusBottom : seg.radiusTop);
  const bot = Math.max(0.008, descending ? seg.radiusTop : seg.radiusBottom);
  if (seg.part.startsWith("hand") || seg.part.startsWith("foot")) return null;
  switch (seg.part) {
    case "head":
      return {
        stretch: 1.02,
        rows: [
          [0.002, -0.5], [bot * 0.42, -0.46], [bot * 0.72, -0.34], [bot * 0.86, -0.18], [bot * 0.94, 0.0],
          [top * 1.0, 0.16], [top * 0.96, 0.3], [top * 0.78, 0.42], [top * 0.42, 0.485], [0.002, 0.5],
        ],
      };
    case "neck":
      return {
        stretch: 1.08,
        rows: [
          [bot * 1.06, -0.5], [bot * 0.96, -0.25], [(bot + top) * 0.46, 0.05], [top * 0.96, 0.32], [top * 1.02, 0.5],
        ],
      };
    case "torso":
      return {
        stretch: 1,
        rows: [
          [bot * 0.82, -0.52], [bot * 0.94, -0.38], [bot * 0.88, -0.18], [bot * 0.95, 0.02], [top * 0.92, 0.22],
          [top * 1.03, 0.38], [top * 0.92, 0.47], [top * 0.55, 0.51], [0.002, 0.52],
        ],
      };
    case "pelvis":
      return {
        stretch: 1.04,
        rows: [
          [0.002, -0.52], [bot * 0.62, -0.44], [bot * 0.96, -0.22], [bot * 1.04, 0.0], [top * 1.01, 0.28],
          [top * 0.86, 0.48], [0.002, 0.52],
        ],
      };
    default: {
      const swell = seg.part.startsWith("thigh") || seg.part.startsWith("shin") ? 1.08 : 1.05;
      const mid = (bot + top) * 0.5 * swell;
      return {
        stretch: 1.05,
        rows: descending
          ? [
              [0.002, -0.52], [bot * 0.86, -0.47], [bot * 1.02, -0.34], [mid, -0.14], [top * 1.01, 0.14],
              [top * 0.98, 0.34], [top * 0.78, 0.48], [0.002, 0.52],
            ]
          : [
              [0.002, -0.52], [bot * 0.78, -0.48], [bot * 0.98, -0.34], [bot * 1.01, -0.14], [mid, 0.14],
              [top * 1.02, 0.34], [top * 0.86, 0.47], [0.002, 0.52],
            ],
      };
    }
  }
}

export interface LathedSkin {
  part: BodySegmentSpec["part"];
  middle: THREE.Vector3;
  turn: THREE.Quaternion;
  unturn: THREE.Quaternion;
  length: number;
  sx: number;
  sz: number;
  rows: [number, number][];
}

const UP = new THREE.Vector3(0, 1, 0);
const INWARD = new THREE.Vector3();
const FROM = new THREE.Vector3();
const AHEAD = new THREE.Vector3();
const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

const LATHED: LathedSkin[] = ADULT_BODY_SEGMENTS.flatMap((seg) => {
  const profile = segmentProfile(seg);
  if (!profile) return [];
  const from = new THREE.Vector3(...seg.from);
  const to = new THREE.Vector3(...seg.to);
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize());
  return [{
    part: seg.part,
    middle: from.clone().add(to).multiplyScalar(0.5),
    turn,
    unturn: turn.clone().invert(),
    length: from.distanceTo(to) * profile.stretch,
    sx: seg.scaleX ?? 1,
    sz: seg.scaleZ ?? 1,
    rows: profile.rows,
  }];
});

/** The curved skin caps: scene.ts bends each one as z = 0.55z - (0.34x² + 0.08y²), 1.35 deep. */
const CAPS = INTEGUMENTARY_STRUCTURES.flatMap((s) => {
  const shape = s.organShape;
  if (shape?.kind !== "skin_shell" || s.id === "skin-cranial-scalp") return [];
  return [{ center: shape.center, scale: shape.scale, face: shape.center[2] >= 0 ? 1 : -1 }];
});

export function radiusAt(rows: readonly [number, number][], y: number): number | null {
  for (let i = 1; i < rows.length; i++) {
    const [r0, y0] = rows[i - 1]!;
    const [r1, y1] = rows[i]!;
    if (y >= y0 && y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return null;
}

/** Below the ankle and past the wrist the shell is only a rough blob, so there is no skin to compare. */
const noSkinHere = (p: THREE.Vector3): boolean => p.y < 0.1 || (p.y < 0.87 && Math.abs(p.x) > 0.27);

/**
 * How far `p` is outside the skin in metres (negative inside), and the nearest way back: `inward`, if given,
 * becomes a unit vector. Null at the hands and feet.
 */
export function outsideSkin(p: THREE.Vector3, inward?: THREE.Vector3): number | null {
  if (noSkinHere(p)) return null;
  let least = Infinity;
  const local = new THREE.Vector3();
  for (const s of LATHED) {
    local.copy(p).sub(s.middle).applyQuaternion(s.unturn);
    const away = Math.hypot(local.x, local.z);
    const ring = Math.hypot(local.x / s.sx, local.z / s.sz);
    /* Work in the flat slice through the axis and the point, where the skin is a line of straight pieces. */
    const oval = ring > 1e-6 ? away / ring : 1;
    const skin = radiusAt(s.rows, local.y / s.length);
    const inside = skin !== null && away <= skin * oval;
    let near = Infinity;
    let nearR = 0;
    let nearY = 0;
    for (let i = 0; i <= s.rows.length; i++) {
      const [r0, y0] = i === 0 ? [0, s.rows[0]![1]] : s.rows[i - 1]!;
      const [r1, y1] = i === s.rows.length ? [0, s.rows[i - 1]![1]] : s.rows[i]!;
      const ax = r0 * oval;
      const ay = y0 * s.length;
      const dx = r1 * oval - ax;
      const dy = y1 * s.length - ay;
      const t = clamp01(((away - ax) * dx + (local.y - ay) * dy) / Math.max(1e-12, dx * dx + dy * dy));
      const d = Math.hypot(away - ax - dx * t, local.y - ay - dy * t);
      if (d < near) {
        near = d;
        nearR = ax + dx * t;
        nearY = ay + dy * t;
      }
    }
    const outside = inside ? -near : near;
    if (outside >= least) continue;
    least = outside;
    if (inward && near > 1e-7 && away > 1e-6) {
      const sign = inside ? -1 : 1;
      const out = ((nearR - away) / near) * sign;
      inward.set((local.x / away) * out, ((nearY - local.y) / near) * sign, (local.z / away) * out).applyQuaternion(s.turn);
    }
  }
  for (const { center, scale, face } of CAPS) {
    const x = (p.x - center[0]) / scale[0];
    const y = (p.y - center[1]) / scale[1];
    const round = 1 - x * x - y * y;
    if (round <= 0 || p.z * face <= 0) continue;
    const skin = center[2] + face * 1.35 * scale[2] * (0.55 * Math.sqrt(round) - 0.34 * x * x - 0.08 * y * y);
    const outside = (p.z - skin) * face;
    if (outside < least) {
      least = outside;
      inward?.set(0, 0, -face);
    }
  }
  return least;
}

/** The lathed parts by name, for the skin sheets that lie on them. */
export const lathedSkin = (part: BodySegmentSpec["part"]): LathedSkin => LATHED.find((s) => s.part === part)!;

/** Where the line straight through the body at (x, y) leaves one lathed part, in front (1) or behind (-1). Null if it misses. `out` becomes the way out there. */
export function lathedFace(s: LathedSkin, x: number, y: number, face: 1 | -1, out?: THREE.Vector3): number | null {
  const local = FROM.set(x, y, 0).sub(s.middle).applyQuaternion(s.unturn);
  const step = AHEAD.set(0, 0, 1).applyQuaternion(s.unturn);
  let z = s.middle.z;
  /* The parts stand nearly upright, so the slice they are cut at hardly changes with z. */
  for (let turn = 0; turn < 4; turn++) {
    const r = radiusAt(s.rows, (local.y + z * step.y) / s.length);
    if (r === null) return null;
    const [ax, az, bx, bz] = [local.x / s.sx, local.z / s.sz, step.x / s.sx, step.z / s.sz];
    const a = bx * bx + bz * bz;
    const b = ax * bx + az * bz;
    const under = b * b - a * (ax * ax + az * az - r * r);
    /* A hair past the widest place still counts as its edge. */
    if (under < -0.004 * a * r * r) return null;
    z = (-b + face * Math.sqrt(Math.max(0, under))) / a;
  }
  if (out) lathedOut(s, out.set(x, y, z));
  return z;
}

/** Turns a point on a lathed part into the unit vector straight out of the skin there. */
export function lathedOut(s: LathedSkin, p: THREE.Vector3): THREE.Vector3 {
  p.sub(s.middle).applyQuaternion(s.unturn);
  const h = 0.002;
  const at = p.y / s.length;
  const r = Math.hypot(p.x / s.sx, p.z / s.sz);
  const slope = ((radiusAt(s.rows, at + h) ?? r) - (radiusAt(s.rows, at - h) ?? r)) / (2 * h * s.length);
  return p.set(p.x / (s.sx * s.sx), -r * slope, p.z / (s.sz * s.sz)).normalize().applyQuaternion(s.turn);
}

const TRUNK = LATHED.filter((s) => ["head", "neck", "torso", "pelvis"].includes(s.part));

/** The front (1) or back (-1) of head, neck and trunk at (x, y), without the limbs. `out` becomes the way out there. */
export function trunkFace(x: number, y: number, face: 1 | -1, out?: THREE.Vector3): number | null {
  let most: number | null = null;
  const way = new THREE.Vector3();
  for (const s of TRUNK) {
    const z = lathedFace(s, x, y, face, out && way);
    if (z === null || (most !== null && z * face <= most * face)) continue;
    most = z;
    out?.copy(way);
  }
  for (const cap of CAPS) {
    if (cap.face !== face) continue;
    const u = (x - cap.center[0]) / cap.scale[0];
    const v = (y - cap.center[1]) / cap.scale[1];
    const round = 1 - u * u - v * v;
    if (round <= 0) continue;
    const z = cap.center[2] + face * 1.35 * cap.scale[2] * (0.55 * Math.sqrt(round) - 0.34 * u * u - 0.08 * v * v);
    if (most !== null && z * face <= most * face) continue;
    most = z;
    out?.set(0, 0, face);
  }
  return most;
}

/** How far out from the middle line each raised cap of skin ends at height `y`, just inside its edge. */
export function capEdges(y: number, face: 1 | -1): number[] {
  return CAPS.flatMap(({ center, scale, face: own }) => {
    const v = (y - center[1]) / scale[1];
    return own === face && Math.abs(v) < 1 ? [scale[0] * Math.sqrt(1 - v * v) * 0.998] : [];
  });
}

/** Half the width of head, neck and trunk at height `y`. */
export function trunkHalfWidth(y: number): number {
  return Math.max(0, ...TRUNK.map((s) => (radiusAt(s.rows, (y - s.middle.y) / s.length) ?? 0) * s.sx));
}

export function insideLathed(s: LathedSkin, p: THREE.Vector3): boolean {
  const local = FROM.copy(p).sub(s.middle).applyQuaternion(s.unturn);
  const r = radiusAt(s.rows, local.y / s.length);
  return r !== null && Math.hypot(local.x / s.sx, local.z / s.sz) < r;
}

/** True inside head, neck or trunk. */
export function insideTrunk(p: THREE.Vector3): boolean {
  if (TRUNK.some((s) => insideLathed(s, p))) return true;
  const z = p.z === 0 ? null : trunkFace(p.x, p.y, p.z > 0 ? 1 : -1);
  return z !== null && Math.abs(p.z) < Math.abs(z);
}

/** Moves one point to at least `under` below the skin. True if it had to move. */
export function pressUnderSkin(p: THREE.Vector3, under: number): boolean {
  let moved = false;
  /* A second and third push settle points near a joint, where the nearest skin changes. */
  for (let step = 0; step < 3; step++) {
    const outside = outsideSkin(p, INWARD);
    if (outside === null || outside <= -under + 1e-5) break;
    p.addScaledVector(INWARD, outside + under);
    moved = true;
  }
  return moved;
}

/** Presses every point of a shape back to just under the skin. `place` puts the shape in the body. */
export function tuckUnderSkin(geo: THREE.BufferGeometry, place?: THREE.Matrix4, under = 0.0015): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  if (!pos) return geo;
  const back = place?.clone().invert();
  const p = new THREE.Vector3();
  let moved = false;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos as THREE.BufferAttribute, i);
    if (place) p.applyMatrix4(place);
    if (!pressUnderSkin(p, under)) continue;
    if (back) p.applyMatrix4(back);
    pos.setXYZ(i, p.x, p.y, p.z);
    moved = true;
  }
  if (moved) {
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/** Which way is out from the bone for a muscle whose middle is `at`: away from the axis of the body part it lies in. */
export function outwardFrom(at: THREE.Vector3): (p: THREE.Vector3) => THREE.Vector3 {
  let home: LathedSkin | null = null;
  let best = Infinity;
  const local = new THREE.Vector3();
  for (const s of LATHED) {
    local.copy(at).sub(s.middle).applyQuaternion(s.unturn);
    const skin = radiusAt(s.rows, local.y / s.length);
    if (skin === null) continue;
    const share = Math.hypot(local.x / s.sx, local.z / s.sz) / skin;
    if (share < best) {
      best = share;
      home = s;
    }
  }
  return (p) => {
    if (!home) return new THREE.Vector3(p.x, 0, p.z);
    const out = p.clone().sub(home.middle).applyQuaternion(home.unturn);
    out.y = 0;
    return out.applyQuaternion(home.turn);
  };
}
