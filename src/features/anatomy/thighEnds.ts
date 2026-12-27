/** The thigh muscles' ends: each narrows to a tendon that lies on its own bone, and no belly runs through the thighbone or the shin. */
import * as THREE from "three";
import { tuckUnderSkin } from "./bodyOutline.ts";
import { edge, join, rod, type P3 } from "./boneSheets.ts";
import { outsideThighbone } from "./hipBones.ts";
import { endInKneeTendon, outsideShin } from "./kneeBones.ts";

interface End {
  /** Where the tendon meets the bone, on the left. */
  at: P3;
  /** How far up the muscle the change reaches, in metres. */
  reach: number;
  /** Half the tendon's size at its end. */
  size: number;
}

/** Upper end, then lower end. Null where the end is right already, or is joined to the knee tendon. */
const ENDS: Record<string, readonly [End | null, End | null]> = {
  "rectus-femoris": [{ at: [0.1047, 0.9535, 0.047], reach: 0.11, size: 0.0036 }, null],
  "vastus-lateralis": [{ at: [0.1415, 0.8715, 0.0062], reach: 0.05, size: 0.004 }, null],
  "vastus-medialis": [{ at: [0.1105, 0.808, 0.0082], reach: 0.09, size: 0.004 }, null],
  hamstrings: [{ at: [0.0675, 0.8425, -0.0395], reach: 0.07, size: 0.0045 }, { at: [0.1005, 0.535, -0.047], reach: 0.22, size: 0.0025 }],
  sartorius: [{ at: [0.1135, 0.9695, 0.0528], reach: 0.09, size: 0.003 }, { at: [0.0803, 0.4375, 0.0134], reach: 0.05, size: 0.0026 }],
  gracilis: [{ at: [0.0195, 0.8675, 0.0482], reach: 0.07, size: 0.003 }, { at: [0.0798, 0.434, 0.0066], reach: 0.05, size: 0.0024 }],
  "adductor-longus": [{ at: [0.0188, 0.8725, 0.0654], reach: 0.06, size: 0.0036 }, { at: [0.1123, 0.6797, -0.0138], reach: 0.11, size: 0.0045 }],
  "adductor-magnus": [{ at: [0.0542, 0.8425, -0.004], reach: 0.06, size: 0.0055 }, { at: [0.0755, 0.5062, -0.0057], reach: 0.07, size: 0.0036 }],
  "tensor-fasciae-latae": [{ at: [0.1185, 0.973, 0.0425], reach: 0.06, size: 0.0036 }, null],
};

/** Behind the knee the hamstrings part: one tendon to the thin outer bone's head, one to the inner side of the shin bone. */
const KNEE_CORDS: readonly (readonly P3[])[] = [
  [[0.1035, 0.61, -0.051], [0.1038, 0.565, -0.049], [0.1075, 0.53, -0.046], [0.1205, 0.493, -0.0375], [0.125, 0.468, -0.0265], [0.1232, 0.4515, -0.0165]],
  [[0.0975, 0.61, -0.051], [0.0972, 0.565, -0.049], [0.0935, 0.53, -0.046], [0.0785, 0.493, -0.0375], [0.0735, 0.465, -0.0195], [0.0808, 0.4425, -0.0045]],
];

/** Points in one ring of a swept muscle, and the rings that round off each end. */
const ROUND = 12;
const CAP = 2;
/** The least distance kept from the bone. */
const CLEAR = 0.0004;

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** The way straight out of the thighbone at a point on the left. */
function outOfThighbone({ x, y, z }: THREE.Vector3): THREE.Vector3 {
  const h = 0.0008;
  return new THREE.Vector3(
    outsideThighbone(x + h, y, z) - outsideThighbone(x - h, y, z),
    outsideThighbone(x, y + h, z) - outsideThighbone(x, y - h, z),
    outsideThighbone(x, y, z + h) - outsideThighbone(x, y, z - h),
  ).normalize();
}

/** Moves a point on the left out of the thighbone and the shin bone, `clear` metres from them. */
function pushOut(p: THREE.Vector3, clear: number): void {
  if (p.y < 0.478) {
    const away = outsideShin(p.x, p.y, p.z);
    if (away && away.off < clear) {
      p.x += away.x * (clear - away.off);
      p.z += away.z * (clear - away.off);
    }
  }
  if (p.y < 0.462 || p.y > 0.942) return;
  for (let step = 0; step < 4; step++) {
    const off = outsideThighbone(p.x, p.y, p.z);
    if (off >= clear - 1e-5) return;
    p.addScaledVector(outOfThighbone(p), clear - off);
  }
}

