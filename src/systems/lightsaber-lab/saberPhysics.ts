/**
 * LIGHTSABER LAB physics. Plain numbers only: no Three.js, no DOM, no audio, so node can test it.
 *
 *   - The blade is a rigid rod on a wrist: a torque spring pulls it to where the hand wants it, so a heavy hilt lags.
 *   - A cut is real geometry: the blade's own sweep gives a plane, and the solid it went through is split along it.
 *     The blade only moves through matter as fast as it can melt it. A blade too short to come out the back burns a
 *     gash instead of cutting.
 *   - Cut faces and burn marks carry heat that cools over time.
 *   - Blades bounce off each other (or lock, when they meet slowly); bolts reflect off the blade's surface.
 *   - A thrown saber flies, spins, then a magnetic pull in the hand brings it home.
 */
export type V3 = [number, number, number];
export type Quat = [number, number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3, or: V3 = [0, 1, 0]): V3 => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : or; };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function rotate(q: Quat, v: V3): V3 {
  const u: V3 = [q[0], q[1], q[2]], t = mul(cross(u, v), 2);
  return add(add(v, mul(t, q[3])), cross(u, t));
}
const conj = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
function spinQuat(q: Quat, w: V3, dt: number): Quat {
  const [x, y, z, s] = q, h = dt / 2;
  const r: Quat = [
    x + h * (w[0] * s + w[1] * z - w[2] * y), y + h * (w[1] * s + w[2] * x - w[0] * z),
    z + h * (w[2] * s + w[0] * y - w[1] * x), s - h * (w[0] * x + w[1] * y + w[2] * z),
  ];
  const l = Math.hypot(...r) || 1;
  return [r[0] / l, r[1] / l, r[2] / l, r[3] / l];
}
/** Turn a direction about an axis-angle vector. */
function turn(dir: V3, w: V3, dt: number): V3 {
  const a = len(w) * dt;
  if (a < 1e-9) return dir;
  const k = norm(w), c = Math.cos(a), s = Math.sin(a);
  return norm(add(add(mul(dir, c), mul(cross(k, dir), s)), mul(k, dot(k, dir) * (1 - c))));
}

/* ── what can be tuned ── */
export const TUNING = {
  bladeLength: { label: "Blade length", min: 0.5, max: 1.6, step: 0.05, def: 1.1, unit: " m" },
  hiltMass: { label: "Hilt weight", min: 0.3, max: 3, step: 0.1, def: 0.9, unit: " kg" },
  wristForce: { label: "Wrist strength", min: 0.3, max: 2.5, step: 0.05, def: 1, unit: "×" },
  meltPower: { label: "Melt power", min: 0.2, max: 4, step: 0.1, def: 1, unit: "×" },
  coolRate: { label: "Metal cooling", min: 0.1, max: 3, step: 0.1, def: 0.6, unit: "×" },
  clashBounce: { label: "Clash bounce", min: 0, max: 1, step: 0.05, def: 0.45, unit: "" },
  boltSpeed: { label: "Bolt speed", min: 4, max: 40, step: 1, def: 16, unit: " m/s" },
  fireEvery: { label: "Time between bolts", min: 0.3, max: 4, step: 0.1, def: 1.4, unit: " s" },
  deflectWindow: { label: "Perfect deflect window", min: 40, max: 600, step: 10, def: 220, unit: " ms" },
  throwSpeed: { label: "Throw speed", min: 3, max: 20, step: 0.5, def: 9, unit: " m/s" },
  magnetPull: { label: "Magnetic pull", min: 12, max: 80, step: 1, def: 28, unit: " m/s²" },
  gravity: { label: "Gravity", min: 0, max: 20, step: 0.1, def: 9.8, unit: " m/s²" },
  timeScale: { label: "Time speed", min: 0.05, max: 1.5, step: 0.05, def: 1, unit: "×" },
} as const;
export type TuneId = keyof typeof TUNING;
export type SaberParams = Record<TuneId, number>;
export const TUNE_IDS = Object.keys(TUNING) as TuneId[];

/** Every number inside its range; anything missing or not a number becomes the default. */
export function cleanParams(raw?: Partial<Record<string, unknown>> | null): SaberParams {
  const out = {} as SaberParams;
  for (const id of TUNE_IDS) {
    const t = TUNING[id], v = raw?.[id];
    out[id] = typeof v === "number" && Number.isFinite(v) ? clamp(v, t.min, t.max) : t.def;
  }
  return out;
}

