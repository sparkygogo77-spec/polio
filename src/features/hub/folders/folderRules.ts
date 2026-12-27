/**
 * 🗂 MODELFILES (J, 11 Dec 2026, on the Lanterns page: "make my models here its own file system so i can put things
 * within a category and be managing the folders from within the builder of how the models are organized"; "i should be
 * able to delete the folders especially if they're empty they shouldn't be there"; "I should be able to create a folder
 * that is based on one item or mod and the lanterns should be grouped within it, the red ones would be together of
 * course but each model is separate because none are finalized yet").
 *
 * A mod's models in folders, kept per mod in this browser. Folders nest. A model sits where J put it (`place`); a model
 * he never moved sits in the folder the first visit made for its kind (and colour), so new lanterns land with the
 * lanterns. Deleting a folder never deletes a model: what was in it moves up one level. A folder the first visit made
 * shows only while something is in it; a folder J made stays until he deletes it (an empty one goes in one press).
 *
 * Import-free apart from the kinds (also import-free): a Node test reads it.
 */
import { COLOURS, KINDS, kindOf, type ThingKind } from "../polish/kinds.ts";
import type { Shelf } from "../polish/shelf.ts";

export type Folder = {
  id: string;
  name: string;
  parent: string | null;
  /** Made by the first visit: "kind:<kind>" or "colour:<kind>:<colour>". Absent: J made it. */
  auto?: string;
  at: number;
};
export type Files = { v: 1; seeded: boolean; folders: Folder[]; place: Record<string, string | null>; /** the kinds that have had their folder made, so one J deleted never comes back */ kinds?: string[] };
export type Thing = { id: string; name: string; kind?: string; path?: string; shelf?: Shelf };
/** What `kinds` was for files kept before it was written down: every kind there was then. */
export const FIRST_KINDS: readonly string[] = ["lantern", "ring", "construct", "forge", "relic", "creature", "other"];

export const EMPTY: Files = { v: 1, seeded: false, folders: [], place: {} };
export const ROOT_NAME = "All models";

export function readFiles(raw: string | null): Files {
  try {
    const j = JSON.parse(raw ?? "") as Partial<Files>;
    if (!j || j.v !== 1 || !Array.isArray(j.folders)) return { ...EMPTY };
    return {
      v: 1, seeded: !!j.seeded,
      folders: j.folders.filter((f) => f && typeof f.id === "string" && typeof f.name === "string").map((f) => ({ id: f.id, name: f.name, parent: f.parent ?? null, at: f.at ?? 0, ...(f.auto ? { auto: f.auto } : {}) })),
      place: j.place && typeof j.place === "object" ? { ...j.place } : {},
      ...(Array.isArray(j.kinds) ? { kinds: j.kinds.filter((k) => typeof k === "string") } : {}),
    };
  } catch { return { ...EMPTY }; }
}

let made = 0;
export const newId = () => `f${Date.now().toString(36)}${(made++).toString(36)}`;

const many = (k: ThingKind) => KINDS.find((x) => x.id === k)!.many;
const colourLabel = (c: string) => COLOURS.find((x) => x.id === c)?.label ?? c;

/**
 * The first visit: one folder per kind the mod has (Lanterns, Constructs, Creatures …) and, inside a kind, one per colour
 * two or more of its models share (Red, Green …). Only when there are two kinds or more (one kind needs no folders).
 * After that, a kind the mod did not have before gets its folder once (SHELF: Guns, Places and Experiments, which used to
 * sit in Creatures); nothing else is touched. The same `files` comes back when there is nothing to make.
 */
