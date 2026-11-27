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
 *   GET /projects/preview?project=<id>&path=<rel> its picture (Part 2): 200 a PNG, 202 while Blender draws it, 404 none
 *
 * Which folders: `agents/model-folders.json` in the Pleo folder ({ "projects": [{ "id", "name", "root", "skip"? }] }),
 * else Lanterns at Documents\LanternLive when it is there. Nothing here writes into those folders.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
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
export function scriptFor(to: "glb" | "blend" | "png", src: string, out: string): string {
  if (to === "png") return previewScript(src, out);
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

/**
 * 📁 CPFILES Part 2 (J, 27 Nov: "a preview of each and a name"): a small picture of a model, rendered by Blender's
 * Workbench (no window, seconds), from the front-right and a little above, framed on everything that shows, on a clear
 * ground. A .blend is opened as it is; a .glb is brought into an empty scene first.
 */
export function previewScript(src: string, out: string, size = 320): string {
  const glb = /\.glb$/i.test(src);
  return [
    "import bpy, mathutils, math",
    ...(glb ? ["bpy.ops.wm.read_factory_settings(use_empty=True)", `bpy.ops.import_scene.gltf(filepath=${py(src)})`] : []),
    "scn = bpy.context.scene",
    "objs = [o for o in scn.objects if o.type in {'MESH','CURVE','SURFACE','META','FONT'} and o.visible_get()]",
    "pts = [o.matrix_world @ mathutils.Vector(c) for o in objs for c in o.bound_box] or [mathutils.Vector((0,0,0))]",
    "lo = mathutils.Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))",
    "hi = mathutils.Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))",
    "mid = (lo + hi) / 2; r = max((hi - lo).length / 2, 0.01)",
    "cd = bpy.data.cameras.new('polio_preview'); cd.lens = 50; cd.clip_end = r * 40 + 100",
    "cam = bpy.data.objects.new('polio_preview', cd); scn.collection.objects.link(cam)",
    "d = mathutils.Vector((0.62, -1.0, 0.55)).normalized()",
    "fov = 2 * math.atan(18 / cd.lens)",
    "cam.location = mid + d * (r / math.sin(fov / 2)) * 1.08",
    "cam.rotation_euler = (mid - cam.location).to_track_quat('-Z', 'Y').to_euler()",
    "scn.camera = cam",
    "scn.render.engine = 'BLENDER_WORKBENCH'",
    /* Workbench shows a material's viewport colour: take it from the material's own base or glow colour (emission wins when it is strong). */
    "for m in bpy.data.materials:",
    "    try:",
    "        n = {x.type: x for x in m.node_tree.nodes} if m.use_nodes and m.node_tree else {}",
    "        p = n.get('BSDF_PRINCIPLED'); e = n.get('EMISSION')",
    "        c = None",
    "        if p:",
    "            c = list(p.inputs['Base Color'].default_value)",
    "            es = p.inputs.get('Emission Strength'); ec = p.inputs.get('Emission Color')",
    "            if es and ec and es.default_value > 0.5 and max(ec.default_value[:3]) > 0.05: c = list(ec.default_value)",
    "        if e: c = list(e.inputs['Color'].default_value)",
    "        if c: m.diffuse_color = (c[0], c[1], c[2], 1.0)",
    "    except Exception: pass",
    "sh = scn.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_cavity = True",
    "scn.render.film_transparent = True",
    `scn.render.resolution_x = ${size}; scn.render.resolution_y = ${size}; scn.render.resolution_percentage = 100`,
    "scn.render.image_settings.file_format = 'PNG'; scn.render.image_settings.color_mode = 'RGBA'",
    `scn.render.filepath = ${py(out)}`,
    "bpy.ops.render.render(write_still=True)",
    "",
  ].join("\n");
}

/** Where the cache keeps `src` turned into `to`: by path, size and time, so a changed file is made again. */
export function cachePath(src: string, to: string, dir = cacheDir()): string {
  const st = statSync(src);
  return join(dir, `${createHash("sha1").update(`${src}|${st.size}|${st.mtimeMs}|${to}`).digest("hex").slice(0, 20)}.${to}`);
}

/**
 * A model's preview, without waiting: ready (its file), making (asked now or already on its way; ask again soon), or
 * none (Blender could not draw it, or there is no Blender: said once, kept, so it is not tried again for that file).
 */
export function previewOf(src: string, opts: { blender: string | null; dir?: string; run?: Run }): { state: "ready"; file: string } | { state: "making" } | { state: "none"; why: string } {
  const dir = opts.dir ?? cacheDir();
  const out = cachePath(src, "png", dir);
  if (existsSync(out)) return { state: "ready", file: out };
  if (existsSync(`${out}.fail`)) return { state: "none", why: readFileSync(`${out}.fail`, "utf8") || "Blender could not draw it" };
  if (!opts.blender) return { state: "none", why: "Blender isn't on this PC" };
  if (!running.has(out)) convert(src, "png", opts).catch((e) => { try { mkdirSync(dir, { recursive: true }); writeFileSync(`${out}.fail`, String((e as Error).message).slice(0, 300)); } catch { /* asked again next time */ } });
  return { state: "making" };
}

/** One Blender at a time; the same file asked twice waits on the one run. */
let line: Promise<unknown> = Promise.resolve();
let previews: Promise<unknown> = Promise.resolve();
const running = new Map<string, Promise<string>>();

/**
 * The model turned the other way, as a file in the cache (made once per file and time). `to` is what comes back:
 * "glb" for the Builder to show, "blend" for J to open in Blender.
 */
export function convert(src: string, to: "glb" | "blend" | "png", opts: { blender: string | null; dir?: string; run?: Run; ms?: number }): Promise<string> {
  const dir = opts.dir ?? cacheDir();
  const out = cachePath(src, to, dir);
  if (existsSync(out)) return Promise.resolve(out);
  const already = running.get(out);
  if (already) return already;
  if (!opts.blender) return Promise.reject(new Error("Blender isn't on this PC, so a .blend can't be opened here"));
  mkdirSync(dir, { recursive: true });
  const part = `${out}.part.${to}`;
  const opensFile = to === "glb" || (to === "png" && /\.blend$/i.test(src));
  const args = opensFile
    ? ["-b", "--factory-startup", src, "--python-expr", scriptFor(to, src, part)]
    : ["-b", "--factory-startup", "--python-expr", scriptFor(to, src, part)];
  /* A preview waits its turn behind other previews, never in front of a model J is opening. */
  const queue = to === "png" ? previews : line;
  const job = queue.then(async () => {
    const r = await (opts.run ?? runBlender)(opts.blender!, args, opts.ms ?? (to === "png" ? 120_000 : 5 * 60_000));
    if (!existsSync(part)) throw new Error(`Blender didn't make the ${to === "glb" ? "model" : to === "png" ? "preview" : ".blend"}${r.err ? `: ${r.err.trim().split("\n").pop()}` : ""}`);
    renameSync(part, out);
    try { if (existsSync(`${part}1`)) unlinkSync(`${part}1`); } catch { /* Blender's .blend1 */ }
    return out;
  }).finally(() => running.delete(out));
  if (to === "png") previews = job.catch(() => undefined); else line = job.catch(() => undefined);
  running.set(out, job);
  return job;
}
