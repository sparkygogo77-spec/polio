/**
 * 🏠 HUBPOLISH item 2 (J, 6 Dec 23:30, circling the Nebula Lantern card: "Lets start associating icons for things that
 * represent the same type of thing in the project, lanterns should all be together you can create further categories
 * like the type of model and maybe also its color like red or green lantern … constructs … a weapon type thing").
 *
 * Every model on Home gets one kind (one icon each) and, when its name says so, a colour. Only the shelf's type is imported: a Node test reads it.
 * Kinds (proposed; 🔣 ICONSETS draws the final icons):
 *  - lantern   : the lanterns and their power batteries (red, blue, nebula, dark …)
 *  - ring      : power rings, ring crests, the ring beacon
 *  - construct : the made weapon-like things a ring forms (drill, nuke, rage bull, diving hawk, loot golem, missile kit …)
 *  - forge     : the places a ring is made or charged (ring forge and its parts, lava font)
 *  - relic     : the stones and the gauntlet
 *  - creature  : every living mob
 *  - gun       : guns and their parts (SHELF: the model chats keep them under creatures/ too)
 *  - place     : cities and other scenery
 *  - pack      : a try-out folder of many different models (mobredo, villageten, blockset …)
 *  - other     : anything the words above miss
 */
import type { Shelf } from "./shelf.ts";

export type ThingKind = "lantern" | "ring" | "construct" | "forge" | "relic" | "gun" | "creature" | "place" | "pack" | "other";

export const KINDS: { id: ThingKind; label: string; many: string }[] = [
  { id: "lantern", label: "Lantern", many: "Lanterns" },
  { id: "ring", label: "Ring", many: "Rings" },
  { id: "construct", label: "Construct", many: "Constructs" },
  { id: "forge", label: "Forge", many: "Forges" },
  { id: "relic", label: "Relic", many: "Relics" },
  { id: "gun", label: "Gun", many: "Guns" },
  { id: "creature", label: "Creature", many: "Creatures" },
  { id: "place", label: "Place", many: "Places" },
  { id: "pack", label: "Experiment", many: "Experiments" },
  { id: "other", label: "Other", many: "Other" },
];

/** The lantern corps' colours (and the two named ones), with the swatch each chip shows. */
export const COLOURS: { id: string; label: string; hex: string }[] = [
  { id: "red", label: "Red", hex: "#ff4d4d" },
  { id: "orange", label: "Orange", hex: "#ff9a3c" },
  { id: "yellow", label: "Yellow", hex: "#ffe14d" },
  { id: "green", label: "Green", hex: "#4dff7a" },
  { id: "blue", label: "Blue", hex: "#4da6ff" },
  { id: "indigo", label: "Indigo", hex: "#7a6bff" },
  { id: "violet", label: "Violet", hex: "#d06bff" },
  { id: "gold", label: "Gold", hex: "#ffc94d" },
  { id: "nebula", label: "Nebula", hex: "#9fb4ff" },
  { id: "dark", label: "Dark", hex: "#5a4a7a" },
];

const has = (words: string[], ...w: string[]) => w.some((x) => words.includes(x));

/** What a folder's shelf is as a kind; "item" is left to the words below. */
const SHELF_KIND: Partial<Record<Shelf, ThingKind>> = { mob: "creature", gun: "gun", ring: "ring", place: "place", pack: "pack" };

/** One model's kind and colour from its name (and its file path, when it has one); a folder of models brings its shelf. */
export function kindOf(m: { name: string; kind?: string; path?: string; shelf?: Shelf }): { kind: ThingKind; colour: string | null } {
  /* The file's own name only: a folder ("lanterns_drill/blast_drill.glb") says where it sits, not what it is. */
  const words = `${m.name} ${(m.path ?? "").split("/").pop() ?? ""}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const colour = COLOURS.find((c) => words.includes(c.id))?.id ?? (words.includes("purple") ? "violet" : null);
  let kind: ThingKind;
  const shelved = m.shelf && SHELF_KIND[m.shelf];
  if (shelved) kind = shelved;
  else if (m.kind === "Creature") kind = "creature";
  else if (has(words, "lantern", "battery", "lanterns")) kind = "lantern";
  else if (has(words, "forge", "font", "anvil")) kind = "forge";
  else if (has(words, "ring", "crest", "beacon")) kind = "ring";
  else if (has(words, "stone", "gauntlet", "relic")) kind = "relic";
  else if (has(words, "construct", "constructs", "drill", "nuke", "bull", "hawk", "golem", "missile", "launcher", "mech", "titanic", "sword", "shield", "bow")) kind = "construct";
  else if (has(words, "gun", "pistol", "revolver", "rifle", "shotgun", "smg", "raygun")) kind = "gun";
  else kind = "other";
  /* The nebula lantern's glass and light are the lantern's parts. */
  if (kind === "other" && has(words, "nebula")) kind = "lantern";
  return { kind, colour };
}

/** The kind chips' counts, in KINDS order, kinds with nothing left out. */
export function kindCounts<T extends { name: string; kind?: string; path?: string; shelf?: Shelf }>(list: readonly T[]): { id: ThingKind; n: number; colours: { id: string; n: number }[] }[] {
  const out = KINDS.map((k) => ({ id: k.id, n: 0, colours: new Map<string, number>() }));
  for (const m of list) {
    const k = kindOf(m);
    const row = out.find((r) => r.id === k.kind)!;
    row.n++;
    if (k.colour) row.colours.set(k.colour, (row.colours.get(k.colour) ?? 0) + 1);
  }
  return out.filter((r) => r.n).map((r) => ({ id: r.id, n: r.n, colours: COLOURS.filter((c) => r.colours.has(c.id)).map((c) => ({ id: c.id, n: r.colours.get(c.id)! })) }));
}

/** Does a model pass the chosen kind (and colour)? Nothing chosen: everything passes. */
export function inGroup(m: { name: string; kind?: string; path?: string; shelf?: Shelf }, pick: { kind: ThingKind | null; colour: string | null }): boolean {
  if (!pick.kind) return true;
  const k = kindOf(m);
  return k.kind === pick.kind && (!pick.colour || k.colour === pick.colour);
}
