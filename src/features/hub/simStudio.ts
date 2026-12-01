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
export type SwapChoice = { path: string; name: string; ext: "blend" | "glb"; set: string };
export type SwapCreature = { id: string; name: string; choices: SwapChoice[] };

const words = (s: string) => s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
const NAMES: Record<string, string> = { spidercrab: "Spider crab" };
/** "creatures/Spider_Crab/…" → "spidercrab" (the hub's one id per creature). */
export const creatureOf = (path: string): string => (path.split("/")[1] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Every creature's files to swap to: .glb first in each set (ready to draw), scene files (`env_*`) and scrapped creatures left out. */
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
    const sorted = [...files].sort((a, b) => Number(b.ext === "glb") - Number(a.ext === "glb") || b.at - a.at);
    out.push({ id: `creature:${c}`, name: NAMES[c] ?? words(c), choices: sorted.map((f) => { const p = f.path.split("/"); return { path: f.path, name: f.name, ext: f.ext, set: p.length >= 4 ? words(p[2]!) : "Takes" }; }) });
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
