/**
 * 💥 BLAST96 (J, 17 Dec 2026: "give me animations for every gun dozens of simulated kicks in the way the recoil for each gun
 * works depending on how explosive the shot, some are going to be very accurate and not have a lot of kick variation"):
 * each gun family's kick, its pellets and how hard each round lands. Use the live class for names without a dedicated kick.
 *
 * - `GUN_KICKS`: one row a family. `charge` is how explosive the round is (it scales the kick and the spread of kicks),
 *   `variation` how much one kick differs from the next (an AWM or an MP5 barely; a shotgun or an AK a lot), `rise`,
 *   `side` (a steady pull to one side), `roll`, `back` shape the kick; `count`, `cone`, `energy` are the round(s).
 * - `kickTable(name)`: 48 simulated kicks a gun, worked out once from its row (seeded by the family, so every MP5 is the same
 *   MP5). A shot takes kick `index % 48`.
 * - `shotMotion` / `shotPattern` / `shotProfile` keep the names `gun.ts` and the held view already call.
 */
import { gunClassOf } from "./recoilAndPellets.ts";

export type GunKick = {
  family: string; count: number; cone: number; energy: number; charge: number;
  strength: number; variation: number; rise: number; side: number; roll: number; back: number;
  /** Range (blocks) the round keeps all its energy to, where it is down to `floor` of it. */
  near: number; far: number; floor: number;
};
export type Kick = { strength: number; yaw: number; roll: number; shape: { rise: number; back: number; roll: number } };

const ROW = (family: string, r: Partial<GunKick>): GunKick => ({ family, count: 1, cone: 0, energy: 1, charge: 0.3, strength: 1, variation: 0.14, rise: 1, side: 0.1, roll: 1, back: 1, near: 12, far: 60, floor: 0.45, ...r });

/** Most specific first: the first family whose pattern the name matches. */
export const GUN_KICKS: { test: RegExp; row: GunKick }[] = [
  { test: /rail[ _-]?gun|rail[ _-]?rifle/, row: ROW("railgun", { strength: 1.55, variation: 0.04, rise: 0.94, back: 1.7, roll: 0.24, side: 0 }) },
  { test: /ray[ _-]?gun|plasma/, row: ROW("raygun", { strength: 0.78, variation: 0.09, rise: 0.95, back: 0.58, roll: 0.65, side: 0 }) },
  { test: /^blast$/, row: ROW("blast", { energy: 3, charge: 1 }) },
  { test: /olympia|shotgun|buckshot|pump|spas|m870|r870|trench|krm|ksg|brecci|benelli[ _-]?m4/, row: ROW("shotgun", { count: 9, cone: 0.069, energy: 0.55, charge: 0.8, strength: 1.42, variation: 0.32, rise: 1.15, side: 0.15, roll: 1.3, back: 1.5, near: 4, far: 24, floor: 0.12 }) },
  { test: /awm|awp|sniper|precision|bolt|barrett|m82|m107|m24(?!\d)|l96|ballista|dsr|intervention|cheytac|msr|kar98|svd|dragunov|(?:^|[^a-z0-9])(?:xpr|svu|scavenger)(?![a-z])|locus/, row: ROW("sniper", { energy: 3.6, charge: 0.5, strength: 1.25, variation: 0.05, rise: 1.1, side: 0, roll: 0.3, back: 1.6, near: 60, far: 140, floor: 0.7 }) },
  { test: /deagle|desert.?eagle|magnum|mag96|revolver|\.50/, row: ROW("magnum", { energy: 1.9, charge: 0.6, strength: 1.3, variation: 0.24, rise: 1.35, side: 0.1, roll: 0.9, back: 1, near: 10, far: 50, floor: 0.4 }) },
  { test: /aks|ak.?74|74u|ak47|ak-47|kalash|\bak\b|galil|stg/, row: ROW("ak", { energy: 1.35, charge: 0.4, strength: 0.95, variation: 0.2, rise: 1.05, side: 0.35, roll: 0.7, back: 0.9, near: 20, far: 80, floor: 0.5 }) },
  { test: /an[-_ ]?94|m16|m4(?!\d)|ar.?15|carbine|rifle|m14|scar|famas|garand|krig|xm4|maddox|m24[09]|lmg|(?:^|[^a-z0-9])fal(?![a-z0-9])/, row: ROW("m16", { energy: 1.3, charge: 0.3, strength: 0.85, variation: 0.07, rise: 0.9, side: 0.05, roll: 0.4, back: 0.9, near: 25, far: 90, floor: 0.55 }) },
  { test: /mp5|mp7|peacekeeper|skorpion|pdw|msmc|p90|mac[-_ ]?10/, row: ROW("mp5", { energy: 0.7, charge: 0.15, strength: 0.62, variation: 0.08, rise: 0.7, side: 0.05, roll: 0.3, back: 0.7, near: 10, far: 45, floor: 0.35 }) },
  { test: /mp40|smg|uzi|thompson|vector/, row: ROW("mp40", { energy: 0.75, charge: 0.2, strength: 0.72, variation: 0.16, rise: 0.8, side: -0.12, roll: 0.5, back: 0.8, near: 10, far: 40, floor: 0.35 }) },
  { test: /glock|p226|beretta|m9\b/, row: ROW("pistol", { energy: 0.9, strength: 0.85, variation: 0.12 }) },
];
const familyByClass = { rifle: "m16", smg: "mp5", shotgun: "shotgun", sniper: "sniper", pistol: "", special: "" };
const PISTOL = ROW("1911", {});

