/** Reading the finished height grid: ground height anywhere, slopes for the normals, and the baked hill shading. No Three.js. */
import type { TerrainGrid } from "./types";

/** Height in feet of the DRAWN ground at a world point: the same two triangles per cell PlaneGeometry makes. */
export function gridElevationFt(grid: TerrainGrid, x: number, z: number): number {
  const { resX, resZ, elevationsFt: e } = grid;
  const u = Math.min(resX - 1, Math.max(0, (x / grid.worldWidth + 0.5) * (resX - 1)));
  const v = Math.min(resZ - 1, Math.max(0, (z / grid.worldDepth + 0.5) * (resZ - 1)));
  const ix = Math.min(resX - 2, Math.floor(u));
  const iz = Math.min(resZ - 2, Math.floor(v));
  const fx = u - ix;
  const fz = v - iz;
  const at = iz * resX + ix;
  const a = e[at]!;
  const d = e[at + 1]!;
  const b = e[at + resX]!;
  const c = e[at + resX + 1]!;
  return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}

/** Steepest a drawn road climbs where a fill can help. */
export const ROAD_MAX_GRADE = 0.08;
/** Highest a road is ever lifted off the ground to get there. */
export const ROAD_MAX_FILL_FT = 60;

/**
 * Road heights along a line, from the ground under it: dips are filled so the road climbs no more than
 * ROAD_MAX_GRADE, by at most ROAD_MAX_FILL_FT. Only ever raises: a cut would hide the road under the ground.
 */
export function gradeRoadFt(groundFt: readonly number[], alongKm: readonly number[]): number[] {
  const out = [...groundFt];
  const drop = (i: number, j: number) => Math.abs(alongKm[i]! - alongKm[j]!) * 3280.84 * ROAD_MAX_GRADE;
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i]!, out[i - 1]! - drop(i, i - 1));
  for (let i = out.length - 2; i >= 0; i--) out[i] = Math.max(out[i]!, out[i + 1]! - drop(i, i + 1));
  return out.map((ft, i) => Math.min(ft, groundFt[i]! + ROAD_MAX_FILL_FT));
}

/**
 * A road drawn as one even climb instead of a ripple: at each point the average, over `reachKm` each way, of the highest
 * ground within that same reach. Every height averaged is at least the ground here, so the road is never under it.
 */
export function easeRoadFt(groundFt: readonly number[], alongKm: readonly number[], reachKm: number): number[] {
  const over = (from: readonly number[], pick: (near: number[]) => number) =>
    from.map((_, i) => pick(from.filter((_, k) => Math.abs(alongKm[k]! - alongKm[i]!) <= reachKm)));
  const tops = over(groundFt, (near) => Math.max(...near));
  return over(tops, (near) => near.reduce((sum, v) => sum + v, 0) / near.length);
}

/** Feet climbed per world unit going east (even places) and south (odd places), for every grid point. */
export function gridSlopes(grid: TerrainGrid): Float32Array {
  const { resX, resZ, elevationsFt: e } = grid;
  const cellX = grid.worldWidth / (resX - 1);
  const cellZ = grid.worldDepth / (resZ - 1);
  const out = new Float32Array(resX * resZ * 2);
  for (let iz = 0; iz < resZ; iz++) {
    const n = iz > 0 ? 1 : 0;
    const s = iz < resZ - 1 ? 1 : 0;
    for (let ix = 0; ix < resX; ix++) {
      const w = ix > 0 ? 1 : 0;
      const o = ix < resX - 1 ? 1 : 0;
      const i = iz * resX + ix;
      out[i * 2] = (e[i + o]! - e[i - w]!) / ((w + o) * cellX);
      out[i * 2 + 1] = (e[i + s * resX]! - e[i - n * resX]!) / ((n + s) * cellZ);
    }
  }
  return out;
}

/** Map-maker's hill shading: light from the north-west. 1 on flat ground, brighter facing the light, darker behind a ridge. */
export function hillShade(slopes: Float32Array, unitsPerFt: number): Float32Array {
  const out = new Float32Array(slopes.length / 2);
  const flat = Math.SQRT1_2;
  for (let i = 0; i < out.length; i++) {
    const nx = -slopes[i * 2]! * unitsPerFt;
    const nz = -slopes[i * 2 + 1]! * unitsPerFt;
    const lit = (-0.5 * nx - 0.5 * nz + flat) / Math.hypot(nx, 1, nz);
    out[i] = Math.min(1.22, Math.max(0.6, 1 + (lit - flat) * 0.75));
  }
  return out;
}

/**
 * How strongly a contour line shows (0 to 0.4) at a height, where one screen pixel covers `ftPerPx` feet of climb.
 * Lines stand every 400 ft, stronger every 1,200 ft, about 1.2 px wide, and fade out when they would come within 5 px of each other.
 * CONTOUR_GLSL is this same sum for the graphics card: change both together.
 */
