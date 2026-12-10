/**
 * 📁 CPFILES: the C-Panel's folders as plain data (no React, no stores), so the checks load it in Node
 * (`tests/cpanel-files.mjs`). `data.ts` reads the Helper and hands these on.
 */
import type { BuildKind, Project, ProjectGroup } from "@/features/builds/store";

const kindOf = (p: Pick<Project, "kind">): BuildKind => p.kind ?? "site";

/** 🏮 MODELBOARD 2: frames, vertices, faces and clips, read by the Helper off the model's .glb (none for an unopened .blend). */
export interface ModelStats { frames: number; verts: number; faces: number; clips: number }
/** 📦 GITSHELF: a .glb's card in short (its `<name>.card.json`). */
export interface ModelCard { title: string; species?: string; clips: string[] }
export interface ModelFile { name: string; path: string; ext: "blend" | "glb"; size: number; at: number; stats?: ModelStats; card?: ModelCard }
export interface ModelGroup { name: string; models: ModelFile[] }
/** 📦 GITSHELF: an uploaded folder on the GitHub shelf and what it is missing, in words. */
export interface ShelfProblem { folder: string; says: string[] }
export interface ShelfState { url: string; there: boolean; at: number | null; head: string | null; error: string | null; pulling: boolean }
export interface ModelProject { id: string; name: string; groups: ModelGroup[]; count: number; problems?: ShelfProblem[] }
export interface ModelList { ok: true; projects: ModelProject[]; blender: boolean; shelf?: ShelfState }

export type Folder =
  | { kind: "models"; id: string; name: string; colour: string; count: number; groups: ModelGroup[]; problems?: ShelfProblem[] }
  | { kind: "builds"; id: string; name: string; colour: string; count: number; builds: Project[] };

/** Vivid, apart from each other (taste rule 5), one per project, the same every time. */
export const PROJECT_COLOURS = ["#3fb6ff", "#ff5fa2", "#ffcf3a", "#4ff08f", "#b483ff", "#ff9238", "#31e3d2", "#ff5a5a", "#9be342", "#6f7bff"];
export function colourOf(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PROJECT_COLOURS[h % PROJECT_COLOURS.length]!;
}
/** The project a build is in: its group, else the build on its own. */
export const projectOfBuild = (b: Pick<Project, "id" | "group">): string => b.group ?? `build:${b.id}`;

const KIND_FOLDER: Record<BuildKind, string> = { site: "Sites", interface: "Interfaces", files: "Files", button: "Buttons", model: "Models" };

/** Every folder, in the order J meets them: model assets first, then projects, then the builds in none. */
export function projectFolders(builds: readonly Project[], groups: readonly ProjectGroup[], models: ModelList | null): Folder[] {
  const out: Folder[] = [];
  /* 📦 GITSHELF: the shelf shows with nothing that opens yet too, so what its folders are missing is seen. */
  for (const p of models?.projects ?? []) if (p.count || p.problems?.length) out.push({ kind: "models", id: `models:${p.id}`, name: p.name, colour: colourOf(`models:${p.id}`), count: p.count, groups: p.groups, ...(p.problems ? { problems: p.problems } : {}) });
  for (const g of groups) {
    const inIt = builds.filter((b) => b.group === g.id).sort((a, b) => b.updatedAt - a.updatedAt);
    out.push({ kind: "builds", id: g.id, name: g.name, colour: colourOf(g.id), count: inIt.length, builds: inIt });
  }
  const loose = builds.filter((b) => !b.group || !groups.some((g) => g.id === b.group));
  for (const k of Object.keys(KIND_FOLDER) as BuildKind[]) {
    const these = loose.filter((b) => kindOf(b) === k).sort((a, b) => b.updatedAt - a.updatedAt);
    if (these.length) out.push({ kind: "builds", id: `kind:${k}`, name: KIND_FOLDER[k], colour: colourOf(`kind:${k}`), count: these.length, builds: these });
  }
  return out;
}

