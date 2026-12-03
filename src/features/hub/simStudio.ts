/**
 * 🎬 SIMSTUDIO part 1 (J, 1 Dec 2026, megalodon marks 19:23-19:29: "I can't swap the model in this screen, only tweak;
 * I should be able to swap between all models, and on the screen where I can see all the models I should be able to
 * scrap them").
 *
 * Plain data, no imports, so `tests/simstudio.mjs` runs it in Node:
 * - `swapChoices`: every creature file the Helper lists, one group per creature, newest first, the scrapped left out;
 *   what the sim's Model picker offers.
 * - `scrapped` list helpers: a scrap hides a model (never deletes its files) and sits in the Trash until put back.
 */

export type SwapFile = { name: string; path: string; ext: "blend" | "glb"; at: number };
export type SwapGroup = { name: string; models: SwapFile[] };
/** One take to swap to: `label` in plain words ("Take 6 · baby"), `stage` its life stage ("" when the name gives none). */
export type SwapChoice = { path: string; name: string; ext: "blend" | "glb"; set: string; label: string; stage: string; at: number };
/** One creature's takes, newest first, and the same takes by life stage (baby, young, adolescent, adult, then the rest). */
export type SwapCreature = { id: string; name: string; choices: SwapChoice[]; stages: { stage: string; choices: SwapChoice[] }[] };

