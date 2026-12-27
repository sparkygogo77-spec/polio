/** Patches of skin that lie on the body: the front of the neck, the seat, and the soles. Both sides match exactly. */
import * as THREE from "three";
import { outsideSkin } from "./bodyOutline.ts";
import { join, loft, type Ring } from "./boneSheets.ts";
import { closeSheet } from "./trunkMuscles.ts";

/** How far over the skin the outer face lies, and the inner one. */
const OVER = 0.002;
const UNDER = -0.0005;
const DEG = Math.PI / 180;

/** From outside, straight in towards the body's axis, to the first point `over` the skin. */
function onSkin(angle: number, y: number, over: number, face: 1 | -1): THREE.Vector3 {
  const p = new THREE.Vector3();
  let reach = 0.26;
  for (let step = 0; step < 40; step++) {
    p.set(Math.sin(angle) * reach, y, Math.cos(angle) * reach * face);
    const off = (outsideSkin(p) ?? over) - over;
    if (Math.abs(off) < 2e-5) break;
    reach -= off * 0.8;
  }
  return p;
}

function patch(face: 1 | -1, half: number, low: (s: number) => number, high: (s: number) => number, nu: number, nv: number): THREE.BufferGeometry {
  const verts: number[] = [];
  for (const over of [OVER, UNDER]) {
    for (let j = 0; j <= nv; j++) {
      /* One side is worked out, from the middle line (`nu` is even), and the other is its mirror image. */
      const row = Array.from({ length: nu / 2 + 1 }, (_, i) => {
        const s = (2 * i) / nu;
        return onSkin(s * half, low(s) + (high(s) - low(s)) * (j / nv), over, face);
      });
      for (let i = nu / 2; i > 0; i--) verts.push(-row[i]!.x, row[i]!.y, row[i]!.z);
      for (const p of row) verts.push(p.x, p.y, p.z);
    }
  }
  return closeSheet(new Float32Array(verts), nu, nv);
}

/** A sole as long and wide as the foot: heel, narrower arch, ball, toes. */
const SOLE: readonly Ring[] = [
  [0.105, 0.0105, -0.071, 0.007, 0.0012], [0.105, 0.0105, -0.064, 0.0125, 0.002], [0.105, 0.0105, -0.045, 0.0165, 0.002],
  [0.1065, 0.0105, 0.0, 0.0165, 0.002], [0.106, 0.0105, 0.05, 0.0205, 0.002], [0.1025, 0.0105, 0.105, 0.0262, 0.002],
  [0.102, 0.0105, 0.14, 0.0262, 0.002], [0.1, 0.0105, 0.168, 0.0215, 0.002], [0.097, 0.0105, 0.179, 0.013, 0.0012],
];

/** One of these patches in body coordinates, or null for any other id. */
export function buildSkinPatch(id: string): THREE.BufferGeometry | null {
  switch (id) {
    case "skin-cervical-platysma":
      return patch(1, 72 * DEG, () => 1.468, (s) => 1.522 + 0.01 * s, 24, 8);
    case "skin-pelvic-gluteal":
      return patch(-1, 76 * DEG, (s) => 0.868 + 0.012 * s, (s) => 0.99 + 0.01 * s, 28, 12);
    case "skin-plantar-left":
    case "skin-plantar-right":
      return join([loft(SOLE, 12, "z")], id.endsWith("right") ? -1 : 1);
    default:
      return null;
  }
}
