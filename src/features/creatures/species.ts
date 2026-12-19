/**
 * 🕷 MOBSET (J, 2 Dec ~20:30: "it [should be] one spider option with recolor variants and spider TYPE variants"): every
 * creature file the Helper lists, one entry per species, and inside it a Type (a distinct kind: a look, a leg build, a
 * round's body) and a Colour (a recolour or another take of that kind), plus its Age when the files have life stages.
 *
 * Plain data, no imports, so `tests/mobset.mjs` runs it in Node. The table (`src/data/mobset.json`) is J's to edit: it
 * names each species, groups a species' files into types by folder or name start, hides files that only lend clips,
 * and moves one file by hand. A species the table does not name is grouped from its file names (`crab5_spear_saw` →
 * type "Spear saw", colour "Round 5"; `orangutan_t6_young` → type from its .blend's words, "Dark auburn old one", age
 * "young").
 */

import { giantDisplayName, giantSpeciesId } from "./giant.ts";

/** One file, as the sim's picker already lists it (`simStudio.swapChoices`). */
export type FileIn = { path: string; name: string; ext: "blend" | "glb"; label: string; stage: string; at: number };
export type TypeRule = { match: string; type: string };
export type SpeciesRule = { name?: string; default?: string; hide?: string[]; types?: TypeRule[] };
export type MobTable = { species?: Record<string, SpeciesRule>; files?: Record<string, { species?: string; type?: string; colour?: string }> };

export type Variant = FileIn & { species: string; type: string; colour: string; age: string };
export type MobType = { type: string; variants: Variant[] };
export type Species = { id: string; name: string; types: MobType[]; count: number; def: Variant };

const words = (s: string): string => { const w = s.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim(); return w ? w[0]!.toUpperCase() + w.slice(1) : ""; };
const AGES: Record<string, string> = { baby: "baby", hatchling: "baby", calf: "baby", pup: "baby", young: "young", juvenile: "young", adolescent: "adolescent", teen: "adolescent", adult: "adult", elder: "adult" };
const AGE_ORDER = ["adult", "adolescent", "young", "baby"];
/** Words that only name the creature (the folder already does). */
const LEAD = /^(godzilla|gojira|kaiju|kong|cthulhu|behemoth|titan|mega|megalodon|shark|mammoth|spidercrab|spiderlegs|spider|crab|kraken|orangutan|titanoboa|croc|purussaurus|sc|spiderhunt2?)$/;

