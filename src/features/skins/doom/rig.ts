/**
 * 🎭 DOOMPERFECT: the Iron Monarch's bones and every way he moves. Plain sums, no imports: the live stage, the maker
 * (`../make/doom.mjs`) and the tests all move him with this file. Units are skin pixels (16 to a block); he faces +z,
 * his right is -x; angles are degrees. A positive x turn swings a hanging thing backward.
 */
export type V3 = [number, number, number];
export type Quat = [number, number, number, number];
export interface Move { r?: V3; p?: V3; s?: number }
export type Pose = Record<string, Move>;
export interface Placed { q: Quat; t: V3; piv: V3; s: number }

export const BONES: Record<string, [string | null, V3]> = {
  root: [null, [0, 0, 0]], body: ["root", [0, 12, 0]], head: ["body", [0, 24, 0]], hood: ["head", [0, 24.5, -3]], mask: ["head", [0, 32, 4]],
  rightArm: ["body", [-5, 22, 0]], leftArm: ["body", [5, 22, 0]], rightLeg: ["root", [-2, 12, 0]], leftLeg: ["root", [2, 12, 0]],
  skirtFR: ["body", [-2, 13.2, 1.6]], skirtFL: ["body", [2, 13.2, 1.6]], skirtBR: ["body", [-2, 13.2, -1.6]], skirtBL: ["body", [2, 13.2, -1.6]],
};

const qmul = ([a, b, c, d]: Quat, [e, f, g, h]: Quat): Quat => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
const turn = (ax: 0 | 1 | 2, deg: number): Quat => { const r = (deg * Math.PI) / 360, q: Quat = [0, 0, 0, Math.cos(r)]; q[ax] = Math.sin(r); return q; };
export const quat = (r: V3 = [0, 0, 0]): Quat => qmul(qmul(turn(1, r[1]), turn(0, r[0])), turn(2, r[2]));
export const rot = ([x, y, z, w]: Quat, [a, b, c]: V3): V3 => { const i = 2 * (y * c - z * b), j = 2 * (z * a - x * c), k = 2 * (x * b - y * a); return [a + w * i + y * k - z * j, b + w * j + z * i - x * k, c + w * k + x * j - y * i]; };
export const place = (m: Placed, v: V3): V3 => { const r = rot(m.q, [(v[0] - m.piv[0]) * m.s, (v[1] - m.piv[1]) * m.s, (v[2] - m.piv[2]) * m.s]); return [r[0] + m.t[0], r[1] + m.t[1], r[2] + m.t[2]]; };
/** Back into a bone's own resting space. */
export const unplace = (m: Placed, v: V3): V3 => { const r = rot([-m.q[0], -m.q[1], -m.q[2], m.q[3]], [v[0] - m.t[0], v[1] - m.t[1], v[2] - m.t[2]]); return [r[0] / m.s + m.piv[0], r[1] / m.s + m.piv[1], r[2] / m.s + m.piv[2]]; };
export function solve(pose: Pose, bones = BONES): Record<string, Placed> {
  const out: Record<string, Placed> = {};
  const of = (n: string): Placed => {
    if (out[n]) return out[n]!;
    const [parent, piv] = bones[n]!, o = pose[n] ?? {}, q = quat(o.r), s = o.s ?? 1, p = o.p ?? [0, 0, 0];
    if (!parent) return (out[n] = { q, s, t: [piv[0] + p[0], piv[1] + p[1], piv[2] + p[2]], piv });
    const P = of(parent), g = rot(P.q, [(piv[0] - P.piv[0] + p[0]) * P.s, (piv[1] - P.piv[1] + p[1]) * P.s, (piv[2] - P.piv[2] + p[2]) * P.s]);
    return (out[n] = { q: qmul(P.q, q), s: P.s * s, t: [g[0] + P.t[0], g[1] + P.t[1], g[2] + P.t[2]], piv });
  };
  for (const n in bones) of(n);
  return out;
}

