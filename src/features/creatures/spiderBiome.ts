/**
 * 🕸 SPIDERBIOME (J, 3 Dec 01:04: "i want the spider and its spiderlings to be generated according to biome so put that
 * in the sandbox that its expecting variations for each biome but if i dont provide it fallback to a random of the
 * existing"): one slot per biome for the spider's look (its colours by material name, and its spiderlings' own colour).
 * J fills a slot in `src/data/spider-biomes.json`; a biome whose slot is empty gets a random pick of the spider looks
 * that already exist (the two J made: the albino orb-weaver and the red one). The cave itself stays natural.
 *
 * Import-free (tests/spiderbiome.mjs runs it in Node): it works on anything with material names and colours.
 */

/** A spider look: colours by material name ("spider dark", "spider orb_weaver:band" …); "spider baby" is the spiderlings. */
export type SpiderLook = { id: string; name: string; colours: Record<string, string> };
/** What J writes in a slot: a name, the colours by material name, and (optional) the spiderlings' colour. */
export type SlotEntry = { name?: string; colours?: Record<string, string>; spiderlings?: string } | null;
export type SpiderTable = Record<string, SlotEntry>;

/** The spiderlings' material in every spider file (the 38 `spider_spiderling_NN` nodes). */
export const SPIDERLING_MAT = "spider baby";

/**
 * The spider looks that exist now, read from the files' own colours (sRGB): J's 2 Dec 01:18 albino orb-weaver
 * (`spider_orb.glb`) and his 1 Dec red look (`spider_orb_red.glb`, the recolour every other take wears).
 */
export const EXISTING: SpiderLook[] = [
  {
    id: "albino", name: "Albino orb-weaver", colours: {
      "spider dark": "#ecf3fe", "spider hair.001": "#d6dcff", "spider tip": "#cebc9e", "spider knee": "#b21f1f", "spider red2": "#ff3d33", "spider flesh": "#ad453f",
      "spider body": "#423c38", "spider pale": "#000000", "spider eyegloss": "#bb1111", "spider eyeiris": "#030303", "spider glint": "#ffeded", "spider red": "#610505",
      "spider fang.001": "#9b2228", "spider body.001": "#bdd0ef", "spider orb_weaver:base": "#dde7f8", "spider orb_weaver:band": "#ffffff", "spider orb_weaver:joint": "#cccfff",
      "spider orb_weaver:hair0": "#1a1917", "spider orb_weaver:hair1": "#2a2722", "spider orb_weaver:spine": "#bb1111", "spider orb_weaver:dark": "#740202",
      "spider baby": "#55453c", "spider eye": "#ffe559",
    },
  },
  {
    id: "red", name: "Red spider", colours: {
      "spider dark": "#545a5f", "spider hair.001": "#65332f", "spider tip": "#000000", "spider knee": "#b21f1f", "spider red2": "#ff3d33", "spider flesh": "#610505",
      "spider body": "#7b848a", "spider pale": "#000000", "spider eyegloss": "#bb1111", "spider eyeiris": "#030303", "spider glint": "#ffeded", "spider red": "#610505",
      "spider fang.001": "#9b2228", "spider body.001": "#7b848a", "spider orb_weaver:base": "#545a5f", "spider orb_weaver:band": "#b21f1f", "spider orb_weaver:joint": "#000000",
      "spider orb_weaver:hair0": "#65332f", "spider orb_weaver:hair1": "#65332f", "spider orb_weaver:spine": "#000000", "spider orb_weaver:dark": "#545a5f",
      "spider baby": "#55453c", "spider eye": "#ffe559",
    },
  },
];

/** The slots: one per biome group of the seeded world (`biomegen.ts` GROUP), plus the big cave under the mountains. */
export const SLOTS: { id: string; name: string }[] = [
  { id: "plains", name: "Plains" }, { id: "forest", name: "Forest" }, { id: "jungle", name: "Jungle" }, { id: "desert", name: "Desert" },
  { id: "savanna", name: "Savanna" }, { id: "taiga", name: "Taiga & snow" }, { id: "swamp", name: "Swamp" }, { id: "steppe", name: "Steppe" },
  { id: "mountains", name: "Mountains" }, { id: "cave", name: "Cave" }, { id: "beach", name: "Beach" }, { id: "ocean", name: "Ocean" }, { id: "reef", name: "Warm reef" },
];

