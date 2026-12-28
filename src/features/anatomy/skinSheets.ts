/** The skin: sheets that lie on the head, neck and trunk, sleeves round the arms and legs, and the soles. Both sides match exactly. */
import * as THREE from "three";
import {
  capEdges, insideLathed, insideTrunk, lathedFace, lathedOut, lathedSkin, outsideSkin, radiusAt, trunkFace, trunkHalfWidth, type LathedSkin,
} from "./bodyOutline.ts";
import { join, loft, type Ring } from "./boneSheets.ts";
import { closeSheet } from "./trunkMuscles.ts";

/** How far over the skin the outer face lies, and the inner one. The small limb pieces lie a hair over the whole sleeve. */
type Layers = readonly [number, number];
const TRUNK_SKIN: Layers = [0.0015, -0.0003];
const WHOLE_LIMB: Layers = [0.001, -0.0003];
const LIMB_PIECE: Layers = [0.0018, 0.0013];
const DEG = Math.PI / 180;

const LIMBS = { arm: [lathedSkin("upper_arm_l"), lathedSkin("forearm_l")], leg: [lathedSkin("thigh_l"), lathedSkin("shin_l")] } as const;
const ROOTS = [LIMBS.arm[0], LIMBS.leg[0]] as const;

const INWARD = new THREE.Vector3();
/** Where two parts of the body meet, a point pushed out from one can end up inside the other: brings it to `over` the skin of both. */
function settle(p: THREE.Vector3, over: number): THREE.Vector3 {
  for (let step = 0; step < 4; step++) {
    const off = outsideSkin(p, INWARD.set(0, 0, 0));
    if (off === null || Math.abs(off - over) < 2e-4) break;
    p.addScaledVector(INWARD, off - over);
  }
  return p;
}

/** How far out from the middle line the trunk is in front of the arm and the leg at height `y`. */
function trunkEdge(y: number, face: 1 | -1): number {
  const most = trunkHalfWidth(y) * 0.99999;
  const limbFirst = (x: number): boolean => {
    const own = trunkFace(x, y, face);
    return ROOTS.some((limb) => {
      const z = lathedFace(limb, x, y, face);
      return z !== null && (own === null || z * face > own * face);
    });
  };
  let near = 0;
  for (let k = 1; k <= 24; k++) {
    let far = (most * k) / 24;
    if (!limbFirst(far)) {
      near = far;
      continue;
    }
    for (let step = 0; step < 9; step++) {
      const mid = (near + far) / 2;
      if (limbFirst(mid)) far = mid;
      else near = mid;
    }
    return near;
  }
  return most;
}

/** A soft nose and chin on the face: how much further out the skin lies there. */
function features(x: number, y: number): number {
  const bump = (at: number, wide: number, tall: number): number => Math.exp(-((x / wide) ** 2) - ((y - at) / tall) ** 2);
  return Math.min(0.0014, 0.0014 * bump(1.612, 0.009, 0.014) + 0.0011 * bump(1.558, 0.014, 0.008));
}

/** One wide sheet over the front (1) or the back (-1), from the top height down, out to the side of the body or the start of a limb. */
function trunkSheet(face: 1 | -1, heights: readonly number[], nu: number, bump?: (x: number, y: number) => number): THREE.BufferGeometry {
  const nv = heights.length - 1;
  const verts = new Float32Array((nu + 1) * (nv + 1) * 6);
  const out = new THREE.Vector3();
  const p = new THREE.Vector3();
  heights.forEach((y, j) => {
    const edge = trunkEdge(y, face);
    const across = Array.from({ length: nu / 2 + 1 }, (_, i) => edge * Math.sin((i / (nu / 2)) * 90 * DEG));
    /* The same column always runs along the edge of a raised part, so that edge is a smooth line and not a stair. */
    const own = nu / 2 - 3;
    for (const rim of capEdges(y, face)) {
      if (rim < edge * 0.5 || edge < trunkHalfWidth(y) * 0.999) continue;
      const turn = Math.asin(Math.min(0.998, rim / edge));
      for (let i = 0; i <= nu / 2; i++) {
        across[i] = i <= own ? edge * Math.sin((turn * i) / own) : rim >= edge ? edge : edge * Math.sin(turn + ((90 * DEG - turn) * (i - own)) / 3);
      }
    }
    /* One side is worked out, from the middle line (`nu` is even), and the other is its mirror image. */
    for (let i = 0; i <= nu / 2; i++) {
      const x = across[i]!;
      const z = trunkFace(x, y, face, out) ?? 0;
      TRUNK_SKIN.forEach((over, k) => {
        const far = over + (k === 0 && bump ? bump(x, y) : 0);
        const at = (k * (nv + 1) + j) * (nu + 1);
        p.set(x, y, z).addScaledVector(out, far);
        /* Where a raised part is as wide as the body, front and back still meet at its side. */
        if (x === edge && Math.abs(out.z) > 0.99 && edge > trunkHalfWidth(y) * 0.999) p.set(edge + far, y, 0);
        else if (bump || i >= nu / 2 - 1 || (y > 1.53 && y < 1.562)) settle(p, far);
        if (i === 0) p.x = 0;
        verts.set([p.x, p.y, p.z], (at + nu / 2 + i) * 3);
        verts.set([-p.x, p.y, p.z], (at + nu / 2 - i) * 3);
      });
    }
  });
  return closeSheet(verts, nu, nv);
}