/* ---- sums for moving ---- */
const S = (x: number) => Math.sin(x * Math.PI * 2);
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ZERO: V3 = [0, 0, 0];
export function mixPose(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a; if (k >= 1) return b;
  const out: Pose = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const p = a[n] ?? {}, q = b[n] ?? {}, v = (x: V3 = ZERO, y: V3 = ZERO): V3 => [lerp(x[0], y[0], k), lerp(x[1], y[1], k), lerp(x[2], y[2], k)]; out[n] = { r: v(p.r, q.r), p: v(p.p, q.p) }; }
  return out;
}
/** The tunic's four panels ride on whichever leg pushes them. */
export function skirt(pose: Pose): Pose {
  const R = pose.rightLeg?.r?.[0] ?? 0, L = pose.leftLeg?.r?.[0] ?? 0, b = pose.body?.r?.[0] ?? 0, f = (x: number) => Math.min(0, x - b) * 0.96 - 1, k = (x: number) => Math.max(0, x - b) * 0.96 + 1;
  return { ...pose, skirtFR: { r: [f(R), 0, 0] }, skirtFL: { r: [f(L), 0, 0] }, skirtBR: { r: [k(R), 0, 0] }, skirtBL: { r: [k(L), 0, 0] } };
}

/* ---- moves ---- */
export const stand = (t: number): Pose => { const b = S(t / 4), c = S(t / 4 - 0.12); return { root: { p: [0, 0, 0] }, body: { r: [b * 0.5, S(t / 8) * 1.2, 0] }, head: { r: [-b * 0.9 + 1, S(t / 8 - 0.1) * 3, 0] }, rightArm: { r: [c * 1.5 + 2, 0, -5 - b * 1.2] }, leftArm: { r: [-c * 1.5 - 3, 0, 5 + b * 1.2] }, rightLeg: { r: [-3, 0, -2] }, leftLeg: { r: [3, 0, 2] } }; };
/** `phase` counts strides; `hard` goes 0 (walk) to 1 (sprint). */
export const stride = (phase: number, hard: number): Pose => {
  const a = S(phase), up = Math.abs(S(phase)), leg = lerp(31, 52, hard), arm = lerp(24, 50, hard), hip = lerp(4, 8, hard);
  return { root: { p: [0, lerp(0.35, 1.3, hard) * up - 0.2, 0], r: [0, 0, 0] }, body: { r: [lerp(2.5, 13, hard), a * hip, S(phase + 0.25) * lerp(1.4, 2, hard)] }, head: { r: [lerp(-1.5, -10, hard) + S(phase * 2 + 0.1) * 1.1, -a * hip * 0.85, 0] },
    rightArm: { r: [-S(phase - 0.03) * arm, 0, lerp(-4, -9, hard)] }, leftArm: { r: [S(phase - 0.03) * arm, 0, lerp(4, 9, hard)] }, rightLeg: { r: [a * leg, 0, 0] }, leftLeg: { r: [-a * leg, 0, 0] } };
};
export const leap = (vy: number): Pose => { const k = Math.max(-1, Math.min(1, vy / 110)); return { root: { p: [0, 0, 0] }, body: { r: [4 + k * 5, 0, 0] }, head: { r: [-k * 14, 0, 0] }, rightArm: { r: [-18 - k * 16, 0, -20 + k * 12] }, leftArm: { r: [10 + k * 12, 0, 20 - k * 12] }, rightLeg: { r: [-24 + k * 8, 0, -1] }, leftLeg: { r: [16 - k * 6, 0, 1] } }; };
/** Hangs in the air; `go` 0 (still) to 1 (flat out). */
export const fly = (t: number, go: number): Pose => ({ root: { p: [0, S(t / 3.2) * (1 - go) * 1.2, 0], r: [go * 62, 0, 0] }, body: { r: [-4 * (1 - go), 0, 0] }, head: { r: [8 * (1 - go) - go * 48, 0, 0] }, rightArm: { r: [lerp(-16 + S(t / 3.2) * 3, 14, go), 0, lerp(-34 - S(t / 3.2 + 0.1) * 4, -9, go)] }, leftArm: { r: [lerp(-16 + S(t / 3.2) * 3, 14, go), 0, lerp(34 + S(t / 3.2 + 0.1) * 4, 9, go)] }, rightLeg: { r: [lerp(13 + S(t / 3.2 + 0.3) * 2, 4 + S(t * 1.4) * 2, go), 0, -2] }, leftLeg: { r: [lerp(4 - S(t / 3.2 + 0.3) * 2, 4 - S(t * 1.4) * 2, go), 0, 2] } });

