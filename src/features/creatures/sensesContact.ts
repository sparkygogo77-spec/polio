/**
 * 🥊 CONTACT (J, 2 Dec: "damage physics still arent proper, they dont touch eachother and strike well beyond their
 * range"; "update on fighting physics? their largely messed"): bodies as capsules in 3D, one per bone (or per mesh),
 * so a strike lands only where the striking part really touches the other's body, height included, and two bodies
 * are held apart where their flesh meets, not by a circle round each.
 *
 * Import-free (Node runs it in `tests/contact.mjs`). Blocks; y is up.
 *
 * A capsule is [ax, ay, az, bx, by, bz, radius]: x and z from the creature's centre (world axes), y over its feet.
 * With none read off a model, a body is one upright capsule its own width, two radii tall (on the ground plane this
 * is exactly the old circle).
 */

export type V3c = [number, number, number];
export type Cap = [number, number, number, number, number, number, number];
export type Bodied = { x: number; z: number; r: number; y?: number; gy?: number; heading: number; tip?: [number, number]; tipY?: number; caps?: Cap[] };

const sub = (a: V3c, b: V3c): V3c => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3c, b: V3c) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: V3c, b: V3c, t: number): V3c => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist = (a: V3c, b: V3c) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Its body's capsules (its own, else one upright capsule its width). */
export const capsOf = (f: Bodied): Cap[] => f.caps?.length ? f.caps : [[0, 0, 0, 0, 2 * f.r, 0, f.r]];
/** Its capsules where it stands now (world). */
export function worldCaps(f: Bodied): Cap[] {
  const y = (f.gy ?? 0) + (f.y ?? 0);
  return capsOf(f).map((c) => [f.x + c[0], y + c[1], f.z + c[2], f.x + c[3], y + c[4], f.z + c[5], c[6]]);
}
const ends = (c: Cap): [V3c, V3c] => [[c[0], c[1], c[2]], [c[3], c[4], c[5]]];

/** The point of segment a–b nearest p. */
export function nearestOnSeg(p: V3c, a: V3c, b: V3c): V3c {
  const ab = sub(b, a), l = dot(ab, ab);
  return l < 1e-12 ? a : lerp(a, b, clamp01(dot(sub(p, a), ab) / l));
}
/** The nearest points of two segments (Ericson, Real-Time Collision Detection 5.1.9). */
export function nearestSegSeg(p1: V3c, q1: V3c, p2: V3c, q2: V3c): [V3c, V3c] {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s = 0, t = 0;
  if (a < 1e-12 && e < 1e-12) return [p1, p2];
  if (a < 1e-12) t = clamp01(f / e);
  else {
    const c = dot(d1, r);
    if (e < 1e-12) s = clamp01(-c / a);
    else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > 1e-12 ? clamp01((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp01(-c / a); } else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
    }
  }
  return [lerp(p1, q1, s), lerp(p2, q2, t)];
}

/** Where its striking part is now (world, height included). */
export function tipPoint(f: Bodied): V3c {
  const [side, fwd] = f.tip ?? [0, f.r];
  const s = Math.sin(f.heading), c = Math.cos(f.heading);
  return [f.x + s * fwd + c * side, (f.gy ?? 0) + (f.y ?? 0) + (f.tipY ?? f.r), f.z + c * fwd - s * side];
}

/** Its striking part to the other's flesh (0 or less: touching), and where they meet. */
export function partToBody(f: Bodied, foe: Bodied): { gap: number; at: V3c } {
  /* A part not read off a model aims at the other's body (a head dips to what it bites), as high as it can reach. */
  const fc = worldCaps(foe), base = (f.gy ?? 0) + (f.y ?? 0);
  const mid = fc.reduce((s, c) => s + (c[1] + c[4]) / 2, 0) / Math.max(1, fc.length);
  const p = f.tipY === undefined ? tipPoint({ ...f, tipY: Math.max(0, Math.min(2 * f.r, mid - base)) }) : tipPoint(f);
  let gap = Infinity, at: V3c = p;
  for (const c of fc) {
    const [a, b] = ends(c), q = nearestOnSeg(p, a, b), d = dist(p, q) - c[6];
    if (d < gap) { gap = d; const k = c[6] / Math.max(1e-9, dist(p, q)); at = d < 0 ? p : lerp(q, p, Math.min(1, k)); }
  }
  return { gap, at };
}