export const CRYSTALS = {
  blue: { name: "Blue", hex: "#3b8bff" }, green: { name: "Green", hex: "#35ff5c" }, red: { name: "Red", hex: "#ff2a2a" },
  purple: { name: "Purple", hex: "#b14bff" }, yellow: { name: "Yellow", hex: "#ffd42e" }, orange: { name: "Orange", hex: "#ff8a1f" },
  cyan: { name: "Cyan", hex: "#2ff3ff" }, white: { name: "White", hex: "#e8f2ff" },
} as const;
export type CrystalId = keyof typeof CRYSTALS;
export type SaberKind = "single" | "double" | "crossguard";
export type Drill = "cut" | "duel" | "deflect";
export type MaterialId = "wood" | "stone" | "steel" | "alloy";
/** `melt`: how fast (m/s) a blade at 1× melt power moves through it. 0 stops the blade dead. */
export const MATERIALS: Record<MaterialId, { name: string; melt: number; density: number }> = {
  wood: { name: "Wood", melt: 12, density: 700 }, stone: { name: "Stone", melt: 4, density: 2500 },
  steel: { name: "Steel", melt: 1.8, density: 7800 }, alloy: { name: "Saber-proof alloy", melt: 0, density: 9000 },
};

/* ── solids ── */
export type Face = { pts: V3[]; /** 0 = cold original face; cut faces start at 1 and cool */ heat: number; cut: boolean };
export type Piece = {
  id: number; material: MaterialId; faces: Face[]; pos: V3; q: Quat; vel: V3; spin: V3;
  fixed: boolean; asleep: boolean; volume: number; radius: number;
};
export type Burn = { piece: number; at: V3; normal: V3; heat: number; size: number };

function prism(sides: number, r: number, h: number, turnBy: number): Face[] {
  const ring = (y: number) => Array.from({ length: sides }, (_, i): V3 => {
    const a = turnBy - (i / sides) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const lo = ring(-h / 2), hi = ring(h / 2);
  const side = lo.map((_, i) => { const j = (i + 1) % sides; return [lo[i]!, lo[j]!, hi[j]!, hi[i]!]; });
  return [...side, hi, [...lo].reverse()].map((pts) => ({ pts, heat: 0, cut: false }));
}
export function volumeOf(faces: Face[]): { volume: number; centre: V3 } {
  let v = 0, c: V3 = [0, 0, 0];
  for (const { pts } of faces) for (let i = 1; i + 1 < pts.length; i++) {
    const a = pts[0]!, b = pts[i]!, d = pts[i + 1]!, t = dot(a, cross(b, d)) / 6;
    v += t; c = add(c, mul(add(add(a, b), d), t / 4));
  }
  return { volume: v, centre: Math.abs(v) > 1e-12 ? mul(c, 1 / v) : [0, 0, 0] };
}
/** Splits a convex solid along the plane n·p = d. Either side can come back empty. */
export function splitConvex(faces: Face[], n: V3, d: number): [Face[], Face[]] {
  const out: [Face[], Face[]] = [[], []], rim: V3[] = [];
  const EPS = 1e-7;
  for (const f of faces) {
    const side: [V3[], V3[]] = [[], []];
    f.pts.forEach((p, i) => {
      const q = f.pts[(i + 1) % f.pts.length]!, a = dot(n, p) - d, b = dot(n, q) - d;
      if (a >= -EPS) side[0].push(p);
      if (a <= EPS) side[1].push(p);
      if (Math.abs(a) <= EPS) rim.push(p);
      if ((a > EPS && b < -EPS) || (a < -EPS && b > EPS)) {
        const x = add(p, mul(sub(q, p), a / (a - b)));
        side[0].push(x); side[1].push(x); rim.push(x);
      }
    });
    for (const k of [0, 1] as const) if (side[k].length > 2) out[k].push({ ...f, pts: side[k] });
  }
  const pts = rim.filter((p, i) => rim.findIndex((o) => len(sub(o, p)) < 1e-6) === i);
  if (pts.length < 3) return out;
  const mid = mul(pts.reduce<V3>((s, p) => add(s, p), [0, 0, 0]), 1 / pts.length);
  const u = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), w = cross(n, u);
  const angle = (p: V3) => Math.atan2(dot(sub(p, mid), w), dot(sub(p, mid), u));
  pts.sort((a, b) => angle(a) - angle(b));
  /* anticlockwise about n faces along n: that is the outside of the lower half */
  out[1].push({ pts, heat: 1, cut: true });
  out[0].push({ pts: [...pts].reverse(), heat: 1, cut: true });
  return out;
}
/** Where a segment is inside a convex solid (both in the same space), as t0..t1 along it, with the face it came in by. */
export function segmentInside(faces: Face[], a: V3, b: V3): { t0: number; t1: number; normal: V3; exit: V3 } | null {
  let t0 = 0, t1 = 1, normal: V3 = [0, 1, 0], exit: V3 = [0, 1, 0];
  const d = sub(b, a);
  for (const f of faces) {
    const n = norm(cross(sub(f.pts[1]!, f.pts[0]!), sub(f.pts[2]!, f.pts[0]!)));
    const off = dot(n, sub(a, f.pts[0]!)), slope = dot(n, d);
    if (Math.abs(slope) < 1e-9) { if (off > 0) return null; continue; }
    const t = -off / slope;
    if (slope < 0) { if (t > t0) { t0 = t; normal = n; } } else if (t < t1) { t1 = t; exit = n; }
    if (t0 >= t1) return null;
  }
  return { t0, t1, normal, exit };
}
/** Closest points of two segments. */
export function closest(p1: V3, q1: V3, p2: V3, q2: V3): { s: number; t: number; gap: number; at: V3 } {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1) || 1e-9, e = dot(d2, d2) || 1e-9, f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0;
  let t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  const x = add(p1, mul(d1, s)), y = add(p2, mul(d2, t));
  return { s, t, gap: len(sub(x, y)), at: mul(add(x, y), 0.5) };
}

