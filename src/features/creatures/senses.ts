/**
 * 👁 SENSES (J, 2 Dec ~21:00: "instead of rings … I want vision cones … cones emanating from each side of its head like a
 * crocodile … the ears should ofcourse be realistic but I should b able to DRAG the size of the rings as well as the width
 * and distance of the vision cones, make them 3d fields in the sandbox … even hearing would be a spherical field?";
 * 20:46 on spidercrab_clips: "damage physics still arent proper, they dont touch eachother and strike well beyond their
 * range, where are my settings to adjust all these rings and values").
 *
 * Import-free (tests/senses.mjs runs it in Node). Each creature has:
 *   sight    two cones, one from each eye, turned out from the head by `axis`, each `half` wide, `see` blocks long;
 *            the overlap in front (both eyes) is 2·(half − axis).
 *   hearing  a sphere round its ear(s), `hear` blocks.
 *   heard    a sphere round it: how far its sound carries (louder the heavier and faster; still, it is near silent).
 *   feel     a field hugging the ground: how far it feels a footfall through the ground (snakes, elephants, crabs).
 *   reach    how far past its striking part (jaw, claw, tusk) a strike still lands: the strike lands only when the
 *            other's body is within `reach` of that part.
 * Numbers per species are in SPECIES below with their source; ranges in blocks are game numbers scaled by size.
 */

export type EyeKind = "side" | "front" | "stalk";
export type Species = {
  /** Matched against the creature's name and file. */
  match: RegExp; label: string; eyes: EyeKind;
  /** Whole field of view (both eyes) and the overlap in front, degrees (from the source). */
  total: number; overlap: number;
  /** Ranges in blocks: [base, per block of its radius]. */
  see: [number, number]; hear: [number, number]; feel: [number, number];
  /** What leads its senses, in plain words for the pane. */
  note: string; source: string;
  /** True where real data is thin (the numbers are a reasoned guess). */
  thin?: boolean;
};

/**
 * Per species, from real anatomy. `total` / `overlap` are the published visual fields; ranges are game blocks (no source
 * gives "how far a snake sees" in blocks: they follow acuity: poor → short).
 *
 *   species         eyes   field  overlap  sight  hearing  ground   source
 *   snake / boa     side   ~260   ~30      short  poor     strong   Walls 1942; Hart et al. 2012 (snake eyes); Christensen et al. 2012 (python hears through the jaw)
 *   crocodilian     side   ~270   ~25      long   good     strong   Nagloo et al. 2016 (crocodilian eyes); Higgs et al. 2002 (alligator hearing); Soares 2002 (pressure receptors)
 *   big cat         front  ~200   ~130     long   good     weak     Hughes 1977 (topography of vision in mammals)
 *   elephant        side   ~300   ~25      short  infra    strong   Hughes 1977; Payne et al. 1986 (infrasound); O'Connell-Rodwell 2007 (seismic, feet)
 *   crab            stalk  ~350   ~30      short  none     strong   Zeil & Hemmi 2006 (crab eyes); Budelmann 1992 (statocysts, leg hairs)
 *   spider          front  ~300   ~60      short  none     strong   Land 1985 (spider eyes); Barth 2002 (slit sensilla)
 *   shark           side   ~340   ~20      medium good     strong   McComb et al. 2009 (shark visual fields); Myrberg 2001 (shark hearing)
 *   bear / ape      front  ~180   ~110     medium good     weak     Hughes 1977
 *   other           side   ~240   ~50      medium medium   medium   (a guess: most animals with side eyes)
 */
