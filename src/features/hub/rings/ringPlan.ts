/**
 * 🏠 HOMEHUB5 (J, 10 Dec 2026: "I want this ring of projects to act the same as our chat ring make each ring a
 * project and some of the most recent models (6 on each) interacted with or maybe new models or iterations should be
 * orbiting on the ring of its project in its 3d form maybe rotating but meant to be available for selection by the
 * viewer and spread out evenly").
 *
 * Pure: which models orbit which project's ring, and where on it. One ring per project round New (the sun), like the
 * chat ring's one ring per coordinator; six places on each ring, evenly spread. A ring takes first the models of its
 * project J opened last in the Builder (interacted with), then its newest files (new models, iterations). The
 * Builder's ring holds the models open in the Builder that belong to no project.
 *
 * J, 11 Dec: "only 1 of the models per round of iterations or for anything of a model dont duplicate it" (one model
 * per family: `dark_lantern_g3` and `dark_lantern_g2` are one); "make the dark lantern rotate in the circle how the
 * others do, as the presentation model" (a project's presentation model walks its ring first, and a press on it opens
 * the project); "lanterns is the biggest so it should be on the outside" (rings by size, the biggest outermost);
 * "remove the dots" (an empty place is simply left empty).
 */

export const PER_RING = 6;

/** A model on a ring: its 3D file, and what a press opens. */
export type RingModel = {
  key: string;
  name: string;
  url: string;
  at: number;
  /** "float": a model open in the Builder (focus it); "file": a file of a mod on this PC; "present": the project's presentation model (a press opens the project). */
  from: "float" | "file" | "present";
  floatId?: string;
  path?: string;
  set?: string[];
  /** The library's id for it (`creature:spider`), for the animation map. */
  modelId?: string;
};

export type FloatLite = { id: string; name: string; url?: string; ext?: "blend" | "glb"; project?: { id: string } };
export type FileLite = { name: string; path: string; ext: "blend" | "glb"; at: number };
export type LibLite = { id?: string; name: string; at: number; cover: FileLite | null; files?: FileLite[] };

/** The tag a model carries for a project (`models:<mod>` as the C-Panel names it; a site by its build id). */
export function tagsOf(projectId: string): string[] {
  const i = projectId.indexOf(":");
  const kind = projectId.slice(0, i), id = projectId.slice(i + 1);
  if (kind === "mod") return [`models:${id}`];
  if (kind === "site") return [`build:${id}`, `site:${id}`, id];
  return [projectId];
}