/** The family row for a gun's name (its take and file, any case). */
export function gunKick(name: string): GunKick {
  const n = name.toLowerCase();
  const match = GUN_KICKS.find((k) => k.test.test(n));
  if (match) return match.row;
  const family = familyByClass[gunClassOf(n)];
  return GUN_KICKS.find(k => k.row.family === family)?.row ?? PISTOL;
}

/** A small seeded generator (mulberry32), so a family's kicks are the same every time. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export const KICKS = 48;
const tables = new Map<string, Kick[]>();
/** The 48 kicks of a gun, simulated from its row: a firmer charge kicks harder and spreads its kicks wider. */
export function kickTable(name: string): Kick[] {
  const p = gunKick(name), have = tables.get(p.family);
  if (have) return have;
  const r = seeded(hash(p.family));
  const g = () => (r() + r() + r() - 1.5) / 0.5; /* about normal, -3..3 */
  const spread = p.variation * (0.7 + 0.6 * p.charge);
  const out: Kick[] = [];
  for (let i = 0; i < KICKS; i++) {
    /* the odd round is hotter (more powder): an explosive gun gets more of them */
    const hot = r() < 0.08 + 0.18 * p.charge ? 1 + spread * 0.9 : 1;
    const strength = Math.max(0.2, p.strength * hot * (1 + spread * 0.55 * g()));
    out.push({
      strength,
      yaw: Math.min(0.98, Math.max(0.02, 0.5 + p.side * 0.35 + spread * 0.9 * g())),
      roll: Math.min(0.98, Math.max(0.02, 0.3 + spread * 1.1 * g())),
      shape: { rise: p.rise * (1 + spread * 0.35 * g()), back: p.back * (1 + spread * 0.3 * g()), roll: p.roll },
    });
  }
  tables.set(p.family, out);
  return out;
}

export function shotProfile(name: string) {
  const p = gunKick(name);
  return { count: p.count, strength: p.strength, variation: p.variation, charge: p.charge, energy: p.energy, family: p.family };
}
/** Shot `index`'s kick: its strength, a `rand` that gives the kick's yaw then its roll (as `Recoil.kick` asks), its shape. A broken
 *  `index` is the first shot. */
export function shotMotion(name: string, index: number) {
  const idx = Number.isFinite(index) ? Math.trunc(index) : 0;
  const k = kickTable(name)[((idx % KICKS) + KICKS) % KICKS]!;
  let turn = 0;
  return { strength: k.strength, rand: () => (turn++ % 2 ? k.roll : k.yaw), shape: k.shape, kick: k };
}
/** Where each pellet goes (radians off the aim, right and up) and the energy it carries. Aimed (`aim` 0 to 1) closes the cone. */
export function shotPattern(name: string, index: number, aim: number) {
  const p = gunKick(name), n = p.count;
  const idx = Number.isFinite(index) ? index : 0;
  const aimed = aim > 0 ? Math.min(1, aim) : 0;
  const r = seeded(hash(p.family) + idx * 977);
  return Array.from({ length: n }, (_, i) => {
    const angle = i * 2.39996 + idx * 1.73 + (r() - 0.5) * 0.6;
    const radius = n > 1 ? p.cone * Math.sqrt((i + 0.5 * r()) / n) * (1 - 0.22 * aimed) : 0;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, energy: p.energy };
  });
}
/** What a round still carries at a distance (blocks): all of it to `near`, down to `floor` at `far`. A distance that is no number loses none. */
export function energyAt(name: string, dist: number) {
  const p = gunKick(name);
  if (!(dist > p.near)) return p.energy;
  if (dist === Infinity) return p.energy * p.floor;
  const k = Math.min(1, (dist - p.near) / Math.max(1e-6, p.far - p.near));
  return p.energy * (1 - k * (1 - p.floor));
}