/** "2 d", "5 h", "now": the short age J reads (taste rule 9). */
export function ageOf(at: number, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "now";
  if (m < 60) return `${m} m`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} d`;
}

/**
 * 📁 CPFILES Part 3 (J's picture, 27 Nov: each model twice, "952_titanic_detail .glb and .blend side by side"): one
 * tile per model. A .blend and a .glb with the same name in the same folder are one model: it opens from the .glb
 * (no Blender needed) and saves as the .blend.
 */
export interface ModelItem extends ModelFile { blendPath: string; both: boolean }
export function onePerModel(models: readonly ModelFile[]): ModelItem[] {
  const by = new Map<string, ModelFile[]>();
  for (const m of models) {
    /* 🗂 SHELF: Blender's save number ("1367_crab3r2_wreck.blend" beside "crab3r2_wreck.glb") is the same model. */
    const key = `${m.path.slice(0, m.path.lastIndexOf("/") + 1)}${m.name.replace(/^\d+_/, "")}`.toLowerCase();
    (by.get(key) ?? by.set(key, []).get(key)!).push(m);
  }
  return [...by.values()].map((same) => {
    /* ♊ NEONFIX: several numbered saves of one model ("1367_crab.blend", "1368_crab.blend") open the newest, not the first listed. */
    const newest = (ext: ModelFile["ext"]) => same.reduce<ModelFile | undefined>((best, m) => (m.ext === ext && (!best || m.at > best.at) ? m : best), undefined);
    const glb = newest("glb"), blend = newest("blend");
    const open = glb ?? blend ?? same[0]!;
    const stats = glb?.stats ?? blend?.stats ?? open.stats;
    return { ...open, at: Math.max(...same.map((m) => m.at)), blendPath: (blend ?? open).path, both: !!glb && !!blend, size: Math.max(...same.map((m) => m.size)), ...(stats ? { stats } : {}) };
  }).sort((a, b) => b.at - a.at);
}

/**
 * 🏮 MODELBOARD part 5 (J, 28 Nov 2026: "we also need better sorting of the animations and file types in lanterns like
 * they were at one point"). Restored from the way LanternLive was sorted (its `sort_lantern_live.py`, 14 Oct: the
 * area folders lanterns, movement, combat, constructs, red, suit) and CPFILES' first build (groups opened one by one):
 *
 *   · Animations first (the moves: movement, combat), then Models (lanterns, constructs, red, suit, …), then the rest;
 *   · inside an area, a series folder (movement/super_jump) keeps its takes together, newest series first;
 *   · the file type is a filter (all, .blend, .glb), not mixed into the order.
 */
export const ANIMATION_AREAS = ["movement", "combat"];
export const MODEL_AREAS = ["lanterns", "lanterns_drill", "constructs", "red", "suit", "trials"];
export type Shelf = { kind: "Animations" | "Models" | "Other"; area: string; series: { name: string; models: ModelItem[] }[]; count: number };
export type TypeFilter = "all" | "blend" | "glb";

export function shelvesOf(groups: readonly ModelGroup[], filter: TypeFilter = "all"): Shelf[] {
  const kindOfArea = (a: string): Shelf["kind"] => (ANIMATION_AREAS.includes(a.toLowerCase()) ? "Animations" : MODEL_AREAS.includes(a.toLowerCase()) ? "Models" : "Other");
  const rank = (a: string) => {
    const k = a.toLowerCase();
    const i = [...ANIMATION_AREAS, ...MODEL_AREAS].indexOf(k);
    return i >= 0 ? i : 100;
  };
  const keep = (m: ModelItem) => filter === "all" || (filter === "blend" ? m.ext === "blend" || m.both : m.ext === "glb");
  const out: Shelf[] = [];
  for (const g of groups) {
    const items = onePerModel(g.models).filter(keep);
    if (!items.length) continue;
    const by = new Map<string, ModelItem[]>();
    for (const m of items) {
      const parts = m.path.split("/");
      const series = parts.length >= 3 ? parts[1]! : "";
      (by.get(series) ?? by.set(series, []).get(series)!).push(m);
    }
    const series = [...by.entries()]
      .map(([name, models]) => ({ name, models: models.sort((a, b) => b.at - a.at) }))
      .sort((a, b) => (a.name === "" ? 1 : b.name === "" ? -1 : (b.models[0]?.at ?? 0) - (a.models[0]?.at ?? 0)));
    out.push({ kind: kindOfArea(g.name), area: g.name, series, count: items.length });
  }
  const order = { Animations: 0, Models: 1, Other: 2 } as const;
  return out.sort((a, b) => order[a.kind] - order[b.kind] || rank(a.area) - rank(b.area) || (b.series[0]?.models[0]?.at ?? 0) - (a.series[0]?.models[0]?.at ?? 0));
}

/**
 * 🏮 MODELBOARD 2 (J, 28 Nov 2026: "sort by type of action animation, file size, length, or complexity that can be
 * easily calculated"): what kind of move a model is, from the words in its name and folder (J's own naming: super_jump,
 * flight_slam, eye_beam …), and the orders he can pick. A model with no number for an order goes last.
 */
export const ACTIONS: { id: string; label: string; words: RegExp }[] = [
  { id: "jump", label: "Jumps", words: /jump|leap|land|rise|takeoff|take_off/ },
  { id: "beam", label: "Beams", words: /beam|laser|blast|bolt|lightning|ray/ },
  { id: "flight", label: "Flight", words: /flight|fly|flying|air|hover|glide/ },
  { id: "run", label: "Runs", words: /run|sprint|dash|slide|walk|runner/ },
  { id: "strike", label: "Strikes", words: /strike|slam|flurry|punch|kick|grab|throw|combat|impact|barrage|smash/ },
  { id: "pose", label: "Poses", words: /pose|kneel|lean|stand|idle/ },
  { id: "charge", label: "Charges", words: /charge|glow|flare|swirl|light/ },
];
export function actionOf(m: Pick<ModelFile, "name" | "path">): string {
  /* The file's own name first, then its folders: eye_beam_chain in combat is a beam. */
  const w = `${m.name}`.toLowerCase().replace(/[^a-z]+/g, "_");
  const f = m.path.toLowerCase().replace(/[^a-z]+/g, "_");
  return ACTIONS.find((a) => a.words.test(w))?.id ?? ACTIONS.find((a) => a.words.test(f))?.id ?? "other";
}
export type SortBy = "newest" | "size" | "length" | "complexity";
export const SORTS: { id: SortBy; label: string }[] = [
  { id: "newest", label: "Newest" }, { id: "size", label: "Size" }, { id: "length", label: "Length" }, { id: "complexity", label: "Complexity" },
];
export function sortValue(m: ModelItem, by: SortBy): number | null {
  if (by === "newest") return m.at;
  if (by === "size") return m.size;
  if (by === "length") return m.stats ? m.stats.frames : null;
  return m.stats ? m.stats.faces || m.stats.verts : null;
}
/** One flat list in that order, biggest first; the ones with no number keep their place after the rest. */
export function sortModels(list: readonly ModelItem[], by: SortBy): ModelItem[] {
  const known = list.filter((m) => sortValue(m, by) != null).sort((a, b) => sortValue(b, by)! - sortValue(a, by)!);
  return [...known, ...list.filter((m) => sortValue(m, by) == null)];
}
export const sizeWords = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(b >= 1e7 ? 0 : 1)} MB` : `${Math.max(1, Math.round(b / 1e3))} kB`);
export const countWords = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
