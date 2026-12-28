/** Works out where to stand so a set of places lands inside the part of the view its panels leave free. No Three.js. */
import type { Rect } from "./stageKit.ts";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ViewSize {
  w: number;
  h: number;
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** A view with no size yet, as in a hidden tab, cannot be framed for: this stands in for it, so no camera spot is ever NaN. */
const NO_SIZE_YET: ViewSize = { w: 1000, h: 1000 };

function sizedView(view: ViewSize): ViewSize {
  return Number.isFinite(view.w) && Number.isFinite(view.h) && view.w > 0 && view.h > 0 ? view : NO_SIZE_YET;
}

/** The free part, kept inside the view. A leftover too small to frame for counts as no panels at all. */
export function usableRect(view: ViewSize, free: Rect | null): Rect {
  const whole = { x: 0, y: 0, w: view.w, h: view.h };
  if (!free) return whole;
  const x = Math.max(0, free.x);
  const y = Math.max(0, free.y);
  const w = Math.min(view.w, free.x + free.w) - x;
  const h = Math.min(view.h, free.y + free.h) - y;
  return w >= 160 && h >= 120 ? { x, y, w, h } : whole;
}

/**
 * The nearest camera spot, looking along `-from`, that puts every point inside `free` (pixels) with `margin` to spare.
 * Closed form: for a fixed direction each point only limits how far the camera may go sideways, up and in.
 */
export function fitCamera(
  points: readonly Vec3[],
  from: Vec3,
  fovDeg: number,
  size: ViewSize,
  free: Rect | null,
  margin = 14,
): { position: Vec3; target: Vec3 } {
  const view = sizedView(size);
  const len = Math.hypot(from.x, from.y, from.z);
  const f = { x: -from.x / len, y: -from.y / len, z: -from.z / len };
  const flat = Math.hypot(f.x, f.z);
  const right = { x: -f.z / flat, y: 0, z: f.x / flat };
  const up = { x: right.y * f.z - right.z * f.y, y: right.z * f.x - right.x * f.z, z: right.x * f.y - right.y * f.x };

  const rect = usableRect(view, view === size ? free : null);
  const tanY = Math.tan((fovDeg * Math.PI) / 360);
  const perPx = (2 * tanY) / view.h;
  const left = (rect.x + margin - view.w / 2) * perPx;
  const rightEdge = (rect.x + rect.w - margin - view.w / 2) * perPx;
  const top = (view.h / 2 - rect.y - margin) * perPx;
  const bottom = (view.h / 2 - rect.y - rect.h + margin) * perPx;

  let minA = Infinity;
  let maxA = -Infinity;
  let minB = Infinity;
  let maxB = -Infinity;
  let depth = 0;
  for (const p of points) {
    const a = dot(p, right);
    const b = dot(p, up);
    const c = dot(p, f);
    minA = Math.min(minA, a - left * c);
    maxA = Math.max(maxA, a - rightEdge * c);
    minB = Math.min(minB, b - bottom * c);
    maxB = Math.max(maxB, b - top * c);
    depth += c / points.length;
  }
  const c = Math.min((minA - maxA) / (rightEdge - left), (minB - maxB) / (top - bottom));
  const a = (minA + left * c + maxA + rightEdge * c) / 2;
  const b = (minB + bottom * c + maxB + top * c) / 2;
  const at = (k: number): Vec3 => ({
    x: right.x * a + up.x * b + f.x * k,
    y: right.y * a + up.y * b + f.y * k,
    z: right.z * a + up.z * b + f.z * k,
  });
  return { position: at(c), target: at(Math.max(depth, c + 10)) };
}

/**
 * How near the camera starts to draw, from its distance to what it looks at. Further out it can start later, which leaves the graphics
 * card enough depth steps to tell harbor water from the flat ground just under it: with one fixed start they flicker from far off.
 */
export function nearPlane(away: number): number {
  // Among the streets the ground is closer than half a unit.
  return Math.max(0.1, Math.min(0.5, away * 0.05), away * 0.01);
}

/** Within this of the shore a flight is framed for land. */
export const COAST_VIEW_KM = 3;
/** The most of the free view that open sea should fill, a little under the third that is asked for. */
const SEA_SHARE = 0.32;

/**
 * Where to stand to look at a place by the shore without half the view being open sea: `from` is the usual way of looking at it.
 * The place moves down the free part of the view, never out of its middle half, and the camera turns only when that is not enough.
 */
export function coastCamera(
  place: Vec3,
  from: Vec3,
  fovDeg: number,
  size: ViewSize,
  free: Rect | null,
  isSea: (x: number, z: number) => boolean,
): { position: Vec3; target: Vec3 } {
  const view = sizedView(size);
  const rect = usableRect(view, view === size ? free : null);
  const perPx = (2 * Math.tan((fovDeg * Math.PI) / 360)) / view.h;
  const away = Math.hypot(from.x, from.y, from.z);
  let best: { position: Vec3; target: Vec3 } | null = null;
  let least = Infinity;
  for (const turn of [0, 20, -20, 40, -40, 60, -60, 80, -80, 100, -100, 120, -120, 140, -140, 160, -160, 180]) {
    const cos = Math.cos((turn * Math.PI) / 180);
    const sin = Math.sin((turn * Math.PI) / 180);
    const f = { x: -(from.x * cos - from.z * sin) / away, y: -from.y / away, z: -(from.x * sin + from.z * cos) / away };
    const flat = Math.hypot(f.x, f.z);
    const right = { x: -f.z / flat, y: 0, z: f.x / flat };
    const up = { x: -right.z * f.y, y: flat, z: right.x * f.y };
    /** The way a ray goes through a spot of the free part, both 0 to 1 from its top left. */
    const through = (u: number, v: number): Vec3 => {
      const a = (rect.x + rect.w * u - view.w / 2) * perPx;
      const b = (view.h / 2 - rect.y - rect.h * v) * perPx;
      return { x: f.x + right.x * a + up.x * b, y: f.y + right.y * a + up.y * b, z: f.z + right.z * a + up.z * b };
    };
    for (const down of [0.6, 0.66, 0.72]) {
      const ray = through(0.5, down);
      const position = { x: place.x - ray.x * away, y: place.y - ray.y * away, z: place.z - ray.z * away };
      let sea = 0;
      for (let i = 0; i < 12; i++) {
        for (let k = 0; k < 12; k++) {
          const r = through((i + 0.5) / 12, (k + 0.5) / 12);
          if (r.y < 0 && isSea(position.x - (r.x * position.y) / r.y, position.z - (r.z * position.y) / r.y)) sea++;
        }
      }
      if (sea >= least) continue;
      least = sea;
      // Turning the map by hand goes round this spot, so it lies on the ground, straight ahead.
      const k = (place.y - position.y) / f.y;
      best = { position, target: { x: position.x + f.x * k, y: place.y, z: position.z + f.z * k } };
      if (sea <= SEA_SHARE * 144) return best;
    }
  }
  return best!;
}
