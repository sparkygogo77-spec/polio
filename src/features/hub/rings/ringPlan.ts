/**
 * 🏠 HOMEHUB5 (J, 10 Dec 2026: "I want this ring of projects to act the same as our chat ring make each ring a
 * project and some of the most recent models (6 on each) interacted with or maybe new models or iterations should be
 * orbiting on the ring of its project in its 3d form maybe rotating but meant to be available for selection by the
 * viewer and spread out evenly").
 *
 * Pure: which models orbit which project's ring, and where on it. One ring per project round New (the sun), like the
 * chat ring's one ring per coordinator; six places on each ring, evenly spread. A ring takes first the models of its
 * project J opened last in the Builder (interacted with), then its newest files (new models, iterations). The
 * Builder's ring holds the models open in the Builder that belong to no project. A place with no model is a bead.
 */

export const PER_RING = 6;

/** A model on a ring: its 3D file, and what a press opens. */
export type RingModel = {
  key: string;
  name: string;
  url: string;
  at: number;
  /** "float": a model open in the Builder (focus it); "file": a file of a mod on this PC (open it in the Model view). */
  from: "float" | "file";
  floatId?: string;
  path?: string;
  set?: string[];
};

export type FloatLite = { id: string; name: string; url?: string; ext?: "blend" | "glb"; project?: { id: string } };
export type FileLite = { name: string; path: string; ext: "blend" | "glb"; at: number };
export type LibLite = { name: string; at: number; cover: FileLite | null; files?: FileLite[] };

/** The tag a model carries for a project (`models:<mod>` as the C-Panel names it; a site by its build id). */
export function tagsOf(projectId: string): string[] {
  const i = projectId.indexOf(":");
  const kind = projectId.slice(0, i), id = projectId.slice(i + 1);
  if (kind === "mod") return [`models:${id}`];
  if (kind === "site") return [`build:${id}`, `site:${id}`, id];
  return [projectId];
}

/**
 * The (at most) six models of one project's ring. `floats` newest first (the last one opened first); `lib` the mod's
 * models on this PC; `url` makes a file's address. A .glb is drawn as it is; a model with only a .blend is left off
 * (turning it into a .glb starts Blender, not something six rings may do at once).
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
  for (const f of floats) {
    if (out.length >= PER_RING) break;
    const mine = f.project ? tags.has(f.project.id) : untagged;
    if (!mine || !f.url || f.ext === "blend" || /^blob:/.test(f.url) || seen.has(f.url)) continue;
    seen.add(f.url);
    out.push({ key: `float:${f.id}`, name: f.name, url: f.url, at: Number.MAX_SAFE_INTEGER - out.length, from: "float", floatId: f.id });
  }
  const files = [...(lib ?? [])].filter((m) => m.cover?.ext === "glb").sort((a, b) => b.at - a.at);
  for (const m of files) {
    if (out.length >= PER_RING) break;
    const u = url(m.cover!.path);
    if (seen.has(u)) continue;
    seen.add(u);
    const set = (m.files ?? []).filter((f) => f.ext === "glb").sort((a, b) => b.at - a.at).map((f) => f.path);
    out.push({ key: `file:${m.cover!.path}`, name: m.name, url: u, at: m.at, from: "file", path: m.cover!.path, set: set.length ? set : [m.cover!.path] });
  }
  return out;
}

/** Where place `slot` (0-5) of ring `ring` sits, in radians, `t` seconds in: evenly spread, each ring turning its own way. */
export function slotAngle(ring: number, slot: number, t: number): number {
  const phase = ring * 0.61;
  const speed = (ring % 2 ? -1 : 1) * (0.11 - Math.min(ring, 8) * 0.008);
  return phase + (slot / PER_RING) * Math.PI * 2 + t * speed;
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
