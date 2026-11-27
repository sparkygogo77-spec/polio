/**
 * 📁 CPFILES: J'S MODEL FOLDERS, READ-ONLY, AND .BLEND OPENED QUIETLY (J, 27 Nov 2026: "I just need to be able to
 * access blender models and each project build easier"; later: his .blend folders openable straight in the Builder,
 * "doesnt really matter though as long as i can access").
 *
 * A model project (Lanterns is the first: neither a site nor an interface) is a folder on this PC. The Builder sees
 * only its groups (the folder's own sub-folders) and the models in each, never a path outside it:
 *
 *   GET /projects/models                          the projects, their groups and models (names, sizes, times)
 *   GET /projects/model?project=<id>&path=<rel>   one model as a .glb: a .glb as it is, a .blend through Blender
 *                                                 in the background (no window), kept in a cache by path + time
 *   GET /projects/blend?project=<id>&path=<rel>   back to .blend: a .blend as it is, a .glb through Blender
 *
 * Which folders: `agents/model-folders.json` in the Pleo folder ({ "projects": [{ "id", "name", "root", "skip"? }] }),
 * else Lanterns at Documents\LanternLive when it is there. Nothing here writes into those folders.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";

export interface ModelProject { id: string; name: string; root: string; skip?: string[] }
export interface ModelFile { name: string; path: string; ext: "blend" | "glb"; size: number; at: number }
export interface ModelGroup { name: string; models: ModelFile[] }
export interface ProjectList { ok: true; projects: { id: string; name: string; groups: ModelGroup[]; count: number }[]; blender: boolean }

/** Folders that are working or old copies, never models J looks at: anything starting "_" or "." as well. */
const SKIP = ["node_modules", "renders", "review-site", "review-data", "site-data", "site-10", "bridge", "mods", "texture_library", "ref"];
const MODEL = /\.(blend|glb)$/i;
/** Blender's own and the bridge's safety copies. */
const COPY = /\.(bridge|polio)-\d+\.blend$/i;
const DEPTH = 3;
const MAX_MODELS = 2000;

export function modelFoldersFile(lanesFile: string): string { return join(lanesFile, "..", "..", "agents", "model-folders.json"); }

/** The projects this helper shows: the file's list, else Lanterns where Lantern Live keeps its work. */
export function readModelProjects(file: string | null, home = homedir()): ModelProject[] {
  if (file && existsSync(file)) {
    try {
      const j = JSON.parse(readFileSync(file, "utf8")) as { projects?: unknown };
      const list = Array.isArray(j.projects) ? j.projects : [];
      return list.flatMap((p): ModelProject[] => {
        const o = p as Partial<ModelProject>;
        if (typeof o.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(o.id) || typeof o.root !== "string" || !o.root) return [];
        return [{ id: o.id, name: typeof o.name === "string" && o.name ? o.name.slice(0, 60) : o.id, root: resolve(o.root), skip: Array.isArray(o.skip) ? o.skip.filter((s): s is string => typeof s === "string") : undefined }];
      });
    } catch { /* a broken file: the default below */ }
  }
  const lantern = join(home, "Documents", "LanternLive");
  return existsSync(lantern) ? [{ id: "lanterns", name: "Lanterns", root: lantern }] : [];
}

function walk(dir: string, rootRel: string, depth: number, skip: Set<string>, out: ModelFile[]) {
  let names: string[];
  try { names = readdirSync(dir); } catch { return; }
  for (const n of names) {
    if (out.length >= MAX_MODELS) return;
    const full = join(dir, n);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) {
      if (depth <= 0 || n.startsWith("_") || n.startsWith(".") || skip.has(n.toLowerCase())) continue;
      walk(full, rootRel, depth - 1, skip, out);
    } else if (MODEL.test(n) && !COPY.test(n)) {
      const ext = n.toLowerCase().endsWith(".glb") ? "glb" : "blend";
      out.push({ name: n.replace(MODEL, ""), path: relative(rootRel, full).split(sep).join("/"), ext, size: st.size, at: Math.round(st.mtimeMs) });
    }
  }
}

/** A project's models, grouped by the first folder under its root ("Loose" for the root's own files), newest first. */
export function groupsOf(p: ModelProject): ModelGroup[] {
  const skip = new Set([...SKIP, ...(p.skip ?? [])].map((s) => s.toLowerCase()));
  const all: ModelFile[] = [];
  walk(p.root, p.root, DEPTH, skip, all);
  const by = new Map<string, ModelFile[]>();
  for (const m of all) {
    const g = m.path.includes("/") ? m.path.split("/")[0]! : "Loose";
    (by.get(g) ?? by.set(g, []).get(g)!).push(m);
  }
  return [...by.entries()]
    .map(([name, models]) => ({ name, models: models.sort((a, b) => b.at - a.at) }))
    .sort((a, b) => (a.name === "Loose" ? 1 : b.name === "Loose" ? -1 : (b.models[0]?.at ?? 0) - (a.models[0]?.at ?? 0)));
}

