/**
 * 🔦 LABFIX (J, 16 Dec 2026: "the target and physics of this simulation and everything is moving extremely weird it is not
 * close at all"): one line for the eye, the reticle, the laser and the shot. The eye looks along `lookDir`; the shot and the
 * laser go down that same line, out of the middle of the view; the reticle is drawn in the middle; aimed, the gun's sight is
 * held on the hand view's own axis (`models/held/hands.ts` ADS, x 0 and y 0), so it sits in the middle at any width or zoom.
 *
 * Plain numbers, no imports: tests/labfix-aim.mjs runs this file as it is.
 */
export type V3 = [number, number, number];

/** Hand-space distances and radians. Keep phase independent of the aim transition. */
export function idleBreathPose(timeSec: number, aimBlend: number) {
  const t = Math.max(0, Math.min(1, aimBlend));
  const gain = 1 - 0.82 * t * t * (3 - 2 * t);
  const drift = 2 * Math.PI * 0.12 * timeSec, chest = 2 * drift;
  const rise = Math.sin(chest) + 0.13 * Math.sin(2 * chest - 0.6);
  return {
    x: gain * 0.003 * Math.sin(drift),
    y: gain * 0.005 * rise,
    z: gain * 0.004 * Math.sin(chest - 0.55),
    pitch: gain * 0.003 * Math.sin(chest - 0.35),
    roll: gain * 0.004 * (Math.sin(drift + 0.4) + 0.12 * Math.sin(3 * drift)),
  };
}

/** Where you look (radians; yaw + turns to your left, pitch + up), as a unit line (+z ahead at yaw 0). */
export function lookDir(yaw: number, pitch: number): V3 {
  return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
}
/** The reticle: the middle of the view, in its pixels. */
export const reticlePx = (w: number, h: number): [number, number] => [w / 2, h / 2];

/** A point in the world on the screen of an eye at `eye` looking along `dir` (world up +y), `fov` the upright width in degrees. */
export function screenOf(p: V3, eye: V3, dir: V3, fov: number, w: number, h: number): [number, number] | null {
  const f = norm(dir), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), d: V3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
  const z = dot(d, f); if (z <= 1e-6) return null;
  return viewPx([dot(d, r), dot(d, u), -z], fov, w, h);
}
/** A point in a view's own space (x right, y up, -z ahead, as the hand view) on its screen. */
export function viewPx(p: V3, fov: number, w: number, h: number): [number, number] | null {
  if (p[2] >= -1e-6) return null;
  const t = Math.tan(((fov / 2) * Math.PI) / 180), a = w / h, x = p[0] / -p[2] / (t * a), y = p[1] / -p[2] / t;
  return [(x + 1) * 0.5 * w, (1 - y) * 0.5 * h];
}
/** Where a line from `from` along `dir` meets the upright wall `z = wallZ` (the straw target's), or null. */
export function hitWall(from: V3, dir: V3, wallZ: number): V3 | null {
  if (Math.abs(dir[2]) < 1e-9) return null;
  const t = (wallZ - from[2]) / dir[2]; if (t <= 0) return null;
  return [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t];
}

function dot(a: V3, b: V3) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a: V3, b: V3): V3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a: V3): V3 { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }
