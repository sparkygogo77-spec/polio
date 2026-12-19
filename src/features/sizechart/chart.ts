/**
 * 📏 SIZECHART (J, 12 Dec 2026: "i need a way to create the size chart which should be side be side with the apex chart
 * saying what kills what"): the one record every part reads: how tall J made each mob, and who kills whom.
 *
 *   which mob a file is      `mobOf` (every take of a creature is one mob; items and empty folders are none)
 *   how big it is drawn      `chartScale`: the times its file's size, so every grown take stands at J's height
 *   who beats whom           `cellOf`: J's own pick, else a guess from sizes, weapons, numbers and where each lives
 *   the file                 `exportFile` (handovers/mobs/mobs.json) and `modFile` (the shape the game mod reads)
 *
 * No imports, so Node tests, the Helper and the mod's chats read the same rules. Sizes are in blocks (1 block = 1 m).
 */

import { giantDisplayName, giantSpeciesId } from "../creatures/giant.ts";

export type Dims = { /** tall */ h: number; /** nose to tail */ l: number; /** side to side */ w: number };
export type Cell = "kills" | "loses" | "avoids" | "depends";
export const CELLS: readonly Cell[] = ["kills", "loses", "avoids", "depends"];
export type Mob = { name: string; /** the file the chart draws */ file: string; /** that file's own size */ came: Dims; /** J's height (none: as it came) */ height?: number };
/** J's own answer for a pair, kept once under the two names in order; `is` is the first one's side of it. */
export type Pick = { is: Cell; why: string };
export type Chart = { v: 1; at: number; mobs: Record<string, Mob>; picks: Record<string, Pick> };
export const EMPTY: Chart = { v: 1, at: 0, mobs: {}, picks: {} };

export const CHART_KEY = "polio.mobs.v1";
/** Each file's own size, measured the first time anything loads it: the same number everywhere after that. */
export const CAME_KEY = "polio.mobs.came.v1";
/** Told to the window when a size changes, so a sandbox already open changes at once. */
export const CHART_EVENT = "polio:mobs";

export const MIN_H = 0.05, MAX_H = 250;
export const r2 = (n: number) => Math.round(n * 100) / 100;
export const clampH = (n: number) => r2(Math.max(MIN_H, Math.min(MAX_H, n)));

/* ------------------------------------------------------------------------------------------------ which mob a file is */