const words = (s: string): string => s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
const NAMES: Record<string, string> = { spidercrab: "Spider crab" };
/** "creatures/Spider_Crab/…" → "spidercrab" (the hub's one id per creature). */
export const creatureOf = (path: string): string => (path.split("/")[1] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Life stages in order (J's rule, 1 Dec: every creature gets baby, young, adolescent, adult). */
export const STAGES = ["baby", "young", "adolescent", "adult"] as const;
const STAGE_WORDS: Record<string, string> = { baby: "baby", hatchling: "baby", calf: "baby", pup: "baby", young: "young", juvenile: "young", adolescent: "adolescent", teen: "adolescent", adult: "adult", elder: "adult" };
const PREFIX = /^(mega|megalodon|shark|mammoth|spidercrab|spider|crab|croc|sc)$/;

/**
 * J, 1 Dec ~20:35 ("name them better"): a file name in plain words. "mammoth_r3_t6_baby" → "Take 6 · baby · round 3";
 * "mega_bite_ambush" → "Bite ambush"; "spider_look_r3_1" → "Look · take 1 · round 3". The creature's own name is left
 * to the group heading.
 */
export function niceName(file: string): { label: string; stage: string } {
  /* J's own spider (r3_1 recoloured, every move): 🕷 SPIDERHUNT's clip library. */
  if (/^spider_clips(.glb)?$/i.test(file)) return { label: "Your spider · every move", stage: "" };
  const parts = file.toLowerCase().replace(/\.(glb|blend)$/, "").split(/[_\-.\s]+/).filter(Boolean);
  while (parts.length > 1 && (PREFIX.test(parts[0]!) || (parts[0] === "spider" || parts[0] === "crab"))) parts.shift();
  let round = "", take = "", stage = "";
  const rest: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const w = parts[i]!;
    const r = /^r(\d+)$/.exec(w), t = /^t(\d+)$/.exec(w);
    if (r) { round = r[1]!; if (/^\d+$/.test(parts[i + 1] ?? "") && !take) { take = parts[i + 1]!; i++; } }
    else if (t) take = t[1]!;
    else if (STAGE_WORDS[w]) stage = STAGE_WORDS[w]!;
    else if (/^\d+$/.test(w) && !take) take = w;
    else rest.push(w);
  }
  const bits = [rest.length ? words(rest.join(" ")) : "", take ? `take ${take}` : "", stage, round ? `round ${round}` : ""].filter(Boolean);
  const label = bits.join(" · ") || words(file);
  return { label: label[0]!.toUpperCase() + label.slice(1), stage };
}

/**
 * Every creature's takes to swap to (J, 1 Dec ~20:10: "the model swap lists every take of every creature, newest
 * first"): a .blend is left out when its .glb sits beside it; scene files (`env_*`) and scrapped ones left out.
 */
export function swapChoices(groups: readonly SwapGroup[], scrapped: readonly string[] = []): SwapCreature[] {
  const by = new Map<string, SwapFile[]>();
  for (const g of groups) {
    if (g.name.toLowerCase() !== "creatures") continue;
    for (const f of g.models) {
      const p = f.path.split("/");
      const c = creatureOf(f.path);
      if (!c || p.length < 3 || /^env_/i.test(f.name) || /^env_/i.test(p.at(-1) ?? "")) continue;
      if (scrapped.includes(`creature:${c}`) || scrapped.includes(`file:${f.path}`)) continue;
      (by.get(c) ?? by.set(c, []).get(c)!).push(f);
    }
  }
  const out: SwapCreature[] = [];
  for (const [c, files] of by) {
    const glbs = new Set(files.filter((f) => f.ext === "glb").map((f) => f.path.replace(/\.glb$/i, "")));
    const kept = files.filter((f) => f.ext === "glb" || !glbs.has(f.path.replace(/\.blend$/i, "")));
    const sorted = [...kept].sort((a, b) => b.at - a.at || Number(b.ext === "glb") - Number(a.ext === "glb"));
    const choices = sorted.map((f): SwapChoice => { const p = f.path.split("/"); const n = niceName(f.name); return { path: f.path, name: f.name, ext: f.ext, set: p.length >= 4 ? words(p[2]!) : "Takes", label: n.label, stage: n.stage, at: f.at }; });
    const order = [...STAGES, ""] as string[];
    const stages = order.map((stage) => ({ stage, choices: choices.filter((x) => x.stage === stage) })).filter((x) => x.choices.length);
    out.push({ id: `creature:${c}`, name: NAMES[c] ?? words(c), choices, stages });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** The Helper address's file path (`?path=`), or "" when it is not a Helper model address. */
export function pathOf(url: string): string {
  try { return new URL(url).searchParams.get("path") ?? ""; } catch { return ""; }
}
/** The same address with another file in it (same Helper, same project). */
export function withPath(url: string, path: string): string {
  const u = new URL(url);
  u.searchParams.set("path", path);
  return u.toString();
}

export type Scrap = { id: string; name: string; at: number };
/** Scrap one (again: it moves to the top of the Trash). */
export const scrapIn = (list: readonly Scrap[], s: Scrap): Scrap[] => [s, ...list.filter((x) => x.id !== s.id)];
/** Put one back. */
export const unscrapIn = (list: readonly Scrap[], id: string): Scrap[] => list.filter((x) => x.id !== id);
/** What the screen shows: everything not in the Trash. */
export const notScrapped = <T extends { id: string }>(items: readonly T[], list: readonly Scrap[]): T[] => items.filter((m) => !list.some((s) => s.id === m.id));

/**
 * 🔮 FABLEVIEW (measured 2 Dec: the sandbox's pane re-renders many times a second and rebuilt this list, and the species
 * list made from it, on every one: 1.6 s of every 10 s). The same list object for the same Helper list and Trash, so
 * everything memoised on it (the species picker) stays put.
 */
const NO_GROUPS: readonly SwapGroup[] = [];
let kept: { groups: readonly SwapGroup[]; scrapped: readonly { id: string }[]; out: SwapCreature[] } | null = null;
export function swapChoicesKept(groups: readonly SwapGroup[] | undefined, scrapped: readonly { id: string }[]): SwapCreature[] {
  const g = groups ?? NO_GROUPS;
  if (kept && kept.groups === g && kept.scrapped === scrapped) return kept.out;
  kept = { groups: g, scrapped, out: swapChoices(g, scrapped.map((s) => s.id)) };
  return kept.out;
}
/** One creature as a list of one, the same list each time (hooks cannot be used after the pane's early return). */
const alone = new WeakMap<SwapCreature, SwapCreature[]>();
export const onlyKept = (c: SwapCreature): SwapCreature[] => alone.get(c) ?? alone.set(c, [c]).get(c)!;