/* ── the world ── */
export type Blade = { hilt: V3; dir: V3; spin: V3; lit: boolean; ignition: number };
export type SwingId = "left" | "right" | "up" | "down" | "upLeft" | "upRight" | "downLeft" | "downRight" | "stab" | "spin";
export const SWINGS: Record<SwingId, { name: string; way: [number, number] }> = {
  upLeft: { name: "Up left", way: [-0.7, 0.7] }, up: { name: "Up", way: [0, 1] }, upRight: { name: "Up right", way: [0.7, 0.7] },
  left: { name: "Left", way: [-1, 0] }, stab: { name: "Stab", way: [0, 0] }, right: { name: "Right", way: [1, 0] },
  downLeft: { name: "Down left", way: [-0.7, -0.7] }, down: { name: "Down", way: [0, -1] }, downRight: { name: "Down right", way: [0.7, -0.7] },
  spin: { name: "Spin", way: [1, 0] },
};
type Swing = { id: SwingId; t: number; phase: "wind" | "strike" | "recover"; turned: number };
export type Bolt = { id: number; pos: V3; vel: V3; age: number; returned: boolean };
export type SaberEvent = { type: "ignite" | "retract" | "swing" | "burn" | "slice" | "clash" | "deflect" | "perfect" | "hurt" | "remoteHit" | "throw" | "catch" | "shot"; at: V3; power: number };
type Contact = { dir0: V3; hilt0: V3; side0: number; pierced: boolean; tipIn: boolean; way: V3; marked: number };
export type SaberWorld = {
  params: SaberParams; kind: SaberKind; drill: Drill; material: MaterialId | "mixed";
  t: number; left: number; saber: Blade; rival: Blade & { nextSwing: number; target: V3; parry: boolean | null }; aim: V3; guard: boolean; guardAt: number;
  swing: Swing | null; flight: { vel: V3; axis: V3; t: number; home: boolean } | null;
  pieces: Piece[]; burns: Burn[]; bolts: Bolt[]; remote: { pos: V3; stunned: number; nextShot: number };
  contacts: Map<string, Contact>; events: SaberEvent[]; ids: number; lockTime: number; clashRest: number; seed: number;
  score: { cuts: number; clashes: number; deflects: number; perfect: number; hurt: number; remoteHits: number; catches: number };
};

export const HAND: V3 = [0, 1.25, 0];
export const HILT_LENGTH = 0.14;
export const BLADE_RADIUS = 0.018;
export const PLINTH_TOP = 0.7;
export const RIVAL_HAND: V3 = [0, 1.25, -1.75];
const REST: V3 = norm([0.25, 0.8, -0.55]);
const STEP = 1 / 240;
const FAR = 7;

function rnd(w: SaberWorld) { w.seed = (w.seed * 1664525 + 1013904223) >>> 0; return w.seed / 4294967296; }
const emit = (w: SaberWorld, type: SaberEvent["type"], at: V3, power = 1) => { if (w.events.length < 200) w.events.push({ type, at, power }); };

function makePiece(w: SaberWorld, material: MaterialId, faces: Face[], pos: V3, q: Quat = [0, 0, 0, 1]): Piece {
  const { volume, centre } = volumeOf(faces);
  const local = faces.map((f) => ({ ...f, pts: f.pts.map((p) => sub(p, centre)) }));
  return {
    id: ++w.ids, material, faces: local, pos: add(pos, rotate(q, centre)), q, vel: [0, 0, 0], spin: [0, 0, 0], fixed: false, asleep: false,
    volume, radius: Math.max(...local.flatMap((f) => f.pts.map(len))),
  };
}
export function resetTargets(w: SaberWorld) {
  w.pieces = []; w.burns = []; w.bolts = []; w.contacts.clear(); w.lockTime = 0;
  if (w.drill !== "cut") return;
  const mixed: MaterialId[] = ["wood", "steel", "stone"];
  [-0.75, 0, 0.75].forEach((a, i) => {
    const material = w.material === "mixed" ? mixed[i]! : w.material;
    const faces = material === "wood" ? prism(10, 0.12, 1.1, 0) : prism(4, 0.155, 1.1, Math.PI / 4);
    const p = makePiece(w, material, faces, [Math.sin(a) * 0.76, PLINTH_TOP + 0.55, -Math.cos(a) * 0.76]);
    p.fixed = true;
    w.pieces.push(p);
  });
}
export function createWorld(opts: { drill?: Drill; kind?: SaberKind; material?: MaterialId | "mixed"; params?: Partial<SaberParams>; seed?: number } = {}): SaberWorld {
  const w: SaberWorld = {
    params: cleanParams(opts.params), kind: opts.kind ?? "single", drill: opts.drill ?? "cut", material: opts.material ?? "mixed",
    t: 0, left: 0, saber: { hilt: HAND, dir: REST, spin: [0, 0, 0], lit: false, ignition: 0 },
    rival: { hilt: RIVAL_HAND, dir: norm([0.2, 0.7, 0.7]), spin: [0, 0, 0], lit: true, ignition: 1, nextSwing: 1.2, target: norm([0.2, 0.7, 0.7]), parry: null },
    aim: REST, guard: false, guardAt: -9, swing: null, flight: null, pieces: [], burns: [], bolts: [],
    remote: { pos: [0, 1.8, -FAR], stunned: 0, nextShot: 1 }, contacts: new Map(), events: [], ids: 0, lockTime: 0, clashRest: 0, seed: opts.seed ?? 7,
    score: { cuts: 0, clashes: 0, deflects: 0, perfect: 0, hurt: 0, remoteHits: 0, catches: 0 },
  };
  resetTargets(w);
  return w;
}
export function setDrill(w: SaberWorld, drill: Drill) { w.drill = drill; resetTargets(w); w.remote = { pos: [0, 1.8, -FAR], stunned: 0, nextShot: 1 }; }