/** Even steps from the first height to the last, between the given stops: [height, steps to the next]. */
const steps = (...stops: readonly (readonly [number, number])[]): number[] =>
  stops.flatMap(([y, n], i) => {
    const next = stops[i + 1]?.[0];
    return next === undefined ? [y] : Array.from({ length: n }, (_, k) => y + ((next - y) * k) / n);
  });

/** Where the sheets meet, from the top down. */
const HAIRLINE = 1.685;
const NAPE = 1.55;
/** The neck's rounded top ends just above here, inside the jaw. */
const LEDGE = [1.5606, 1.5588] as const;
const CHIN = 1.541;
const COLLAR = 1.466;
/** Where the arm leaves the side of the chest. */
const ARMPIT = 1.2865;
const WAIST = 1.198;
const SEAT = 0.992;
/** Where the top of the thigh comes out past the seat. */
const HIP = 0.889;
const CROTCH = 0.8379;

/** The cap of skin over the crown: round the head from its top down to the hairline in front and the nape behind. */
const scalp = (): THREE.BufferGeometry => join([scalpHalf(NAPE), scalpHalf(HAIRLINE)]);

/** The back half, down to the nape, or the front half, down to the hairline. They meet above the ears. */
function scalpHalf(low: typeof NAPE | typeof HAIRLINE): THREE.BufferGeometry {
  /* Degrees round from straight behind. */
  const round = Array.from({ length: 15 }, (_, i) => (low === NAPE ? 0 : 180) + ((i - 7) * 90) / 7);
  const head = lathedSkin("head");
  const neck = lathedSkin("neck");
  const [nu, nv] = [round.length - 1, low === NAPE ? 14 : 8];
  const top = 0.4995;
  const verts = new Float32Array((nu + 1) * (nv + 1) * 6);
  const p = new THREE.Vector3();
  const out = new THREE.Vector3();
  const spot = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    round.forEach((angle, i) => {
      /* Close rows at the flat crown. */
      const crown = head.middle.y + top * head.length;
      const y = low === HAIRLINE ? crown - (crown - low) * Math.pow(j / nv, 1.7)
        : j === nv ? NAPE : j === nv - 1 ? LEDGE[1] : crown - (crown - LEDGE[0]) * Math.pow(j / (nv - 2), 1.7);
      const turn = (angle > 180 ? 360 - angle : Math.abs(angle)) * DEG;
      const [sin, cos] = [Math.sin(turn), -Math.cos(turn)];
      let own: LathedSkin = head;
      let r = 0;
      for (const s of [head, neck]) {
        const reach = (radiusAt(s.rows, (y - s.middle.y) / s.length) ?? 0) / Math.hypot(sin / s.sx, cos / s.sz);
        if (reach > r) [own, r] = [s, reach];
      }
      p.set(sin * r, y, own.middle.z + cos * r);
      lathedOut(own, out.copy(p));
      TRUNK_SKIN.forEach((over, k) => {
        spot.copy(p).addScaledVector(out, over);
        if (low === NAPE && j >= nv - 2) settle(spot, over);
        verts.set([spot.x * (angle > 180 ? -1 : Math.sign(angle)), spot.y, spot.z], ((k * (nv + 1) + j) * (nu + 1) + i) * 3);
      });
    });
  }
  return closeSheet(verts, nu, nv);
}

/** The point on a limb's skin `along` its length, facing `angle` round from straight outwards to the front. */
function onLimb(s: LathedSkin, along: number, angle: number, p: THREE.Vector3): THREE.Vector3 {
  p.set(Math.cos(angle), 0, Math.sin(angle)).applyQuaternion(s.unturn);
  p.y = 0;
  p.normalize();
  const r = (radiusAt(s.rows, along) ?? 0) / Math.hypot(p.x / s.sx, p.z / s.sz);
  return p.multiplyScalar(r).setY(along * s.length).applyQuaternion(s.turn).add(s.middle);
}