export const SPECIES: Species[] = [
  { match: /titanoboa|snake|boa|python|anaconda|viper|serpent/i, label: "snake", eyes: "side", total: 260, overlap: 30, see: [3, 2.5], hear: [1.5, 1], feel: [6, 5], thin: true,
    note: "A snake sees poorly: it finds you by smell (its tongue) and by the ground shaking, far more than by eye. No outer ears: it hears low sounds through its jaw.",
    source: "Walls 1942; Hart et al. 2012; Christensen et al. 2012" },
  { match: /croc|gator|alligator|caiman|gharial|deinosuchus|sarcosuchus|purussaurus/i, label: "crocodilian", eyes: "side", total: 270, overlap: 25, see: [8, 6], hear: [6, 5], feel: [5, 4],
    note: "Eyes and ears sit high on the head (above the water); pressure dots on its jaws feel ripples.",
    source: "Nagloo et al. 2016; Higgs et al. 2002; Soares 2002" },
  { match: /tiger|lion|leopard|jaguar|big_?cat|(^|[^a-z])cat([^a-z]|$)|panther|smilodon/i, label: "big cat", eyes: "front", total: 200, overlap: 130, see: [10, 8], hear: [8, 6], feel: [2, 1],
    note: "Forward eyes: a wide overlap in front judges distance for the pounce.", source: "Hughes 1977" },
  { match: /mammoth|elephant|mastodon/i, label: "elephant", eyes: "side", total: 300, overlap: 25, see: [4, 2], hear: [12, 6], feel: [10, 6],
    note: "Poor eyes; hears very low sounds far off and feels footfalls through its feet.", source: "Hughes 1977; Payne et al. 1986; O'Connell-Rodwell 2007" },
  { match: /crab|lobster|crayfish|shrimp/i, label: "crab", eyes: "stalk", total: 350, overlap: 30, see: [4, 3], hear: [0, 0], feel: [6, 5], thin: true,
    note: "Eyes on stalks see nearly all round but blurrily; no ears: it feels vibration through hairs on its legs.", source: "Zeil & Hemmi 2006; Budelmann 1992" },
  { match: /spider|tarantula|weaver|scorpion/i, label: "spider", eyes: "front", total: 300, overlap: 60, see: [3, 3], hear: [0, 0], feel: [6, 5], thin: true,
    note: "Many eyes, mostly short sighted; it feels the ground and the air move through slits and hairs on its legs.", source: "Land 1985; Barth 2002" },
  { match: /shark|megalodon/i, label: "shark", eyes: "side", total: 340, overlap: 20, see: [6, 4], hear: [10, 6], feel: [8, 6],
    note: "Hears low sounds far off and feels water move along its side (lateral line).", source: "McComb et al. 2009; Myrberg 2001" },
  { match: /bear|orangutan|gorilla|ape|monkey|wolf|dog/i, label: "bear / ape", eyes: "front", total: 180, overlap: 110, see: [8, 5], hear: [8, 5], feel: [2, 1],
    note: "Forward eyes and good ears.", source: "Hughes 1977" },
];
export const OTHER: Species = { match: /$^/, label: "other", eyes: "side", total: 240, overlap: 50, see: [6, 4], hear: [5, 4], feel: [3, 2], thin: true, note: "A guess: most animals with side eyes.", source: "a guess" };
export const speciesOf = (name: string): Species => SPECIES.find((s) => s.match.test(name)) ?? OTHER;

/** One switch for every fight number J can turn (the Fights panel's Settings). 1 everywhere = the Minecraft numbers (mc.ts). */
export type Tune = { sight: number; hearing: number; heard: number; shake: number; reach: number; knock: number; damage: number };
export const TUNE_KEYS: (keyof Tune)[] = ["sight", "hearing", "heard", "shake", "reach", "knock", "damage"];
export const MC_TUNE: Readonly<Tune> = Object.freeze({ sight: 1, hearing: 1, heard: 1, shake: 1, reach: 1, knock: 1, damage: 1 });
/** The live settings (the viewer loads and saves them; fight.ts reads reach, knock and damage). */
export const TUNE: Tune = { ...MC_TUNE };
export function setTune(t: Partial<Tune>) { for (const k of TUNE_KEYS) { const v = t[k]; if (typeof v === "number" && isFinite(v)) TUNE[k] = Math.max(0, Math.min(5, v)); } }

