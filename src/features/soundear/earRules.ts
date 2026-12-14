/**
 * 🔊 SOUNDEAR (14 Dec 2026): which sound a creature or a gun makes, at which moment of which move, and how it reaches you
 * from there. Nothing imported, so `tests/soundear.mjs` and `make/cues.mjs` run this file as it is.
 *
 * A sound is `<thing>/<moment>` ("trex/attack"), a file in `public/sounds/ear/`. Its own `hit` (made.json) is the second
 * inside it where the jaws shut or the foot lands; a cue says when that happens in the clip, so the two meet.
 */

export type Moment = string;
/** At `at` seconds into the clip, this moment happens. */
export type Cue = [moment: Moment, at: number];

export interface Thing { id: string; name: string; emoji: string; /** its files and names */ match: RegExp; /** 0 to 1: how loud it is in the world next to the others */ level: number; /** blocks it carries */ reach: number; water?: boolean }

/** In the order they are tried: the narrower name first (a spider crab is not a spider). */
export const THINGS: Thing[] = [
  { id: "cthulhu", name: "Cthulhu", emoji: "🐙", match: /cthulhu|(^|[/_])ct_/i, level: 1, reach: 260 },
  { id: "godzilla", name: "Godzilla", emoji: "☢️", match: /godzilla|(^|[/_])gz_/i, level: 1, reach: 240 },
  { id: "megalodon", name: "Megalodon", emoji: "🦈", match: /megalodon|shark|(^|[/_])mega_/i, level: 0.85, reach: 90, water: true },
  { id: "kraken", name: "Kraken", emoji: "🦑", match: /kraken/i, level: 0.9, reach: 120, water: true },
  { id: "trex", name: "T-rex", emoji: "🦖", match: /t[-_ ]?rex|tyranno/i, level: 0.95, reach: 150 },
  { id: "theropod", name: "Theropod", emoji: "🦎", match: /theropod|indom|spinosaur|carnotaur|raptor|dilopho/i, level: 0.8, reach: 100 },
  { id: "bigfoot", name: "Bigfoot", emoji: "🦶", match: /big[-_ ]?foot|sasquatch|skunk ape/i, level: 0.7, reach: 90 },
  { id: "wasp", name: "Wasp", emoji: "🐝", match: /wasp|(^|[/_])w_(fly|hover|sting)/i, level: 0.4, reach: 48 },
  { id: "spidercrab", name: "Spider crab", emoji: "🦀", match: /spider[-_ ]?crab|(^|[/_ ])crab/i, level: 0.7, reach: 60 },
  { id: "spider", name: "Spider", emoji: "🕷️", match: /spider|(^|[/_])sc_|brood/i, level: 0.6, reach: 44 },
  { id: "mammoth", name: "Mammoth", emoji: "🦣", match: /mammoth|elephant/i, level: 0.9, reach: 130 },
  { id: "titanoboa", name: "Titanoboa", emoji: "🐍", match: /titanoboa|snake|boa\b/i, level: 0.6, reach: 46 },
  { id: "croc", name: "Crocodile", emoji: "🐊", match: /croc|purussaurus|alligator/i, level: 0.7, reach: 60 },
  { id: "lizardman", name: "Lizard-man", emoji: "🦎", match: /lizard[-_ ]?man|(^|[/_])lz_/i, level: 0.6, reach: 56 },
  { id: "nightbat", name: "Night bat", emoji: "🦇", match: /night[-_ ]?bat|bat[-_ ]?man|(^|[/_])bm_/i, level: 0.5, reach: 50 },
  { id: "orangutan", name: "Orangutan", emoji: "🦧", match: /orangutan/i, level: 0.6, reach: 80 },
  { id: "grizzly", name: "Grizzly", emoji: "🐻", match: /grizzly|\bbear/i, level: 0.8, reach: 80 },
  { id: "tiger", name: "Tiger", emoji: "🐯", match: /tiger/i, level: 0.75, reach: 80 },
  { id: "wolf", name: "Wolf", emoji: "🐺", match: /wolf|wolves/i, level: 0.6, reach: 90 },
  { id: "zombie", name: "Zombie", emoji: "🧟", match: /zombie/i, level: 0.55, reach: 40 },
  { id: "villager", name: "Villager", emoji: "🧑‍🌾", match: /villager/i, level: 0.45, reach: 30 },
  { id: "cow", name: "Cow, sheep and pig", emoji: "🐄", match: /(^|[/_ ])(cow|sheep|pig|goat|deer|horse)/i, level: 0.45, reach: 36 },
  { id: "creeper", name: "Creeper", emoji: "💥", match: /creeper/i, level: 0.5, reach: 24 },
];
export const GUNS: Thing[] = [
  { id: "gun_heavy", name: "Desert Eagle", emoji: "🔫", match: /deagle|desert[-_ ]?eagle/i, level: 1, reach: 150 },
  { id: "gun_sniper", name: "AWM sniper", emoji: "🎯", match: /awm|sniper/i, level: 1, reach: 220 },
  { id: "gun_rifle", name: "AN-94 rifle", emoji: "🔫", match: /an[-_ ]?94|rifle/i, level: 1, reach: 170 },
  { id: "gun_pistol", name: "1911 pistol", emoji: "🔫", match: /1911|gundepth|pistol|five[-_ ]?seven/i, level: 1, reach: 130 },
];
const ALL = [...THINGS, ...GUNS];
export const thingById = (id: string): Thing | undefined => ALL.find((t) => t.id === id);