/** Presses the side of a swept muscle that would run through the bone flat against it. Each ring moves one way, so its face stays smooth. */
function hugBone(points: THREE.Vector3[]): void {
  const middle = new THREE.Vector3();
  for (let from = 0; from < points.length; from += ROUND) {
    const ring = points.slice(from, from + ROUND);
    if (ring.length === ROUND) {
      middle.set(0, 0, 0);
      for (const p of ring) middle.addScaledVector(p, 1 / ROUND);
      if (middle.y > 0.462 && middle.y < 0.942) {
        const way = outOfThighbone(middle);
        for (const p of ring) for (let step = 0; step < 16; step++) {
          const off = outsideThighbone(p.x, p.y, p.z);
          if (off >= CLEAR) break;
          p.addScaledVector(way, CLEAR - off + 1e-5);
        }
      }
    }
    for (const p of ring) pushOut(p, CLEAR);
  }
}

/** Draws the ends of a swept muscle on the left onto their bones and lifts its middle line clear of the bone it runs beside. */
function seat(points: THREE.Vector3[], [upper, lower]: readonly [End | null, End | null]): void {
  const rings = Array.from({ length: points.length / ROUND }, (_, i) => points.slice(i * ROUND, (i + 1) * ROUND));
  /* From the hip down. */
  if (rings[0]![0]!.y < rings.at(-1)![0]!.y) rings.reverse();
  const last = rings.length - 1;
  const middles = rings.map((ring) => ring.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(ROUND));
  /* The rounded cap moves as one with the end it closes. */
  for (let i = 0; i < CAP; i++) {
    middles[i]!.copy(middles[CAP]!);
    middles[last - i]!.copy(middles[last - CAP]!);
  }
  const size = rings.map((ring, i) => Math.max(...ring.map((p) => p.distanceTo(middles[i]!))));
  const along = [0];
  for (let i = 1; i <= last; i++) along.push(along[i - 1]! + middles[i]!.distanceTo(middles[i - 1]!));
  const moves = middles.map(() => new THREE.Vector3());
  const held = middles.map(() => 0);
  const grow = middles.map(() => 1);
  for (const [end, at] of [[upper, CAP], [lower, last - CAP]] as const) {
    if (!end) continue;
    const move = new THREE.Vector3(...end.at).sub(middles[at]!);
    rings.forEach((_, i) => {
      const w = smooth(Math.max(0, 1 - Math.abs(along[i]! - along[at]!) / end.reach));
      moves[i]!.addScaledVector(move, w);
      grow[i]! *= 1 + (Math.min(1, end.size / size[at]!) - 1) * w;
      held[i] = Math.max(held[i]!, w);
    });
  }
  /* The middle line leaves the bone first, evened out along the muscle, so its belly is moved and not dented. */
  let lifts = middles.map((middle, i) => {
    const at = middle.clone().add(moves[i]!);
    const to = at.clone();
    pushOut(to, Math.min(0.006, size[i]! * 0.6) * (1 - held[i]!));
    return to.sub(at);
  });
  for (let pass = 0; pass < 3; pass++) {
    lifts = lifts.map((lift, i) => lift.clone().multiplyScalar(2).add(lifts[i - 1] ?? lift).add(lifts[i + 1] ?? lift).multiplyScalar(0.25));
  }
  rings.forEach((ring, i) => {
    for (const p of ring) p.sub(middles[i]!).multiplyScalar(grow[i]!).add(middles[i]!).add(moves[i]!).addScaledVector(lifts[i]!, 1 - held[i]!);
  });
}

/** Fits a thigh muscle to its bones. Any other shape comes back as it was. `place` puts the shape in the body. */
export function fitThighMuscle(id: string, geo: THREE.BufferGeometry, place?: THREE.Matrix4): THREE.BufferGeometry {
  const [, name, sideName] = /^musc-(.+)-(left|right)$/.exec(id) ?? [];
  const ends = ENDS[name ?? ""];
  if (!name || !ends) return geo;
  const side = sideName === "right" ? -1 : 1;
  const change = (shape: THREE.BufferGeometry, edit: (points: THREE.Vector3[]) => void): void => {
    const pos = shape.attributes.position as THREE.BufferAttribute;
    const points = Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
    for (const p of points) p.x *= side;
    edit(points);
    points.forEach((p, i) => pos.setXYZ(i, p.x * side, p.y, p.z));
    pos.needsUpdate = true;
    shape.computeVertexNormals();
  };
  const back = place?.clone().invert();
  if (place) geo.applyMatrix4(place);
  change(geo, (points) => seat(points, ends));
  let whole = endInKneeTendon(id, geo);
  change(whole, hugBone);
  tuckUnderSkin(whole);
  if (name === "hamstrings") {
    const cords = KNEE_CORDS.map((line) => rod(edge(...line), 12, 6, (t) => [0.0052 - 0.0022 * t, 0.0036 - 0.0008 * t], [0, 0, 1]));
    whole = join([whole, join(cords, side)]);
  }
  return back ? whole.applyMatrix4(back) : whole;
}