/** J's own values for one creature (dragged in the view or set on its sliders); missing = the species'. */
export type SenseOverride = { see?: number; width?: number; hear?: number; reach?: number };
export type Senses = {
  species: string; eyes: EyeKind;
  /** Per-eye half-angle and how far each eye's cone turns out from straight ahead (degrees). */
  half: number; axis: number;
  see: number; hear: number; feel: number; reach: number;
  note: string; source: string; thin: boolean;
};
const r2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** The default reach of a striking part past its tip (blocks): the fight's contact, a little more for a big one. */
export const reachOf = (r: number) => 0.1 + 0.06 * r;

/**
 * Its senses: the species' numbers at its size, J's own values over them, then the Settings' multipliers.
 * The per-eye cone from the whole field and the overlap: half + axis = total/2 and half − axis = overlap/2.
 *
 * 👁 SIGHT (J via CONTACT's notes, 2 Dec: "every field scales with size"): `r` is its radius now and `k` its Size
 * slider (1 = as made), so its real body is r / k. Every range is worked out for its real body and then grown by k:
 * at Size 2 it sees, hears, feels and reaches twice as far. J's own values are kept at Size 1 and grow the same way.
 */
export function sensesOf(name: string, r: number, o: SenseOverride = {}, k = 1): Senses {
  const s = speciesOf(name);
  const half0 = (s.total + s.overlap) / 4, axis = (s.total - s.overlap) / 4;
  const half = clamp(o.width ?? half0, 2, 175);
  const K = k > 0 && isFinite(k) ? k : 1, r0 = r / K;
  return {
    species: s.label, eyes: s.eyes, half: r2(half), axis: r2(axis),
    see: r2((o.see ?? s.see[0] + s.see[1] * r0) * K * TUNE.sight),
    hear: r2((o.hear ?? s.hear[0] + s.hear[1] * r0) * K * TUNE.hearing),
    feel: r2((s.feel[0] + s.feel[1] * r0) * K * TUNE.shake),
    reach: r2((o.reach ?? reachOf(r0)) * K * TUNE.reach),
    note: s.note, source: s.source, thin: !!s.thin,
  };
}
/** The default (species) values at Size 1, before J's own and before the Settings: what "Reset" puts back. */
export function sensesDefault(name: string, r: number, k = 1): Required<SenseOverride> {
  const s = speciesOf(name), r0 = r / (k > 0 && isFinite(k) ? k : 1);
  return { see: r2(s.see[0] + s.see[1] * r0), width: r2((s.total + s.overlap) / 4), hear: r2(s.hear[0] + s.hear[1] * r0), reach: r2(reachOf(r0)) };
}

export type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The two eye directions (unit, world) for a head looking along yaw `yaw` (0 = +z) and pitch 0: each turned out by `axis`. */
export function eyeDirs(yaw: number, axisDeg: number, pitch = 0): [V3, V3] {
  /* 🥊 CONTACT: the cones tip up and down with the head bone (pitch: up is positive). */
  const a = (axisDeg * Math.PI) / 180, cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [[Math.sin(yaw + a) * cp, sp, Math.cos(yaw + a) * cp], [Math.sin(yaw - a) * cp, sp, Math.cos(yaw - a) * cp]];
}
/** Whether a point (with a body radius `r`) lies inside one eye's cone. */
export function inCone(eye: V3, dir: V3, halfDeg: number, range: number, p: V3, r = 0): boolean {
  const d = sub(p, eye), n = len(d);
  if (n <= r) return true;
  if (n - r > range) return false;
  const dl = len(dir) || 1;
  const ang = Math.acos(clamp(dot(d, dir) / (n * dl), -1, 1));
  return ang <= (halfDeg * Math.PI) / 180 + Math.atan2(r, n);
}

