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
import { type Dirent, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { checkShelf, readShelfConfig, shelfFileFor, shelfProject, type ShelfConfig, type ShelfProblem, type ShelfState } from "./gitshelf.ts";

export interface ModelProject { id: string; name: string; root: string; skip?: string[] }
/** 🏮 MODELBOARD 2: what a model holds, read off its .glb (a .blend: the .glb Blender made of it, once there is one). */
export interface ModelStats { frames: number; verts: number; faces: number; clips: number }
/** 📦 GITSHELF: the card beside a .glb (`<name>.card.json`), in short: its title and its clips' names. */
export interface ModelCard { title: string; species?: string; clips: string[] }
export interface ModelFile { name: string; path: string; ext: "blend" | "glb"; size: number; at: number; stats?: ModelStats; card?: ModelCard }
export interface ModelGroup { name: string; models: ModelFile[] }
export interface ProjectList { ok: true; projects: { id: string; name: string; groups: ModelGroup[]; count: number; problems?: ShelfProblem[] }[]; blender: boolean; shelf?: ShelfState }

/** Folders that are working or old copies, never models J looks at: anything starting "_" or "." as well. "mc-*": the mod's Java worktrees. */
const SKIP = ["node_modules", "renders", "review-site", "review-data", "site-data", "site-10", "bridge", "mods", "texture_library", "ref", "mc-*"];
const MODEL = /\.(blend|glb)$/i;
/** Blender's own and the bridge's safety copies. */
const COPY = /\.(bridge|polio)-\d+\.blend$/i;
const DEPTH = 3;
const MAX_MODELS = 20000;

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

/** 📦 GITSHELF: the models repo's settings (`agents/model-shelf.json` beside model-folders.json), its clone in Documents, PolioRepos. */
export function shelfConfigFor(lanesFile: string | null, home = homedir()): ShelfConfig {
  return readShelfConfig(lanesFile ? shelfFileFor(lanesFile) : null, join(home, "Documents", "PolioRepos"));
}

/** The projects with the GitHub shelf after them, once its clone is on this PC (and no project of the file's is "shelf"). */
export function withShelf(projects: ModelProject[], shelf: ShelfConfig): ModelProject[] {
  const p = shelfProject(shelf);
  return p && !projects.some((x) => x.id === p.id) ? [...projects, p] : projects;
}

/**
 * 🧊 HELPERHANG (J, 16 Dec 2026: the Helper "held up" for 94 s, then 136 s): the walk used to read a folder again, and
 * parse every card in it, for each model in that folder, so a folder of a few hundred models cost tens of thousands of
 * reads (10-13 s for Lanterns' 1,839 models, every time the Builder asked). Now each folder is listed once (with its
 * entry types, so only model files are stat'ed) and each card is parsed once per walk, and again only when it changes.
 */
type RawCard = { title?: unknown; species?: unknown; clips?: { name?: unknown }[]; glb?: unknown; blend?: unknown };
type DirCards = { cards: { file: string; c: RawCard | null }[] };
/** One walk's folders: listed and their cards read once, however many models ask. */
export type DirIndex = Map<string, DirCards | null>;
const rawMemo = new Map<string, RawCard | null>();
function readRaw(at: string): RawCard | null {
  try {
    const st = statSync(at);
    const key = `${at}|${st.size}|${st.mtimeMs}`;
    if (!rawMemo.has(key)) {
      if (rawMemo.size > 20_000) rawMemo.clear();
      let c: RawCard | null = null;
      try { const j = JSON.parse(readFileSync(at, "utf8")) as unknown; c = j && typeof j === "object" ? (j as RawCard) : null; } catch { c = null; }
      rawMemo.set(key, c);
    }
    return rawMemo.get(key) ?? null;
  } catch { return null; }
}
function dirCards(dir: string, idx?: DirIndex, names?: string[]): DirCards | null {
  const hit = idx?.get(dir);
  if (hit !== undefined) return hit;
  let list = names;
  if (!list) { try { list = readdirSync(dir); } catch { idx?.set(dir, null); return null; } }
  const v: DirCards = { cards: list.filter((f) => /\.card\.json$/i.test(f)).map((f) => ({ file: f, c: readRaw(join(dir, f)) })) };
  idx?.set(dir, v);
  return v;
}

/** Whether a folder's name is skipped: a whole name, or a prefix when the entry ends in "*" ("mc-*"). Any case. */
export function skipper(list: string[]): (name: string) => boolean {
  const all = list.map((s) => s.toLowerCase());
  const names = new Set(all.filter((s) => !s.endsWith("*")));
  const starts = all.filter((s) => s.endsWith("*")).map((s) => s.slice(0, -1)).filter(Boolean);
  return (name) => { const n = name.toLowerCase(); return names.has(n) || starts.some((s) => n.startsWith(s)); };
}

function walk(dir: string, rootRel: string, depth: number, skip: (name: string) => boolean, out: ModelFile[], idx: DirIndex) {
  let ents: Dirent[];
  try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  dirCards(dir, idx, ents.map((e) => e.name));
  for (const e of ents) {
    if (out.length >= MAX_MODELS) return;
    const n = e.name, full = join(dir, n);
    // A link (a junction to another folder) is looked at through stat, as before; anything else by its entry type.
    let isDir = e.isDirectory();
    if (e.isSymbolicLink()) { try { isDir = statSync(full).isDirectory(); } catch { continue; } }
    if (isDir) {
      if (depth <= 0 || n.startsWith("_") || n.startsWith(".") || skip(n)) continue;
      walk(full, rootRel, depth - 1, skip, out, idx);
    } else if (MODEL.test(n) && !COPY.test(n)) {
      let st;
      try { st = statSync(full); } catch { continue; }
      const ext = n.toLowerCase().endsWith(".glb") ? "glb" : "blend";
      const stats = statsOf(full, ext, idx);
      const card = ext === "glb" ? cardOf(full, idx) : null;
      out.push({ name: n.replace(MODEL, ""), path: relative(rootRel, full).split(sep).join("/"), ext, size: st.size, at: Math.round(st.mtimeMs), ...(stats ? { stats } : {}), ...(card ? { card } : {}) });
    }
  }
}

/**
 * 📦 GITSHELF: a .glb's card, `<name>.card.json` beside it (or a card whose "glb" names it), kept per file and time.
 */
export function cardOf(glb: string, idx?: DirIndex): ModelCard | null {
  const dir = dirname(glb), file = basename(glb), stem = file.replace(/\.glb$/i, "").toLowerCase();
  const d = dirCards(dir, idx);
  if (!d) return null;
  const pick = d.cards.find((x) => x.file.toLowerCase() === `${stem}.card.json`)
    ?? d.cards.find((x) => typeof x.c?.glb === "string" && basename(x.c.glb).toLowerCase() === file.toLowerCase());
  const c = pick?.c;
  if (!c) return null;
  const clips = Array.isArray(c.clips) ? c.clips.map((x) => String(x?.name ?? "")).filter(Boolean).slice(0, 60) : [];
  return { title: typeof c.title === "string" && c.title ? c.title.slice(0, 80) : file.replace(/\.glb$/i, ""), ...(typeof c.species === "string" ? { species: c.species.slice(0, 120) } : {}), clips };
}

/**
 * 🏮 MODELBOARD 2 (J, 28 Nov 2026: "i should be able to sort by type of action animation, file size, length, or
 * complexity that can be easily calculated"): a .glb's frames (its longest clip at Blender's 24 a second, or its baked
 * charge), vertices and faces, read from its JSON chunk only (the first few kilobytes, never the geometry), and kept
 * per file, size and time. A .blend has them once Blender has made its .glb (opened or pictured once).
 */
const statsMemo = new Map<string, ModelStats | null>();
export function glbStats(file: string): ModelStats | null {
  let fd = -1;
  try {
    fd = openSync(file, "r");
    const head = Buffer.alloc(20);
    if (readSync(fd, head, 0, 20, 0) < 20 || head.readUInt32LE(0) !== 0x46546c67 || head.readUInt32LE(16) !== 0x4e4f534a) return null;
    const n = head.readUInt32LE(12);
    if (n <= 0 || n > 64 * 1024 * 1024) return null;
    const buf = Buffer.alloc(n);
    readSync(fd, buf, 0, n, 20);
    const j = JSON.parse(buf.toString("utf8")) as {
      accessors?: { count?: number; max?: number[] }[];
      meshes?: { primitives?: { attributes?: { POSITION?: number }; indices?: number }[] }[];
      animations?: { samplers?: { input?: number }[] }[];
      asset?: { extras?: { polioCharge?: { frames?: number } } };
      scenes?: { extras?: { polioCharge?: { frames?: number } } }[];
    };
    const acc = j.accessors ?? [];
    let verts = 0, faces = 0, seconds = 0;
    for (const m of j.meshes ?? []) for (const pr of m.primitives ?? []) {
      const v = acc[pr.attributes?.POSITION ?? -1]?.count ?? 0;
      verts += v;
      faces += Math.round((pr.indices != null ? acc[pr.indices]?.count ?? v : v) / 3);
    }
    for (const a of j.animations ?? []) for (const sm of a.samplers ?? []) seconds = Math.max(seconds, acc[sm.input ?? -1]?.max?.[0] ?? 0);
    const charge = j.asset?.extras?.polioCharge?.frames ?? j.scenes?.[0]?.extras?.polioCharge?.frames ?? 0;
    return { frames: Math.max(seconds > 0 ? Math.round(seconds * 24) + 1 : 0, charge), verts, faces, clips: (j.animations ?? []).length };
  } catch {
    return null;
  } finally {
    if (fd >= 0) try { closeSync(fd); } catch { /* closed */ }
  }
}
function statsOf(file: string, ext: "blend" | "glb", idx?: DirIndex): ModelStats | null {
  let glb = file;
  try {
    if (ext === "blend") { glb = madeGlbOf(file, idx) ?? cachePath(file, "glb"); if (!existsSync(glb)) return null; }
    const st = statSync(glb);
    const key = `${glb}|${st.size}|${st.mtimeMs}`;
    if (!statsMemo.has(key)) statsMemo.set(key, glbStats(glb));
    return statsMemo.get(key) ?? null;
  } catch { return null; }
}

/** A project's models, grouped by the first folder under its root ("Loose" for the root's own files), newest first. */
export function groupsOf(p: ModelProject): ModelGroup[] {
  const skip = skipper([...SKIP, ...(p.skip ?? [])]);
  const all: ModelFile[] = [];
  walk(p.root, p.root, DEPTH, skip, all, new Map());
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
  return { ok: true, blender: !!blender, projects: projects.map((p) => { const groups = groupsOf(p); return { id: p.id, name: p.name, groups, count: groups.reduce((n, g) => n + g.models.length, 0), ...(p.id === "shelf" ? { problems: checkShelf(p.root) } : {}) }; }) };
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
    /* 🐙 KRAKENVIEW (J, 1 Dec: "I also can't view .blend scenes"): the scene's cameras come too, and the one it
       renders from is named in the scene's extras, so the view opens on the shot the lane set up (viewer.ts fromCamera). */
    ? `import bpy\ns = bpy.context.scene\nif s.camera: s['polio_camera'] = s.camera.name\nbpy.ops.export_scene.gltf(filepath=${py(out)}, export_format='GLB', export_apply=True, export_yup=True, export_cameras=True, export_extras=True)\n`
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

/**
 * 🐙 KRAKENVIEW (J, 1 Dec: "I can't see anything in the kraken one"): the .glb a modelling lane exported from this
 * .blend, when a card beside it (`*.card.json` with `blend` and `glb`) names both and that .glb is there. Opening the
 * .blend then shows the lane's own export at once, clips and all, instead of Blender exporting it again here (a big rig
 * can take longer than the 5 minutes that export is given, and the view stays empty sky).
 */
export function madeGlbOf(blend: string, idx?: DirIndex): string | null {
  const dir = dirname(blend), name = basename(blend).toLowerCase();
  for (const { c } of dirCards(dir, idx)?.cards ?? []) {
    // A card that does not read is skipped.
    if (typeof c?.blend !== "string" || typeof c.glb !== "string" || basename(c.blend).toLowerCase() !== name) continue;
    const glb = join(dir, basename(c.glb));
    if (/\.glb$/i.test(glb) && existsSync(glb)) return glb;
  }
  return null;
}

/** Where the cache keeps `src` turned into `to`: by path, size and time, so a changed file is made again. */
export function cachePath(src: string, to: string, dir = cacheDir()): string {
  const st = statSync(src);
  /* A .glb made before scenes kept their cameras (KRAKENVIEW) is made again once: "|cams" in its key. */
  return join(dir, `${createHash("sha1").update(`${src}|${st.size}|${st.mtimeMs}|${to}${to === "glb" ? "|cams" : ""}`).digest("hex").slice(0, 20)}.${to}`);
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

/** 🪶 SLIMMODELS: a model's ETag from its file's size and time (weak: same bytes, same tag). */
export function modelEtag(size: number, mtimeMs: number): string {
  return `W/"${size.toString(36)}-${Math.floor(mtimeMs).toString(36)}"`;
}

/** True when a request's If-None-Match names this tag (a list, `*`, or the strong form all count). */
export function etagMatches(header: string | string[] | undefined, etag: string): boolean {
  if (!header) return false;
  const bare = etag.replace(/^W\//, "");
  return (Array.isArray(header) ? header.join(",") : header).split(",").some((t) => { const s = t.trim(); return s === "*" || s.replace(/^W\//, "") === bare; });
}