export function seed(files: Files, things: readonly Thing[], now = Date.now()): Files {
  if (!things.length) return files;
  const known = files.seeded ? new Set(files.kinds ?? FIRST_KINDS) : new Set<string>();
  const kinds = new Map<ThingKind, Map<string, number>>();
  for (const t of things) {
    const k = kindOf(t);
    const cols = kinds.get(k.kind) ?? new Map<string, number>();
    if (k.colour) cols.set(k.colour, (cols.get(k.colour) ?? 0) + 1);
    kinds.set(k.kind, cols);
  }
  const fresh = KINDS.filter((k) => kinds.has(k.id) && !known.has(k.id));
  if (kinds.size < 2) return files.seeded ? files : { ...files, seeded: true, kinds: [] };
  if (files.seeded && !fresh.length) return files;
  const folders = [...files.folders];
  for (const k of fresh) {
    const cols = kinds.get(k.id)!;
    const kid = `auto-${k.id}`;
    if (!folders.some((f) => f.id === kid)) folders.push({ id: kid, name: many(k.id), parent: null, auto: `kind:${k.id}`, at: now });
    for (const c of COLOURS) {
      if ((cols.get(c.id) ?? 0) < 2) continue;
      const cid = `auto-${k.id}-${c.id}`;
      if (!folders.some((f) => f.id === cid)) folders.push({ id: cid, name: colourLabel(c.id), parent: kid, auto: `colour:${k.id}:${c.id}`, at: now });
    }
  }
  return { ...files, seeded: true, folders, kinds: [...known, ...fresh.map((k) => k.id)] };
}

/** The folder a model sits in (null: the top). */
export function folderOf(files: Files, t: Thing): string | null {
  const has = (id: string | null | undefined) => id == null || files.folders.some((f) => f.id === id);
  if (Object.prototype.hasOwnProperty.call(files.place, t.id)) {
    const p = files.place[t.id] ?? null;
    if (has(p)) return p;
  }
  const k = kindOf(t);
  const col = k.colour ? files.folders.find((f) => f.auto === `colour:${k.kind}:${k.colour}`) : undefined;
  if (col) return col.id;
  return files.folders.find((f) => f.auto === `kind:${k.kind}`)?.id ?? null;
}

/** A folder and every folder inside it, at any depth. */
export function within(files: Files, id: string): Set<string> {
  const out = new Set([id]);
  let grew = true;
  while (grew) { grew = false; for (const f of files.folders) if (f.parent && out.has(f.parent) && !out.has(f.id)) { out.add(f.id); grew = true; } }
  return out;
}

/** How many models sit in a folder, its folders included. */
export function countIn(files: Files, id: string, things: readonly Thing[]): number {
  const set = within(files, id);
  return things.filter((t) => { const f = folderOf(files, t); return f != null && set.has(f); }).length;
}

/** The folders shown inside `parent`: J's own always; the first visit's only while something is in them. Newest last. */
export function foldersIn(files: Files, parent: string | null, things: readonly Thing[]): Folder[] {
  return files.folders
    .filter((f) => (f.parent ?? null) === parent)
    .filter((f) => !f.auto || countIn(files, f.id, things) > 0)
    .sort((a, b) => (a.auto && b.auto ? 0 : a.auto ? -1 : b.auto ? 1 : a.at - b.at));
}

/** The models sitting right in `parent` (not in its folders). */
export function thingsIn<T extends Thing>(files: Files, parent: string | null, things: readonly T[]): T[] {
  return things.filter((t) => folderOf(files, t) === parent);
}

/** Every model in a folder, its folders included (`null`: all of them). */
export function thingsUnder<T extends Thing>(files: Files, id: string | null, things: readonly T[]): T[] {
  if (id == null) return [...things];
  const set = within(files, id);
  return things.filter((t) => { const f = folderOf(files, t); return f != null && set.has(f); });
}

/** The path from the top to a folder: [top's folder … it]. */
export function pathTo(files: Files, id: string | null): Folder[] {
  const out: Folder[] = [];
  const seen = new Set<string>();
  for (let f = files.folders.find((x) => x.id === id); f && !seen.has(f.id); f = files.folders.find((x) => x.id === f!.parent)) { seen.add(f.id); out.unshift(f); }
  return out;
}

