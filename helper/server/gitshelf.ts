/**
 * 📦 GITSHELF: MODELS UPLOADED TO A GITHUB REPO SHOW UP IN THE BUILDER BY THEMSELVES (J, 9 Dec 2026: "make sure it does
 * all the animations and makes it in the format the builder needs exactly how i do and can we make it uploadable to a
 * git that the biulder reads?").
 *
 * One models repo (the shelf) holds creature folders, the same as J's own in LanternLive\creatures:
 *   <name>/<name>.glb  every clip, 24 fps, sizes in blocks
 *   <name>/<name>.card.json, <name>/<name>.poses.json, optional <name>.bbmodel and images/
 * J or Gemini puts a folder there, even by dragging it onto GitHub's "Add file → Upload files" page.
 *
 * The Helper keeps its own clone (Documents\PolioRepos\<repo>) and brings it up to date only when asked: once when the
 * Helper starts (the first list after it starts) and on Refresh in the Models list, never on a timer. The clone is the
 * Helper's alone, so it always matches GitHub: fetch, then move to what GitHub has (nothing of J's is ever in it).
 * It is listed as a model project like Lanterns ("GitHub shelf"), so its creatures open, play and drop into the sandbox
 * the same way. `checkShelf` tells J, in words, what an uploaded folder is missing.
 *
 * Which repo: `agents/model-shelf.json` in the Pleo folder ({ "url": "https://github.com/<owner>/<repo>" or a folder,
 * "dir"?: where the clone lives }), else DEFAULT_SHELF.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, openSync, readSync, closeSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { cloneHome, runGit, type Git } from "./repos.ts";

export const DEFAULT_SHELF = "https://github.com/sparkygogo77-spec/polio-models";
export interface ShelfConfig { url: string; dir: string }
export interface ShelfState { url: string; there: boolean; at: number | null; head: string | null; error: string | null; pulling: boolean }
export interface ShelfProblem { folder: string; says: string[] }

export const shelfFileFor = (lanesFile: string) => join(lanesFile, "..", "..", "agents", "model-shelf.json");

/** The repo and where its clone lives: the file's, else the default under Documents\PolioRepos. */
export function readShelfConfig(file: string | null, home = cloneHome()): ShelfConfig {
  let url = DEFAULT_SHELF, dir: string | null = null;
  if (file && existsSync(file)) {
    try {
      const j = JSON.parse(readFileSync(file, "utf8")) as { url?: unknown; dir?: unknown };
      if (typeof j.url === "string" && j.url.trim()) url = j.url.trim();
      if (typeof j.dir === "string" && j.dir.trim()) dir = resolve(j.dir.trim());
    } catch { /* a broken file: the default */ }
  }
  const name = basename(url.replace(/[\\/]+$/, "")).replace(/\.git$/i, "") || "polio-models";
  return { url, dir: dir ?? join(home, name) };
}

/** The shelf as a model project, once its clone is on this PC. */
export function shelfProject(c: ShelfConfig): { id: string; name: string; root: string } | null {
  return existsSync(join(c.dir, ".git")) ? { id: "shelf", name: "GitHub shelf", root: c.dir } : null;
}

const states = new Map<string, ShelfState>();
const inFlight = new Map<string, Promise<ShelfState>>();
export function shelfState(c: ShelfConfig): ShelfState {
  return states.get(c.dir) ?? { url: c.url, there: existsSync(join(c.dir, ".git")), at: null, head: null, error: null, pulling: inFlight.has(c.dir) };
}

const lastLine = (s: string) => s.trim().split("\n").filter(Boolean).pop() ?? "";

/** Clone it the first time, else bring it to what the repo has. One at a time per clone; a second ask waits on the first. */
export function pullShelf(c: ShelfConfig, git: Git = runGit): Promise<ShelfState> {
  const already = inFlight.get(c.dir);
  if (already) return already;
  const job = (async (): Promise<ShelfState> => {
    let error: string | null = null;
    if (!existsSync(join(c.dir, ".git"))) {
      if (existsSync(c.dir) && readdirSync(c.dir).length) error = `${c.dir} is there and is not the shelf's clone: move it away`;
      else {
        mkdirSync(dirname(c.dir), { recursive: true });
        const r = await git(["clone", "--depth", "1", c.url, c.dir], dirname(c.dir), 10 * 60_000);
        if (r.code !== 0) error = `couldn't get the models repo: ${lastLine(r.err) || "no reason given"}`;
      }
    } else {
      const f = await git(["fetch", "--depth", "1", "origin"], c.dir, 5 * 60_000);
      if (f.code !== 0) error = `couldn't reach the models repo: ${lastLine(f.err) || "no reason given"}`;
      else {
        /* The clone is the Helper's alone: it becomes what the repo has, whatever happened to it. */
        const r = await git(["reset", "--hard", "FETCH_HEAD"], c.dir, 60_000);
        if (r.code !== 0) error = `couldn't update the clone: ${lastLine(r.err)}`;
      }
    }
    const h = existsSync(join(c.dir, ".git")) ? await git(["log", "-1", "--format=%h %s"], c.dir, 15_000) : null;
    const s: ShelfState = { url: c.url, there: existsSync(join(c.dir, ".git")), at: Date.now(), head: h && h.code === 0 ? h.out.trim() : null, error, pulling: false };
    states.set(c.dir, s);
    return s;
  })().finally(() => inFlight.delete(c.dir));
  inFlight.set(c.dir, job);
  return job;
}

