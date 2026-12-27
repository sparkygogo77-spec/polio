/** The body of the breastbone: a flat plate that the rib bars meet at its edges, and the short tip that joins its lower end. */
import * as THREE from "three";
import { tuckUnderSkin } from "./bodyOutline.ts";
import { loft, type Ring } from "./boneSheets.ts";

/** Middle x, height, middle z, half width, half depth. The top lies inside the broad upper part. */
const PLATE: readonly Ring[] = [
  [0, 1.376, 0.0945, 0.0135, 0.004], [0, 1.37, 0.0952, 0.0162, 0.0052], [0, 1.354, 0.0972, 0.0172, 0.0055], [0, 1.334, 0.0978, 0.0181, 0.0055],
  [0, 1.312, 0.0966, 0.0189, 0.0055], [0, 1.29, 0.0952, 0.0193, 0.0055], [0, 1.272, 0.094, 0.019, 0.0053], [0, 1.257, 0.0926, 0.0168, 0.005],
  [0, 1.247, 0.0916, 0.0125, 0.0045], [0, 1.243, 0.0912, 0.008, 0.0034],
];
const TIP: readonly Ring[] = [
  [0, 1.2475, 0.0915, 0.0075, 0.003], [0, 1.242, 0.091, 0.0092, 0.0036], [0, 1.232, 0.0901, 0.0082, 0.0034],
  [0, 1.221, 0.0893, 0.0058, 0.003], [0, 1.2145, 0.0889, 0.003, 0.0022],
];

/** Squares the oval slices, so the faces are flat and the edges have some height. */
function plate(rings: readonly Ring[], round: number): THREE.BufferGeometry {
  const geo = loft(rings, round);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const square = (n: number): number => Math.sign(n) * Math.pow(Math.abs(n), 0.6);
  rings.forEach(([x, , z, wide, deep], i) => {
    for (let k = 0; k < round; k++) {
      const a = (k / round) * Math.PI * 2;
      pos.setX(i * round + k, x + square(Math.cos(a)) * wide);
      pos.setZ(i * round + k, z + square(Math.sin(a)) * deep);
    }
  });
  geo.computeVertexNormals();
  return tuckUnderSkin(geo, undefined, 0.002);
}

/** One of these parts in body coordinates, or null for any other id. */
export function buildBreastbone(id: string): THREE.BufferGeometry | null {
  return id === "bone-sternum-body" ? plate(PLATE, 20) : id === "bone-sternum-xiphoid" ? plate(TIP, 16) : null;
}