export function setLit(w: SaberWorld, on: boolean) {
  if (w.saber.lit === on) return;
  w.saber.lit = on;
  if (!on) { w.swing = null; w.contacts.clear(); }
  emit(w, on ? "ignite" : "retract", w.saber.hilt);
}
export function setGuard(w: SaberWorld, on: boolean) { if (on && !w.guard) w.guardAt = w.t; w.guard = on; }
/** Starts a swing. False when the saber is off, in the air, or mid-strike. */
export function startSwing(w: SaberWorld, id: SwingId): boolean {
  if (!w.saber.lit || w.flight || (w.swing && w.swing.phase !== "recover")) return false;
  w.swing = { id, t: 0, phase: "wind", turned: 0 };
  return true;
}
/** Throws along the aim, or calls a flying saber home early. */
export function throwSaber(w: SaberWorld, toward?: V3): boolean {
  if (w.flight) { w.flight.home = true; return true; }
  if (!w.saber.lit) return false;
  const go = norm(toward ?? [w.aim[0] * 0.6, (w.aim[1] - REST[1]) * 0.4, -1], [0, 0, -1]);
  const axis = norm(cross(go, [1, 0, 0]), [0, 1, 0]);
  w.swing = null; w.contacts.clear();
  w.flight = { vel: mul(go, w.params.throwSpeed), axis: mul(axis, axis[1] < 0 ? -1 : 1), t: 0, home: false };
  w.saber.dir = go;
  emit(w, "throw", w.saber.hilt);
  return true;
}

/** The lit lengths of a saber: one, or two back to back. */
export function bladesOf(w: SaberWorld, b: Blade = w.saber): [V3, V3][] {
  const L = w.params.bladeLength * b.ignition;
  if (L < 0.02) return [];
  const one = (d: V3): [V3, V3] => [add(b.hilt, mul(d, HILT_LENGTH)), add(b.hilt, mul(d, HILT_LENGTH + L))];
  return b === w.saber && w.kind === "double" ? [one(b.dir), one(mul(b.dir, -1))] : [one(b.dir)];
}
export const tipSpeed = (w: SaberWorld) => len(cross(w.saber.spin, w.saber.dir)) * (HILT_LENGTH + w.params.bladeLength * w.saber.ignition) + (w.flight ? len(w.flight.vel) : 0);
const inertia = (w: SaberWorld) => 0.35 + w.params.hiltMass * 0.55 + w.params.bladeLength * 0.15;

/** The wrist: a torque spring to `target`, softened by the hilt's weight. */
function drive(w: SaberWorld, b: Blade, target: V3, gain: number, dt: number) {
  const k = (420 * gain * w.params.wristForce) / inertia(w), c = 2 * Math.sqrt(k) * 0.75;
  let axis = cross(b.dir, target);
  const s = len(axis), angle = Math.atan2(s, dot(b.dir, target));
  axis = s > 1e-6 ? mul(axis, 1 / s) : Math.abs(angle) > 1 ? norm(cross(b.dir, [0, 0, 1]), [1, 0, 0]) : [0, 0, 0];
  b.spin = add(b.spin, mul(sub(mul(axis, k * Math.min(angle, 1.1)), mul(b.spin, c)), dt));
  const sp = len(b.spin);
  if (sp > 45) b.spin = mul(b.spin, 45 / sp);
}

