/** City and ZIP towers: how wide they are drawn, where they may stand, and when one hides the chosen place. No Three.js. */
import { KM_PER_DEG_LAT, KM_PER_DEG_LNG, latLngToWorld, signedCoastDistanceKm } from "./data/terrain.ts";
import { harborKm } from "./harbors.ts";
import type { LatLng, WorldXZ } from "./types";

/** A tower's width at the closest zoom, as a share of its width in the full-county view. */
export const CLOSE_WIDTH = 0.45;

/** How wide to draw towers, 0.45 to 1, with the camera this far from what it looks at. */
export function towerWidth(away: number, closest: number, fullCounty: number, closeWidth = CLOSE_WIDTH): number {
  const t = Math.min(1, Math.max(0, (away - closest) / Math.max(1, fullCounty - closest)));
  return closeWidth + (1 - closeWidth) * t * t * (3 - 2 * t);
}

/** Is all of a round foot this wide on dry ground? */
const isDry = (lat: number, lng: number, radiusKm: number) => harborKm(lat, lng) >= radiusKm && signedCoastDistanceKm(lat, lng) >= radiusKm;

const STEP_KM = 0.02;
const FURTHEST_KM = 1.5;

/** Where to stand a tower so its whole foot is dry: the place itself, or the nearest spot to it that is. */
export function dryFoot(lat: number, lng: number, radiusKm: number): LatLng {
  if (isDry(lat, lng, radiusKm)) return { lat, lng };
  for (let km = STEP_KM; km <= FURTHEST_KM; km += STEP_KM) {
    for (let i = 0; i < 48; i++) {
      const turn = (i * Math.PI) / 24;
      const at = { lat: lat + (Math.sin(turn) * km) / KM_PER_DEG_LAT, lng: lng + (Math.cos(turn) * km) / KM_PER_DEG_LNG };
      if (isDry(at.lat, at.lng, radiusKm)) return at;
    }
  }
  return { lat, lng };
}

/** Points along a line on the ground, no further apart than `step` world units. */
export function spotsAlong(line: readonly LatLng[], step: number): WorldXZ[] {
  const at = line.map((p) => latLngToWorld(p.lat, p.lng));
  const out = at.slice(0, 1);
  for (let i = 1; i < at.length; i++) {
    const a = at[i - 1]!;
    const b = at[i]!;
    const parts = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step);
    for (let k = 1; k <= parts; k++) out.push({ x: a.x + ((b.x - a.x) * k) / parts, z: a.z + ((b.z - a.z) * k) / parts });
  }
  return out;
}

interface Point {
  x: number;
  y: number;
  z: number;
}

/** Does an upright tower stand in the straight line from the eye to a spot? */
export function standsBetween(eye: Point, spot: Point, tower: { x: number; z: number; radius: number; bottom: number; top: number }): boolean {
  const dx = spot.x - eye.x;
  const dz = spot.z - eye.z;
  const fx = eye.x - tower.x;
  const fz = eye.z - tower.z;
  const a = dx * dx + dz * dz;
  const c = fx * fx + fz * fz - tower.radius * tower.radius;
  let enter = 0;
  let leave = 1;
  if (a < 1e-9) {
    if (c > 0) return false;
  } else {
    const b = fx * dx + fz * dz;
    const disc = b * b - a * c;
    if (disc <= 0) return false;
    enter = Math.max(0, (-b - Math.sqrt(disc)) / a);
    leave = Math.min(1, (-b + Math.sqrt(disc)) / a);
    if (enter >= leave) return false;
  }
  const y0 = eye.y + (spot.y - eye.y) * enter;
  const y1 = eye.y + (spot.y - eye.y) * leave;
  return Math.min(y0, y1) < tower.top && Math.max(y0, y1) > tower.bottom;
}