export type Power = "gauntlet" | "twin" | "sphere" | "nova";
/** What his arms and chest do for a power. `k` is how far into it he is (0 to 1), `let` how far into letting go, `tip` the aim up or down. */
export function cast(kind: Power, base: Pose, k: number, tip: number, t: number, go = 0): Pose {
  const shake = S(t * 11) * 0.7 * k, b = base.body?.r ?? ZERO, aim = -90 + tip - b[0];
  const p: Pose = { ...base };
  if (kind === "gauntlet") { p.body = { r: [b[0] - 2, 16, 0] }; p.head = { r: [tip * 0.6, -14, 0] }; p.rightArm = { r: [aim + shake, -16, -2], p: [0, 0, 1.2] }; p.leftArm = { r: [22, 0, 22] }; }
  if (kind === "twin") { p.body = { r: [b[0] + 5, 0, 0] }; p.head = { r: [tip * 0.6 - 4, 0, 0] }; p.rightArm = { r: [aim - 5 + shake, 13, 0], p: [0, 0, 1.2] }; p.leftArm = { r: [aim - 5 - shake, -13, 0], p: [0, 0, 1.2] }; }
  if (kind === "sphere") { const up = lerp(-128, -78 + tip, go); p.body = { r: [b[0] + lerp(-9, 14, go), 0, 0] }; p.head = { r: [lerp(-14, 2, go), 0, 0] }; p.rightArm = { r: [up + shake, 17, 0] }; p.leftArm = { r: [up - shake, -17, 0] }; }
  if (kind === "nova") { const o = lerp(62, 100, go); p.body = { r: [b[0] + lerp(10, -13, go), 0, 0] }; p.head = { r: [lerp(16, -20, go), 0, 0] }; p.rightArm = { r: [lerp(-55, -12, go), 0, -o + shake] }; p.leftArm = { r: [lerp(-55, -12, go), 0, o - shake] }; }
  return mixPose(base, p, ease(k));
}
/** The middle of a palm, in his resting space. */
export const PALM: Record<"rightArm" | "leftArm", V3> = { rightArm: [-6, 9.4, 0], leftArm: [6, 9.4, 0] };

/* ---- hands that go where they are sent (🎭 DOOMTEN: J gave the old mask 6, the old hood 4 and 3) ---- */
/** The turn back out of a quaternion, in the order `quat` uses. */
export const angles = ([x, y, z, w]: Quat): V3 => { const s = Math.max(-1, Math.min(1, 2 * (w * x - y * z))), D = 180 / Math.PI; return [Math.asin(s) * D, Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)) * D, Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)) * D]; };
/** An arm whose palm is on `to` (his resting space, carried by his chest). He has no elbow: what is too near is taken up in the shoulder. */
const reach = (side: 1 | -1, to: V3): Move => { const s: V3 = [side * 5, 22, 0], d: V3 = [to[0] - s[0], to[1] - s[1], to[2] - s[2]], l = Math.hypot(...d) || 1, u: V3 = [d[0] / l, d[1] / l, d[2] / l], back = Math.max(-4.5, Math.min(1.2, l - 12.6)); return { r: [(-Math.acos(Math.max(-1, Math.min(1, -u[1]))) * 180) / Math.PI, (Math.atan2(u[0], u[2]) * 180) / Math.PI, 0], p: [u[0] * back, u[1] * back, u[2] * back] }; };
const mixMove = (a: Move, b: Move, k: number): Move => mixPose({ a }, { a: b }, k).a!;
/** A point that goes through places at times, easing in and out of each. */
const path = (t: number, keys: [number, V3][]): V3 => { for (let i = 1; i < keys.length; i++) if (t <= keys[i]![0]) { const [a, p] = keys[i - 1]!, [b, q] = keys[i]!, k = span(t, a, b); return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k)]; } return keys[keys.length - 1]![1]; };
/** Goes past the end and comes back: a heavy thing settling. */
const settle = (t: number, a: number, b: number, over: number) => { const k = (t - a) / (b - a); return k <= 0 ? 0 : k >= 1 ? 1 : ease(Math.min(1, k * 1.5)) + over * Math.sin(Math.PI * Math.max(0, (k - 0.5) * 2)) * (1 - k) * 2; };