/** Once per Helper run: the first list after it starts brings the shelf up to date in the background. */
const started = new Set<string>();
export function shelfOnStart(c: ShelfConfig, git: Git = runGit): void {
  if (started.has(c.dir)) return;
  started.add(c.dir);
  void pullShelf(c, git).catch(() => undefined);
}

/* ---- what an uploaded folder is missing ---- */

interface GlbJson {
  animations?: { name?: string }[];
  accessors?: { min?: number[]; max?: number[] }[];
  meshes?: { primitives?: { attributes?: { POSITION?: number } }[] }[];
  nodes?: { children?: number[]; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[] }[];
  scenes?: { nodes?: number[] }[];
  scene?: number;
}

/** A .glb's JSON chunk (the first few kilobytes, never the geometry), or why it can't be read. */
export function glbJson(file: string): GlbJson | string {
  let fd = -1;
  try {
    fd = openSync(file, "r");
    const head = Buffer.alloc(20);
    const got = readSync(fd, head, 0, 20, 0);
    if (got >= 7 && head.subarray(0, 7).toString() === "version") return "is a Git LFS pointer, not the model: upload the .glb itself (GitHub takes files up to 25 MB)";
    if (got < 20 || head.readUInt32LE(0) !== 0x46546c67 || head.readUInt32LE(16) !== 0x4e4f534a) return "doesn't read as a .glb";
    const n = head.readUInt32LE(12);
    if (n <= 0 || n > 64 * 1024 * 1024) return "doesn't read as a .glb";
    const buf = Buffer.alloc(n);
    readSync(fd, buf, 0, n, 20);
    return JSON.parse(buf.toString("utf8")) as GlbJson;
  } catch { return "doesn't read as a .glb"; } finally { if (fd >= 0) try { closeSync(fd); } catch { /* closed */ } }
}

type M = number[];
const mul = (a: M, b: M): M => { const o = new Array(16).fill(0) as M; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!; return o; };
function trs(n: NonNullable<GlbJson["nodes"]>[number]): M {
  if (n.matrix?.length === 16) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y! * y! + z! * z!)) * sx!, (2 * (x! * y! + z! * w!)) * sx!, (2 * (x! * z! - y! * w!)) * sx!, 0,
    (2 * (x! * y! - z! * w!)) * sy!, (1 - 2 * (x! * x! + z! * z!)) * sy!, (2 * (y! * z! + x! * w!)) * sy!, 0,
    (2 * (x! * z! + y! * w!)) * sz!, (2 * (y! * z! - x! * w!)) * sz!, (1 - 2 * (x! * x! + y! * y!)) * sz!, 0,
    tx!, ty!, tz!, 1,
  ];
}

