/**
 * 🌊 SIMVIEW3 (J, 2 Dec 03:16: "can i have realistically populated fish simmed"): schools of small fish in the water of
 * the generated world. Import-free, so `tests/simview3.mjs` runs it in Node; the viewer draws every fish as one instance
 * of one mesh (one draw call for all of them).
 *
 * - How many: by the water there is (wet columns × depth), at most 360.
 * - Schooling, cheap: each fish steers to its school's middle and heading (school means, worked out once a step: O(n)),
 *   keeps off its two neighbours in the list, and wanders a little.
 * - Fear: a swimmer bigger than a fish (any model in the water) scatters every fish within its reach.
 * - Water: a fish never leaves it: under the surface, over the bed, and back toward its school where the water ends.
 */

export type Fish = { p: [number, number, number]; v: [number, number, number]; school: number };
export type School = { home: [number, number, number]; size: number; colour: string };
export type FishWorld = { water: (x: number, z: number) => number | null; ground: (x: number, z: number) => number };
export type Threat = { x: number; y: number; z: number; r: number };

const COLOURS = ["#c9d6df", "#e0b84a", "#7aa6c2", "#d07a4a", "#9fc27a"];

/** How many fish the water holds: wet columns sampled × their mean depth, a fish per ~40 cubic blocks, at most 360. */
export function fishCount(wet: number, meanDepth: number): number {
  return Math.max(0, Math.min(360, Math.round((wet * Math.max(0, meanDepth)) / 40)));
}

/** Samples the water round a spot on a grid: wet columns and their mean depth (what `fishCount` needs). */
export function waterVolume(w: FishWorld, x: number, z: number, reach = 64, step = 4): { wet: number; meanDepth: number; spots: [number, number, number][] } {
  let wet = 0, depth = 0;
  const spots: [number, number, number][] = [];
  for (let a = -reach; a <= reach; a += step) for (let b = -reach; b <= reach; b += step) {
    const px = x + a, pz = z + b, top = w.water(px, pz);
    if (top === null) continue;
    const d = top - w.ground(px, pz);
    if (d < 1.5) continue;
    wet += step * step; depth += d;
    if (d >= 3) spots.push([px, w.ground(px, pz) + d / 2, pz]);
  }
  return { wet, meanDepth: wet ? depth / (wet / (step * step)) : 0, spots };
}

/** Schools set out in the water round a spot: 8 to 24 fish each, every school its own colour. */
export function makeSchools(w: FishWorld, x: number, z: number, r: () => number, reach = 64): { fish: Fish[]; schools: School[] } {
  const vol = waterVolume(w, x, z, reach);
  let left = fishCount(vol.wet, vol.meanDepth);
  const fish: Fish[] = [], schools: School[] = [];
  while (left > 0 && vol.spots.length) {
    const home = vol.spots[Math.floor(r() * vol.spots.length)]!;
    const n = Math.min(left, 8 + Math.floor(r() * 17));
    const s = schools.length;
    schools.push({ home: [...home], size: n, colour: COLOURS[s % COLOURS.length]! });
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      fish.push({ p: [home[0] + (r() - 0.5) * 4, home[1] + (r() - 0.5) * 1.5, home[2] + (r() - 0.5) * 4], v: [Math.cos(a) * 2, 0, Math.sin(a) * 2], school: s });
    }
    left -= n;
  }
  return { fish, schools };
}

const len = (x: number, y: number, z: number) => Math.hypot(x, y, z) || 1;

/** One step of every fish (seconds). Returns how many are fleeing now. */
export function stepFish(fish: Fish[], schools: School[], w: FishWorld, threats: readonly Threat[], dt: number, r: () => number): number {
  const n = schools.length;
  const mid = Array.from({ length: n }, () => [0, 0, 0, 0, 0, 0, 0]);
  for (const f of fish) { const m = mid[f.school]!; m[0]! += f.p[0]; m[1]! += f.p[1]; m[2]! += f.p[2]; m[3]! += f.v[0]; m[4]! += f.v[1]; m[5]! += f.v[2]; m[6]! += 1; }
  for (let s = 0; s < n; s++) { const m = mid[s]!; const k = m[6]! || 1; for (let i = 0; i < 6; i++) m[i]! /= k; schools[s]!.home = [m[0]!, m[1]!, m[2]!]; }
  let fleeing = 0;
  const h = Math.min(dt, 0.1);
  for (let i = 0; i < fish.length; i++) {
    const f = fish[i]!, m = mid[f.school]!;
    let ax = (m[0]! - f.p[0]) * 0.6 + (m[3]! - f.v[0]) * 0.8, ay = (m[1]! - f.p[1]) * 0.6 + (m[4]! - f.v[1]) * 0.8, az = (m[2]! - f.p[2]) * 0.6 + (m[5]! - f.v[2]) * 0.8;
    for (const j of [i - 1, i + 1]) {
      const o = fish[j];
      if (!o || o.school !== f.school) continue;
      const dx = f.p[0] - o.p[0], dy = f.p[1] - o.p[1], dz = f.p[2] - o.p[2], d = len(dx, dy, dz);
      if (d < 1.1) { ax += (dx / d) * 6; ay += (dy / d) * 6; az += (dz / d) * 6; }
    }
    ax += (r() - 0.5) * 3; ay += (r() - 0.5) * 0.8; az += (r() - 0.5) * 3;
    let scared = false;
    for (const t of threats) {
      const dx = f.p[0] - t.x, dy = f.p[1] - t.y, dz = f.p[2] - t.z, d = len(dx, dy, dz), reach = t.r * 2 + 6;
      if (d < reach) { const k = (1 - d / reach) * 40; ax += (dx / d) * k; ay += (dy / d) * k * 0.4; az += (dz / d) * k; scared = true; }
    }
    if (scared) fleeing++;
    const top = w.water(f.p[0], f.p[2]), bed = w.ground(f.p[0], f.p[2]);
    if (top === null) { ax += (m[0]! - f.p[0]) * 4; az += (m[2]! - f.p[2]) * 4; }
    else { if (f.p[1] > top - 0.6) ay -= 8; if (f.p[1] < bed + 0.6) ay += 8; }
    f.v[0] += ax * h; f.v[1] += ay * h; f.v[2] += az * h;
    const sp = len(f.v[0], f.v[1], f.v[2]), most = scared ? 9 : 4, least = 1.2;
    const k = sp > most ? most / sp : sp < least ? least / sp : 1;
    f.v[0] *= k; f.v[1] *= k * 0.5; f.v[2] *= k;
    const was0 = f.p[0], was1 = f.p[1], was2 = f.p[2];
    f.p[0] += f.v[0] * h; f.p[1] += f.v[1] * h; f.p[2] += f.v[2] * h;
    /* Never out of the water: held under the surface and over the bed of the column it is in. */
    const t2 = w.water(f.p[0], f.p[2]);
    if (t2 !== null) { const b2 = w.ground(f.p[0], f.p[2]); f.p[1] = Math.min(t2 - 0.3, Math.max(b2 + 0.3, f.p[1])); }
    /* Over dry land (the shore): back where it was, turned round. */
    else { f.p[0] = was0; f.p[1] = was1; f.p[2] = was2; f.v[0] = -f.v[0]; f.v[2] = -f.v[2]; }
  }
  return fleeing;
}