/** Words in a real Minecraft biome name → its slot ("minecraft:dark_forest" → forest, "dripstone_caves" → cave). */
const WORDS: [RegExp, string][] = [
  [/cave|deep_dark|dripstone|lush/, "cave"], [/warm_ocean|lukewarm|reef/, "reef"], [/ocean|river|sea/, "ocean"], [/beach|shore/, "beach"],
  [/jungle|bamboo/, "jungle"], [/desert|badlands|mesa/, "desert"], [/savanna/, "savanna"], [/taiga|snow|frozen|ice|grove|tundra/, "taiga"],
  [/swamp|mangrove/, "swamp"], [/steppe/, "steppe"], [/mountain|peak|hill|slope|windswept|stony/, "mountains"], [/forest|birch|wood|cherry/, "forest"],
  [/plain|meadow|field|sunflower|village/, "plains"],
];
/** The slot a place falls in: the big cave by its id, else its biome (a seeded group or a real Minecraft name). */
export function slotOf(place: { id?: string; biome?: string } | null | undefined): string | null {
  if (!place) return null;
  if (/cave/i.test(place.id ?? "")) return "cave";
  const b = (place.biome ?? "").toLowerCase().replace(/^minecraft:/, "");
  if (SLOTS.some((s) => s.id === b)) return b;
  for (const [re, slot] of WORDS) if (re.test(b)) return slot;
  return null;
}

/** A filled slot (it names at least one colour), or null. */
export function slotLook(table: SpiderTable, slot: string): SpiderLook | null {
  const e = table[slot];
  if (!e) return null;
  const colours = { ...(e.colours ?? {}) };
  if (e.spiderlings) colours[SPIDERLING_MAT] = e.spiderlings;
  if (!Object.keys(colours).length) return null;
  return { id: `slot:${slot}`, name: e.name ?? `${SLOTS.find((s) => s.id === slot)?.name ?? slot} spider`, colours };
}

export type Pick = { slot: string | null; from: "slot" | "random"; look: SpiderLook };
/** The spider (and spiderlings) for a slot: the slot's own look when J filled it, else a random existing one. */
export function pickSpider(slot: string | null, table: SpiderTable, rand: () => number = Math.random): Pick {
  const own = slot ? slotLook(table, slot) : null;
  if (own) return { slot, from: "slot", look: own };
  return { slot, from: "random", look: EXISTING[Math.min(EXISTING.length - 1, Math.floor(rand() * EXISTING.length))]! };
}

/** Each slot, filled or empty (what the sandbox shows J). */
export const slotStates = (table: SpiderTable): { id: string; name: string; filled: boolean; look: string | null }[] =>
  SLOTS.map((s) => { const l = slotLook(table, s.id); return { id: s.id, name: s.name, filled: !!l, look: l?.name ?? null }; });

/** A material's colour in a look: its own name, or the same part of another leg take ("spider huntsman:band" → orb_weaver's band). */
export function colourFor(look: SpiderLook, material: string): string | null {
  const n = material.trim();
  if (look.colours[n]) return look.colours[n]!;
  const leg = /^spider [a-z_]+:([a-z]+)\d*$/i.exec(n);
  if (leg) { const hit = Object.entries(look.colours).find(([k]) => new RegExp(`^spider [a-z_]+:${leg[1]}\\d*$`, "i").test(k)); if (hit) return hit[1]; }
  return null;
}

type Mat = { name: string; color?: { set: (hex: string) => unknown }; needsUpdate?: boolean };
type Node = { material?: Mat | Mat[]; traverse: (f: (o: Node) => void) => void };
/** Is this model a spider (any material named "spider …" other than its silk)? */
export function isSpider(root: Node): boolean {
  let yes = false;
  root.traverse((o) => { for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) if (/^spider (?!line|silk)/i.test(m.name)) yes = true; });
  return yes;
}
/** Puts a look on a spider and its spiderlings; hands back how many materials changed. */
export function wearLook(root: Node, look: SpiderLook): number {
  const seen = new Set<Mat>();
  let n = 0;
  root.traverse((o) => {
    for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
      if (seen.has(m) || !m.color) continue;
      seen.add(m);
      const hex = colourFor(look, m.name);
      if (hex) { m.color.set(hex); m.needsUpdate = true; n++; }
    }
  });
  return n;
}
