/**
 * 🫨 FEELPACK (J, 16 Dec 2026: "i want to finish the lanterns mod … lantern capabilities"): how a hard-light construct
 * comes and goes, the mod's way (ConstructHammers.java: "assembles in the air from construct pixels … breaks into
 * construct pixels"). Every construct is a shell of small cubes (its pieces), see-through. Forming, J's way (mod-design
 * 8, 48): a few random points on it light, circles of pieces spread from each and join, never bottom up and never
 * streamed from the ring; each piece drifts the last bit into place. Holding, it hums. Shattering, it comes apart pixel
 * by pixel (mod-design 50) outward from where it was struck, each piece thrown, falling and going out. The ring's own
 * light (💍 RINGTEN2's `ringLight`) rises as it forms, swells a little as it breaks (no white flash: mod-design 35, 44)
 * and lights every piece by its distance from the ring.
 *
 * Pure maths, no three.js and no page: tests/feelpack.mjs runs it in Node. Units: blocks and seconds; +Y up; the
 * construct faces −Z (away from you); the ring is at RING.
 */
import { ringLight } from "../models/held/fit.ts";

export type V3 = [number, number, number];
/** The model's boxes: [x0, z0, x1, z1, top, bottom] in model px (`px` to a block). */
export type Box6 = readonly [number, number, number, number, number, number];
/** A shape besides boxes: a cage dome (bars over a half sphere) or a disc (a round shield, facing −Z). */
export type FormShape = { kind: "boxes" } | { kind: "dome"; r: number; bars: number } | { kind: "disc"; r: number; lift: number; ahead: number };
/** The look and timing of one construct (the JSON's `form`, with its sliders' values over it). */
export type FormSpec = {
  shape: FormShape;
  /** The ring's colour (hex). */
  colour: string;
  /** Blocks a piece (its cube's side). */
  piece: number;
  formS: number; holdS: number; shatterS: number;
  /** How far each piece drifts in from, outward from the point its circle spread from (blocks). */
  scatter: number;
  /** How strong the ring's light is (1 as the game). */
  light: number;
};
export type Piece = { home: V3; seed: number; /** when its circle reaches it, as a part of the forming time (0..0.8) */ formK: number; /** 0 where it is struck .. 1 furthest */ far: number; scatterTo: V3; throwV: V3 };
export type Phase = "form" | "hold" | "shatter" | "gap";
export type PieceNow = { p: V3; size: number; alpha: number; heat: number };

/** Where the ring is: your right hand, in front of you (blocks). */
export const RING: V3 = [0.35, 1.35, -0.6];
/** The pull on a thrown piece (blocks/s², the game's 0.08 a tick², as the sandbox). */
export const GRAVITY = 32;
/** The quiet after it is gone, before it forms again (the lab's loop). */
export const GAP_S = 0.8;
/** A construct is see-through (mod-design 45: never over 99% opaque; the blue hex Dome). */
export const SEE = 0.82;
/** At most this many pieces (a finer piece is made coarser to fit). */
export const MAX_PIECES = 2600;