/** One word per model, whatever round of iterations a file is: "Dark Lantern G3", "dark_lantern_g2.glb", "dark-lantern (2)" → "darklantern". */
export function familyOf(name: string): string {
  let s = decodeURIComponent(name.split(/[?#]/)[0]!.split("/").pop() ?? name).toLowerCase().replace(/\.(glb|gltf|blend)$/i, "");
  const tail = /[\s_.-]*(\(\d+\)|v\d+|g\d+|take\s*\d+|t\d+|iter(ation)?\s*\d*|r\d+|rev\s*\d*|final|latest|new|copy|old|wip|baked|fixed|\d+)$/i;
  for (let i = 0; i < 6 && tail.test(s); i++) s = s.replace(tail, "");
  return s.replace(/[^a-z0-9]/g, "") || name.toLowerCase();
}

/** The presentation model of a project, when J has chosen one (J, 11 Dec: the Dark Lantern for Lanterns). */
export const PRESENTATION: Record<string, { name: string; url: string }> = {
  "mod:lanterns": { name: "Dark Lantern", url: "/models/dark_lantern_g3.glb" },
};

/**
 * 🔨 ANVIL (J, 11 Dec: "i think the most polished models should be walking in the rings cause seeing unfinished ones is
 * funny"): a name that says it is not done never walks; the rest go by how many rounds they have been through.
 */
export const UNFINISHED = /(^|[\s_.-])(wip|test|tmp|temp|draft|rough|block ?out|proto(type)?|probe|broken|untitled|scratch|debug)([\s_.\d-]|$)/i;
export const unfinished = (name: string) => UNFINISHED.test(name);
/** How worked-over each family of models is: its files and rounds, counted together. */
export function roundsOf(lib: readonly LibLite[] | null): Map<string, number> {
  const n = new Map<string, number>();
  for (const m of lib ?? []) { const f = familyOf(m.name); n.set(f, (n.get(f) ?? 0) + Math.max(1, m.files?.length ?? 1)); }
  return n;
}

/**
 * The (at most) six models of one project's ring: its presentation model first, then the models J opened last
 * (`floats` newest first), then the mod's most worked-over files (`lib`, the newest of equals), one per family. A .glb is drawn as it is; a model
 * with only a .blend is left off (turning it into a .glb starts Blender, not something six rings may do at once).
 */
export function ringModels(
  projectId: string,
  floats: readonly FloatLite[],
  lib: readonly LibLite[] | null,
  url: (path: string) => string,
  untagged = false,
): RingModel[] {
  const tags = new Set(tagsOf(projectId));
  const out: RingModel[] = [];
  const seen = new Set<string>();
  const families = new Set<string>();
  const take = (name: string, u: string) => {
    const fam = familyOf(name);
    if (seen.has(u) || families.has(fam)) return false;
    seen.add(u); families.add(fam);
    return true;
  };
  const present = PRESENTATION[projectId];
  if (present && take(present.name, present.url)) out.push({ key: `present:${projectId}`, name: present.name, url: present.url, at: Number.MAX_SAFE_INTEGER, from: "present" });
  /* 🏠 HOMEFLOAT (J, 13 Dec: "so the options arent mixed around all the time"): by name, never by what was opened last. */
  for (const f of [...floats].sort((a, b) => a.name.localeCompare(b.name))) {
    if (out.length >= PER_RING) break;
    const mine = f.project ? tags.has(f.project.id) : untagged;
    if (!mine || !f.url || f.ext === "blend" || /^blob:/.test(f.url) || unfinished(f.name)) continue;
    if (!take(f.name, f.url)) continue;
    out.push({ key: `float:${f.id}`, name: f.name, url: f.url, at: Number.MAX_SAFE_INTEGER - out.length, from: "float", floatId: f.id });
  }
  const rounds = roundsOf(lib), worked = (m: LibLite) => rounds.get(familyOf(m.name)) ?? 1;
  const files = [...(lib ?? [])].filter((m) => m.cover?.ext === "glb" && !unfinished(m.name)).sort((a, b) => worked(b) - worked(a) || b.at - a.at);
  for (const m of files) {
    if (out.length >= PER_RING) break;
    const u = url(m.cover!.path);
    if (!take(m.name, u)) continue;
    const set = (m.files ?? []).filter((f) => f.ext === "glb").sort((a, b) => b.at - a.at).map((f) => f.path);
    out.push({ key: `file:${m.cover!.path}`, name: m.name, url: u, at: m.at, from: "file", path: m.cover!.path, set: set.length ? set : [m.cover!.path], ...(m.id ? { modelId: m.id } : {}) });
  }
  return out;
}

/** Rings from the sun out, smallest first, so the biggest project is the outermost ring (J: "lanterns is the biggest so it should be on the outside"). */
export function ringOrder<T extends { id: string; size: number }>(list: readonly T[]): T[] {
  return list.map((p, i) => ({ p, i })).sort((a, b) => a.p.size - b.p.size || a.i - b.i).map((x) => x.p);
}

/** Where place `slot` (0-5) of ring `ring` sits, in radians, `t` seconds in: evenly spread, each ring walking its own way. */
export function slotAngle(ring: number, slot: number, t: number): number {
  return ring * 0.61 + (slot / PER_RING) * Math.PI * 2 + t * ringSpeed(ring);
}
/** How fast ring `ring`'s mobs walk round it (radians a second; the sign is the way round). */
export function ringSpeed(ring: number): number {
  return (ring % 2 ? -1 : 1) * (0.11 - Math.min(ring, 8) * 0.008);
}

/** The project's own mark on its ring: the rings' marks spread evenly round the sun, the first at the side (clear of the sun). */
export function markAngle(ring: number, rings: number): number {
  return (ring / Math.max(1, rings)) * Math.PI * 2;
}

/** Radius of ring `i` of `n`: the first clear of the sun, the last at `outer`. */
export function ringRadius(i: number, n: number, inner = 1.9, outer = 8): number {
  if (n <= 1) return (inner + outer) / 2;
  return inner + (i / (n - 1)) * (outer - inner);
}

/* ---- J, 11 Dec: "of these projects i need to know which are new and ive never opened before" ---- */
export const OPENED_KEY = "polio.home.opened";
/** A project is new until it is opened once: the Builder's own pages never are (they came with it). */
export const isNewProject = (id: string, opened: ReadonlySet<string>) => !id.startsWith("ui:") && !opened.has(id);

/* ---- J, 11 Dec: "make projects easier removable here maybe a prune option to cutout rings/projects" ---- */
export const PRUNED_KEY = "polio.home.pruned";
export const unpruned = <T extends { id: string }>(list: readonly T[], pruned: ReadonlySet<string>) => list.filter((p) => !pruned.has(p.id));