const GRIP = 0.3;
/** He bows into his hand, takes the steel by its edge, works it loose, draws it off and lowers it to his side, then looks up. From the grip on, the mask is in the hand and goes where the hand goes. */
const maskOff = (t: number): Pose => {
  const b = stand(0), at = (q: number): Pose => {
    const go = span(q, 0, 0.2), tug = Math.sin(Math.PI * Math.max(0, Math.min(1, (q - GRIP) / 0.1))), off = span(q, 0.4, 0.56), low = span(q, 0.52, 0.84), up = settle(q, 0.6, 0.95, 0.08);
    const hand = path(q, [[0.04, [-6.3, 11, 3]], [0.16, [-7, 20, 10]], [0.28, [-3.4, 27.6, 8.4]], [0.4, [-3.2, 27, 8.8]], [0.54, [-3.6, 25, 13.4]], [0.7, [-7.4, 18, 11]], [0.88, [-7.6, 12.6, 6.4]], [1, [-7.4, 12.4, 5.8]]]);
    return { ...b, body: { r: [2.2 * go * (1 - low) + 0.8 * off * (1 - low), -2.5 * go * (1 - low), 0] }, head: { r: [1 + 9 * go * (1 - up) - tug * 1.8 - 2.5 * up, (-2.5 * go + tug * 2) * (1 - up) + 1.5 * up, -1.2 * go * (1 - up)] }, rightArm: mixMove(b.rightArm!, reach(-1, hand), span(q, 0, 0.14)), leftArm: { r: [-3 + 2.5 * go * (1 - low), 0, 5 + 1.5 * go * (1 - low)] } };
  }, p = at(t); if (t <= GRIP) return p;
  const held = solve(at(GRIP)), now = solve(p), free = span(t, 0.36, 0.5), inv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
  // where the mask would be if the hand had it since the grip
  const A = held.rightArm!, B = now.rightArm!, H = now.head!, q = qmul(B.q, qmul(inv(A.q), held.mask!.q)), point = place(B, unplace(A, held.mask!.t)), local = unplace(H, point), r = angles(qmul(inv(H.q), q)), piv = BONES.mask![1];
  return { ...p, mask: { p: [(local[0] - piv[0]) * free, (local[1] - piv[1]) * free, (local[2] - piv[2]) * free], r: [r[0] * free, r[1] * free, r[2] * free] } };
};
/** Both hands take the hood by its edge at the temples and walk it back over his head; it drops the last of the way by its own weight, and he shakes it off and lifts his chin. */
const hoodPose = (angle: number): Move => ({ r: [-angle, 0, 0], p: [0, -angle / 98, (-0.6 * angle) / 98] });
const edge = (side: 1 | -1, angle: number, head: Move): V3 => { const M = solve({ head, hood: hoodPose(angle) }); return place(M.hood!, [side * 5.2, 31, 4.2]); };
export const hoodDown = (t: number): Pose => {
  const b = stand(0), to = span(t, 0, 0.24), pull = span(t, 0.28, 0.56), drop = settle(t, 0.5, 0.82, 0.16), angle = t < 0.5 ? 58 * pull : Math.max(58 * pull, 58 + 40 * drop), gone = span(t, 0.54, 0.84), lift = settle(t, 0.6, 0.98, 0.3), shake = Math.sin(Math.max(0, Math.min(1, (t - 0.66) / 0.24)) * Math.PI * 2) * (1 - span(t, 0.8, 0.95));
  const head: Move = { r: [1 + 13 * to * (1 - lift) - 4 * lift, shake * 7, 0] }, hand = (side: 1 | -1) => reach(side, edge(side, Math.min(angle, 58), head));
  return { ...b, body: { r: [3 * to * (1 - lift) - 2 * lift * (1 - span(t, 0.85, 1)), 0, 0] }, head, hood: hoodPose(angle), rightArm: mixMove(b.rightArm!, hand(-1), to * (1 - gone)), leftArm: mixMove(b.leftArm!, hand(1), to * (1 - gone)) };
};
/** He reaches back for it, throws it up and over in one go, and draws the edge down over his brow. */
export const hoodUp = (t: number): Pose => {
  const b = stand(0), to = span(t, 0, 0.26), over = span(t, 0.26, 0.54), tugs = span(t, 0.54, 0.68) * (1 - span(t, 0.7, 0.84)), angle = 98 * (1 - over) - 5 * tugs, gone = span(t, 0.7, 0.96), bow = span(t, 0.2, 0.6) * (1 - settle(t, 0.7, 0.99, 0.2));
  const head: Move = { r: [1 + 16 * bow + 3 * tugs, 0, 0] }, hand = (side: 1 | -1) => { const e = edge(side, Math.min(angle, 64), head); return reach(side, [e[0], e[1] - 0.6 * tugs, e[2] + 0.8 * tugs]); };
  return { ...b, body: { r: [-4 * to * (1 - over) + 4 * bow, 0, 0] }, head, hood: hoodPose(angle), rightArm: mixMove(b.rightArm!, hand(-1), to * (1 - gone)), leftArm: mixMove(b.leftArm!, hand(1), to * (1 - gone)) };
};
/** 🎭 DOOMBEAM (note 93): the mask forms on his face and the suit runs out over him; he lifts his chin and his hands open a
 *  little as the armour reaches them, then settles. Short and still: the light does the work. */