/** A model's path inside the library, from a Helper address or a plain path. */
export function pathIn(url: string): string {
  try { return new URL(url, "http://x").searchParams.get("path") ?? decodeURIComponent(url.split(/[?#]/)[0]!); } catch { return url; }
}
export const fileKey = (url: string) => pathIn(url).toLowerCase().replace(/\.(glb|gltf|blend)$/, "");

/** Folders under creatures/ that hold things, sets or loose parts, not animals. */
const NOT_MOBS = /^(_.*|arsenal|blockset|gun.*|rings?|.*lantern.*|fear|rage|props?|items?|weapons?)$/i;
/** Files in a creature's folder that are not the creature (a world, a coach). */
const NOT_THE_MOB = /^(env_|hope_carriage)/i;
/** A folder that holds two kinds, told apart by the file's first word. */
const SPLIT: Record<string, { match: RegExp; id: string }[]> = { shark: [{ match: /^(mega|megalodon)/i, id: "megalodon" }] };
const RENAME: Record<string, string> = { batmancreature: "nightbat", carriage: "horse" };
const NAMES: Record<string, string> = { trex: "T-rex", croc: "Crocodile", spidercrab: "Spider crab", bluevillager: "Blue villager", theropods: "Theropod", nightbat: "Night bat", lizardman: "Lizardman" };
const title = (s: string) => { const w = s.replace(/[_-]+/g, " ").trim(); return w ? w[0]!.toUpperCase() + w.slice(1) : s; };

export function mobOf(url: string): { id: string; name: string } | null {
  const p = pathIn(url).split("/");
  if (p[0]?.toLowerCase() !== "creatures" || p.length < 3) return null;
  const folder = p[1]!, file = p.at(-1)!;
  if (NOT_MOBS.test(folder) || NOT_THE_MOB.test(file)) return null;
  const base = folder.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!base) return null;
  const giant = giantSpeciesId(file, pathIn(url));
  const id = SPLIT[base]?.find((s) => s.match.test(file))?.id ?? giant ?? RENAME[base] ?? base;
  return { id, name: NAMES[id] ?? giantDisplayName(id) ?? title(id === base ? folder : id) };
}
/** A young one keeps its own share of the grown one's size. */
export const isYoung = (url: string) => /(^|[_\-. ])(baby|hatchling|calf|pup|young|juvenile|adolescent|teen)([_\-. ]|$)/i.test(pathIn(url).split("/").pop() ?? "");

export type ListFile = { path: string; ext: string; at: number };
/** Every mob in the library, each with its grown takes, the one to show first: J's kept one, else the newest whole one. */
export function mobsIn(files: readonly ListFile[], prefer: Record<string, string | undefined> = {}): { id: string; name: string; takes: string[] }[] {
  const by = new Map<string, { id: string; name: string; files: ListFile[] }>();
  for (const f of files) {
    const m = mobOf(f.path);
    if (m) (by.get(m.id) ?? by.set(m.id, { ...m, files: [] }).get(m.id)!).files.push(f);
  }
  const worth = (f: ListFile, id: string) => (f.path === prefer[id] ? 1000 : 0) + (f.ext === "glb" ? 100 : 0) + (f.path.split("/").length === 3 ? 20 : 0)
    + (/kept/i.test(f.path) ? 10 : 0) - (/\.baked|_baked|states|beam[A-Z]|not_picked|try\d/.test(f.path) ? 15 : 0);
  return [...by.values()].map(({ id, name, files: all }) => {
    const grown = all.filter((f) => !isYoung(f.path)), list = grown.length ? grown : all;
    const glb = list.filter((f) => f.ext === "glb"), use = glb.length ? glb : list;
    return { id, name, takes: [...use].sort((a, b) => worth(b, id) - worth(a, id) || b.at - a.at).map((f) => f.path) };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/* --------------------------------------------------------------------------------------------------------------- sizes */

export const timesOf = (m: Mob) => (m.height && m.came.h > 0 ? m.height / m.came.h : 1);
/** A mob as J has it: taller by one number, its length and width follow. */
export function dimsOf(m: Mob): Dims { const k = timesOf(m); return { h: r2(m.came.h * k), l: r2(m.came.l * k), w: r2(m.came.w * k) }; }

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const dims = (v: unknown): Dims | null => { const d = v as Dims | null; return d && num(d.h) && num(d.l) && num(d.w) && d.h > 0 ? { h: d.h, l: d.l, w: d.w } : null; };
/** The chart from whatever was saved: a broken part is left out, never thrown. */
export function readChart(raw: unknown): Chart {
  const v = (raw ?? {}) as Partial<Chart>, out: Chart = { v: 1, at: num(v.at) ? v.at : 0, mobs: {}, picks: {} };
  for (const [id, m] of Object.entries(v.mobs ?? {})) {
    const came = dims(m?.came);
    if (came && typeof m.name === "string" && typeof m.file === "string") out.mobs[id] = { name: m.name, file: m.file, came, ...(num(m.height) && m.height > 0 ? { height: clampH(m.height) } : {}) };
  }
  for (const [k, p] of Object.entries(v.picks ?? {})) if (p && CELLS.includes(p.is) && k.includes(">")) out.picks[k] = { is: p.is, why: typeof p.why === "string" ? p.why.slice(0, 300) : "" };
  return out;
}

let seen: { text: string | null; chart: Chart } = { text: null, chart: EMPTY };
/** The chart kept in this browser (read again only when it changed). */
export function savedChart(): Chart {
  if (typeof localStorage === "undefined") return EMPTY;
  try {
    const text = localStorage.getItem(CHART_KEY);
    if (text !== seen.text) seen = { text, chart: text ? readChart(JSON.parse(text)) : EMPTY };
    return seen.chart;
  } catch { return EMPTY; }
}
export function readCame(): Record<string, Dims> {
  if (typeof localStorage === "undefined") return {};
  try { return (JSON.parse(localStorage.getItem(CAME_KEY) ?? "{}") ?? {}) as Record<string, Dims>; } catch { return {}; }
}
export const cameOf = (url: string): Dims | null => dims(readCame()[fileKey(url)]);
export function noteCame(url: string, d: Dims) {
  try { localStorage.setItem(CAME_KEY, JSON.stringify({ ...readCame(), [fileKey(url)]: { h: r2(d.h) || d.h, l: r2(d.l) || d.l, w: r2(d.w) || d.w } })); } catch { /* this visit only */ }
}

/** The times its own size a file is drawn at by the chart (null: J has not sized that mob). `measure` is asked only when this file was never measured. */
export function chartScale(url: string, measure?: () => Dims | null): number | null {
  const id = mobOf(url)?.id, m = id ? savedChart().mobs[id] : undefined;
  if (!m?.height) return null;
  if (isYoung(url)) return timesOf(m);
  let own = fileKey(url) === fileKey(m.file) ? m.came : cameOf(url);
  if (!own && measure) { own = measure(); if (own) noteCame(url, own); }
  return own ? m.height / own.h : timesOf(m);
}

/* ------------------------------------------------------------------------------------------------------ who kills whom */

/** What the guess knows of a mob besides its size. `weapon`: how hard it hits for its size (1: plain teeth). */
export type Traits = { weapon: number; pack: number; lives: "land" | "water" | "both" | "air"; arm: string };
const T = (weapon: number, pack: number, lives: Traits["lives"], arm: string): Traits => ({ weapon, pack, lives, arm });
export const TRAITS: Record<string, Traits> = {
  steve: T(3, 1, "both", "sword, bow and armour"), villager: T(0.2, 1, "land", "no weapon"), bluevillager: T(0.2, 1, "land", "no weapon"),
  trex: T(1.8, 1, "land", "bone-crushing jaws"), theropods: T(1.5, 2, "land", "claws and jaws"), godzilla: T(5, 1, "both", "its beam"),
  cthulhu: T(4, 1, "both", "its grip and its mind"), kraken: T(1.5, 1, "water", "its arms"), megalodon: T(1.8, 1, "water", "its bite"), shark: T(1.4, 1, "water", "its bite"),
  mammoth: T(1.1, 2, "land", "tusks"), croc: T(1.6, 1, "both", "its jaws"), titanoboa: T(1.4, 1, "both", "its squeeze"), spider: T(1.5, 1, "land", "venom"),
  spidercrab: T(1.2, 1, "both", "its claws"), wasp: T(1.8, 1, "air", "its sting"), zombie: T(0.7, 4, "land", "its bite"), lizardman: T(1.5, 3, "both", "weapons it holds"),
  bigfoot: T(1.1, 1, "land", "its fists"), orangutan: T(0.9, 1, "land", "its grip"), nightbat: T(1.3, 1, "air", "its talons"), horse: T(0.4, 1, "land", "its kick"),
  wolf: T(1.4, 5, "land", "its bite"), tiger: T(1.6, 1, "land", "claws and jaws"), grizzly: T(1.5, 1, "land", "claws"),
};
export const traitsOf = (id: string): Traits => TRAITS[id] ?? T(1, 1, "land", "its bite");
const meets = (a: Traits["lives"], b: Traits["lives"]) => a === b || a === "both" || b === "both" || (a !== "water" && b !== "water");

/** Those who are always on the chart and never sized: the person, the villager. A block stands by for scale. */
export const FIXED: Record<string, { name: string; dims: Dims }> = { steve: { name: "Steve", dims: { h: 1.8, l: 0.5, w: 0.6 } }, villager: { name: "Villager", dims: { h: 1.95, l: 0.6, w: 0.6 } } };

export const bulk = (d: Dims) => Math.max(1e-6, d.h * d.l * d.w);
/** How strong it is in a fight: its bulk (as muscle, not weight), its weapon, its numbers. */
export const might = (id: string, d: Dims) => { const t = traitsOf(id); return bulk(d) ** (2 / 3) * t.weapon * t.pack ** 0.7; };
/** It takes about twice the strength to be sure of a kill. */
export const SURE = 2.2;

export type Guess = { is: Cell; why: string };
export function guess(a: { id: string; dims: Dims }, b: { id: string; dims: Dims }): Guess {
  const ta = traitsOf(a.id), tb = traitsOf(b.id);
  if (!meets(ta.lives, tb.lives)) return { is: "avoids", why: "They never meet: one keeps to the water" };
  const k = might(a.id, a.dims) / might(b.id, b.dims), big = bulk(a.dims) / bulk(b.dims);
  const reason = (t: Traits, other: Traits, x: number) => [x >= 1.5 ? `${x >= 10 ? Math.round(x) : r2(x)} times the bulk` : "", t.weapon > other.weapon * 1.2 || x < 1.5 ? t.arm : "", t.pack > other.pack ? `comes ${t.pack} at a time` : ""].filter(Boolean).join(", ");
  if (k >= SURE) return { is: "kills", why: reason(ta, tb, big) };
  if (k <= 1 / SURE) return { is: "loses", why: "Against it: " + reason(tb, ta, 1 / big) };
  return { is: "depends", why: "Close to even: who strikes first, and how many" };
}
export const mirror = (c: Cell): Cell => (c === "kills" ? "loses" : c === "loses" ? "kills" : c);
export const pairKey = (a: string, b: string) => (a < b ? `${a}>${b}` : `${b}>${a}`);

/** Everyone on the chart with their size now, the fixed ones among them. */
export function everyone(c: Chart): { id: string; name: string; dims: Dims }[] {
  return [...Object.entries(FIXED).map(([id, f]) => ({ id, name: f.name, dims: f.dims })), ...Object.entries(c.mobs).map(([id, m]) => ({ id, name: m.name, dims: dimsOf(m) }))];
}
const dimsIn = (c: Chart, id: string): Dims | null => FIXED[id]?.dims ?? (c.mobs[id] ? dimsOf(c.mobs[id]!) : null);

export type Answer = { is: Cell; why: string; by: "you" | "guess"; /** what the sizes say, when that is not J's pick */ now?: Guess };
/** 🌋 GODWALK: only what J picked by hand, by the names the mobs' brain uses (none: null, the brain's own lists decide). */
const CHART_ID: Record<string, string> = { theropod: "theropods", crab: "spidercrab" };
export function handPick(c: Chart, a: string, b: string): "kills" | "loses" | "avoids" | "even" | null {
  const x = CHART_ID[a] ?? a, y = CHART_ID[b] ?? b, p = c.picks[pairKey(x, y)];
  if (!p) return null;
  const is = x < y ? p.is : mirror(p.is);
  return is === "depends" ? "even" : is;
}
/** `a`'s side of meeting `b`: J's pick always wins; until then it is a guess, and says so. */
export function cellOf(c: Chart, a: string, b: string): Answer | null {
  const da = dimsIn(c, a), db = dimsIn(c, b);
  if (!da || !db || a === b) return null;
  const g = guess({ id: a, dims: da }, { id: b, dims: db }), p = c.picks[pairKey(a, b)];
  if (!p) return { ...g, by: "guess" };
  const is = a < b ? p.is : mirror(p.is);
  return { is, why: p.why, by: "you", ...(g.is !== is ? { now: g } : {}) };
}
export function withPick(c: Chart, a: string, b: string, p: Pick | null): Chart {
  const picks = { ...c.picks }, k = pairKey(a, b);
  if (p) picks[k] = { is: a < b ? p.is : mirror(p.is), why: p.why.slice(0, 300) }; else delete picks[k];
  return { ...c, picks };
}
export function withHeight(c: Chart, id: string, h: number | null): Chart {
  const m = c.mobs[id];
  if (!m) return c;
  const { height: _was, ...rest } = m;
  return { ...c, mobs: { ...c.mobs, [id]: h === null || Math.abs(h - m.came.h) < 0.005 ? rest : { ...rest, height: clampH(h) } } };
}

export type Change = { a: string; b: string; from: Cell; to: Cell; /** J picked this one: only told, never changed */ yours: boolean };
/** What a new size changes: the guesses that flipped, and J's own picks the sizes now disagree with. Each pair once. */
export function changesOf(was: Chart, now: Chart): Change[] {
  const ids = everyone(now).map((x) => x.id), out: Change[] = [];
  const g = (c: Chart, a: string, b: string) => { const da = dimsIn(c, a), db = dimsIn(c, b); return da && db ? guess({ id: a, dims: da }, { id: b, dims: db }).is : null; };
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = ids[i]!, b = ids[j]!, from = g(was, a, b), to = g(now, a, b);
    if (!from || !to || from === to) continue;
    /* told from the winner's side */
    const turn = to === "loses" || (to === "depends" && from === "loses");
    out.push(turn ? { a: b, b: a, from: mirror(from), to: mirror(to), yours: pairKey(a, b) in now.picks } : { a, b, from, to, yours: pairKey(a, b) in now.picks });
  }
  return out;
}

export type Rung = { /** the share of its fights it wins, 0 to 100 */ score: number; mobs: { id: string; name: string; kills: string[]; meets: number }[] };
/** The ladder: the share of the mobs it can meet that it beats (a fight that could go either way is half; one it never meets does not count, so the sea is judged on the sea). The top rung first; even ones share a rung. */
export function ladder(c: Chart): Rung[] {
  const all = everyone(c), rungs = new Map<number, Rung["mobs"]>();
  for (const m of all) {
    let won = 0, meets = 0; const kills: string[] = [];
    for (const o of all) { const x = cellOf(c, m.id, o.id); if (!x || x.is === "avoids") continue; meets++; if (x.is === "kills") { won += 1; kills.push(o.name); } else if (x.is === "depends") won += 0.5; }
    const score = meets ? Math.round((won / meets) * 100) : 0;
    (rungs.get(score) ?? rungs.set(score, []).get(score)!).push({ id: m.id, name: m.name, kills, meets });
  }
  return [...rungs].sort((a, b) => b[0] - a[0]).map(([score, mobs]) => ({ score, mobs }));
}

/* ------------------------------------------------------------------------------------------------------------ the file */

export const modId = (id: string) => `polio:${id}`;
/** The shape the game mod reads: one entry per mob by its game id, sizes in blocks, who it kills and who it fears. */
export function modFile(c: Chart) {
  const list = everyone(c);
  return {
    format: "polio:mobs/1", unit: "blocks",
    mobs: Object.fromEntries(list.map((m) => {
      const t = traitsOf(m.id), of = (is: Cell) => list.filter((o) => cellOf(c, m.id, o.id)?.is === is).map((o) => modId(o.id));
      return [modId(m.id), { name: m.name, height: m.dims.h, length: m.dims.l, width: m.dims.w, scale: c.mobs[m.id] ? Math.round(timesOf(c.mobs[m.id]!) * 1000) / 1000 : 1, lives: t.lives, weapon: t.weapon, pack: t.pack, kills: of("kills"), loses_to: of("loses"), avoids: of("avoids"), depends: of("depends") }];
    })),
  };
}
/** The whole file: the chart as it is kept (so a lost browser gets it back), every pair's answer, and the mod's shape. */
export function exportFile(c: Chart) {
  const ids = everyone(c).map((m) => m.id), pairs: { a: string; b: string; a_is: Cell; why: string; by: "you" | "guess" }[] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const x = cellOf(c, ids[i]!, ids[j]!)!; pairs.push({ a: ids[i]!, b: ids[j]!, a_is: x.is, why: x.why, by: x.by }); }
  return { v: 1 as const, at: c.at, unit: "blocks (1 block = 1 m)", mobs: c.mobs, picks: c.picks, sizes: Object.fromEntries(everyone(c).map((m) => [m.id, m.dims])), pairs, mod: modFile(c) };
}
