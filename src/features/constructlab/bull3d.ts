/**
 * 🐂 BULLMAP (J, 9 Dec 2026: "we can make this look better in blender, but instead lets make this a model small enough
 * to fit in the animation map"): the Rage Bull's real model (its 51 boxes from rage_bull.bbmodel) drawn as a small 3D
 * model on a 2D canvas: every box a lit solid, seen three-quarters from the side, painter-sorted, legs galloping.
 * No WebGL, so a map with many of them costs no GPU contexts. Pure: no imports, so a Node test can run it.
 */
export type Box6 = readonly [number, number, number, number, number, number];
export type BullPose = {
  /** Turn round the vertical, radians (0 = side on, nose to the right). */
  yaw: number;
  /** Look down onto it, radians. */
  pitch: number;
  /** Gallop phase, radians; `stride` 0 stands still. */
  gallop: number;
  stride: number;
  /** 0 → 1: forms from the ground up (the summon). */
  formed: number;
  /** 0 → 1: how solid (the fade at the end). */
  alpha: number;
  /** Red hard light. */
  hue?: [number, number, number];
};

const FACES: [number, number, number, number, [number, number, number]][] = [
  [0, 1, 3, 2, [-1, 0, 0]], [4, 6, 7, 5, [1, 0, 0]], [0, 4, 5, 1, [0, -1, 0]],
  [2, 3, 7, 6, [0, 1, 0]], [0, 2, 6, 4, [0, 0, -1]], [1, 5, 7, 3, [0, 0, 1]],
];

/** Is this box one of the four legs (below the belly, under a hip)? Which one: front/back × left/right, else -1. */
export function legOf(b: Box6): number {
  const [x0, z0, x1, z1, top] = b;
  if (top > 21) return -1;
  const front = z1 <= -5.5 && z0 >= -13, back = z0 >= 6.5 && z1 <= 14;
  if (!front && !back) return -1;
  const left = (x0 + x1) / 2 < 0;
  return (front ? 0 : 2) + (left ? 0 : 1);
}

/** The model's own measure: length nose to tail, height, in model px. */
export function bounds(boxes: readonly Box6[]) {
  let z0 = 0, z1 = 0, x0 = 0, x1 = 0, h = 0;
  for (const [a, b, c, d, top] of boxes) { x0 = Math.min(x0, a); x1 = Math.max(x1, c); z0 = Math.min(z0, b); z1 = Math.max(z1, d); h = Math.max(h, top); }
  return { x0, x1, z0, z1, h };
}

/**
 * Draws the bull with its feet on (cx, groundY), `size` px from nose to tail. Model axes: x across, y up, z with the
 * nose at -z; on screen the nose points right. Returns how many faces it drew (for tests).
 */
export function drawBull3d(g: CanvasRenderingContext2D, boxes: readonly Box6[], cx: number, groundY: number, size: number, pose: BullPose): number {
  const bb = bounds(boxes);
  const k = size / Math.max(1, bb.z1 - bb.z0);
  const midZ = (bb.z0 + bb.z1) / 2;
  const cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw), cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
  const [hr, hg, hb] = pose.hue ?? [255, 70, 60];
  const light = norm([0.35, 0.8, -0.45]);
  const cutY = bb.h * Math.max(0, Math.min(1, pose.formed));
  type Face = { pts: [number, number][]; depth: number; shade: number; top: number };
  const faces: Face[] = [];
  for (const b of boxes) {
    const [x0, z0, x1, z1, top, bottom] = b;
    if (bottom >= cutY) continue;
    const t = Math.min(top, cutY);
    const leg = legOf(b);
    const swing = leg < 0 ? 0 : Math.sin(pose.gallop + (leg === 0 || leg === 3 ? 0 : Math.PI)) * pose.stride;
    const hip = 21;
    const corner = (i: number): [number, number, number] => {
      const x = i & 4 ? x1 : x0, y = i & 2 ? t : bottom, z = i & 1 ? z1 : z0;
      /* legs swing about the hip: lower points move further */
      const zz = z + (leg < 0 ? 0 : swing * (hip - y) * 0.45);
      /* model → world: forward (nose) is +X on screen */
      const wx = -(zz - midZ), wy = y, wz = x;
      /* yaw round Y, then pitch round X (screen) */
      const rx = wx * cy - wz * sy, rz = wx * sy + wz * cy;
      const ry = wy * cp + rz * sp, rz2 = -wy * sp + rz * cp;
      return [rx, ry, rz2];
    };
    const v = Array.from({ length: 8 }, (_, i) => corner(i));
    for (const [a, b2, c, d, n] of FACES) {
      /* the face's normal turned like the corners */
      const wn: [number, number, number] = [-n[2], n[1], n[0]];
      const rnx = wn[0] * cy - wn[2] * sy, rnz = wn[0] * sy + wn[2] * cy;
      const rny = wn[1] * cp + rnz * sp, rnz2 = -wn[1] * sp + rnz * cp;
      if (rnz2 > 0.02) continue; /* facing away (+z is away from the eye) */
      const q = [v[a]!, v[b2]!, v[c]!, v[d]!];
      const shade = 0.42 + 0.58 * Math.max(0, rnx * light[0] + rny * light[1] + rnz2 * light[2]);
      faces.push({ pts: q.map(([x, y]) => [cx + x * k, groundY - y * k] as [number, number]), depth: q.reduce((s, p) => s + p[2], 0) / 4, shade, top: t });
    }
  }
  faces.sort((p, q) => q.depth - p.depth);
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, pose.alpha));
  g.lineJoin = "round";
  for (const f of faces) {
    const lift = 0.75 + 0.25 * (f.top / Math.max(1, bb.h));
    g.fillStyle = `rgb(${Math.round(hr * f.shade * lift)},${Math.round(hg * f.shade * lift)},${Math.round(hb * f.shade * lift)})`;
    g.strokeStyle = `rgba(40,0,0,0.55)`;
    g.lineWidth = 0.6;
    g.beginPath();
    f.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
  return faces.length;
}

function norm(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