function swingTarget(w: SaberWorld, dt: number): { to: V3; gain: number } {
  const s = w.swing!, { way } = SWINGS[s.id], b = w.saber;
  s.t += dt;
  const at = (k: number, f = 1): V3 => norm([way[0] * k, way[1] * k, -f]);
  if (s.id === "spin") {
    /* one full flat turn, always a quarter turn ahead of the blade */
    if (s.phase === "wind") { if (s.t > 0.14) { s.phase = "strike"; s.t = 0; emit(w, "swing", b.hilt, 1.4); } return { to: norm([-0.8, 0, -0.6]), gain: 1.2 }; }
    s.turned += -b.spin[1] * dt;
    if (s.turned > Math.PI * 2 || s.t > 1.6) { w.swing = null; return { to: w.aim, gain: 0.5 }; }
    return { to: norm(turn([b.dir[0], b.dir[1] * 0.4, b.dir[2]], [0, -1.05, 0], 1)), gain: 1.6 };
  }
  if (s.phase === "wind") {
    const ready = s.id === "stab" ? norm([0.1, 0.5, -0.5]) : at(-1.5, 0.75);
    if ((s.t > 0.15 && dot(b.dir, ready) > 0.96) || s.t > 0.45) { s.phase = "strike"; s.t = 0; emit(w, "swing", b.hilt); }
    /* up and over first, so the wind-up does not cut what the strike is meant for */
    return { to: s.t < 0.13 && s.id !== "stab" ? norm(add(ready, [0, 1.6, 0.3])) : ready, gain: 1.1 };
  }
  if (s.phase === "strike") {
    const end = at(1.7, 0.7), far = b.dir[0] * way[0] + b.dir[1] * way[1];
    if (dot(b.dir, s.id === "stab" ? [0, 0, -1] : end) > 0.97 || s.t > 1.1) { s.phase = "recover"; s.t = 0; }
    return { to: s.id === "stab" ? [0, 0, -1] : far < 0.1 ? at(0.55) : end, gain: 1.7 };
  }
  if (s.t > 0.3) w.swing = null;
  return { to: norm(add(w.aim, [0, 0.55, 0.25])), gain: 0.65 };
}

function guardTarget(w: SaberWorld): V3 {
  let best: V3 | null = null, soon = 9;
  for (const b of w.bolts) {
    if (b.returned || b.vel[2] <= 0) continue;
    const t = (HAND[2] - 0.35 - b.pos[2]) / b.vel[2];
    if (t > -0.02 && t < soon) { soon = t; best = add(b.pos, mul(b.vel, Math.max(0, t))); }
  }
  if (best) return norm(sub(best, HAND));
  if (w.drill === "duel") { const [a, b] = bladesOf(w, w.rival)[0] ?? [HAND, add(HAND, REST)]; return norm(add(sub(mul(add(a, b), 0.5), HAND), [0.25, 0.35, 0])); }
  return norm([0.35, 0.75, -0.5]);
}

function burn(w: SaberWorld, p: Piece, at: V3, normal: V3, heat: number, size: number) {
  w.burns.push({ piece: p.id, at, normal, heat, size });
  if (w.burns.length > 420) w.burns.splice(0, w.burns.length - 420);
}

function slice(w: SaberWorld, p: Piece, n: V3, through: V3, way: V3): boolean {
  const inv = conj(p.q), ln = rotate(inv, n), lp = rotate(inv, sub(through, p.pos));
  const halves = splitConvex(p.faces, ln, dot(ln, lp));
  const vols = halves.map((h) => (h.length > 3 ? volumeOf(h).volume : 0));
  if (Math.min(...vols) < Math.max(2e-5, p.volume * 0.015)) return false;
  const made = halves.map((h) => makePiece(w, p.material, h, p.pos, p.q));
  /* the half still standing on the plinth stays; if both touch it, the bigger one does */
  if (p.fixed) {
    const touching = made.filter((m) => lowest(m)[1] < PLINTH_TOP + 0.01).sort((a, b) => b.volume - a.volume);
    if (touching[0]) touching[0].fixed = true;
  }
  made.forEach((m, i) => {
    if (m.fixed) return;
    const out = i === 0 ? 1 : -1;
    m.vel = add(add(p.vel, mul(n, out * 0.45)), add(mul(way, 0.7), [0, 0.35, 0]));
    m.spin = add(p.spin, mul(cross(n, way), out * 1.6));
  });
  /* marks move with whichever half they are on */
  const kept: Burn[] = [];
  for (const b of w.burns) {
    if (b.piece !== p.id) { kept.push(b); continue; }
    const m = made[dot(ln, b.at) >= dot(ln, lp) ? 0 : 1]!;
    kept.push({ ...b, piece: m.id, at: rotate(conj(m.q), sub(add(p.pos, rotate(p.q, b.at)), m.pos)) });
  }
  w.burns = kept;
  w.pieces.splice(w.pieces.indexOf(p), 1, ...made);
  while (w.pieces.length > 36) {
    const loose = w.pieces.filter((x) => !x.fixed).sort((a, b) => a.volume - b.volume)[0];
    if (!loose) break;
    w.pieces.splice(w.pieces.indexOf(loose), 1);
    w.burns = w.burns.filter((b) => b.piece !== loose.id);
  }
  w.score.cuts++;
  emit(w, "slice", through, 1);
  return true;
}
function lowest(p: Piece): V3 {
  let best: V3 = [0, Infinity, 0];
  for (const f of p.faces) for (const v of f.pts) { const x = add(p.pos, rotate(p.q, v)); if (x[1] < best[1]) best = x; }
  return best;
}