/** A name as it is, and of an address only the file and its folder: the Helper's own address says "project=lanterns" for every model. */
const plain = (words: string): string => words.split(/\s+/).map((w) => {
  if (!/[/\\]|%2F/i.test(w)) return w;
  let p = /[?&]path=([^&]+)/.exec(w)?.[1] ?? w.split("?")[0]!;
  try { p = decodeURIComponent(p); } catch { /* as it is */ }
  return p.split(/[/\\]/).slice(-2).join("/");
}).join(" ");
/** Whose sounds a model makes, from its name and file. Null: a lantern, a prop. The folder's own word wins over the file's. */
export function thingOf(words: string): Thing | null {
  const name = plain(words);
  if (/lantern|_duel|\bduel_/i.test(name)) return null;
  return ALL.find((t) => t.match.test(name)) ?? null;
}
export const isGun = (id: string): boolean => id.startsWith("gun_");

/* ------------------------------------------------------------------------------------------------ the moments of a clip */

/** The clips' own marks on each gun (seconds), from the cards in `creatures/arsenal` and `creatures/gun1911b`. */
export const GUN_CUES: Record<string, Record<string, Cue[]>> = (() => {
  const hand = (release: number, out: number, into: number, home: number, let_go: number | null): Record<string, Cue[]> => ({
    g_fire: [["shot", 1 / 30]], g_burst: [["shot", 1 / 30], ["shot", 3 / 30]], g_fire_last: [["shot", 1 / 30], ["slide_lock", 3 / 30]], g_dry: [["dry_click", 1 / 30]],
    g_reload: [["mag_release", release / 30], ["mag_out", out / 30], ["mag_in", into / 30]],
    g_reload_empty: [["mag_release", release / 30], ["mag_out", out / 30], ["mag_in", into / 30], ...(let_go === null ? [] : [["slide_release", let_go / 30] as Cue]), ["slide_home", home / 30]],
    g_inspect: [["hammer", 0.9]],
  });
  const bolt = hand(12, 15, 55, 67, null);
  bolt.g_fire = [["shot", 1 / 30], ["slide_back", 25 / 30], ["slide_home", 1.35]];
  bolt.g_fire_last = [["shot", 1 / 30], ["slide_back", 25 / 30]];
  return { gun_pistol: hand(8, 11, 42, 54, 51), gun_heavy: hand(8, 11, 43, 55, 52), gun_rifle: hand(12, 15, 55, 67, 64), gun_sniper: bolt };
})();

/** What a clip is about, off its name: the sound it opens with when its card marks nothing. */
export function momentOf(clip: string): Moment | null {
  const c = clip.toLowerCase();
  if (/stuck|wrapped|carried|pinned|hang|limp|settle|cloak|shed/.test(c)) return null;
  if (/death_roll/.test(c)) return "attack";
  if (/death|(^|_)die|dead/.test(c)) return "death";
  if (/hurt|hit_|knockback|stagger|startle|autotomy/.test(c)) return "hurt";
  if (/howl|roar|trumpet|shriek|scream|threat|display|snarl|long_call|mock_charge|hiss/.test(c)) return "roar";
  if (/bite|attack|strike|claw|swipe|slam|sting|swing|pounce|grab|tear|constrict|crush|swat|sweep_|tail_sweep|swoop|snap|kick|brood_burst|death_roll|ambush|kill/.test(c)) return "attack";
  if (/walk|run|charge|crawl|scuttle|shamble|sprint|slither|stalk|creep|concertina|bound|dash|hop|back_up|turn_|limp|roam|flee|sneak/.test(c)) return "step";
  if (/idle|look|rest|doze|rumble|talk|trade|groom|graze|drink|eat|feed|sniff|smell|sit|stand|wake|bask|yawn|hover|fly|flap|glide|swim|wade|inspect|current|gully/.test(c)) return "idle";
  return null;
}
/** A clip with no marks of its own: two feet (or pairs) a round, a bite near its middle, a voice at its start. */
export function guessCues(clip: string, seconds: number): Cue[] {
  const m = momentOf(clip);
  if (!m) return [];
  if (m === "step") return seconds < 0.5 ? [["step", 0.02]] : seconds < 4.5 ? [["step", 0.02], ["step", seconds / 2]] : [0, 1, 2, 3].map((i) => ["step", 0.02 + (i * seconds) / 4] as Cue);
  if (m === "attack") return [["attack", Math.min(seconds * 0.4, 1.6)]];
  return [[m, m === "idle" ? Math.min(0.3, seconds / 4) : 0.05]];
}
export type CueTable = Record<string, Record<string, Cue[]>>;
/** What happens in a clip: its card's marks (`cues.json`), the guns' own, else a guess from its name. */
export function cuesFor(table: CueTable, thing: string, clip: string, seconds: number): Cue[] {
  return GUN_CUES[thing]?.[clip] ?? table[thing]?.[clip] ?? (isGun(thing) ? [] : guessCues(clip, seconds));
}