/** Going from `from` to `to` along a limb, the last place still clear of what it grows out of. */
function clearUntil(s: LathedSkin, from: number, to: number, angle: number, inside: (p: THREE.Vector3) => boolean): number {
  const p = new THREE.Vector3();
  const n = 20;
  let clear = from;
  for (let k = 1; k <= n; k++) {
    let blocked = from + ((to - from) * k) / n;
    if (!inside(onLimb(s, blocked, angle, p))) {
      clear = blocked;
      continue;
    }
    for (let step = 0; step < 10; step++) {
      const mid = (clear + blocked) / 2;
      if (inside(onLimb(s, mid, angle, p))) blocked = mid;
      else clear = mid;
    }
    break;
  }
  return clear;
}

const END = 0.5195;
/** Where a height falls along a limb's own length. */
const alongAt = (s: LathedSkin, y: number, angle: number): number => {
  const p = new THREE.Vector3();
  let [a, b] = [-END, END];
  for (let k = 0; k < 14; k++) {
    const mid = (a + b) / 2;
    if (onLimb(s, mid, angle, p).y > y) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
};

interface Sleeve {
  limb: keyof typeof LIMBS;
  /** Lowest height. */
  low: number;
  /** Which of the limb's two halves it covers, and rows along each. */
  upper?: number;
  lower?: number;
  round: number;
  layers: Layers;
}

/** Rows closer together at both ends, where a limb is rounded. */
const roundOff = (t: number): number => (1 - Math.cos(t * Math.PI)) / 2;

/** A sleeve right round a limb. Its top follows the line where the limb leaves the trunk. */
function sleeve({ limb, low, upper, lower, round, layers }: Sleeve): THREE.BufferGeometry {
  const [one, two] = LIMBS[limb];
  const nv = (upper ?? 0) + (lower ?? 0) + (upper && lower ? 1 : 0);
  const verts = new Float32Array((round + 1) * (nv + 1) * 6);
  const p = new THREE.Vector3();
  const out = new THREE.Vector3();
  const spot = new THREE.Vector3();
  for (let i = 0; i <= round; i++) {
    const angle = ((i % round) / round) * Math.PI * 2;
    const rows: [LathedSkin, number][] = [];
    if (upper) {
      const from = clearUntil(one, 0.2, -END, angle, insideTrunk);
      const to = lower || low < two.middle.y + two.length * 0.5 ? clearUntil(one, 0.4, END, angle, (q) => insideLathed(two, q)) : alongAt(one, low, angle);
      const down = Array.from({ length: upper + 1 }, (_, j) => from + (to - from) * roundOff(j / upper));
      /* The limb's outline is made of straight pieces: a row on each bend keeps the sleeve from cutting the corner. */
      for (const [, bend] of one.rows) {
        if (bend <= from || bend >= to) continue;
        let near = 1;
        for (let j = 2; j < upper; j++) if (Math.abs(down[j]! - bend) < Math.abs(down[near]! - bend)) near = j;
        down[near] = bend;
      }
      for (const along of down) rows.push([one, along]);
    }
    if (lower) {
      const from = clearUntil(two, -0.4, -END, angle, (q) => insideLathed(one, q));
      const to = alongAt(two, low, angle);
      for (let j = 0; j <= lower; j++) rows.push([two, from + (to - from) * roundOff(j / lower)]);
    }
    rows.forEach(([s, along], j) => {
      lathedOut(s, out.copy(onLimb(s, along, angle, p)));
      layers.forEach((over, k) => {
        spot.copy(p).addScaledVector(out, over);
        if (j < 2 || j > nv - 2 || (upper !== undefined && Math.abs(j - upper) < 3)) settle(spot, over);
        verts.set([spot.x, spot.y, spot.z], ((k * (nv + 1) + j) * (round + 1) + i) * 3);
      });
    });
  }
  return closeSheet(verts, round, nv);
}

/** The rounded top of the shoulder, down the outer side of the arm to `low`. It ends where the arm meets the trunk. */
function shoulder(low: number, round: number, nv: number): THREE.BufferGeometry {
  const arm = LIMBS.arm[0];
  const start = (angle: number): number => clearUntil(arm, 0.2, -END, angle, insideTrunk);
  /* How far round it goes to the front and to the back before the trunk is in the way. */
  const reach = ([1, -1] as const).map((way) => {
    let [a, b] = [60 * DEG, Math.PI];
    for (let k = 0; k < 10; k++) {
      const mid = (a + b) / 2;
      if (start(mid * way) < alongAt(arm, low, mid * way)) a = mid;
      else b = mid;
    }
    return a;
  }) as [number, number];
  const verts = new Float32Array((round + 1) * (nv + 1) * 6);
  const p = new THREE.Vector3();
  const out = new THREE.Vector3();
  const spot = new THREE.Vector3();
  for (let i = 0; i <= round; i++) {
    const angle = -reach[1] + ((reach[0] + reach[1]) * i) / round;
    const from = start(angle);
    const to = Math.max(from, alongAt(arm, low, angle));
    for (let j = 0; j <= nv; j++) {
      lathedOut(arm, out.copy(onLimb(arm, from + (to - from) * roundOff(j / nv), angle, p)));
      LIMB_PIECE.forEach((over, k) => {
        spot.copy(p).addScaledVector(out, over);
        /* In the fold beside the trunk a small lift is enough: a full one would push the edge far out of it. */
        if (i < 2 || i > round - 2 || j < 2) settle(spot, over * 0.4);
        verts.set([spot.x, spot.y, spot.z], ((k * (nv + 1) + j) * (round + 1) + i) * 3);
      });
    }
  }
  return closeSheet(verts, round, nv);
}

/** A sole as long and wide as the foot: heel, narrower arch, ball, toes. */
const SOLE: readonly Ring[] = [
  [0.105, 0.0105, -0.071, 0.007, 0.0012], [0.105, 0.0105, -0.064, 0.0125, 0.002], [0.105, 0.0105, -0.045, 0.0165, 0.002],
  [0.1065, 0.0105, 0.0, 0.0165, 0.002], [0.106, 0.0105, 0.05, 0.0205, 0.002], [0.1025, 0.0105, 0.105, 0.0262, 0.002],
  [0.102, 0.0105, 0.14, 0.0262, 0.002], [0.1, 0.0105, 0.168, 0.0215, 0.002], [0.097, 0.0105, 0.179, 0.013, 0.0012],
];

function limbPiece(part: string): THREE.BufferGeometry | null {
  switch (part) {
    case "skin-shoulder":
      return shoulder(1.3, 22, 7);
    case "skin-upper-limb":
      /* 22 columns suit the steps in its top edge: with 20, 21 or 23 it sags over 4 mm under the shoulder cap. */
      return sleeve({ limb: "arm", low: 0.872, upper: 10, lower: 8, round: 22, layers: WHOLE_LIMB });
    case "skin-forearm":
      return sleeve({ limb: "arm", low: 0.872, lower: 8, round: 18, layers: LIMB_PIECE });
    case "skin-lower-limb":
      return sleeve({ limb: "leg", low: 0.102, upper: 11, lower: 9, round: 18, layers: WHOLE_LIMB });
    case "skin-thigh":
      return sleeve({ limb: "leg", low: 0.48, upper: 11, round: 18, layers: LIMB_PIECE });
    case "skin-leg-shin-calf":
      return sleeve({ limb: "leg", low: 0.102, lower: 9, round: 18, layers: LIMB_PIECE });
    case "skin-plantar":
      return loft(SOLE, 12, "z");
    default:
      return null;
  }
}

/** One of these pieces of skin in body coordinates, or null for any other id. */
export function buildSkinPatch(id: string): THREE.BufferGeometry | null {
  switch (id) {
    case "skin-cranial-scalp":
      return scalp();
    case "skin-facial-epidermis":
      return trunkSheet(1, steps([HAIRLINE, 2], [1.665, 12], [LEDGE[0], 1], [LEDGE[1], 2], [1.548, 2], [CHIN, 0]), 24, features);
    case "skin-cervical-platysma":
      return trunkSheet(1, steps([CHIN, 8], [COLLAR, 0]), 20);
    case "skin-thorax-anterior":
      return trunkSheet(1, steps([COLLAR, 7], [1.44, 4], [1.4, 5], [ARMPIT, 3], [WAIST, 0]), 20);
    case "skin-abdominal-wall":
      return trunkSheet(1, steps([WAIST, 11], [0.94, 4], [HIP + 0.002, 1], [HIP - 0.002, 2], [0.86, 3], [CROTCH, 0]), 20);
    case "skin-dorsal-thoracolumbar":
      return trunkSheet(-1, steps([NAPE, 4], [COLLAR, 7], [1.44, 4], [1.4, 5], [ARMPIT, 9], [SEAT, 0]), 20);
    case "skin-pelvic-gluteal":
      return trunkSheet(-1, steps([SEAT, 5], [0.92, 3], [HIP + 0.002, 1], [HIP - 0.002, 2], [0.86, 3], [CROTCH, 0]), 20);
    default: {
      const [, part, side] = /^(.+)-(left|right)$/.exec(id) ?? [];
      const piece = part ? limbPiece(part) : null;
      return piece && join([piece], side === "right" ? -1 : 1);
    }
  }
}
