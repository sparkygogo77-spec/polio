/**
 * 🦖 BEHAVE (J, 7 Dec 04:20 on the T-rex: "ALGORITHM for its movement iis weird it needs to patrol … its inaccurately
 * wandering and randomly resting, we need slight reserach per creature on behavior because a t rex would be looking for
 * food or sleeping or eggs"; 8 Dec 02:06 on crab5_reef: "shouldnt be able to leave water"): a short behaviour sheet per
 * creature, read from research, that the sandbox follows instead of a random wander.
 *
 * A sheet says where it may go (land, water only, or the shore between), how far it patrols from its home and whether
 * that home is a nest it goes back to, what it eats and how big a meal it will go for, how much of its day it sleeps,
 * and when it is about. `mind.ts` weighs its choices by it; `guest.ts` and the first model's life walk its patrol.
 * Import-free, so node tests read it.
 */

export type Habitat = "land" | "water" | "shore";
export type Sheet = {
  id: string;
  label: string;
  /** Matched against the model's name and file. */
  match: RegExp;
  /** land: keeps out of water deeper than its knees (unless it has a swim); water: never leaves it; shore: either. */
  habitat: Habitat;
  hunter: number;
  social: number;
  /** Its patrol: how far from home (in its own body lengths), how many stops a round, and whether home is a nest it
   *  comes back to (rests and sleeps there). */
  patrol: { lengths: number; stops: number; nest: boolean };
  /** What it eats, in plain words (prey animals of these kinds are set out for it: `prey.ts`). */
  food: string[];
  /** The biggest prey it goes for, against its own size (radius). */
  preyUpTo: number;
  /** Share of a day it spends asleep or lying up (0..1). */
  sleep: number;
  /** When it is about. */
  active: "day" | "night" | "dusk" | "any";
  /** The sheet in a few lines (the behaviour pane shows them). */
  lines: string[];
  sources: string[];
};