/**
 * The file to play for a moment this thing has no sound of its own for: a creature without a roar threatens with its idle
 * voice; a theropod's claw is its attack. Null is a hole, and the test fails on one.
 */
export function soundFor(have: (id: string) => boolean, thing: string, moment: Moment): string | null {
  const back: Record<string, string[]> = { shot: ["shot_1"], eat: ["attack"], claw: ["attack"], beam: ["roar"], call: ["roar"], howl: ["roar"], jet: ["idle"], burst: ["attack"], wings: ["attack"], roar: ["idle"], beat: ["step"], knock: ["attack"] };
  for (const m of [moment, ...(back[moment] ?? [])]) if (have(`${thing}/${m}`)) return `${thing}/${m}`;
  return null;
}

/** Cues the clip went past since the last frame. A jump back is a new round (or a rewind): the start of it counts. */
export function passed(cues: readonly Cue[], lead: (m: Moment) => number, before: number, now: number): { moment: Moment; skip: number }[] {
  const out: { moment: Moment; skip: number }[] = [];
  for (const [moment, at] of cues) {
    const start = Math.max(0, at - lead(moment)), skip = Math.max(0, lead(moment) - at);
    const hit = before < 0 || now < before ? start <= now && now - start < 0.3 : before < start && start <= now;
    if (hit) out.push({ moment, skip });
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------ how it gets to you */

export interface Way { /** blocks to it */ dist: number; /** blocks of wall in between */ wall?: number; /** you are under water and it is not, or the other way */ surface?: boolean; /** both under water */ under?: boolean }
export interface Heard { gain: number; /** Hz: what is above is gone */ top: number; /** seconds it takes to arrive */ late: number }

/**
 * Distance, walls and water. Close by it is as made; the loudness halves about every doubling of the distance after its
 * first blocks and is gone at its reach; the air takes the treble first; each block of wall takes more of both.
 */
export function heardAt(way: Way, t: Pick<Thing, "level" | "reach">): Heard {
  const d = Math.max(0, way.dist), near = Math.max(2.5, t.reach * 0.14);
  if (d >= t.reach) return { gain: 0, top: 300, late: 0 };
  let gain = t.level * (near / Math.max(near, d)) ** 0.9 * (1 - (d / t.reach) ** 3);
  let top = 18000 * Math.exp(-d / (t.reach * 0.42));
  const w = Math.min(6, Math.max(0, way.wall ?? 0));
  if (w > 0) { gain *= 0.62 * 0.82 ** w; top = Math.min(top, 2400 * 0.72 ** w); }
  if (way.surface) { gain *= 0.3; top = Math.min(top, 600); } else if (way.under) top = Math.min(top, 2600);
  return { gain, top: Math.max(180, Math.round(top)), late: d > 18 ? Math.min(1.2, d / 343) : 0 };
}

/** The four ways a shot sounds. Past `FAR` blocks the far recording takes over, fading across a third of the way. */
export const FAR = 45;
export function shotMix(o: { dist: number; silenced?: boolean; inside?: boolean; take?: number }): [moment: string, gain: number][] {
  const n = (o.take ?? 0) % 3;
  if (o.silenced) return [[`silenced_${(n % 2) + 1}`, 1]];
  const far = Math.max(0, Math.min(1, (o.dist - FAR * 0.67) / (FAR * 0.66)));
  const close: [string, number] = [o.inside ? "indoors" : `shot_${n + 1}`, Math.cos((far * Math.PI) / 2)];
  return far <= 0 ? [close] : far >= 1 ? [["far", 1]] : [close, ["far", Math.sin((far * Math.PI) / 2)]];
}
/** Indoors: a roof, and most of what is round you is wall. `hits` are the rays sent out, up first. */
export const isInside = (up: boolean, hits: readonly boolean[]): boolean => up && hits.filter(Boolean).length >= hits.length * 0.7;