/** The gap between two bodies' flesh (negative: they overlap), the two nearest points on their centre lines, and whose. */
export function bodyGap(a: Bodied, b: Bodied): { gap: number; pa: V3c; pb: V3c; ca: Cap | null; cb: Cap | null } {
  let gap = Infinity, pa: V3c = [a.x, 0, a.z], pb: V3c = [b.x, 0, b.z], wa: Cap | null = null, wb: Cap | null = null;
  const cb = worldCaps(b);
  for (const ca of worldCaps(a)) {
    const [a0, a1] = ends(ca);
    for (const c of cb) {
      const [b0, b1] = ends(c), [x, y] = nearestSegSeg(a0, a1, b0, b1), d = dist(x, y) - ca[6] - c[6];
      if (d < gap) { gap = d; pa = x; pb = y; wa = ca; wb = c; }
    }
  }
  return { gap, pa, pb, ca: wa, cb: wb };
}

/**
 * Which way (across the ground) and how far b must move against a to part their two nearest parts. Every way tried
 * (straight apart, along either part, across either part) parts them for sure: b moves past the furthest the two
 * parts' difference reaches that way, plus their flesh; the shortest wins. So a claw across a coil slides off its end,
 * a body lying along a snake steps off its side, and two side by side just part.
 */
function clearing(a: Bodied, b: Bodied, g: ReturnType<typeof bodyGap>): [number, number, number] {
  if (!g.ca || !g.cb) { const cx = b.x - a.x, cz = b.z - a.z, m = Math.hypot(cx, cz) || 1; return [cx / m || 1, cz / m, -g.gap + 1e-3]; }
  const dy = g.pb[1] - g.pa[1], R0 = g.ca[6] + g.cb[6], R = Math.sqrt(Math.max(0, R0 * R0 - dy * dy)) + 1e-3;
  /* The two parts' difference on the ground: the corners of {p − q}. */
  const A = [[g.ca[0], g.ca[2]], [g.ca[3], g.ca[5]]], B = [[g.cb[0], g.cb[2]], [g.cb[3], g.cb[5]]];
  const M = A.flatMap((p) => B.map((q) => [p[0]! - q[0]!, p[1]! - q[1]!]));
  const dirs: [number, number][] = [];
  const add = (x: number, z: number) => { const l = Math.hypot(x, z); if (l > 1e-6) dirs.push([x / l, z / l], [-x / l, -z / l]); };
  add(g.pb[0] - g.pa[0], g.pb[2] - g.pa[2]); add(b.x - a.x, b.z - a.z);
  for (const s of [A, B]) { const x = s[1]![0]! - s[0]![0]!, z = s[1]![1]! - s[0]![1]!; add(x, z); add(-z, x); }
  if (!dirs.length) dirs.push([1, 0]);
  let best: [number, number, number] = [dirs[0]![0], dirs[0]![1], Infinity];
  for (const [ux, uz] of dirs) {
    /* b moves k along u: every p − q' = m − k·u, so k past the furthest m that way, plus the flesh. */
    const k = Math.max(...M.map((m) => ux * m[0]! + uz * m[1]!)) + R;
    if (k < best[2]) best = [ux, uz, Math.max(0, k)];
  }
  return best;
}

/** Pushes two bodies apart where their flesh overlaps (along the ground; the lighter further). Returns the gap after. */
export function separateBodies(a: Bodied & { mass: number }, b: Bodied & { mass: number }, rounds = 6): number {
  let g = bodyGap(a, b);
  for (let i = 0; i < rounds && g.gap < -1e-4; i++) {
    const [ux, uz, d] = clearing(a, b, g), wa = b.mass / (a.mass + b.mass), wb = 1 - wa;
    const ax = a.x, az = a.z, bx = b.x, bz = b.z;
    const by = (k: number) => { a.x = ax - ux * d * wa * k; a.z = az - uz * d * wa * k; b.x = bx + ux * d * wb * k; b.z = bz + uz * d * wb * k; return bodyGap(a, b); };
    g = by(1);
    /* 🦖 C129FIGHT: `d` goes past the whole of the part (a giant's wing: 25 blocks), so one touch flung two giants apart and
       no blow ever met flesh. Only as far as they need, to a hundredth of it. */
    if (g.gap >= -1e-4 && d > 0.05) {
      let lo = 0, hi = 1;
      for (let n = 0; n < 7; n++) { const mid = (lo + hi) / 2; if (by(mid).gap >= -1e-4) hi = mid; else lo = mid; }
      g = by(hi);
    }
  }
  return g.gap;
}