/**
 * 👁 SIGHT (J via CONTACT's notes: "it can't see under its belly or round blocks"): what stands in the way of its eyes.
 * `caps`: its own body as capsules in the world ([ax, ay, az, bx, by, bz, radius]); `solid`: whether the world has a
 * block at a point. The one ray test below is used both to clip the drawn cone and for "can see".
 */
export type Blockers = { caps?: number[][]; solid?: ((x: number, y: number, z: number) => boolean) | null; step?: number };
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** How far a point is from a capsule's flesh (negative: inside). */
function capGap(p: V3, c: number[]): number {
  const a: V3 = [c[0]!, c[1]!, c[2]!], ab = sub([c[3]!, c[4]!, c[5]!], a), l = dot(ab, ab);
  const t = l < 1e-12 ? 0 : clamp(dot(sub(p, a), ab) / l, 0, 1);
  return len(sub(p, add3(a, ab, t))) - c[6]!;
}
/**
 * ⚡ SANDPERF2: the exact nearest distance between the ray's piece from → from + d·k and a capsule's axis (Ericson,
 * Real-Time Collision Detection 5.1.9), with no arrays made: it runs for every capsule on every sight ray.
 */
function segAxisGap(from: V3, d: V3, k: number, c: number[]): number {
  const d1x = d[0] * k, d1y = d[1] * k, d1z = d[2] * k;
  const d2x = c[3]! - c[0]!, d2y = c[4]! - c[1]!, d2z = c[5]! - c[2]!;
  const rx = from[0] - c[0]!, ry = from[1] - c[1]!, rz = from[2] - c[2]!;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz;
  let s = 0, t = 0;
  if (a < 1e-12 && e < 1e-12) { s = 0; t = 0; }
  else if (a < 1e-12) t = clamp(f / e, 0, 1);
  else {
    const cc = d1x * rx + d1y * ry + d1z * rz;
    if (e < 1e-12) s = clamp(-cc / a, 0, 1);
    else {
      const bb = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - bb * bb;
      s = den > 1e-12 ? clamp((bb * f - cc * e) / den, 0, 1) : 0;
      t = (bb * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-cc / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((bb - cc) / a, 0, 1); }
    }
  }
  return Math.hypot(rx + d1x * s - d2x * t, ry + d1y * s - d2y * t, rz + d1z * s - d2z * t);
}
/**
 * How far along from → to (0..1) the sight gets before its own body or a block stops it (1: clear all the way).
 * A capsule the eye sits in or on (its own head round it) does not block that eye.
 */
export function sightClear(from: V3, to: V3, b?: Blockers | null): number {
  if (!b) return 1;
  const d = sub(to, from), n = len(d);
  if (n < 1e-6) return 1;
  let best = 1;
  for (const c of b.caps ?? []) {
    if (capGap(from, c) < 0.35 * c[6]!) continue;
    /* ⚡ SANDPERF2: the ray (as far as it still goes) never comes within the radius of this capsule's axis: it cannot
       block, and the search below would find the same (it never finds a gap smaller than the true nearest). */
    if (segAxisGap(from, d, best, c) > c[6]! + 1e-9) continue;
    /* The gap along the ray is convex: find its lowest point, then the first point inside by halving. */
    let lo = 0, hi = best;
    for (let i = 0; i < 24; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (capGap(add3(from, d, m1), c) < capGap(add3(from, d, m2), c)) hi = m2; else lo = m1; }
    const tm = (lo + hi) / 2;
    if (capGap(add3(from, d, tm), c) > 0) continue;
    let a = 0, z = tm;
    for (let i = 0; i < 20; i++) { const m = (a + z) / 2; if (capGap(add3(from, d, m), c) > 0) a = m; else z = m; }
    best = Math.min(best, a);
  }
  if (b.solid) {
    const step = b.step ?? 0.25, k = Math.min(400, Math.ceil((n * best) / step));
    for (let i = 1; i <= k; i++) {
      const t = (best * i) / k, p = add3(from, d, t);
      if (!b.solid(p[0], p[1], p[2])) continue;
      /* The block's face: halve between the last clear step and this one. */
      let a = (best * (i - 1)) / k, z = t;
      for (let j = 0; j < 8; j++) { const m = (a + z) / 2, q = add3(from, d, m); if (b.solid(q[0], q[1], q[2])) z = m; else a = m; }
      best = Math.max(0, a);
      break;
    }
  }
  return best;
}
/**
 * One eye's cone as rays: the axis, then `rings` rings of `around` rays out to its rim; each ray as far as it sees
 * (its range, or less where its body or a block is in the way). The view draws the cone from these.
 */
