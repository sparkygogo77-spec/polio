/**
 * 🗂 MODLIB: J'S MODEL FOLDERS LAID OUT (J, 28 Nov 2026: "folders were either automatically divided by you or i have
 * sorting tabs or name search but some are older and obsolete").
 *
 * Pure, so a test reads it without a browser. From the Helper's list (project → area folders → models):
 *
 *   kind     Animations (movement, combat) · Models (lanterns, constructs, …) · Other: MODELBOARD's split
 *   area     the folder a model sits in (movement)
 *   action   its series folder (movement/super_jump), else the first word its takes share (takeoff_s2a, takeoff_small2
 *            → "takeoff"); a word only one model has goes under "other"
 *   old      superseded: a newer take of the same name is there (_r2 beats _r1, round3 beats round2, suits4 beats
 *            suits3, and a plain name is take 1); or left behind: 30 days older than the newest work in its area
 */
import { onePerModel, ANIMATION_AREAS, MODEL_AREAS, type ModelGroup, type ModelItem, type ModelList } from "../agents/coordpanel/files/folders.ts";

export type Kind = "Animations" | "Models" | "Other";
export interface LibModel extends ModelItem { project: string; kind: Kind; area: string; action: string; stem: string; take: number; old: string | null }
export interface Branch { key: string; name: string; count: number; old: number; kids: Branch[] }

const DAY = 86_400_000;
export const LEFT_BEHIND_DAYS = 30;

/** A name's take: "super_jump_r2" → super_jump, 2; "reliquary_round3" → reliquary, 3; "corps_suits4" → corps_suits, 4; a pass number in front is dropped. */
export function takeOf(name: string): { stem: string; take: number } {
  let n = name.toLowerCase().replace(/^\d+_/, "");
  let take = 1;
  const m = /^(.*?)(?:[_-]?(?:r|round|v|take|pass)(\d+)|[_-]?round|(\d+))$/.exec(n);
  if (m && m[1] && /[a-z]/.test(m[1])) {
    n = m[1].replace(/[_-]+$/, "");
    take = Number(m[2] ?? m[3] ?? 1) || 1;
  }
  return { stem: n, take };
}

export const kindOfArea = (area: string): Kind => (ANIMATION_AREAS.includes(area.toLowerCase()) ? "Animations" : MODEL_AREAS.includes(area.toLowerCase()) ? "Models" : "Other");
const words = (s: string) => s.replace(/_/g, " ");

/** Every model of every project, each with its kind, area, action, take and why it is old (or null). */
export function libraryOf(list: ModelList | null, now = Date.now()): LibModel[] {
  if (!list) return [];
  const out: LibModel[] = [];
  for (const p of list.projects) {
    for (const g of p.groups as ModelGroup[]) {
      const items = onePerModel(g.models);
      const first = new Map<string, number>();
      const pre = items.map((m) => {
        const parts = m.path.split("/");
        const series = parts.length >= 3 ? parts[1]! : "";
        const t = takeOf(m.name);
        const word = t.stem.split(/[_-]/)[0] || t.stem;
        if (!series) first.set(word, (first.get(word) ?? 0) + 1);
        return { m, series, word, ...t };
      });
      const newestInArea = Math.max(0, ...items.map((m) => m.at));
      /* The newest take of each name in this folder (a series folder counts as its own folder). */
      const best = new Map<string, number>();
      for (const x of pre) { const k = `${x.series}/${x.stem}`; best.set(k, Math.max(best.get(k) ?? 0, x.take)); }
      for (const x of pre) {
        const top = best.get(`${x.series}/${x.stem}`)!;
        const behind = newestInArea - x.m.at > LEFT_BEHIND_DAYS * DAY && now - x.m.at > LEFT_BEHIND_DAYS * DAY;
        const old = x.take < top ? `take ${x.take}: take ${top} of ${words(x.stem)} is newer`
          : behind ? `left behind: ${Math.round((newestInArea - x.m.at) / DAY)} days older than the newest in ${words(g.name)}` : null;
        const action = x.series ? words(x.series) : (first.get(x.word) ?? 0) > 1 ? words(x.word) : "other";
        out.push({ ...x.m, project: p.id, kind: kindOfArea(g.name), area: g.name, action, stem: x.stem, take: x.take, old });
      }
    }
  }
  return out;
}

export type SortBy = "newest" | "name" | "oldest";
export type Show = "current" | "all" | "old";

/** Search: every word J typed is in the name, area or action (case and _ ignored). */
export function matches(m: LibModel, q: string): boolean {
  const hay = `${m.name} ${m.area} ${m.action} ${m.kind}`.toLowerCase().replace(/_/g, " ");
  return q.toLowerCase().replace(/_/g, " ").split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export function pick(all: readonly LibModel[], o: { q?: string; show?: Show; by?: SortBy; at?: string[] }): LibModel[] {
  const show = o.show ?? "current";
  const at = o.at ?? [];
  const list = all.filter((m) =>
    (show === "all" || (show === "old" ? !!m.old : !m.old)) &&
    (!o.q || matches(m, o.q)) &&
    [m.project, m.kind, m.area, m.action].slice(0, at.length).every((v, i) => v === at[i]));
  const by = o.by ?? "newest";
  return list.sort((a, b) => (by === "name" ? a.name.localeCompare(b.name) : by === "oldest" ? a.at - b.at : b.at - a.at));
}

const KIND_ORDER: Kind[] = ["Animations", "Models", "Other"];
/** The folder tree: project → kind → area → action, each with how many (and how many old) under it. */
export function treeOf(all: readonly LibModel[], names: Record<string, string> = {}): Branch[] {
  const make = (key: string, name: string): Branch => ({ key, name, count: 0, old: 0, kids: [] });
  const roots: Branch[] = [];
  const find = (list: Branch[], key: string, name: string) => list.find((b) => b.key === key) ?? (list.push(make(key, name)), list[list.length - 1]!);
  for (const m of all) {
    const path = [m.project, m.kind, m.area, m.action];
    let list = roots;
    path.forEach((v, i) => {
      const b = find(list, path.slice(0, i + 1).join("\u0000"), i === 0 ? (names[v] ?? v) : i >= 2 ? words(v) : v);
      b.count++;
      if (m.old) b.old++;
      list = b.kids;
    });
  }
  const order = (list: Branch[], depth: number) => {
    list.sort((a, b) => depth === 1 ? KIND_ORDER.indexOf(a.name as Kind) - KIND_ORDER.indexOf(b.name as Kind)
      : depth === 3 ? (a.name === "other" ? 1 : b.name === "other" ? -1 : b.count - a.count || a.name.localeCompare(b.name))
      : b.count - a.count || a.name.localeCompare(b.name));
    for (const b of list) order(b.kids, depth + 1);
  };
  order(roots, 0);
  return roots;
}
