/** The thighbone in one piece from its round head to the knee, and the flat band over the front of the hip joint. */
import * as THREE from "three";
import { egg, limb, melt, surface, type Field } from "./blendBones.ts";
import { join, loft, type P3, type Ring } from "./boneSheets.ts";
import { FEMUR_HEAD } from "./pelvisBones.ts";

/** Middle line of the shaft, top to knee, and its radius along the way. */
const SHAFT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.12832, 0.88056, -0.00584), new THREE.Vector3(0.12016, 0.76184, 0.00088),
  new THREE.Vector3(0.1096, 0.6304, -0.00008), new THREE.Vector3(0.10336, 0.49896, -0.00392),
]);
const THICK = 0.01728;
const shaftRadius = (u: number): number => THICK * (0.84 + (u < 0.48 ? 0.12 : 0.44) * Math.pow(Math.abs(u - 0.48) * 2, 2.2));

function thighbone(): Field {
  const rods: { low: number; high: number; field: Field }[] = [];
  const parts = 12;
  for (let i = 0; i < parts; i++) {
    const [a, b] = [SHAFT.getPoint(i / parts), SHAFT.getPoint((i + 1) / parts)];
    rods.push({ low: b.y - 0.045, high: a.y + 0.045, field: limb(a.toArray() as P3, b.toArray() as P3, shaftRadius(i / parts), shaftRadius((i + 1) / parts)) });
  }
  /* Only the rods near a point can be the closest one. */
  const shaft: Field = (x, y, z) => {
    let near = Infinity;
    for (const rod of rods) if (y > rod.low && y < rod.high) near = Math.min(near, rod.field(x, y, z));
    return near === Infinity ? 0.045 : near;
  };
  const neck = limb(FEMUR_HEAD.at, [0.1245, 0.872, -0.004], 0.0145, 0.0165);
  const outerKnob = egg([0.1335, 0.882, -0.008], [0.0125, 0.0215, 0.0165]);
  const innerKnob = egg([0.1125, 0.842, -0.006], [0.0085, 0.0125, 0.009]);
  const ball = egg(FEMUR_HEAD.at, [FEMUR_HEAD.radius, FEMUR_HEAD.radius, FEMUR_HEAD.radius]);
  const top = melt(melt(melt(melt(shaft, neck, 0.012), outerKnob, 0.008), innerKnob, 0.008), ball, 0.004);
  const inner = egg([0.09232, 0.4926, -0.00536], [0.02038, 0.02431, 0.02871]);
  const outer = egg([0.11488, 0.4926, -0.00536], [0.01946, 0.02322, 0.02698]);
  const knee = melt(melt(shaft, inner, 0.003), outer, 0.003);
  return (x, y, z) => (y > 0.7 ? top : knee)(x, y, z);
}

let solidBone: Field | null = null;
/** How far a point on the left is outside the thighbone, in metres. Negative inside. */
export const outsideThighbone: Field = (x, y, z) => (solidBone ??= thighbone())(x, y, z);

/** The band from the front of the hip bone's wing down over the joint to the front of the thighbone. */
const BAND: readonly Ring[] = [
  [0.1035, 0.947, 0.0425, 0.0045, 0.0016], [0.1035, 0.941, 0.0415, 0.0075, 0.0021], [0.1045, 0.928, 0.038, 0.0085, 0.0021],
  [0.1065, 0.912, 0.0335, 0.0098, 0.0021], [0.1095, 0.896, 0.0275, 0.0115, 0.0021], [0.1125, 0.881, 0.0205, 0.013, 0.0021],
  [0.1155, 0.868, 0.0145, 0.0135, 0.0021], [0.1165, 0.862, 0.0125, 0.0105, 0.0016],
];

let kept: THREE.BufferGeometry | null = null;

/** One of these parts in body coordinates, or null for any other id. */
export function buildHipPart(id: string): THREE.BufferGeometry | null {
  const side = id.endsWith("-right") ? -1 : 1;
  const name = id.replace(/-(left|right)$/, "");
  if (name === "lig-hip-iliofemoral") return join([loft(BAND, 14)], side);
  if (name !== "bone-femur") return null;
  /* Worked out once; the other side is its mirror image. */
  kept ??= surface(thighbone(), [0.055, 0.462, -0.042], [0.155, 0.942, 0.034], 0.005);
  return join([kept.clone()], side);
}