/** The model's longest side at rest, in its own units (blocks when it is made right), from the mesh bounds and the node tree. */
export function restSize(j: GlbJson): number {
  const nodes = j.nodes ?? [], acc = j.accessors ?? [];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const seen = new Set<number>();
  const visit = (i: number, parent: M) => {
    const n = nodes[i];
    if (!n || seen.has(i)) return;
    seen.add(i);
    const m = mul(parent, trs(n));
    for (const p of j.meshes?.[n.mesh ?? -1]?.primitives ?? []) {
      const a = acc[p.attributes?.POSITION ?? -1];
      if (!a?.min || !a.max) continue;
      for (let k = 0; k < 8; k++) {
        const v = [k & 1 ? a.max[0]! : a.min[0]!, k & 2 ? a.max[1]! : a.min[1]!, k & 4 ? a.max[2]! : a.min[2]!];
        for (let r = 0; r < 3; r++) { const w = m[r]! * v[0]! + m[4 + r]! * v[1]! + m[8 + r]! * v[2]! + m[12 + r]!; lo[r] = Math.min(lo[r]!, w); hi[r] = Math.max(hi[r]!, w); }
      }
    }
    for (const c of n.children ?? []) visit(c, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const roots = j.scenes?.[j.scene ?? 0]?.nodes ?? nodes.map((_, i) => i);
  for (const r of roots) visit(r, I);
  return lo[0] === Infinity ? 0 : Math.max(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!);
}

/** The states every creature needs (GEMINI.md), each with the words a clip of it may be named with. */
export const NEEDED: { state: string; words: RegExp }[] = [
  { state: "idle", words: /idle|rest|stand|breath/i },
  { state: "walk", words: /walk|crawl|stroll|trot/i },
  { state: "attack", words: /attack|bite|strike|claw|swipe|slam|charge|ambush|sting|peck|kick|gore|lunge/i },
  { state: "hurt", words: /hurt|hit|flinch|damage/i },
  { state: "death", words: /death|die|dead/i },
];

/** What one creature folder is missing, in J's words; empty when it is all there. */
export function checkCreature(folder: string): string[] {
  const says: string[] = [];
  let files: string[];
  try { files = readdirSync(folder); } catch { return ["can't be read"]; }
  const glbs = files.filter((f) => /\.glb$/i.test(f));
  const name = basename(folder);
  const glb = glbs.find((f) => f.toLowerCase() === `${name.toLowerCase()}.glb`) ?? glbs[0];
  if (!glb) return [`no model: put ${name}.glb in it`];
  const stem = glb.replace(/\.glb$/i, "");
  const j = glbJson(join(folder, glb));
  let clips: string[] = [];
  if (typeof j === "string") says.push(`${glb} ${j}`);
  else {
    clips = (j.animations ?? []).map((a, i) => a.name || `clip ${i + 1}`);
    if (!clips.length) says.push(`no animations: ${glb} has no clips in it`);
    else for (const n of NEEDED) if (!clips.some((c) => n.words.test(c))) says.push(`no ${n.state} animation`);
    const size = restSize(j);
    if (size > 150) says.push(`wrong units: it is ${Math.round(size)} long, so it looks made in centimetres; sizes go in blocks (1 block = 1 m)`);
    else if (size > 0 && size < 0.05) says.push(`wrong units: it is only ${size.toFixed(3)} long; sizes go in blocks (1 block = 1 m)`);
  }
  const cardName = files.find((f) => f.toLowerCase() === `${stem.toLowerCase()}.card.json`) ?? files.find((f) => /\.card\.json$/i.test(f));
  if (!cardName) says.push(`no card: put ${stem}.card.json in it`);
  else {
    try {
      const c = JSON.parse(readFileSync(join(folder, cardName), "utf8")) as { fps?: unknown; units?: unknown; title?: unknown; clips?: { name?: unknown }[] };
      if (!c.title) says.push(`${cardName} has no title`);
      if (c.fps !== undefined && c.fps !== 24) says.push(`${cardName} says ${String(c.fps)} fps: clips run at 24`);
      if (typeof c.units === "string" && !/block/i.test(c.units)) says.push(`wrong units: ${cardName} says "${c.units}"; sizes go in blocks`);
      const named = Array.isArray(c.clips) ? c.clips.map((x) => String(x?.name ?? "")).filter(Boolean) : [];
      if (!named.length) says.push(`${cardName} lists no clips`);
      else if (clips.length) {
        const gone = named.filter((n) => !clips.includes(n));
        if (gone.length) says.push(`${cardName} names clips the model hasn't got: ${gone.slice(0, 4).join(", ")}${gone.length > 4 ? "…" : ""}`);
      }
    } catch { says.push(`${cardName} doesn't read as JSON`); }
  }
  if (!files.some((f) => /\.poses\.json$/i.test(f))) says.push(`no poses: put ${stem}.poses.json in it`);
  return says;
}

/** Every creature folder on the shelf (its top folders, and one level down for a "creatures" folder) and what each lacks. */
export function checkShelf(root: string): ShelfProblem[] {
  const out: ShelfProblem[] = [];
  const look = (dir: string, prefix: string, depth: number) => {
    let names: string[];
    try { names = readdirSync(dir); } catch { return; }
    for (const n of names) {
      if (n.startsWith(".") || n.startsWith("_")) continue;
      const full = join(dir, n);
      try { if (!statSync(full).isDirectory()) continue; } catch { continue; }
      const inside = readdirSync(full);
      const holdsFolders = inside.some((x) => { try { return !x.startsWith(".") && statSync(join(full, x)).isDirectory() && x.toLowerCase() !== "images"; } catch { return false; } });
      if (depth > 0 && holdsFolders && !inside.some((x) => /\.(glb|card\.json)$/i.test(x))) { look(full, `${prefix}${n}/`, depth - 1); continue; }
      const says = checkCreature(full);
      if (says.length) out.push({ folder: `${prefix}${n}`, says });
    }
  };
  look(root, "", 1);
  return out;
}