export function coneRays(eye: V3, dir: V3, halfDeg: number, range: number, b?: Blockers | null, rings = 6, around = 20): { dirs: V3[]; lens: number[] } {
  const n = len(dir) || 1, w: V3 = [dir[0] / n, dir[1] / n, dir[2] / n];
  const helper: V3 = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cross = (a: V3, c: V3): V3 => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  const u0 = cross(helper, w), ul = len(u0), u: V3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul], v = cross(w, u);
  const dirs: V3[] = [w], h = (halfDeg * Math.PI) / 180;
  for (let i = 1; i <= rings; i++) {
    const t = (h * i) / rings, ct = Math.cos(t), st = Math.sin(t);
    for (let j = 0; j < around; j++) { const a = (j / around) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); dirs.push([w[0] * ct + (u[0] * ca + v[0] * sa) * st, w[1] * ct + (u[1] * ca + v[1] * sa) * st, w[2] * ct + (u[2] * ca + v[2] * sa) * st]); }
  }
  return { dirs, lens: dirs.map((d) => range * sightClear(eye, add3(eye, d, range), b)) };
}

export type Perceiver = { eyes: { at: V3; dir: V3 }[]; ear: V3; feet: V3; s: Senses; block?: Blockers | null };
export type Perceived = { at: V3; r: number; heard: number; moving: boolean };
/**
 * What it notices of another: seen (in either cone, with a clear line from that eye to it: its middle or its top),
 * heard (inside its hearing and the other's sound), felt (a footfall in its ground field).
 */
export function perceive(me: Perceiver, o: Perceived): { seen: boolean; heard: boolean; felt: boolean; any: boolean } {
  const marks: V3[] = [o.at, [o.at[0], o.at[1] + o.r * 0.8, o.at[2]]];
  const seen = me.eyes.some((e) => inCone(e.at, e.dir, me.s.half, me.s.see, o.at, o.r) && marks.some((p) => sightClear(e.at, p, me.block) >= 1 - 1e-6));
  const de = len(sub(o.at, me.ear)) - o.r;
  const heard = de <= me.s.hear && de <= o.heard;
  const df = Math.hypot(o.at[0] - me.feet[0], o.at[2] - me.feet[2]) - o.r;
  const felt = o.moving && df <= me.s.feel;
  return { seen, heard, felt, any: seen || heard || felt };
}

/**
 * A handle dragged in the view, to its new value: the tip of a cone along its axis (range), a point on its rim (width:
 * the angle off the axis), a sphere's edge (radius).
 */
export function dragValue(kind: "see" | "width" | "hear" | "reach", from: V3, axis: V3, p: V3): number {
  const d = sub(p, from);
  if (kind === "see") return r2(Math.max(0.5, dot(d, axis) / (len(axis) || 1)));
  if (kind === "width") { const n = len(d) || 1; return r2(clamp((Math.acos(clamp(dot(d, axis) / (n * (len(axis) || 1)), -1, 1)) * 180) / Math.PI, 2, 175)); }
  return r2(Math.max(kind === "reach" ? 0.02 : 0.2, len(d)));
}
