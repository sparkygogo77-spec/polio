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
  view: ViewSize,
  free: Rect | null,
  margin = 14,
): { position: Vec3; target: Vec3 } {
  const len = Math.hypot(from.x, from.y, from.z);
  const f = { x: -from.x / len, y: -from.y / len, z: -from.z / len };
  const flat = Math.hypot(f.x, f.z);
  const right = { x: -f.z / flat, y: 0, z: f.x / flat };
  const up = { x: right.y * f.z - right.z * f.y, y: right.z * f.x - right.x * f.z, z: right.x * f.y - right.y * f.x };

  const rect = usableRect(view, free);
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