export function contourStrength(ft: number, ftPerPx: number): number {
  const line = Math.floor(ft / 400 + 0.5) * 400;
  if (ft < 100 || line < 400) return 0;
  const major = line % 1200 < 1;
  const px = Math.max(ftPerPx, 0.0001);
  const ink = Math.min(1, Math.max(0, 1.1 - Math.abs(ft - line) / px));
  const room = Math.min(1, Math.max(0, ((major ? 1200 : 400) / px - 5) / 5));
  return ink * room * (major ? 0.4 : 0.32);
}

export const CONTOUR_GLSL = `
float contourStrength(float ft, float ftPerPx) {
  float line = floor(ft / 400.0 + 0.5) * 400.0;
  if (ft < 100.0 || line < 400.0) return 0.0;
  bool major = mod(line, 1200.0) < 1.0;
  float px = max(ftPerPx, 0.0001);
  float ink = min(1.0, max(0.0, 1.1 - abs(ft - line) / px));
  float room = min(1.0, max(0.0, ((major ? 1200.0 : 400.0) / px - 5.0) / 5.0));
  return ink * room * (major ? 0.4 : 0.32);
}
`;

/**
 * Where a ray from above first meets the drawn ground, walking only the grid cells under it instead of trying every triangle.
 * `heightAt` is the drawn height of a grid point. Null when it misses the land.
 */
export function rayToGround(
  grid: TerrainGrid,
  heightAt: (i: number) => number,
  from: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
): { x: number; z: number } | null {
  const { resX, resZ } = grid;
  // In cells: u east, v south.
  const kx = (resX - 1) / grid.worldWidth;
  const kz = (resZ - 1) / grid.worldDepth;
  const u0 = (from.x + grid.worldWidth / 2) * kx;
  const v0 = (from.z + grid.worldDepth / 2) * kz;
  const du = dir.x * kx;
  const dv = dir.z * kz;

  let t = 0;
  let end = Infinity;
  for (const [at, d, size] of [[u0, du, resX - 1], [v0, dv, resZ - 1]] as const) {
    if (d === 0) {
      if (at < 0 || at > size) return null;
      continue;
    }
    t = Math.max(t, Math.min(-at / d, (size - at) / d));
    end = Math.min(end, Math.max(-at / d, (size - at) / d));
  }
  if (t >= end) return null;

  let ix = Math.min(resX - 2, Math.max(0, Math.floor(u0 + du * t)));
  let iz = Math.min(resZ - 2, Math.max(0, Math.floor(v0 + dv * t)));
  for (let steps = resX + resZ + 4; steps > 0; steps--) {
    const at = iz * resX + ix;
    const a = heightAt(at);
    const d = heightAt(at + 1);
    const b = heightAt(at + resX);
    const c = heightAt(at + resX + 1);
    // How far the ray is above each of the cell's two triangles (the planes PlaneGeometry draws).
    const above = (k: number, first: boolean) => {
      const fx = u0 + du * k - ix;
      const fz = v0 + dv * k - iz;
      return from.y + dir.y * k - (first ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz));
    };
    const nextU = du === 0 ? Infinity : (ix + (du > 0 ? 1 : 0) - u0) / du;
    const nextV = dv === 0 ? Infinity : (iz + (dv > 0 ? 1 : 0) - v0) / dv;
    const leave = Math.min(nextU, nextV, end);
    // Straight down the ray never leaves its cell: go past the lowest corner instead.
    const out = Number.isFinite(leave) ? leave : (from.y - Math.min(a, b, c, d) + 1) / Math.max(1e-9, -dir.y);
    const turn = du + dv === 0 ? out : (1 + ix + iz - u0 - v0) / (du + dv);
    const mid = turn > t && turn < out ? turn : out;
    for (const [k0, k1] of [[t, mid], [mid, out]] as const) {
      if (k1 < k0) continue;
      const half = (k0 + k1) / 2;
      const first = u0 + du * half - ix + (v0 + dv * half - iz) <= 1;
      const h0 = above(k0, first);
      const h1 = above(k1, first);
      if (h0 >= 0 && h1 <= 0) {
        const k = h0 === h1 ? k0 : k0 + ((k1 - k0) * h0) / (h0 - h1);
        return { x: from.x + dir.x * k, z: from.z + dir.z * k };
      }
    }
    if (leave >= end || !Number.isFinite(leave)) return null;
    if (nextU <= nextV) ix += du > 0 ? 1 : -1;
    else iz += dv > 0 ? 1 : -1;
    if (ix < 0 || iz < 0 || ix > resX - 2 || iz > resZ - 2) return null;
    t = leave;
  }
  return null;
}
