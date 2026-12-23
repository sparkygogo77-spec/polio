/**
 * 🗄 SHELF (🧭 LIVE-FULL-NAV-AUDIT-C117, bugs 5 and 7): what a folder of models holds. The model chats save everything
 * they make under `creatures/`, so "it sits in creatures/" never meant "it is alive": Gun1911b, Gunrefine2, Ringten,
 * Cities, Mobredo, Villageten and Blockset were all called creatures in Lanterns → Models and mobs in Add a model.
 *
 *  - mob   : one living animal, person or monster
 *  - gun   : guns and their parts
 *  - ring  : rings (and the folders of ring rounds)
 *  - item  : any other thing to hold or use
 *  - place : cities and other scenery to stand in
 *  - pack  : a try-out folder: many different models of one test (mobredo, villageten, blockset, duels …), no one model
 *
 * One rule, read by the add list, the Lanterns page and its folders. Import-free: a Node test reads it.
 */
export type Shelf = "mob" | "gun" | "ring" | "item" | "place" | "pack";

/** The word a card says for each (never "Creature" for a gun). */
export const SHELF_WORD: Record<Shelf, string> = { mob: "Creature", gun: "Gun", ring: "Ring", item: "Item", place: "Place", pack: "Experiment" };

/** Try-out folders by name (a number on the end is another round of it). */
const PACKS = /^(?:mobredo|mobten|mobstates|villageten|blockset|lightmobs|motion96|astra95|astra96vault|foundry96)\d*$/;
const PLACES = /^(?:cit(?:y|ies)|towns?|villages|maps?|worlds?|places|scenery|terrain)\d*$/;
/** "gun…" but not a Gundam or a Gungan: those are alive (or a mech). */
const GUNS = /^(?:guns?(?!dam|gan)|arsenal|armory96|astra96gun|magnum96|pistols?|revolvers?|rifles?|shotguns?|smgs?|deagle|raygun)/;
/** "ring…" but not a ringtail (an animal), a ringmaster or a ringwraith. */
const RINGS = /^(?:(?:power|lantern)?rings?(?:ten|redo|refine)?)\d*$/;
const ITEMS = /^abilities96$/;

const GUN_WORDS = /(?:^|[^a-z])(?:gun|pistol|revolver|rifle|shotgun|smg|carbine|deagle|1911|m16a?\d?|m14|mp40|mp5|ak47|ak74u|raygun|olympia|spas\d*)(?=[^a-z]|$)/i;

/** The folder's own name, without its marks: "Gun-1911b" → "gun1911b". */
export const shelfKey = (folder: string) => folder.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * What a folder of `creatures/` holds. `files` (its files' names) decide only for a folder no rule knows: when nearly
 * all of them are guns, so is the folder, and the next gun chat's folder needs no new line here.
 */
export function shelfOf(folder: string, files: readonly string[] = []): Shelf {
  /* "_duels", "_modelfix": a chat's own bench */
  if (folder.startsWith("_")) return "pack";
  const k = shelfKey(folder);
  if (PACKS.test(k)) return "pack";
  if (PLACES.test(k)) return "place";
  if (GUNS.test(k)) return "gun";
  if (RINGS.test(k)) return "ring";
  if (ITEMS.test(k)) return "item";
  if (files.length && files.filter((f) => GUN_WORDS.test(f)).length >= files.length * 0.8) return "gun";
  return "mob";
}

/** The same for one file's path ("creatures/gunrefine2/…"); null when it is not in `creatures/`. */
export function shelfOfPath(path: string): Shelf | null {
  const p = path.split(/[\\/]/);
  return p[0]?.toLowerCase() === "creatures" && p.length >= 3 && p[1] ? shelfOf(p[1]) : null;
}

/**
 * Names nobody can tell apart get their folder's own ending: two "1911" (Gun1911 and Gun1911b) become "1911" and
 * "1911 B". A name used once is left alone. `key` is the folder (or anything of its own) each came from.
 */
export function tellApart<T>(list: readonly T[], nameOf: (x: T) => string, keyOf: (x: T) => string): Map<T, string> {
  const by = new Map<string, T[]>();
  for (const x of list) { const n = nameOf(x).toLowerCase(); (by.get(n) ?? by.set(n, []).get(n)!).push(x); }
  const out = new Map<T, string>();
  for (const same of by.values()) {
    if (same.length === 1) { out.set(same[0]!, nameOf(same[0]!)); continue; }
    const taken = new Set<string>();
    /* the plainest folder name first ("gun1911" before "gun1911b"), so it is the one that keeps the bare name */
    const inOrder = [...same].sort((a, b) => keyOf(a).length - keyOf(b).length || keyOf(a).localeCompare(keyOf(b)));
    inOrder.forEach((x, i) => {
      const name = nameOf(x), tail = i ? /\d([a-z])$/i.exec(keyOf(x))?.[1]?.toUpperCase() : "";
      let n = tail ? `${name} ${tail}` : i ? `${name} (${i + 1})` : name;
      for (let j = i + 1; taken.has(n.toLowerCase()); j++) n = `${name} (${j + 1})`;
      taken.add(n.toLowerCase());
      out.set(x, n);
    });
  }
  return out;
}

/** The add list's row for a folder that is not a mob ("Mobs", "Guns" and "Items" are modelGrid.ts's own). */
export const ROW_OF = { gun: "Guns", ring: "Items", item: "Items", place: "Places", pack: "Experiments" } as const satisfies Record<Exclude<Shelf, "mob">, string>;