export function listProjects(projects: ModelProject[], blender: string | null): ProjectList {
  return { ok: true, blender: !!blender, projects: projects.map((p) => { const groups = groupsOf(p); return { id: p.id, name: p.name, groups, count: groups.reduce((n, g) => n + g.models.length, 0) }; }) };
}

/** The file a request names, only when it is a model inside that project's folder (no "..", no other drive). */
export function modelAt(projects: ModelProject[], id: string | null, rel: string | null): { file: string; ext: "blend" | "glb"; project: ModelProject } | null {
  const p = projects.find((x) => x.id === id);
  if (!p || !rel || rel.includes("\0") || !MODEL.test(rel)) return null;
  const file = resolve(p.root, rel);
  const back = relative(p.root, file);
  if (!back || back.startsWith("..") || resolve(p.root, back) !== file || /^[a-zA-Z]:/.test(back)) return null;
  if (back.split(sep).some((s) => s.startsWith(".") )) return null;
  try { if (!statSync(file).isFile()) return null; } catch { return null; }
  return { file, ext: file.toLowerCase().endsWith(".glb") ? "glb" : "blend", project: p };
}

/** Blender on this PC: POLIO_BLENDER, else the newest under Program Files\Blender Foundation. */
export function findBlender(env = process.env): string | null {
  if (env.POLIO_BLENDER) return existsSync(env.POLIO_BLENDER) ? env.POLIO_BLENDER : null;
  const base = join(env.ProgramFiles ?? "C:\\Program Files", "Blender Foundation");
  try {
    const dirs = readdirSync(base).filter((d) => /^Blender/i.test(d)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const d of dirs) { const exe = join(base, d, "blender.exe"); if (existsSync(exe)) return exe; }
  } catch { /* no Blender */ }
  return null;
}

export const cacheDir = () => join(process.env.LOCALAPPDATA ?? tmpdir(), "Polio", "model-cache");

const py = (s: string) => JSON.stringify(s.split(sep).join("/"));
/** The Python Blender runs: open, export the other way, quit. No window (-b), no add-ons of J's (--factory-startup). */
export function scriptFor(to: "glb" | "blend", src: string, out: string): string {
  return to === "glb"
    ? `import bpy\nbpy.ops.export_scene.gltf(filepath=${py(out)}, export_format='GLB', export_apply=True, export_yup=True)\n`
    : `import bpy\nbpy.ops.wm.read_factory_settings(use_empty=True)\nbpy.ops.import_scene.gltf(filepath=${py(src)})\nbpy.ops.wm.save_as_mainfile(filepath=${py(out)}, compress=True)\n`;
}

type Run = (exe: string, args: string[], ms: number) => Promise<{ code: number | null; err: string }>;
const runBlender: Run = (exe, args, ms) => new Promise((done) => {
  const kid = spawn(exe, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let err = "";
  kid.stderr.on("data", (c: Buffer) => { err = (err + c.toString()).slice(-2000); });
  const t = setTimeout(() => kid.kill(), ms);
  kid.on("close", (code) => { clearTimeout(t); done({ code, err }); });
  kid.on("error", (e) => { clearTimeout(t); done({ code: -1, err: String(e) }); });
});

/** One Blender at a time; the same file asked twice waits on the one run. */
let line: Promise<unknown> = Promise.resolve();
const running = new Map<string, Promise<string>>();

/**
 * The model turned the other way, as a file in the cache (made once per file and time). `to` is what comes back:
 * "glb" for the Builder to show, "blend" for J to open in Blender.
 */
export function convert(src: string, to: "glb" | "blend", opts: { blender: string | null; dir?: string; run?: Run; ms?: number }): Promise<string> {
  const st = statSync(src);
  const key = createHash("sha1").update(`${src}|${st.size}|${st.mtimeMs}|${to}`).digest("hex").slice(0, 20);
  const dir = opts.dir ?? cacheDir();
  const out = join(dir, `${key}.${to}`);
  if (existsSync(out)) return Promise.resolve(out);
  const already = running.get(out);
  if (already) return already;
  if (!opts.blender) return Promise.reject(new Error("Blender isn't on this PC, so a .blend can't be opened here"));
  mkdirSync(dir, { recursive: true });
  const part = `${out}.part.${to}`;
  const args = to === "glb"
    ? ["-b", "--factory-startup", src, "--python-expr", scriptFor("glb", src, part)]
    : ["-b", "--factory-startup", "--python-expr", scriptFor("blend", src, part)];
  const job = line.then(async () => {
    const r = await (opts.run ?? runBlender)(opts.blender!, args, opts.ms ?? 5 * 60_000);
    if (!existsSync(part)) throw new Error(`Blender didn't make the ${to === "glb" ? "model" : ".blend"}${r.err ? `: ${r.err.trim().split("\n").pop()}` : ""}`);
    renameSync(part, out);
    try { if (existsSync(`${part}1`)) unlinkSync(`${part}1`); } catch { /* Blender's .blend1 */ }
    return out;
  }).finally(() => running.delete(out));
  line = job.catch(() => undefined);
  running.set(out, job);
  return job;
}