/** A name not already used beside it ("New folder", "New folder 2" …). */
export function freeName(files: Files, parent: string | null, want: string): string {
  const taken = new Set(files.folders.filter((f) => (f.parent ?? null) === parent).map((f) => f.name.toLowerCase()));
  if (!taken.has(want.toLowerCase())) return want;
  for (let i = 2; ; i++) if (!taken.has(`${want} ${i}`.toLowerCase())) return `${want} ${i}`;
}

export function makeFolder(files: Files, parent: string | null, name = "New folder", id = newId(), now = Date.now()): Files {
  const clean = name.trim() || "New folder";
  return { ...files, folders: [...files.folders, { id, name: freeName(files, parent, clean), parent, at: now }] };
}

export function renameFolder(files: Files, id: string, name: string): Files {
  const f = files.folders.find((x) => x.id === id);
  const clean = name.trim();
  if (!f || !clean || clean === f.name) return files;
  return { ...files, folders: files.folders.map((x) => (x.id === id ? { ...x, name: freeName({ ...files, folders: files.folders.filter((y) => y.id !== id) }, x.parent, clean) } : x)) };
}

/** Put models in a folder (null: the top). */
export function moveThings(files: Files, ids: readonly string[], to: string | null): Files {
  if (to != null && !files.folders.some((f) => f.id === to)) return files;
  const place = { ...files.place };
  for (const id of ids) place[id] = to;
  return { ...files, place };
}

/** Put a folder inside another (null: the top). Never into itself or one of its own. */
export function moveFolder(files: Files, id: string, to: string | null): Files {
  if (to != null && within(files, id).has(to)) return files;
  return { ...files, folders: files.folders.map((f) => (f.id === id ? { ...f, parent: to } : f)) };
}

/**
 * Delete a folder: its models and folders move up to where it sat. A first-visit folder is remembered as gone, so the
 * models it held do not fall back into it.
 */
export function deleteFolder(files: Files, id: string, things: readonly Thing[]): Files {
  const f = files.folders.find((x) => x.id === id);
  if (!f) return files;
  const up = f.parent ?? null;
  const place = { ...files.place };
  for (const t of things) if (folderOf(files, t) === id) place[t.id] = up;
  for (const [k, v] of Object.entries(place)) if (v === id) place[k] = up;
  const folders = files.folders.filter((x) => x.id !== id).map((x) => (x.parent === id ? { ...x, parent: up } : x));
  return { ...files, folders, place };
}

/**
 * A model's family name: its name without the take or round on its end ("Red Lantern P1b" → "Red Lantern",
 * "Red Battery Anim1" → "Red Battery", "Spider R4 Th" stays whole unless the end is a take).
 */
export function familyOf(name: string): string {
  const words = name.trim().split(/\s+/);
  const take = /^(p\d+[a-z]?|r\d+[a-z]?|t\d+[a-z]?|v\d+[a-z]?|take\d*|anim\d*|polish\d*|final|cover|baked|\d+[a-z]?)$/i;
  while (words.length > 1 && take.test(words[words.length - 1]!)) words.pop();
  return words.join(" ");
}

/**
 * "A folder for this one": a new folder named after the model's family, where it sits now, holding it and every model
 * of the same family beside it (each still its own card).
 */
export function folderFor(files: Files, t: Thing, things: readonly Thing[], id = newId(), now = Date.now()): { files: Files; id: string; moved: string[] } {
  const parent = folderOf(files, t);
  const fam = familyOf(t.name).toLowerCase();
  const moved = things.filter((x) => folderOf(files, x) === parent && familyOf(x.name).toLowerCase() === fam).map((x) => x.id);
  if (!moved.includes(t.id)) moved.push(t.id);
  const withFolder = makeFolder(files, parent, familyOf(t.name), id, now);
  return { files: moveThings(withFolder, moved, id), id, moved };
}