/** A small fast random (0..1), the same for the same seed. */
export function rnd(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The cells on the outside of the boxes, `step` blocks apart (the inside is never seen, so never made). */
function shellOfBoxes(boxes: readonly Box6[], px: number, step: number): V3[] {
  const key = (i: number, j: number, k: number) => `${i},${j},${k}`;
  const full = new Set<string>();
  const cells: [number, number, number][] = [];
  const s = step * px;
  for (const [x0, z0, x1, z1, top, bottom] of boxes) {
    for (let x = Math.min(x0, x1); x < Math.max(x0, x1) - 1e-6; x += s)
      for (let z = Math.min(z0, z1); z < Math.max(z0, z1) - 1e-6; z += s)
        for (let y = Math.min(top, bottom); y < Math.max(top, bottom) - 1e-6; y += s) {
          const i = Math.floor(x / s + 1e-6), j = Math.floor(y / s + 1e-6), k = Math.floor(z / s + 1e-6), id = key(i, j, k);
          if (!full.has(id)) { full.add(id); cells.push([i, j, k]); }
        }
  }
  const out: V3[] = [];
  for (const [i, j, k] of cells) {
    const inside = full.has(key(i + 1, j, k)) && full.has(key(i - 1, j, k)) && full.has(key(i, j + 1, k)) && full.has(key(i, j - 1, k)) && full.has(key(i, j, k + 1)) && full.has(key(i, j, k - 1));
    if (!inside) out.push([(i + 0.5) * step, (j + 0.5) * step, (k + 0.5) * step]);
  }
  return out;
}
/** A cage: `bars` ribs over a half sphere of radius r and three rings round it, `step` apart. */
function shellOfDome(r: number, bars: number, step: number): V3[] {
  const out: V3[] = [];
  const along = Math.max(8, Math.round((Math.PI * r) / 2 / step));
  for (let b = 0; b < bars; b++) {
    const a = (b / bars) * Math.PI * 2;
    for (let i = 0; i <= along; i++) { const up = (i / along) * (Math.PI / 2); if (i === along && b) continue; out.push([Math.sin(a) * Math.cos(up) * r, Math.sin(up) * r, Math.cos(a) * Math.cos(up) * r]); }
  }
  for (const up of [0, 0.45, 0.9]) {
    const rr = Math.cos(up) * r, n = Math.max(12, Math.round((2 * Math.PI * rr) / step));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([Math.sin(a) * rr, Math.sin(up) * r, Math.cos(a) * rr]); }
  }
  return out;
}
/** A round shield facing −Z, centred `lift` up and `ahead` in front: its face, and a thicker rim. */
function shellOfDisc(r: number, lift: number, ahead: number, step: number): V3[] {
  const out: V3[] = [];
  for (let x = -r; x <= r + 1e-6; x += step) for (let y = -r; y <= r + 1e-6; y += step) {
    const d = Math.hypot(x, y);
    if (d > r) continue;
    out.push([x, lift + y, -ahead]);
    if (d > r - step * 1.6) out.push([x, lift + y, -ahead + step]);
  }
  return out;
}