export const SHEETS: Sheet[] = [
  {
    id: "trex", label: "T-rex", match: /t-?rex|tyranno/i, habitat: "land", hunter: 0.9, social: 0.2,
    patrol: { lengths: 4, stops: 5, nest: true }, food: ["cow", "pig", "sheep"], preyUpTo: 1.2, sleep: 0.55, active: "any",
    lines: [
      "Walks a beat round its ground at about 1.3 m/s; a slow walker, no long chases.",
      "Hunts big plant-eaters (healed bite marks on Edmontosaurus tails) and scavenges what it finds; in the sandbox the world's cows, pigs and sheep.",
      "Rests most of the day, crouched like a bird on its shins; comes back to its nest to lie up and guard eggs.",
      "Stays on land; it can swim but does not go into deep water by choice.",
    ],
    sources: [
      "https://en.wikipedia.org/wiki/Tyrannosaurus",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC8059583 (van Bijlert et al. 2021, walking 1.28 m/s)",
      "https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0004591 (Milner et al. 2009, theropod resting trace)",
      "https://en.wikipedia.org/wiki/Lion (big predators lie up ~20 h a day)",
      "handovers/open/research/trex.json (84 facts, 🦖 TREX)",
    ],
  },
  {
    id: "spidercrab", label: "Spider crab", match: /spidercrab|spider_?crab|crab5|crab/i, habitat: "water", hunter: 0.35, social: 0.3,
    patrol: { lengths: 6, stops: 4, nest: false }, food: ["clam", "carrion"], preyUpTo: 0.6, sleep: 0.4, active: "night",
    lines: [
      "Lives on the sea floor and breathes with gills: it never leaves the water.",
      "Picks its way over the bed at night, scavenging dead animals and picking at shellfish and weed.",
      "Shelters still by day; slow, small patrols near where it lives.",
      "Comes up to shallower water only to spawn.",
    ],
    sources: [
      "https://en.wikipedia.org/wiki/Japanese_spider_crab",
      "https://en.wikipedia.org/wiki/Crab",
    ],
  },
  {
    id: "kraken", label: "Kraken (giant squid)", match: /kraken|squid|architeuth/i, habitat: "water", hunter: 0.85, social: 0.1,
    patrol: { lengths: 10, stops: 4, nest: false }, food: ["cod", "salmon", "squid"], preyUpTo: 0.8, sleep: 0.25, active: "any",
    lines: [
      "A deep-sea animal (hundreds of metres down): it never leaves the water and keeps under the surface.",
      "Drifts and hunts fish and other squid, grabbing with its two long tentacles (filmed attacking bait at 900 m).",
      "Roams the open water alone; no nest.",
    ],
    sources: [
      "https://en.wikipedia.org/wiki/Giant_squid",
      "https://doi.org/10.1098/rspb.2005.3158 (Kubodera & Mori 2005, first live pictures)",
    ],
  },
  {
    id: "spider", label: "Orb spider", match: /spider(?!crab|_?crab)/i, habitat: "land", hunter: 0.85, social: 0.05,
    patrol: { lengths: 5, stops: 3, nest: true }, food: ["beetle"], preyUpTo: 0.5, sleep: 0.5, active: "dusk",
    lines: [
      "Keeps to its web: builds it at dusk and sits at the hub or in a retreat at its edge.",
      "Eats insects caught in the web; goes out from the web only a short way.",
      "Hides still in its retreat through the day.",
      "A land animal: keeps out of water.",
    ],
    sources: [
      "https://en.wikipedia.org/wiki/Orb-weaver_spider",
      "https://en.wikipedia.org/wiki/Araneus",
    ],
  },
  {
    id: "shark", label: "Shark", match: /shark|megalodon/i, habitat: "water", hunter: 0.9, social: 0.1,
    patrol: { lengths: 14, stops: 5, nest: false }, food: ["cod", "salmon", "squid"], preyUpTo: 1, sleep: 0.05, active: "any",
    lines: [
      "Must keep swimming to breathe (water over its gills): almost never rests.",
      "Patrols a long beat, coming back past the same feeding spots.",
      "Never leaves the water.",
    ],
    sources: ["https://en.wikipedia.org/wiki/Great_white_shark"],
  },
  {
    id: "mammoth", label: "Mammoth", match: /mammoth|elephant/i, habitat: "land", hunter: 0.05, social: 0.8,
    patrol: { lengths: 8, stops: 5, nest: false }, food: ["grass"], preyUpTo: 0, sleep: 0.1, active: "any",
    lines: [
      "Grazes on the move most of the day with its herd.",
      "Sleeps only about two hours a day (wild elephants), often standing.",
      "A land animal; wades but does not live in water.",
    ],
    sources: ["https://doi.org/10.1371/journal.pone.0171903 (Gravett et al. 2017, wild elephants sleep ~2 h)"],
  },
  {
    id: "croc", label: "Crocodile", match: /croc|gator|alligator/i, habitat: "shore", hunter: 0.85, social: 0.3,
    patrol: { lengths: 6, stops: 3, nest: true }, food: ["cow", "pig", "sheep", "chicken", "cod", "salmon"], preyUpTo: 1, sleep: 0.5, active: "any",
    lines: [
      "Lives at the water's edge: basks on the bank, hunts from the water.",
      "Ambushes animals that come to drink (the world's cows, pigs, sheep and chickens); also eats fish (cod, salmon).",
      "Stays near the water; a nest on the bank.",
    ],
    sources: ["https://en.wikipedia.org/wiki/Nile_crocodile"],
  },
];

/**
 * 🌫 SANDREAL3 (J, 11 Dec: "my lantern models are acting like mobs lol"): a held thing, not an animal: his lanterns and
 * rings, an item, a tool or a weapon (by its name or file). It has no mind: it stands where it is put and plays only what
 * it is asked; no thought over it, no wandering, no following its kind, and the creatures do not take it for kin or prey.
 */
