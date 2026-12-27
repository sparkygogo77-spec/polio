/** Roads and rivers as tubes that lie on the land and slim down, about their own middle line, as the camera comes close. */
import * as THREE from "three";

/** A road's or river's width at the closest zoom, as a share of its width in the full-county view. */
export const CLOSE_LINE_WIDTH = 0.4;
/** A road's half width in the full-county view, a river's, and the half width of a road's dark edge as a share of the road's. */
export const ROAD_RADIUS = 0.105;
export const RIVER_RADIUS = 0.11;
export const CASING_SHARE = 1.9;
/** The middle of every line runs this far over its bed: at the closest zoom its underside is 0.02 units clear of it. */
export const LINE_LIFT = ROAD_RADIUS * CLOSE_LINE_WIDTH + 0.02;
/** The lower half of the dark edge is this flat, so that it shows beside a road that lies on the ground instead of being buried under it. */
const CASING_FLATNESS = 0.15;
/** Steepest a line leans to match the ground beside it, in units up for each unit across. */
const MAX_LEAN = 1.5;
const SIDES = 6;

type Spot = { x: number; z: number; elevFt: number };

/** Lifts a bed just enough that the straight between two of its points never passes under the ground there. */
export function clearBedFt(bed: readonly Spot[], groundFt: (x: number, z: number) => number): number[] {
  const out = bed.map((s) => s.elevFt);
  const parts = 12;
  for (let i = 1; i < bed.length; i++) {
    const a = bed[i - 1]!;
    const b = bed[i]!;
    let short = 0;
    for (let k = 1; k < parts; k++) {
      const u = k / parts;
      short = Math.max(short, groundFt(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u) - (a.elevFt + (b.elevFt - a.elevFt) * u));
    }
    out[i - 1] = Math.max(out[i - 1]!, a.elevFt + short);
    out[i] = Math.max(out[i]!, b.elevFt + short);
  }
  return out;
}

/**
 * A tube along `curve`, leaning with the ground on either side. `acrossLine` is each point's own way out from the middle line,
 * which the shader takes part of back. The mesh itself keeps its full width, so what a pointer can hit does not shrink.
 */
export function lineTube(curve: THREE.Curve<THREE.Vector3>, steps: number, radius: number, flat: boolean, groundY: (x: number, z: number) => number): THREE.TubeGeometry {
  const geo = new THREE.TubeGeometry(curve, steps, radius, SIDES, false);
  const pos = geo.getAttribute("position");
  const across = new Float32Array(pos.count * 3);
  const ring = SIDES + 1;
  const middles: THREE.Vector3[] = [];
  for (let r = 0; r <= steps; r++) {
    const mid = new THREE.Vector3();
    for (let k = 0; k < SIDES; k++) mid.add(new THREE.Vector3().fromBufferAttribute(pos, r * ring + k));
    middles.push(mid.divideScalar(SIDES));
  }
  middles.forEach((mid, r) => {
    const a = middles[Math.max(0, r - 1)]!;
    const b = middles[Math.min(steps, r + 1)]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const sideX = (b.z - a.z) / len;
    const sideZ = -(b.x - a.x) / len;
    const rise = groundY(mid.x + sideX * radius, mid.z + sideZ * radius) - groundY(mid.x - sideX * radius, mid.z - sideZ * radius);
    const lean = Math.min(MAX_LEAN, Math.max(-MAX_LEAN, rise / (2 * radius)));
    for (let k = 0; k < ring; k++) {
      const i = r * ring + k;
      const x = pos.getX(i) - mid.x;
      const z = pos.getZ(i) - mid.z;
      const up = pos.getY(i) - mid.y;
      const y = (flat && up < 0 ? up * CASING_FLATNESS : up) + (x * sideX + z * sideZ) * lean;
      across.set([x, y, z], i * 3);
      pos.setY(i, mid.y + y);
    }
  });
  geo.setAttribute("acrossLine", new THREE.BufferAttribute(across, 3));
  return geo;
}

type LineShader = Pick<THREE.WebGLProgramParametersWithUniforms, "uniforms" | "vertexShader">;

/** One shared number slims every line. If Three.js ever renames the places it hooks into, lines keep their full width. */
export function patchLineShader(shader: LineShader, width: { value: number }): boolean {
  if (!["common", "begin_vertex"].every((name) => shader.vertexShader.includes(`#include <${name}>`))) return false;
  shader.uniforms.lineWidth = width;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec3 acrossLine;\nuniform float lineWidth;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed -= acrossLine * (1.0 - lineWidth);");
  return true;
}

export function slimWithZoom(material: THREE.Material, width: { value: number }): void {
  material.onBeforeCompile = (shader) => {
    patchLineShader(shader, width);
  };
  material.customProgramCacheKey = () => "oc-line";
}
