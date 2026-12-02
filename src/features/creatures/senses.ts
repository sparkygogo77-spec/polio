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
 */
export function sensesOf(name: string, r: number, o: SenseOverride = {}): Senses {
  const s = speciesOf(name);
  const half0 = (s.total + s.overlap) / 4, axis = (s.total - s.overlap) / 4;
  const half = clamp(o.width ?? half0, 2, 175);
  return {
    species: s.label, eyes: s.eyes, half: r2(half), axis: r2(axis),
    see: r2((o.see ?? s.see[0] + s.see[1] * r) * TUNE.sight),
    hear: r2((o.hear ?? s.hear[0] + s.hear[1] * r) * TUNE.hearing),
    feel: r2((s.feel[0] + s.feel[1] * r) * TUNE.shake),
    reach: r2((o.reach ?? reachOf(r)) * TUNE.reach),
    note: s.note, source: s.source, thin: !!s.thin,
  };
}
/** The default (species) values, before J's own and before the Settings: what "Reset" puts back. */
export function sensesDefault(name: string, r: number): Required<SenseOverride> {
  const s = speciesOf(name);
  return { see: r2(s.see[0] + s.see[1] * r), width: r2((s.total + s.overlap) / 4), hear: r2(s.hear[0] + s.hear[1] * r), reach: r2(reachOf(r)) };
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

export type Perceiver = { eyes: { at: V3; dir: V3 }[]; ear: V3; feet: V3; s: Senses };
export type Perceived = { at: V3; r: number; heard: number; moving: boolean };
/** What it notices of another: seen (in either cone), heard (inside its hearing and the other's sound), felt (a footfall in its ground field). */
export function perceive(me: Perceiver, o: Perceived): { seen: boolean; heard: boolean; felt: boolean; any: boolean } {
  const seen = me.eyes.some((e) => inCone(e.at, e.dir, me.s.half, me.s.see, o.at, o.r));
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