/** Something solid stopped the strike. */
function endStrike(w: SaberWorld) {
  if (w.swing?.id === "spin") w.swing = null;
  else if (w.swing && w.swing.phase !== "recover") { w.swing.phase = "recover"; w.swing.t = 0; }
}

/** Blade against every solid. True when something saber-proof stopped it. */
function cutStep(w: SaberWorld, dt: number): boolean {
  let stopped = false;
  const b = w.saber;
  bladesOf(w).forEach(([a, tip], which) => {
    const dir = norm(sub(tip, a)), mid = mul(add(a, tip), 0.5), half = len(sub(tip, a)) / 2;
    for (const p of [...w.pieces]) {
      const key = `${which}:${p.id}`, was = w.contacts.get(key);
      const inv = conj(p.q);
      const hit = len(sub(mid, p.pos)) > half + p.radius ? null : segmentInside(p.faces, rotate(inv, sub(a, p.pos)), rotate(inv, sub(tip, p.pos)));
      const pointVel = (t: number) => add(cross(b.spin, sub(add(a, mul(sub(tip, a), t)), b.hilt)), w.flight ? w.flight.vel : [0, 0, 0]);
      if (hit) {
        const t = (hit.t0 + hit.t1) / 2, v = pointVel(t), speed = len(v), melt = MATERIALS[p.material].melt * w.params.meltPower;
        const at = add(a, mul(sub(tip, a), hit.t0));
        const local = (k: number): V3 => rotate(inv, sub(add(a, mul(sub(tip, a), k)), p.pos));
        if (melt === 0) {
          burn(w, p, local(hit.t0), hit.normal, 0.7, 0.014);
          if (w.clashRest <= 0 && speed > 0.8) { emit(w, "clash", at, clamp(speed / 6, 0.3, 1.5)); w.score.clashes++; w.clashRest = 0.2; }
          stopped = true;
          continue;
        }
        const c = was ?? { dir0: dir, hilt0: b.hilt, side0: 0, pierced: false, tipIn: false, way: speed > 1e-4 ? mul(v, 1 / speed) : [0, 0, 0], marked: -1 };
        if (!was) { c.side0 = Math.sign(dot(c.way, sub(p.pos, at))); w.contacts.set(key, c); }
        if (hit.t1 >= 0.999) c.tipIn = true; else c.pierced = true;
        /* no faster than it melts */
        if (!w.flight && speed > melt) b.spin = mul(b.spin, Math.max(melt / speed, 1 - dt * 90));
        if (w.t - c.marked > 0.012) {
          c.marked = w.t;
          burn(w, p, local(hit.t0), hit.normal, 1, 0.013);
          if (hit.t1 < 0.999) burn(w, p, local(hit.t1), hit.exit, 1, 0.013);
          emit(w, "burn", at, clamp(speed / 5, 0.15, 1));
        }
      } else if (was) {
        w.contacts.delete(key);
        /* came out the far side, and the tip was never buried: a clean cut along the plane the blade swept */
        const v = pointVel(0.5), way = norm(v, was.way), through = add(a, mul(dir, clamp(dot(sub(p.pos, a), dir), 0, half * 2)));
        const past = Math.sign(dot(way, sub(p.pos, through)));
        let n = cross(was.dir0, dir);
        if (len(n) < 0.02) n = cross(dir, way);
        if (!was.tipIn && was.pierced && len(n) > 1e-4 && was.side0 >= 0 && past <= 0 && dot(way, was.way) > -0.2) slice(w, p, norm(n), through, way);
      }
    }
  });
  return stopped;
}

function clashStep(w: SaberWorld, before: V3, rivalBefore: V3) {
  const mine = bladesOf(w), theirs = bladesOf(w, w.rival)[0];
  if (w.drill !== "duel" || w.flight || !theirs) { w.lockTime = 0; return; }
  let touching = false;
  for (const [a, tip] of mine) {
    const c = closest(a, tip, theirs[0], theirs[1]);
    if (c.gap > BLADE_RADIUS * 2.6) continue;
    touching = true;
    const v = sub(cross(w.saber.spin, sub(c.at, w.saber.hilt)), cross(w.rival.spin, sub(c.at, w.rival.hilt))), speed = len(v);
    w.saber.dir = before; w.rival.dir = rivalBefore;
    const e = w.params.clashBounce;
    if (speed > 2.2 && w.swing !== null) {
      const mineSpin = w.saber.spin;
      w.saber.spin = add(mul(w.saber.spin, -e), mul(w.rival.spin, 0.25));
      w.rival.spin = add(mul(w.rival.spin, -e), mul(mineSpin, 0.25));
      w.rival.target = norm([w.rival.dir[0] * 1.2, 0.7, 0.6]);
      w.rival.nextSwing = Math.max(w.rival.nextSwing, w.t + 0.5);
      endStrike(w);
      if (w.clashRest <= 0) { w.score.clashes++; emit(w, "clash", c.at, clamp(speed / 7, 0.4, 2)); w.clashRest = 0.1; }
    } else {
      w.saber.spin = mul(w.saber.spin, 0.4); w.rival.spin = mul(w.rival.spin, 0.4);
      if (w.clashRest <= 0) { emit(w, "burn", c.at, 0.6); w.clashRest = 0.04; }
    }
  }
  w.lockTime = touching ? w.lockTime + STEP : Math.max(0, w.lockTime - STEP * 3);
  /* a lock held for a second breaks: both are shoved apart */
  if (w.lockTime > 1) {
    w.lockTime = 0; w.saber.spin = [6, 0, 0]; w.rival.spin = [6, 0, 0]; w.rival.nextSwing = w.t + 0.9;
    w.rival.target = norm([0.2, 0.9, 0.2]);
    emit(w, "clash", mul(add(HAND, RIVAL_HAND), 0.5), 1.6); w.score.clashes++;
  }
}