/** Every piece of a construct, at home, with what it needs to come and go (the same every time for one construct). */
export function piecesOf(form: FormSpec, model: { boxes: readonly Box6[]; px: number }, seedBase = 7): Piece[] {
  let step = Math.max(0.0625, form.piece), homes: V3[] = [];
  for (let tries = 0; tries < 6; tries++) {
    const sh = form.shape;
    homes = sh.kind === "dome" ? shellOfDome(sh.r, sh.bars, step) : sh.kind === "disc" ? shellOfDisc(sh.r, sh.lift, sh.ahead, step) : shellOfBoxes(model.boxes, model.px, step);
    if (homes.length <= MAX_PIECES) break;
    step *= Math.sqrt(homes.length / MAX_PIECES) * 1.05;
  }
  /* the boxes' model faces −Z with its feet at 0: stand it on the ground, a little in front of you */
  if (form.shape.kind === "boxes" && homes.length) {
    let minY = Infinity, maxZ = -Infinity;
    for (const h of homes) { minY = Math.min(minY, h[1]); maxZ = Math.max(maxZ, h[2]); }
    for (const h of homes) { h[1] -= minY - step / 2; h[2] -= maxZ + 1.5; }
  }
  /* struck where it faces you most: the middle of its near side, at chest height */
  const hit = strikeAt(homes);
  let fMax = 0;
  for (const h of homes) fMax = Math.max(fMax, dist(h, hit));
  /* the points it forms from: a few random pieces, each lighting at its own moment; a piece forms when the first circle
     reaches it (circles spread at one speed, set so the last piece is in by 80% of the forming time) */
  const pick = rnd(seedBase * 31 + homes.length), n = Math.max(1, Math.min(homes.length, 4 + Math.round(Math.cbrt(homes.length) * 0.6)));
  const seeds = Array.from({ length: n }, (_, k) => ({ c: homes[Math.floor(pick() * homes.length)]!, at: k === 0 ? 0 : pick() * 0.25 }));
  let span = 0;
  for (const h of homes) span = Math.max(span, dist(h, seeds[0]!.c));
  /* each piece: the circle that reaches it first (a later point starts later, as if it had come that much further) */
  const reach = homes.map((h) => seeds.reduce((b, s) => { const arrive = dist(h, s.c) + s.at * span; return arrive < b.arrive ? { arrive, s } : b; }, { arrive: Infinity, s: seeds[0]! }));
  const last = Math.max(1e-6, ...reach.map((x) => x.arrive));
  return homes.map((home, i) => {
    const r = rnd(seedBase * 1000 + i + 1);
    const { arrive, s: from } = reach[i]!, formK = 0.8 * (arrive / last);
    const ox = home[0] - from.c[0], oy = home[1] - from.c[1], oz = home[2] - from.c[2], ol = Math.hypot(ox, oy, oz);
    const a = r() * Math.PI * 2, out = form.scatter * (0.5 + 0.5 * r());
    const dir: V3 = ol > 1e-6 ? [ox / ol, oy / ol, oz / ol] : [Math.cos(a), 0.3, Math.sin(a)];
    const scatterTo: V3 = [home[0] + dir[0] * out, Math.max(0.05, home[1] + dir[1] * out), home[2] + dir[2] * out];
    const away: V3 = [home[0] - hit[0], home[1] - hit[1], home[2] - hit[2]], l = Math.hypot(...away) || 1, sp = 2.5 + 4.5 * r();
    const throwV: V3 = [(away[0] / l) * sp + (r() - 0.5) * 2, (away[1] / l) * sp * 0.6 + 2 + r() * 3, (away[2] / l) * sp + (r() - 0.5) * 2];
    return { home, seed: i, formK, far: fMax ? dist(home, hit) / fMax : 0, scatterTo, throwV };
  });
}
/** Where a construct is struck: the middle of the side nearest you, at a third of its height. */
export function strikeAt(homes: readonly V3[]): V3 {
  if (!homes.length) return [0, 1, -2];
  let x = 0, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const h of homes) { x += h[0]; maxZ = Math.max(maxZ, h[2]); minY = Math.min(minY, h[1]); maxY = Math.max(maxY, h[1]); }
  return [x / homes.length, minY + (maxY - minY) / 3, maxZ];
}

/** One loop: form, hold, shatter, a quiet gap. */
export const loopS = (f: FormSpec) => f.formS + f.holdS + f.shatterS + GAP_S;
/** Which part of the loop `t` seconds in is, and how far into it (0..1). */
export function phaseAt(f: FormSpec, t: number): { phase: Phase; k: number; since: number } {
  const L = loopS(f), u = ((t % L) + L) % L;
  if (u < f.formS) return { phase: "form", k: u / f.formS, since: u };
  if (u < f.formS + f.holdS) return { phase: "hold", k: (u - f.formS) / f.holdS, since: u - f.formS };
  if (u < f.formS + f.holdS + f.shatterS) return { phase: "shatter", k: (u - f.formS - f.holdS) / f.shatterS, since: u - f.formS - f.holdS };
  return { phase: "gap", k: (u - f.formS - f.holdS - f.shatterS) / GAP_S, since: u - f.formS - f.holdS - f.shatterS };
}

/**
 * A piece `t` seconds into the loop. Forming: it waits for the circle spreading from its point to reach it, then
 * drifts the last bit home in a fifth of the forming time, brighter while it settles. Shattering: it
 * breaks at its turn (where it was struck first), then is thrown, falls and goes out.
 */