const suitOn = (t: number): Pose => { const b = stand(0), w = Math.sin(Math.PI * span(t, 0.05, 0.95)), lift = span(t, 0.1, 0.45) * (1 - span(t, 0.6, 1)); return { ...b, body: { r: [-1.5 * w, 0, 0] }, head: { r: [1 - 5 * lift, 0, 0] }, rightArm: { r: [2 - 4 * w, 0, -5 - 9 * w] }, leftArm: { r: [-3 - 4 * w, 0, 5 + 9 * w] } }; };
const sweep = (t: number): Pose => { const b = stand(0), a = span(t, 0, 0.22) * (1 - span(t, 0.68, 1)), w = span(t, 0.08, 0.3) * (1 - span(t, 0.66, 1)); return { ...b, body: { r: [-5 * a, -30 * w, 0] }, head: { r: [1 - 6 * a, 24 * w, 0] }, rightArm: { r: [2 + 26 * w - 20 * a, 0, -5 - 82 * a] }, leftArm: { r: [-3 - 20 * a, 0, 5 + 6 * a] }, leftLeg: { r: [3 + 9 * a, 0, 3] }, rightLeg: { r: [-3 - 8 * a, 0, -3] } }; };
const spin = (t: number): Pose => { const b = stand(0), k = ease(t); return { ...b, root: { p: [0, 0, 0], r: [0, 180 * k, 0] }, head: { r: [1, 26 * Math.sin(Math.PI * Math.min(1, t * 1.5)), 0] }, rightArm: { r: [2 - 18 * Math.sin(Math.PI * t), 0, -5 - 16 * Math.sin(Math.PI * t)] }, leftArm: { r: [-3 + 12 * Math.sin(Math.PI * t), 0, 5 + 14 * Math.sin(Math.PI * t)] }, rightLeg: { r: [-3 - 14 * Math.sin(Math.PI * t), 0, -2] }, leftLeg: { r: [3 + 14 * Math.sin(Math.PI * t), 0, 2] } }; };