function boltStep(w: SaberWorld, dt: number) {
  const r = w.remote;
  if (w.drill === "deflect") {
    r.pos = [Math.sin(w.t * 0.7) * 1.8, 1.8 + Math.sin(w.t * 1.3) * 0.35, -FAR];
    if (r.stunned > 0) r.stunned -= dt;
    else if (w.t > r.nextShot) {
      r.nextShot = w.t + w.params.fireEvery;
      const chest: V3 = [(rnd(w) - 0.5) * 0.7, 1.45 + (rnd(w) - 0.5) * 0.7, 0.15];
      w.bolts.push({ id: ++w.ids, pos: r.pos, vel: mul(norm(sub(chest, r.pos)), w.params.boltSpeed), age: 0, returned: false });
      emit(w, "shot", r.pos);
    }
  }
  for (const b of [...w.bolts]) {
    const from = b.pos, to = add(from, mul(b.vel, dt));
    b.age += dt; b.pos = to;
    const drop = () => { const i = w.bolts.indexOf(b); if (i >= 0) w.bolts.splice(i, 1); };
    if (!b.returned) for (const [a, tip] of bladesOf(w)) {
      const c = closest(from, to, a, tip);
      if (c.gap > BLADE_RADIUS + 0.045) continue;
      const dir = norm(sub(tip, a)), bladeVel = add(cross(w.saber.spin, sub(c.at, w.saber.hilt)), w.flight ? w.flight.vel : [0, 0, 0]);
      const perfect = w.guard && (w.t - w.guardAt) * 1000 <= w.params.deflectWindow;
      const speed = w.params.boltSpeed;
      if (perfect) b.vel = mul(norm(sub(r.pos, c.at)), speed * 1.25);
      else {
        /* mirror off the rod: the part of the bolt's motion across the blade turns round, plus the blade's own push */
        const acrossV = sub(b.vel, mul(dir, dot(b.vel, dir)));
        b.vel = mul(norm(add(sub(b.vel, mul(acrossV, 2)), mul(bladeVel, 0.8))), speed);
      }
      b.returned = true; b.age = 0; b.pos = c.at;
      w.score.deflects++; if (perfect) w.score.perfect++;
      emit(w, perfect ? "perfect" : "deflect", c.at);
      break;
    }
    if (b.returned && w.drill === "deflect" && closest(from, b.pos, r.pos, r.pos).gap < 0.3) { r.stunned = 1.2; w.score.remoteHits++; emit(w, "remoteHit", r.pos, 1.5); drop(); continue; }
    if (!b.returned && b.pos[2] > 0.3) { w.score.hurt++; emit(w, "hurt", b.pos); drop(); continue; }
    if (b.age > 3 || b.pos[1] < 0) drop();
  }
  if (w.bolts.length > 24) w.bolts.splice(0, w.bolts.length - 24);
}

function pieceStep(w: SaberWorld, dt: number) {
  const cool = Math.exp(-w.params.coolRate * dt);
  for (const p of w.pieces) {
    for (const f of p.faces) if (f.heat > 0) f.heat = f.heat < 0.004 ? 0 : f.heat * cool;
    if (p.fixed || p.asleep) continue;
    p.vel = add(p.vel, [0, -w.params.gravity * dt, 0]);
    p.pos = add(p.pos, mul(p.vel, dt));
    p.q = spinQuat(p.q, p.spin, dt);
    const low = lowest(p);
    if (low[1] >= 0) continue;
    p.pos = add(p.pos, [0, -low[1], 0]);
    const arm = sub(low, p.pos), v = add(p.vel, cross(p.spin, arm));
    if (v[1] < 0) {
      /* per unit mass, the solid treated as a ball of its own size */
      const I = Math.max(1e-4, 0.3 * p.radius * p.radius), up: V3 = [0, 1, 0], rn = cross(arm, up);
      const j = (-v[1] * (v[1] < -0.6 ? 1.25 : 1)) / (1 + dot(rn, rn) / I);
      const slide: V3 = [v[0], 0, v[2]], grip = Math.min(j * 0.55, len(slide) * 0.5), J = add(mul(up, j), mul(norm(slide, [0, 0, 0]), -grip));
      p.vel = add(p.vel, J); p.spin = add(p.spin, mul(cross(arm, J), 1 / I));
    }
    p.vel = mul(p.vel, 1 - dt * 1.5); p.spin = mul(p.spin, 1 - dt * 5);
    if (len(p.vel) < 0.09 && len(p.spin) < 0.35) { p.asleep = true; p.vel = [0, 0, 0]; p.spin = [0, 0, 0]; }
  }
  for (const b of w.burns) b.heat *= cool;
}