export function pieceAt(f: FormSpec, pc: Piece, t: number): PieceNow {
  const { phase, since } = phaseAt(f, t);
  const r = rnd(pc.seed * 7 + 3), jit = r();
  if (phase === "form") {
    const wait = (pc.formK + jit * 0.04) * f.formS, fly = f.formS * 0.2;
    const u = clamp01((since - wait) / fly);
    if (u <= 0) return { p: pc.scatterTo, size: 0, alpha: 0, heat: 0 };
    const e = 1 - Math.pow(1 - u, 3);
    const p: V3 = [pc.scatterTo[0] + (pc.home[0] - pc.scatterTo[0]) * e, pc.scatterTo[1] + (pc.home[1] - pc.scatterTo[1]) * e, pc.scatterTo[2] + (pc.home[2] - pc.scatterTo[2]) * e];
    return { p, size: 0.35 + 0.65 * smooth(u * 1.4), alpha: SEE * clamp01(u * 3), heat: 1 - smooth(u) * 0.75 };
  }
  if (phase === "hold") {
    const hum = 0.04 * Math.sin(since * 9 + pc.seed * 0.7);
    return { p: pc.home, size: 1, alpha: SEE, heat: 0.25 + hum };
  }
  if (phase === "shatter") {
    const at = (pc.far * 0.45 + jit * 0.1) * f.shatterS, life = f.shatterS * 0.5;
    const s = since - at;
    if (s <= 0) return { p: pc.home, size: 1, alpha: SEE, heat: 0.25 + 0.5 * clamp01(1 + s / 0.12) };
    const v = pc.throwV;
    const p: V3 = [pc.home[0] + v[0] * s, pc.home[1] + v[1] * s - 0.5 * GRAVITY * s * s, pc.home[2] + v[2] * s];
    if (p[1] < 0.02) p[1] = 0.02;
    const k = clamp01(s / life);
    return { p, size: Math.max(0, 1 - k * 0.8), alpha: SEE * (1 - smooth(k)), heat: 0.75 * (1 - k) };
  }
  return { p: pc.home, size: 0, alpha: 0, heat: 0 };
}

/**
 * The ring's light level `t` into the loop (RINGTEN2's fx_light scale: 0.001 dark, 1 full, 2 a flash): rising as it
 * forms, full while it holds, swelling to 1.3 as it breaks (not a white flash) and out with the last pieces. Its strength is RINGTEN2's `ringLight`.
 */
export function lightLevel(f: FormSpec, t: number): number {
  const { phase, k } = phaseAt(f, t);
  if (phase === "form") return 0.2 + 0.8 * smooth(k);
  if (phase === "hold") return 1;
  if (phase === "shatter") return k < 0.1 ? 1 + 0.3 * smooth(k / 0.1) : Math.max(0.001, 1.3 * (1 - smooth((k - 0.1) / 0.9)));
  return 0.001;
}
export const lightAt = (f: FormSpec, t: number) => ringLight(lightLevel(f, t), "construct") * f.light;

/** How lit a piece is: the ring's light falling off with distance (as a point light's), over a little of its own glow. */
export function litBy(f: FormSpec, p: V3, t: number, heat: number): number {
  const d = dist(p, RING), L = lightAt(f, t);
  return Math.min(1.6, 0.22 + heat * 0.55 + (L / 2.2) * (1.6 / (1 + 0.06 * d * d)));
}

/** The moments a page posts as feel (construct_form as it starts to form, construct_shatter as it breaks). */
export function feelBetween(f: FormSpec, t0: number, t1: number): ("construct_form" | "construct_shatter")[] {
  if (!(t1 > t0)) return [];
  const L = loopS(f), out: ("construct_form" | "construct_shatter")[] = [];
  for (let n = Math.floor(t0 / L); n * L <= t1; n++) {
    const a = n * L, b = a + f.formS + f.holdS;
    if (a > t0 && a <= t1) out.push("construct_form");
    if (b > t0 && b <= t1) out.push("construct_shatter");
  }
  return out;
}