/** The species of a path: its folder under creatures/ ("creatures/Spider_Crab/x.glb" → "spidercrab"). */
export const speciesOf = (path: string): string => (path.split("/")[1] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * A file's own words: its round, take, life stage, the rest. "crab3r2_wreck" → round 3, version 2, rest "wreck";
 * "mammoth_r3_t2_baby" → round 3, take 2, stage baby.
 */
export function tokens(file: string): { round: string; ver: string; take: string; stage: string; rest: string[]; alone: boolean } {
  const parts = file.toLowerCase().replace(/\.(glb|blend)$/, "").replace(/^\d{3,5}_/, "").split(/[_\-.\s]+/).filter(Boolean);
  let round = "", ver = "", take = "", stage = "", alone = false;
  const rest: string[] = [];
  let lead = true;
  for (let i = 0; i < parts.length; i++) {
    const w = parts[i]!;
    const crab = /^crab(\d+)(?:r(\d+))?$/.exec(w);
    if (crab) { round = crab[1]!; ver = crab[2] ?? ""; continue; }
    if (lead && LEAD.test(w)) continue;
    lead = false;
    const r = /^r(\d+)$/.exec(w), t = /^[tngh](\d+)$/.exec(w);
    if (r) { if (round && !ver) ver = r[1]!; else round = r[1]!; }
    else if (t && !take) take = t[1]!;
    else if (AGES[w]) stage = AGES[w]!;
    else if (w === "alone") alone = true;
    else if (/^\d+$/.test(w) && !take) take = w;
    else rest.push(w);
  }
  return { round, ver, take, stage, rest, alone };
}

const roundWords = (t: ReturnType<typeof tokens>): string => (t.round ? `Round ${t.round}${t.ver ? ` · v${t.ver}` : ""}` : "");

/** The .blend's own words for a take ("1716_orangutan_t6_dark_auburn_old_one_young.blend" → "Dark auburn old one"). */
function blendWords(file: FileIn, blends: readonly string[]): string {
  const t = tokens(file.name);
  if (!t.take) return "";
  const dir = file.path.slice(0, file.path.lastIndexOf("/") + 1);
  for (const b of blends) {
    if (!b.startsWith(dir)) continue;
    const bt = tokens(b.slice(dir.length));
    if (bt.take !== t.take || bt.round !== t.round || !bt.rest.length) continue;
    return words(bt.rest.join(" "));
  }
  return "";
}

/** Where one file sits: its type, colour and age within its species. */
export function placeFile(f: FileIn, table: MobTable, blends: readonly string[] = [], blendName = ""): Variant | null {
  const by = table.files?.[f.path] ?? {};
  const folder = speciesOf(f.path);
  const folderRule = table.species?.[folder] ?? {};
  const folderTyped = folderRule.types?.some((x) => f.path.startsWith(x.match)) ?? false;
  const giant = !by.species && !folderTyped ? giantSpeciesId(f.name, f.path) : null;
  const species = by.species ?? giant ?? folder;
  const rule = table.species?.[species] ?? {};
  if (!by.type && !by.species && rule.hide?.some((h) => f.path.startsWith(h))) return null;
  const t = tokens(f.name);
  if (!t.rest.length && blendName) t.rest = blendName.toLowerCase().split(" ");
  const age = f.stage || t.stage;
  let type = "", colour = "";
  const r = rule.types?.find((x) => f.path.startsWith(x.match));
  if (r) {
    type = r.type === "$file" ? words(t.rest.join(" ")) || words(f.name) : r.type;
    /* Within a named type every file is one colour of it. */
    colour = r.type === "$file" ? "Standard" : [words(t.rest.join(" ")), t.take ? `take ${t.take}` : "", t.round ? `round ${t.round}` : ""].filter(Boolean).join(" · ") || words(f.name);
  } else if (t.rest.length) {
    type = words(t.rest.join(" "));
    colour = [roundWords(t) || (t.take ? `Take ${t.take}` : ""), t.alone ? "alone" : ""].filter(Boolean).join(" · ") || "Standard";
  } else {
    type = blendWords(f, blends) || [t.take ? `Take ${t.take}` : "", t.round ? `round ${t.round}` : ""].filter(Boolean).join(" · ") || words(f.name);
    colour = blendWords(f, blends) && t.round ? `Round ${t.round}` : "Standard";
  }
  return { ...f, species, type: by.type ?? type, colour: by.colour ?? colour, age: age || "" };
}

const nat = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/**
 * Every species once (J: "no species appears twice"), each with its types (the table's order, then by name) and each
 * type's variants (colour, then age: grown first). `blends` are every file name the Helper lists (for the .blend words).
 */
export function speciesList(files: readonly FileIn[], table: MobTable, blends: readonly string[] = []): Species[] {
  const by = new Map<string, Variant[]>();
  /* A .blend whose .glb (same folder, round, take, age) is listed too is the same take: the .glb plays, so it alone shows. */
  const key = (f: FileIn) => { const t = tokens(f.name); return `${f.path.slice(0, f.path.lastIndexOf("/"))}|${t.take}|${t.stage}|${t.alone}`; };
  const glbs = new Map<string, FileIn[]>();
  for (const f of files) if (f.ext === "glb") (glbs.get(key(f)) ?? glbs.set(key(f), []).get(key(f))!).push(f);
  /* The .blend's words name its .glb ("1235_spider_r2_t6_acrobat.blend" → spider_r2_t6 is "Acrobat"). */
  const named = new Map<string, string>();
  const twin = (f: FileIn) => {
    const t = tokens(f.name);
    if (!t.take && !t.rest.length) return false;
    const same = (glbs.get(key(f)) ?? []).filter((g) => { const gt = tokens(g.name); return (!t.round || !gt.round || gt.round === t.round) && (!t.ver || gt.ver === t.ver); });
    const rest = t.rest.join(" ");
    const g = same.find((x) => { const r = tokens(x.name).rest.join(" "); return !r || r === rest; });
    if (g && rest && !tokens(g.name).rest.length && !named.has(g.path)) named.set(g.path, words(rest));
    return !!g;
  };
  const kept = files.filter((f) => !(f.ext === "blend" && twin(f)));
  for (const f0 of kept) {
    const v = placeFile(f0, table, blends, named.get(f0.path));
    if (v) (by.get(v.species) ?? by.set(v.species, []).get(v.species)!).push(v);
  }
  const out: Species[] = [];
  for (const [id, vs] of by) {
    const rule = table.species?.[id] ?? {};
    const order = (rule.types ?? []).map((r) => r.type);
    const types = new Map<string, Variant[]>();
    for (const v of vs) (types.get(v.type) ?? types.set(v.type, []).get(v.type)!).push(v);
    const list = [...types].map(([type, variants]) => ({
      type,
      variants: variants.sort((a, b) => Number(b.path === rule.default) - Number(a.path === rule.default) || nat(a.colour, b.colour) || AGE_ORDER.indexOf(a.age || "adult") - AGE_ORDER.indexOf(b.age || "adult")),
    }));
    list.sort((a, b) => {
      const ia = order.indexOf(a.type), ib = order.indexOf(b.type);
      return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || nat(a.type, b.type);
    });
    const def = vs.find((v) => v.path === rule.default) ?? [...vs].sort((a, b) => b.at - a.at)[0]!;
    out.push({ id, name: rule.name ?? giantDisplayName(id) ?? words(id), types: list, count: vs.length, def });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** The species, type and variant a file is ("" when the list does not hold it). */
export function findVariant(list: readonly Species[], path: string): { species: Species; type: MobType; variant: Variant } | null {
  for (const s of list) for (const t of s.types) { const v = t.variants.find((x) => x.path === path); if (v) return { species: s, type: t, variant: v }; }
  return null;
}

/** A variant in plain words for a strip or a head: "Spider · Lantern spider · Look · take 7". */
export const variantWords = (s: Species, v: Variant): string => [s.name, s.types.length > 1 ? v.type : "", v.colour !== "Standard" ? v.colour : "", v.age].filter(Boolean).join(" · ");
