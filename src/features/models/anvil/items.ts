/**
 * 🔨 ANVIL (J, 11 Dec 2026: "the guns are in the sand box acting like mobs, it should be either on an anvil … for small
 * items just drop an anvil in the middle of my current sandbox"): which models are items, what size they are in the
 * game, how a dropped one lies, and the name of the villager who stands by. No three.js here: tests/anvil-rules.mjs runs
 * this file as it is.
 */
import { fileOf, sheetOf, thingOf } from "../../creatures/behave.ts";

export type ItemRef = { id: string; name: string; url: string };
export type ItemKind = "gun" | "lantern" | "thing";

/** A file's own name, without its folder, query or ending. */
export function baseName(url: string): string {
  return fileOf(url).replace(/\.(glb|gltf|blend)$/i, "");
}

/** What an item is, or null for anything that lives (or a whole scene). */
export function itemKind(name: string, url = ""): ItemKind | null {
  /* 🔨 ANVILFORGE: its folder says it too (creatures/gun1911b/attach/on_fitted.glb is a gun) */
  const folder = (() => { try { return new URL(url, "http://x").searchParams.get("path") ?? ""; } catch { return ""; } })();
  const own = /^creatures\/([^/]+)\//i.exec(folder)?.[1];
  /* 💍 ITEMFIX: a block is a thing but no item: it is placed, never held or laid on the anvil */
  const thing = thingOf(name, url) ?? (own ? thingOf(own) : null);
  if (thing !== "item") return null;
  const s = `${name} ${baseName(url)} ${own ?? ""}`;
  return /gun|pistol|revolver|rifle|1911|deagle|an94|awm|awp|barrett|m82|m107|m24|l96|intervention|cheytac|msr|kar98|svd|dragunov|fiveseven|magnum|m16|m14|mp40|mp5|mp7|olympia|raygun|thundergun|wavegun|blundergat|wunderwaffe|paralyzer|scavenger|ballista|dsr|xpr|svu|locus|spas|thompson|ak47|ak74u|shotgun|smg|sniper|carbine|lmg|rpg|crossbow|minigun/i.test(s) ? "gun" : /lantern/i.test(s) ? "lantern" : "thing";
}
/** It goes on the anvil: an item that is not in a creature's own folder (that one has its own scene). */
export function onAnvil(name: string, url = ""): boolean {
  const path = (() => { try { return new URL(url, "http://x").searchParams.get("path") ?? ""; } catch { return ""; } })();
  /* 🧱 SANDROUNDS: the model chats keep their guns under creatures/ too (creatures/gundepth/…): a folder of items is no creature's */
  const own = /^creatures\/([^/]+)\//i.exec(path)?.[1];
  /* 💍 ITEMFIX: nor is a folder whose files say they are items (creatures/blockset/blockset_A_deagle), unless the folder is an
     animal's own (a sheet in behave.ts): there a thing is part of its scene */
  const ownsIt = own ? thingOf(own) === "item" || (thingOf(name, url) === "item" && !sheetOf(own)) : !/^creatures\//i.test(path);
  return ownsIt && itemKind(name, url) !== null;
}

/**
 * How many times its file's size an item is drawn at. A lantern is 0.32 blocks tall in the hand (`fplab/grips.json`:
 * "1 = 0.32 m tall"); the guns are made at their real size (0.216 blocks long). Anything else keeps its own size up to
 * half a block, and is brought down to that when bigger.
 */
export const LANTERN_TALL = 0.32;
export function gameScale(kind: ItemKind, dims: readonly [number, number, number]): number {
  const long = Math.max(...dims, 1e-6);
  if (kind === "lantern") return LANTERN_TALL / Math.max(dims[1], 1e-6);
  if (kind === "gun" && long < 0.5) return 1;
  return long > 0.5 ? 0.5 / long : 1;
}

/** How a dropped item lies: its thinnest side up, its longest along the anvil (axis numbers: 0 x, 1 y, 2 z). */
export function layAxes(dims: readonly [number, number, number]): { up: number; along: number; across: number } {
  const by = [0, 1, 2].sort((a, b) => dims[a]! - dims[b]! || (a === 1 ? 1 : b === 1 ? -1 : a - b));
  return { up: by[0]!, across: by[1]!, along: by[2]! };
}

/* ---- J, 11 Dec: "give me a named villager that the simulation renames each time a different random realish name, start
   with chud" ---- */
export const FIRST_NAME = "Chud";
export const VILLAGER_NAMES = ["Marcus", "Dennis", "Greta", "Walt", "Nadine", "Curtis", "Opal", "Reggie", "Lorna", "Felix", "Ingrid", "Vernon", "Tamsin", "Hank", "Beatrix", "Otis", "Delia", "Randall", "Maeve", "Clive", "Roxanne", "Barney", "Yusuf", "Gwen", "Terrence", "Pilar", "Sheldon", "Marnie", "Boris", "Colleen", "Desmond", "Trudy"];
/** The next villager's name: Chud the first time ever, then any name but the last one. */
export function nextName(last: string | null, r: number): string {
  if (!last) return FIRST_NAME;
  const list = VILLAGER_NAMES.filter((n) => n !== last);
  return list[Math.min(list.length - 1, Math.floor(r * list.length))]!;
}