function flightStep(w: SaberWorld, dt: number) {
  const f = w.flight!, b = w.saber;
  f.t += dt;
  const home = sub(HAND, b.hilt), d = len(home);
  if (!f.home && (f.t > 0.75 || d > 6)) f.home = true;
  if (f.home) {
    /* pull rises as it nears the hand, and drift across the pull is damped so it comes in straight */
    const dir = norm(home), along = dot(f.vel, dir), across = sub(f.vel, mul(dir, along));
    f.vel = add(f.vel, add(mul(dir, w.params.magnetPull * (0.7 + 0.6 / (d + 0.4)) * dt), mul(across, -Math.min(1, 6 * dt))));
    const top = Math.max(6, w.params.throwSpeed * 1.4);
    if (len(f.vel) > top) f.vel = mul(f.vel, top / len(f.vel));
  }
  b.spin = mul(f.axis, 17);
  b.dir = turn(b.dir, b.spin, dt);
  b.hilt = add(b.hilt, mul(f.vel, dt));
  if (b.hilt[1] < 0.25) { b.hilt = [b.hilt[0], 0.25, b.hilt[2]]; f.vel = [f.vel[0], Math.abs(f.vel[1]) * 0.4, f.vel[2]]; }
  if (f.home && (d < 0.3 || f.t > 6)) {
    w.flight = null; b.hilt = HAND; b.spin = mul(b.spin, 0.2); w.contacts.clear();
    w.score.catches++; emit(w, "catch", HAND);
  }
}

function tick(w: SaberWorld) {
  const dt = STEP, b = w.saber, r = w.rival;
  w.t += dt; w.clashRest -= dt;
  b.ignition = clamp(b.ignition + (b.lit ? dt / 0.26 : -dt / 0.38), 0, 1);
  const before = b.dir, rivalBefore = r.dir;
  if (w.flight) flightStep(w, dt);
  else {
    const go = w.swing ? swingTarget(w, dt) : { to: w.guard ? guardTarget(w) : w.aim, gain: w.guard ? 1.8 : 0.55 };
    drive(w, b, go.to, go.gain, dt);
    b.dir = turn(b.dir, b.spin, dt);
  }
  if (w.drill === "duel") {
    if (w.t > r.nextSwing) {
      const side = rnd(w) * 2 - 1, striking = r.target[2] < 0.75;
      r.target = striking ? norm([side * 0.5, 0.15 - rnd(w) * 0.25, 1]) : norm([side, 0.9, 0.35]);
      r.nextSwing = w.t + (striking ? 0.55 : 0.7 + rnd(w) * 0.5);
    }
    /* it reads the wind-up and puts its blade across where the strike is going, three times in four */
    const coming = w.swing && w.swing.phase !== "recover" ? SWINGS[w.swing.id].way : null;
    if (coming && r.parry === null) r.parry = rnd(w) < 0.75;
    if (!coming) r.parry = null;
    const block = coming && r.parry ? norm(sub(add(HAND, mul(norm([coming[0] * 0.25, coming[1] * 0.25, -1]), 0.95)), RIVAL_HAND)) : null;
    drive(w, r, block ?? r.target, block ? 1.3 : 0.7, dt);
    r.dir = turn(r.dir, r.spin, dt);
  }
  if (cutStep(w, dt)) {
    if (w.flight) w.flight.home = true;
    else { b.dir = before; b.spin = mul(b.spin, -w.params.clashBounce); endStrike(w); }
  }
  clashStep(w, before, rivalBefore);
  boltStep(w, dt);
  pieceStep(w, dt);
}

/** Moves the world on by `seconds` of real time (scaled by Time speed), in fixed small steps. */
export function stepWorld(w: SaberWorld, seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  w.left += Math.min(seconds, 0.1) * w.params.timeScale;
  while (w.left >= STEP) { w.left -= STEP; tick(w); }
}

/** The colour of hot metal, 0 (charcoal) to 1 (white hot), as 0..1 red, green, blue. */
export function heatColour(h: number): V3 {
  const k = clamp(h, 0, 1);
  return [clamp(0.04 + k * 2.6, 0, 1), clamp((k - 0.18) * 1.5, 0.03, 1), clamp((k - 0.62) * 2.1, 0.03, 0.9)];
}