export interface Clip { name: string; title: string; seconds: number; loop: boolean; trigger: string; note: string; speed?: number; /** how fast the air comes at him, in blocks a second */ air?: V3; pose: (t: number) => Pose }
const RAW: Clip[] = [
  { name: "idle", title: "Standing", seconds: 8, loop: true, trigger: "not moving", note: "He breathes, looks slowly from side to side, and the cape hangs heavy with a little draught in it.", air: [0.35, 0, -0.5], pose: (t) => stand(t * 8) },
  { name: "walk", title: "Walk", seconds: 1, loop: true, trigger: "walking", speed: 4.3, air: [0, 0, -4.3], note: "Long strides. The cape lifts off his heels and rolls with each step.", pose: (t) => stride(t, 0) },
  { name: "run", title: "Run", seconds: 2 / 3, loop: true, trigger: "sprinting", speed: 5.6, air: [0, 0, -6.4], note: "He leans in and the cape streams out and snaps behind him.", pose: (t) => stride(t, 1) },
  { name: "turn", title: "Turns round", seconds: 1.5, loop: false, trigger: "turning to face you", note: "He turns on his heel; the cape swings wide, wraps him and falls back.", pose: (t) => spin(Math.min(1, t / 0.5)) },
  { name: "cape_throw", title: "Throws his cape back", seconds: 2, loop: false, trigger: "drawing a power, or a taunt", note: "One arm sweeps it clear and it settles late.", pose: sweep },
  { name: "fly_still", title: "Hangs in the air", seconds: 3.2 * 2, loop: true, trigger: "flying still", air: [0.4, 1.6, -0.9], note: "Palms open, the cape rolling under him.", pose: (t) => { const p = fly(t * 6.4, 0); return { ...p, root: { ...p.root, p: [0, 9 + (p.root?.p?.[1] ?? 0), 0] } }; } },
  { name: "fly_fast", title: "Flies", seconds: 2, loop: true, trigger: "flying fast", speed: 11, air: [0, 0, -11], note: "Flat out, the cape a long rippling tail.", pose: (t) => { const p = fly(t * (2 / 1.4) * 0.5 * 1.4, 1); return { ...p, rightLeg: { r: [4 + S(t * 2) * 2, 0, -2] }, leftLeg: { r: [4 - S(t * 2) * 2, 0, 2] }, root: { r: [62, 0, 0], p: [0, 12, -6] } }; } },
  { name: "cast", title: "Fires from the gauntlet", seconds: 2, loop: false, trigger: "power 1", note: "The arm snaps up, holds against the push, and comes down.", air: [0, 0, -2], pose: (t) => cast("gauntlet", stand(0), span(t, 0.02, 0.14) * (1 - span(t, 0.78, 1)), 0, t * 2) },
  // 🎭 DOOMBEAM (J: A "smooth, too slow, a bit busy"; B and C, the hood on its own, dropped: "its either all or none")
  { name: "mask_off", title: "Takes the mask off", seconds: 1.5, loop: false, trigger: "mask key, suited", note: "He takes the mask by its edge, draws it off and lowers it; the whole suit runs back into it in his hand and it is gone.", pose: maskOff },
  { name: "suit_on", title: "Suits up", seconds: 0.9, loop: false, trigger: "mask key, bare", note: "The mask forms on his face and the attire and armour run out over him from it at once.", pose: suitOn },
];
/** `pose` takes 0 to 1. */
export const CLIPS: Clip[] = RAW.map((c) => ({ ...c, pose: (t) => skirt(c.pose(t)) }));