/* 🔨 ANVIL (J, 11 Dec 2026: "the guns are in the sand box acting like mobs"): a gun is an item too (gun1911b_F). */
export const ITEM = /lantern|(^|[\s_/.-])(ring|item|tool|sword|greatsword|chainsaw|halberd|knife|knives|tomahawk|weapon|shield|staff|wand|gauntlet|glove|optic|reflex|holo|acog|suppressor|silencer|peq\d*|foregrip|attach|attachment|killstreak|tablet|rcxd|drone|cruise|camera|sentry|crossbow|launcher|minigun|jet|arsenal|gundepth)s?([\s_/.-]|$)|(^|[\s_/.-])(tactical[_ -]?kit|missile[_ -]?kit)([\s_/.-]|$)|(^|[\s_/.-])(gun|pistol|revolver|rifle|shotgun|smg|sniper|carbine|lmg|rpg)s?(\d|[\s_/.-]|$)|(^|[^\d])1911|(^|[\s_/.-])gun1911|deagle\d*|desert[\s_-]?eagle|(^|[\s_/.-])(an94|awm|awp|barrett|m82|m107|m24(?:0b?|9)?|l96|intervention|cheytac|msr|kar98k?|svd|dragunov|fiveseven|raygun|thundergun|wavegun|blundergat|wunderwaffe|paralyzer|scavenger|ballista|dsr\d*|xpr\d*|svu|locus|spas\d*|mp5|mp7|mp40|msmc|mtar|pdw\d*|skorpion|chicom|kap40|tac45|ksg|r870|m8a1|m27|m14|m16a?2?|mg42|ppsh\d*|thompson|garand|famas|galil|aug|commando|scarh|ak47|ak74u|fal|hamr|lsat|swat556|type25|vector|peacekeeper|stakeout|stoner\d*|executioner|python|olympia|cz75|b23r|magnum)([\s_/.-]|$)/i;
/** By the model's name and its file's own name only: never the folders (J's whole library sits in "LanternLive" and
 *  the Helper's project is "lanterns"). True for anything without a life of its own: an item, a block or scenery
 *  (🏙️ CITY96). Whether it is a held item (anvil, pickup) is `itemKind` in `models/anvil/items.ts`, never this. */
export function isItem(name: string, url = ""): boolean {
  return thingOf(name, url) !== null;
}

/* 💍 ITEMFIX (J, 15 Dec 2026: "it thinks my gold blcok is nesting, and my rings are for some reason letting villagers be
   because they ate? they should only be items"). Two holes in the rule above, not in the names:
   - a model chat names its takes after its lane ("ringten", "gun10", "lanterns2"): the word is the item, the rest is the
     take, so each word of the name is also read without a trailing "ten", number or plural;
   - a block was nothing to it (gold_block_A, polished_deepslate_B, quartz_pillar_C): a block is a thing too, and is told
     by the game's block words and by the light lab's own block list (`models/light/kit`). */