/** Moves `f` (only) across the ground so its body closes a gap to `foe` of up to `most` blocks (a hold: it keeps its grip). */
export function closeOn(f: Bodied, foe: Bodied, most: number): number {
  const g = bodyGap(f, foe);
  if (g.gap <= 0) return g.gap;
  let dx = g.pb[0] - g.pa[0], dz = g.pb[2] - g.pa[2], n = Math.hypot(dx, dz);
  if (n < 1e-4) { dx = foe.x - f.x; dz = foe.z - f.z; n = Math.max(1e-6, Math.hypot(dx, dz)); }
  const full = Math.hypot(g.pb[0] - g.pa[0], g.pb[1] - g.pa[1], g.pb[2] - g.pa[2]), share = full > 1e-4 ? Math.max(0.3, n / full) : 1;
  const go = Math.min(most, g.gap / share);
  f.x += (dx / n) * go; f.z += (dz / n) * go;
  /* Never into it: an overshoot is taken back (only f moves). */
  const after = bodyGap(f, foe).gap;
  if (after >= 0) return after;
  const moved = { ...f, mass: 1 };
  separateBodies(moved, { ...foe, mass: 1e12 });
  f.x = moved.x; f.z = moved.z;
  return bodyGap(f, foe).gap;
}

/** The nearest point of its flesh's centre line to `p` (world), and how far p is from its flesh. */
export function nearFlesh(b: Bodied, p: V3c): { d: number; q: V3c } {
  let d = Infinity, q: V3c = [b.x, 0, b.z];
  for (const c of worldCaps(b)) { const [a0, a1] = ends(c), k = nearestOnSeg(p, a0, a1), e = dist(p, k) - c[6]; if (e < d) { d = e; q = k; } }
  return { d, q };
}

/**
 * 👁 SIGHT (🔮 FABLEVIEW #6: "one Body per creature (capsules from the skeleton) for ground, contact, senses"): a
 * creature's one body in the world: its capsules (round each bone of its skeleton; round each part when it has none;
 * one upright capsule when nothing was read), where it is lowest and highest, its middle and its reach across the
 * ground. Contact (`separateBodies`), sight (what blocks an eye, where another is seen) and the ground gap all read it.
 */
export type Body = { id: string; from: "skeleton" | "parts" | "circle"; caps: Cap[]; low: number; high: number; mid: V3c; r: number };
export function bodyFrom(id: string, f: Bodied, from: Body["from"]): Body {
  const caps = worldCaps(f);
  let low = Infinity, high = -Infinity, sx = 0, sy = 0, sz = 0, r = 0;
  for (const c of caps) {
    low = Math.min(low, Math.min(c[1], c[4]) - c[6]); high = Math.max(high, Math.max(c[1], c[4]) + c[6]);
    sx += (c[0] + c[3]) / 2; sy += (c[1] + c[4]) / 2; sz += (c[2] + c[5]) / 2;
  }
  const n = Math.max(1, caps.length), mid: V3c = [sx / n, sy / n, sz / n];
  for (const c of caps) r = Math.max(r, Math.hypot(c[0] - mid[0], c[2] - mid[2]) + c[6], Math.hypot(c[3] - mid[0], c[5] - mid[2]) + c[6]);
  return { id, from: f.caps?.length ? from : "circle", caps, low, high, mid, r };
}
/** How far its lowest flesh is over the ground under each capsule's ends (0: touching; negative: in the ground). */
export function groundGap(b: Body, ground: (x: number, z: number) => number | null): number | null {
  let best = Infinity;
  for (const c of b.caps) for (const [x, y, z] of [[c[0], c[1], c[2]], [c[3], c[4], c[5]]] as V3c[]) { const g = ground(x, z); if (g !== null) best = Math.min(best, y - c[6] - g); }
  return best === Infinity ? null : best;
}
