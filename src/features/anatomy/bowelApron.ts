/** The apron of fat: one thin sheet that hangs from the crossing bowel and lies just in front of all the loops behind it. */
import * as THREE from "three";
import { sheet } from "./boneSheets.ts";
import { getStructureById } from "./catalog.ts";

const BOWEL = ["dig-jejunum", "dig-ileum", "dig-colon-transverse", "dig-colon-ascending", "dig-colon-descending", "dig-colon-sigmoid", "dig-cecum-appendix"];

/** Half the width of a bowel tube, and how far its rings stand out as a share of that. */
export const bowelRadius = (radiusMm: number): number => Math.min(0.0165, Math.max(0.006, radiusMm * 0.00088));
export const BOWEL_RINGS = 0.14;

const [X0, Y0, STEP, NX, NY] = [-0.1, 0.93, 0.004, 51, 46] as const;

/** The front of the bowel, a few millimetres apart, evened out but never behind any loop. */
function frontOfBowel(): (x: number, y: number) => number {
  const front = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) front[j * NX + i] = 0.064 - 3.2 * (X0 + i * STEP) ** 2;
  for (const id of BOWEL) {
    const part = getStructureById(id);
    if (!part) continue;
    const line = new THREE.CatmullRomCurve3(part.points.map((p) => new THREE.Vector3(...p)), false, "centripetal", 0.45);
    const r = bowelRadius(part.radiusMm) * (1 + BOWEL_RINGS);
    for (const p of line.getPoints(90)) {
      const [i0, i1] = [Math.ceil((p.x - r - X0) / STEP), Math.floor((p.x + r - X0) / STEP)];
      const [j0, j1] = [Math.ceil((p.y - r - Y0) / STEP), Math.floor((p.y + r - Y0) / STEP)];
      for (let j = Math.max(0, j0); j <= Math.min(NY - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) {
        const left = r * r - (X0 + i * STEP - p.x) ** 2 - (Y0 + j * STEP - p.y) ** 2;
        if (left > 0) front[j * NX + i] = Math.max(front[j * NX + i]!, p.z + Math.sqrt(left));
      }
    }
  }
  /* The highest of the neighbours, then their mean over the same reach: smooth, and never lower than it was. */
  const pass = (from: Float32Array, highest: boolean): Float32Array => from.map((_, at) => {
    const [i, j] = [at % NX, Math.floor(at / NX)];
    let [top, sum, count] = [-Infinity, 0, 0];
    for (let b = Math.max(0, j - 2); b <= Math.min(NY - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(NX - 1, i + 2); a++) {
      const z = from[b * NX + a]!;
      top = Math.max(top, z);
      sum += z;
      count++;
    }
    return highest ? top : sum / count;
  });
  const even = pass(pass(front, true), false);
  return (x, y) => {
    const [a, b] = [Math.min(NX - 1.001, Math.max(0, (x - X0) / STEP)), Math.min(NY - 1.001, Math.max(0, (y - Y0) / STEP))];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const at = (p: number, q: number): number => even[(j + q) * NX + i + p]!;
    return (at(0, 0) * (1 - a + i) + at(1, 0) * (a - i)) * (1 - b + j) + (at(0, 1) * (1 - a + i) + at(1, 1) * (a - i)) * (b - j);
  };
}

/** The apron in body coordinates, or null for any other id. */
export function buildBowelApron(id: string): THREE.BufferGeometry | null {
  if (id !== "dig-greater-omentum") return null;
  const front = frontOfBowel();
  const thick = 0.0016;
  return sheet(30, 26, thick, (p) => new THREE.Vector3(p.x, p.y, -1), (u, v) => {
    const s = 2 * u - 1;
    /* Broad under the crossing bowel, then in to a round lower edge. */
    const x = s * (0.076 - 0.014 * v);
    const top = 1.06 + 3.4 * x * x;
    const low = 0.953 + 0.045 * Math.pow(Math.abs(s), 2.6);
    const y = top + (low - top) * v;
    return new THREE.Vector3(x, y, front(x, y) + 0.001 + thick);
  }, 0);
}

/** Keeps the sheet that holds the small bowel (body coordinates) just behind the front of the loops, so it never comes through the apron. */
export function tuckBehindApron(id: string, geo: THREE.BufferGeometry): void {
  if (id !== "dig-mesentery") return;
  const front = frontOfBowel();
  const at = geo.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setZ(i, Math.min(at.getZ(i), front(at.getX(i), at.getY(i)) - 0.003));
  at.needsUpdate = true;
  geo.computeVertexNormals();
}