const ITEM_WORD = /^(lantern|ring|item|tool|sword|greatsword|chainsaw|halberd|knife|knives|tomahawk|weapon|shield|staff|wand|gun|pistol|revolver|rifle|shotgun|smg|sniper|carbine|lmg|rpg|crossbow|launcher|minigun|jet|gundepth|arsenal|deagle|an94|awm|fiveseven|gauntlet|glove|optic|reflex|holo|acog|suppressor|silencer|peq|foregrip|attach|attachment|killstreak|streak|tablet|rcxd|drone|cruise|camera|sentry|sentries|raygun|thundergun|wavegun|blundergat|wunderwaffe|paralyzer|scavenger|ballista|dsr|xpr|svu|locus)$/i;
const CONSTRUCT_WORD = /^constructs?\d*$/i;
const BLOCK_WORD = /^(block|slab|stairs?|planks?|bricks?|tiles?|pillar|ore|cobblestone|deepslate|blackstone|quartz|obsidian|terracotta|concrete|wool|glowstone|netherrack|basalt|lava)$/i;
/** The light lab's blocks (`models/light/kit/kit.ts` KIT ids): kept here as words so this file stays import-free. */
export const LAB_BLOCKS = ["diamond_block", "iron_block", "gold_block", "nether_bricks", "polished_blackstone", "polished_blackstone_bricks", "chiseled_polished_blackstone", "polished_deepslate", "deepslate_bricks", "deepslate_tiles", "chiseled_deepslate", "quartz_block", "chiseled_quartz_block", "quartz_bricks", "quartz_pillar", "smooth_quartz", "lava_still"];
/** A name's words: split at spaces, marks and case changes ("RingTen" is ring, ten). */
const wordsOf = (s: string) => s.replace(/\.(glb|gltf|blend|bbmodel)$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").split(/[\s_/.\-]+/).filter(Boolean);
/** A word without the take it carries: "ringten" ring, "gun10" gun, "lanterns" lantern. */
const stem = (w: string) => w.replace(/(?:ten|\d)+$/i, "").replace(/s$/i, "");
/** A file's own name from a path, a Helper URL (`…?path=creatures%2F…`) or one encoded again whole (🏙️ CITY96: a link
 *  passed through a query of its own came in as `http%3A%2F%2F…`, and its file name was never read). */
export const fileOf = (url: string) => {
  let s = url ?? "";
  for (let i = 0; i < 3 && /%[0-9a-f]{2}/i.test(s.split(/[?#]/)[0] ?? ""); i++) { try { const d = decodeURIComponent(s); if (d === s) break; s = d; } catch { break; } }
  const path = /[?&]path=([^&#]*)/.exec(s)?.[1];
  if (path !== undefined) { s = path; for (let i = 0; i < 2 && /%[0-9a-f]{2}/i.test(s); i++) { try { s = decodeURIComponent(s); } catch { break; } } }
  return s.split(/[?#]/)[0]!.split(/[\\/]/).pop() ?? "";
};
const stripExt = (s: string) => s.replace(/\.(glb|gltf|blend|bbmodel)$/i, "");
/** One name (or file name): "item", "block" or null. */
function thingOfName(s: string): "item" | "block" | null {
  if (!s) return null;
  const clean = stripExt(s);
  if (ITEM.test(clean)) return "item";
  const words = wordsOf(clean);
  if (words.some((w) => ITEM_WORD.test(w) || ITEM_WORD.test(stem(w)))) return "item";
  if (!CREATURE_GUARD.test(clean) && words.some((w) => CONSTRUCT_WORD.test(w))) return "item";
  const low = words.map((w) => w.toLowerCase()), joined = low.join("_");
  if (LAB_BLOCKS.some((b) => joined === b || joined.startsWith(`${b}_`))) return "block";
  if (low.some((w) => BLOCK_WORD.test(w))) return "block";
  return null;
}
/**
 * 💍 ITEMFIX: what a model is when it is not a creature: an item (held, dropped, looked over) or a block (placed, solid,
 * still), else null (it lives). By its name and its file's own name, never the folders. Neither ever gets a mind, a
 * hunger, a creature's clip or a speech line.
 */
/* 🏙️ CITY96 (J, 17 Dec: "why are my floating cities acting like animals"): architecture is scenery: it keeps its own
   authored loop (a mill turning, a mail boat rising) where it was put, and is no animal (no mind, needs, thoughts,
   wandering, senses or fights) and no item (no anvil, no pickup). Told by its file's own name or its label, by the
   exported families below, by a tag in the GLB (`userData.kind`), or by the runtime footprint safety net (>= 5.5 m). */
const ARCHITECTURE = /(?:^|[_ .-])(?:(?:astra|neon|fable|opus)\d*[_ -]city|city[_ -](?:cathedral|hall|houses|market|smithy|stall|plaza|citadel|bridge|gate|tower|keep|wall|square|fountain)|map|maps|landmark|landmarks|arena|arenas|base|bases|interior|interiors|monolith|monoliths|ravine|ravines|nuketown|hijacked|firing[_ -]?range|proving[_ -]?grounds?|raid|standoff|kino|temple|temples|cave|caves|citadel|citadels|fortress|fortresses|courtyard|courtyards|estate|estates|theater|theatre|theaters|theatres|yacht|yachts|cruise[_ -]?ship|cruiseship|cruiseliner|machine|machines|packapunch|pack[_ -]?a[_ -]?punch|juggernog|speedcola|speed[_ -]?cola|quickrevive|quick[_ -]?revive|doubletap|double[_ -]?tap|mysterybox|mystery[_ -]?box|forge|forges|anvil|anvils|pedestal|pedestals|batter(?:y|ies)|altar|altars|vehicle|vehicles|rover|rovers|lander|landers|pod|pods|plaza|village|cathedral|smithy|aqueduct|guildhall|fountain|watchtower|bakery|barn|mill|castle|building|buildings|structure|structures|city|cities|house|houses|tower|towers|bridge|bridges|wall|walls|prop|props|neighbou?rhoods?|scenery|architecture)(?:[_ .-]|$)/i;
const VEHICLE_WORD = /(?:^|[_ .-])vehicles?(?:[_ .-]|$)/i;
const CREATURE_GUARD = /(?:^|[_ .-])(?:guard|golem|knight|giant|dragon|spider|spiderlegs|spidercrab|crab|titan|titanoboa|mob|mobs|mobten|mobredo|boss|bosses|layered|anatomy|crawler|hound|wraith|stalker|borer|howler|leviathan|warden|archon|queen|sentinel|behemoth|colossus|cow|pig|sheep|chicken|creeper|zombie|villager|villageten|bluevillager|hero|exosuit|spacesuit|ironman|sovereign[_ -]?suit|suit|lizard|lizardman|rat|wolf|wolves|mammoth|elephant|cthulhu|godzilla|trex|t-?rex|rex|indominus|tyranno|theropod|croc|crocodile|alligator|gator|shark|megalodon|kraken|squid|whale|snake|boa|wasp|bat|nightbat|bigfoot|orangutan|horse|dray|fish|eel|dino|dinosaur|raptor|beast|creature|animal|monster|demon|berserker|ravager|rotwalker|wendigo|brute|duel|soldier|person|humanoid|playerskin|player[_ -]?skin|npc|vesper|regent)(?:[_ .-]|$)/i;
const SCENERY_TAG = /^(scenery|architecture|building|structure)$/i;
/** Any untagged, non-creature model whose horizontal footprint reaches this many blocks auto-classifies as scenery. */
export const SCENERY_FOOTPRINT_M = 5.5;
/** The model's name or file explicitly identifies a living creature, boss, mob, layered anatomy, or humanoid suit. */
export function isCreatureName(name: string, url = ""): boolean {
  const f = stripExt(fileOf(url)), n = (name ?? "").trim();
  if (VEHICLE_WORD.test(f) || VEHICLE_WORD.test(n)) return false;
  return CREATURE_GUARD.test(f) || CREATURE_GUARD.test(n) || sheetOf(`${n} ${f}`) !== null;
}
/** The model's name or file says it is architecture/scenery. Never a folder, never a creature like city_guard or mob_cave_howler. */
export function isScenery(name: string, url = ""): boolean {
  const f = stripExt(fileOf(url)), n = (name ?? "").trim();
  const model = f || stripExt(n);
  if (VEHICLE_WORD.test(f) || VEHICLE_WORD.test(n)) return true;
  if (/(?:^|[_ .-])(?:tower|map|landmark|machine|arena|city|castle|house|lair|den|shack|farm|cage|statue|temple|base|bridge)s?(?:[_ .-]v?\d+)?$/i.test(model)) return true;
  if (/(?:^|[_ .-])zombie[_ .-](?:map|machine|arena)(?:[_ .-]|$)/i.test(model)) return true;
  if (f && !CREATURE_GUARD.test(f) && ARCHITECTURE.test(f)) return true;
  if (CREATURE_GUARD.test(f) || CREATURE_GUARD.test(n)) return false;
  return ARCHITECTURE.test(f) || ARCHITECTURE.test(n);
}
type Tagged = { userData?: Record<string, unknown>; children?: Tagged[]; parent?: unknown };
/** The loaded model carries a scenery tag (its scene, or a node up to two levels down: a stage wraps the file's scene). */
export function taggedScenery(o: Tagged | null | undefined, depth = 2): boolean {
  if (!o) return false;
  const u = o.userData ?? {}, k = u.kind ?? u.polioKind ?? (u.polio as { kind?: unknown } | undefined)?.kind;
  if (typeof k === "string" && SCENERY_TAG.test(k)) return true;
  return depth > 0 && (o.children ?? []).some((c) => taggedScenery(c, depth - 1));
}
/** Runtime geometry safety net: any non-creature GLB with a >= 5.5 m horizontal footprint auto-promotes to scenery. */
export function isOversizedScenery(name: string, url: string, width: number, depth: number, threshold = SCENERY_FOOTPRINT_M): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(depth) || width < 0 || depth < 0 || !Number.isFinite(threshold) || threshold <= 0) return false;
  if (Math.max(width, depth) < threshold) return false;
  return !isCreatureName(name, url);
}
export function thingOf(name: string, url = ""): "item" | "block" | "scenery" | null {
  if (isScenery(name, url)) return "scenery";
  const a = thingOfName(name), b = thingOfName(fileOf(url));
  return a === "item" || b === "item" ? "item" : a ?? b;
}
/** Full classification for a loaded model: name, GLB tag, or oversized horizontal footprint safety net. */
export function classifyLoaded(
  name: string,
  url = "",
  dims?: readonly [number, number, number] | { x: number; y?: number; z: number } | null,
  root?: Tagged | null,
): "item" | "block" | "scenery" | null {
  if (isScenery(name, url) || taggedScenery(root)) return "scenery";
  const byName = thingOf(name, url);
  if (byName !== null) return byName;
  if (dims && typeof dims === "object") {
    const w = "x" in dims ? dims.x : dims[0];
    const d = "z" in dims ? dims.z : dims[2];
    if (isOversizedScenery(name, url, w, d)) return "scenery";
  }
  return null;
}
/** 💍 ITEMFIX: a block: placed as a block, solid, still. */
export const isBlock = (name: string, url = "") => thingOf(name, url) === "block";

/** The sheet for a model (by its name and file), or null: it lives by its plain needs. */
export function sheetOf(name: string): Sheet | null {
  for (const s of SHEETS) if (s.match.test(name)) return s;
  return null;
}

/** May it be where the water is this deep (0: dry land)? `need`: the depth a water creature needs to swim there. */
export function mayBe(habitat: Habitat, depth: number, need: number, swims = false): boolean {
  if (habitat === "water") return depth >= need;
  if (habitat === "land") return swims || depth < 0.5;
  return true;
}

/**
 * Its patrol: a loop of stops round its home, walked in order (not a random spot each time). With a nest, every round
 * ends back at the nest. Stops where it may not be (the sea for a land animal, land for a crab) are moved toward home
 * until they fit, or dropped.
 */
export class Patrol {
  readonly home: [number, number];
  readonly stops: [number, number][] = [];
  private i = 0;
  constructor(home: readonly number[], radius: number, sheet: Sheet, r: () => number, ok: (x: number, z: number) => boolean = () => true) {
    this.home = [home[0]!, home[home.length === 3 ? 2 : 1]!];
    /* In the sandbox a round is a few body lengths (a real T-rex walked tens of km): big enough to see it go, small enough to see it come back. */
    const reach = Math.min(60, Math.max(6, sheet.patrol.lengths * radius)), n = Math.max(3, sheet.patrol.stops), a0 = r() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * Math.PI * 2 + (r() - 0.5) * 0.6, d = reach * (0.6 + r() * 0.4);
      for (let f = 1; f > 0.15; f -= 0.2) {
        const x = this.home[0] + Math.sin(a) * d * f, z = this.home[1] + Math.cos(a) * d * f;
        if (ok(x, z)) { this.stops.push([x, z]); break; }
      }
    }
    if (sheet.patrol.nest) this.stops.push([this.home[0], this.home[1]]);
    if (!this.stops.length) this.stops.push([this.home[0], this.home[1]]);
  }
  /** The next stop of the round. */
  next(): [number, number] { const s = this.stops[this.i % this.stops.length]!; this.i++; return [s[0], s[1]]; }
  /** Which stop it walks to next (0-based). */
  get at(): number { return this.i % this.stops.length; }
  /** How far its farthest stop is from home. */
  get reach(): number { return Math.max(0, ...this.stops.map(([x, z]) => Math.hypot(x - this.home[0], z - this.home[1]))); }
}
