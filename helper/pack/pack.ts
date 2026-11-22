/**
 * 📦 GO: one press packs a project into a folder a fresh chat can start from (J, 22 Nov).
 *
 * What goes in is a list (`builder.pack.json` for the project that is the Builder itself), never code: folders to
 * take, names to leave out, and the words START-HERE.md opens with. This file reads the list, gathers the files,
 * and writes the folder and a zip of it under `handovers/open/packs/`.
 *
 * Three promises the pack keeps:
 *   · No path of this machine. Wherever a text file held the project folder's path or the home folder's (so, the
 *     user's name), the pack holds a marker (`{{PLEO:b}}`, `{{HOME:f}}`…), and `go-unpack.mjs`, in the pack, puts
 *     the new machine's paths back with one command. The pack unzips anywhere.
 *   · Nothing that looks like a key: `.env` and key files by name, and any text that holds a token or a private key.
 *   · Nothing heavy or of the moment: checkouts, node_modules, pictures, captures, logs, locks, session files.
 *
 * Links (a junction to another folder) are never followed.
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { zipOf } from "./zip.ts";

export type PackList = {
  project: string; title: string; kind: string;
  include: { from: string; to?: string; deep?: boolean }[];
  leaveOut: { folders: string[]; files: string[]; biggerThan: number; says: string[] };
  /** Where a handover may be; the newest one found is the one START-HERE names. */
  handover: string[];
  briefs: string;
  start: { what: string; readFirst: string[]; prompt: string; also: string[] };
};

export type PackFile = { rel: string; data: Buffer };
export type Gathered = {
  files: PackFile[]; bytes: number;
  /** How many were left out, by why. */
  skipped: { named: number; big: number; keys: number; links: number };
  handover: string | null; briefs: string[]; top: string[];
};
export type Places = { root: string; home?: string; memory?: string };

const HERE = dirname(fileURLToPath(import.meta.url));
export const BUILDER_LIST = join(HERE, "builder.pack.json");
const UNPACK = join(HERE, "go-unpack.mjs");
/** How many packs of one project are kept; older ones go when a new one is made. */
export const KEEP = 3;

export const readList = (file = BUILDER_LIST): PackList => JSON.parse(readFileSync(file, "utf8")) as PackList;

const glob = (g: string) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`, "i");
const anyOf = (globs: string[]) => { const rs = globs.map(glob); return (name: string) => rs.some((r) => r.test(name)); };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Claude's name for a folder's memory: every character that is not a letter or a digit becomes a dash. */
export const slugOf = (folder: string) => folder.replace(/[^A-Za-z0-9]/g, "-");
/** Where the chats' memory notes for a project folder live on this machine. */
export const memoryOf = (root: string, home = homedir()) => join(home, ".claude", "projects", slugOf(root), "memory");

/** A token, a key, a private key block: text that holds one stays out of the pack. */
const KEY_LIKE = /sk-ant-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{20,}/;

/**
 * The machine's paths out, markers in. The longest path first (the project folder sits inside the home folder), and
 * each in the three ways a file may spell it: `C:\a\b`, `C:\\a\\b` (inside JSON) and `C:/a/b`.
 */
export function scrubber({ root, home = homedir() }: Places): (text: string) => string {
  const swaps: [RegExp, string][] = [];
  const add = (path: string, word: string) => {
    const seen = new Set<string>();
    const fwd = path.replace(/\\/g, "/");
    // The fourth spelling is Git Bash's (`/c/Users/…`): it comes back as the forward-slash one, which Git Bash also takes.
    const bash = fwd.replace(/^([A-Za-z]):/, (_, d: string) => `/${d.toLowerCase()}`);
    for (const [form, spelt] of [["bb", path.replace(/\\/g, "\\\\")], ["b", path], ["f", fwd], ["f", bash]] as const) {
      if (seen.has(spelt)) continue;
      seen.add(spelt);
      swaps.push([new RegExp(esc(spelt), "gi"), `{{${word}:${form}}}`]);
    }
  };
  add(root, "PLEO");
  swaps.push([new RegExp(esc(slugOf(root)), "gi"), "{{PLEO:slug}}"]);
  if (home && home.length > 3) {
    add(home, "HOME");
    swaps.push([new RegExp(esc(slugOf(home)), "gi"), "{{HOME:slug}}"]);
  }
  const named = (text: string) => swaps.reduce((t, [re, to]) => t.replace(re, () => to), text);
  // What is left is a path cut short, or another of this user's folders: the name alone goes.
  const user = home ? basename(home) : "";
  if (user.length < 2) return named;
  const cut = new RegExp(`((?:Users|home)(?:\\\\\\\\|[\\\\/]))${esc(user)}(?![A-Za-z0-9])`, "gi");
  return (text) => named(text).replace(cut, (_, before: string) => `${before}{{HOME:user}}`);
}

const isText = (b: Buffer) => !b.subarray(0, 8000).includes(0);

/** The newest file among the places a list names (`folder/name-*.md`: a star only in the file's name). */
function newestOf(root: string, patterns: string[]): { rel: string; at: number }[] {
  const found: { rel: string; at: number }[] = [];
  for (const p of patterns) {
    const dir = dirname(p), name = glob(basename(p));
    let names: string[] = [];
    try { names = readdirSync(join(root, dir)); } catch { /* no such folder here */ }
    for (const n of names) {
      if (!name.test(n)) continue;
      try { const st = statSync(join(root, dir, n)); if (st.isFile()) found.push({ rel: `${dir}/${n}`, at: st.mtimeMs }); } catch { /* gone */ }
    }
  }
  return found.sort((a, b) => b.at - a.at);
}

/** Everything the list takes, read and with this machine's paths already out. Writes nothing. */
export function gather(list: PackList, places: Places): Gathered {
  const { root } = places;
  const memory = places.memory ?? memoryOf(root, places.home);
  const noFolder = anyOf(list.leaveOut.folders), noFile = anyOf(list.leaveOut.files);
  const scrub = scrubber(places);
  const files: PackFile[] = [];
  const skipped = { named: 0, big: 0, keys: 0, links: 0 };
  const take = (abs: string, rel: string) => {
    const st = lstatSync(abs);
    if (st.isSymbolicLink() || !st.isFile()) { if (st.isSymbolicLink()) skipped.links++; return; }
    if (noFile(basename(abs))) { skipped.named++; return; }
    if (st.size > list.leaveOut.biggerThan) { skipped.big++; return; }
    let data = readFileSync(abs);
    if (isText(data)) {
      const text = data.toString("utf8");
      if (KEY_LIKE.test(text)) { skipped.keys++; return; }
      const clean = scrub(text);
      if (clean !== text) data = Buffer.from(clean, "utf8");
    }
    files.push({ rel, data });
  };
  const walk = (abs: string, rel: string, deep: boolean) => {
    let names: string[] = [];
    try { names = readdirSync(abs).sort(); } catch { return; }
    for (const n of names) {
      const at = join(abs, n);
      let st;
      try { st = lstatSync(at); } catch { continue; }
      if (st.isSymbolicLink()) { skipped.links++; continue; }
      if (st.isDirectory()) { if (noFolder(n)) skipped.named++; else if (deep) walk(at, `${rel}/${n}`, true); continue; }
      take(at, `${rel}/${n}`);
    }
  };
  for (const inc of list.include) {
    const abs = inc.from === "@memory" ? memory : join(root, inc.from);
    const rel = inc.to ?? inc.from;
    let st;
    try { st = lstatSync(abs); } catch { continue; }
    if (st.isSymbolicLink()) { skipped.links++; continue; }
    if (st.isDirectory()) walk(abs, rel, inc.deep !== false); else take(abs, rel);
  }
  const packed = new Set(files.map((f) => f.rel));
  const handover = newestOf(root, list.handover).find((h) => packed.has(h.rel))?.rel ?? null;
  const briefs = newestOf(root, [list.briefs]).map((b) => b.rel).filter((b) => packed.has(b));
  const top = [...new Set(files.map((f) => f.rel.split("/")[0] ?? f.rel))];
  return { files, bytes: files.reduce((n, f) => n + f.data.length, 0), skipped, handover, briefs, top };
}

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The pack's name: the project and the day. A second press on one day replaces the first. */
export const packName = (list: PackList, when = new Date()) => `${list.project}-${day(when)}`;
export const packsDir = (root: string) => join(root, "handovers", "open", "packs");

/** The page on top of the pack: what this is, the one step, what to read, what is open. */
export function startHere(list: PackList, g: Gathered, when = new Date()): string {
  const s = list.start;
  const lines = [
    `# START HERE: ${list.title} (${when.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })})`,
    "",
    s.what,
    "",
    "## One step for J",
    "1. Unzip anywhere. No path is expected.",
    "2. In this folder run the first command:",
    "",
    "       node go-unpack.mjs",
    "",
    "   It writes this folder's path into the settings (the hooks in `.claude/settings.json` need it) and copies the chats' memory notes to where Claude reads them. There is no settings line to fix by hand.",
    "3. Open the Claude desktop app, Code tab, choose this folder, and paste this one line:",
    "",
    `       ${s.prompt}`,
    "",
    "## For the chat that reads this",
    g.handover ? `- The newest handover is \`${g.handover}\`: read it first, it holds J's newest asks and what is already done.` : "- No handover was found when this was packed: read the rules below and ask J what is open.",
    `- Then: ${s.readFirst.map((r) => `\`${r}\``).join(", ")}.`,
    g.briefs.length ? `- Open now (briefs, newest first): ${g.briefs.slice(0, 12).map((b) => `\`${b}\``).join(", ")}${g.briefs.length > 12 ? `, and ${g.briefs.length - 12} more in \`${dirname(g.briefs[0] ?? "")}/\`` : ""}.` : "- No briefs were open when this was packed.",
    ...s.also.map((a) => `- ${a}`),
    "- If a file still shows a marker like `{{PLEO:b}}` or `{{HOME:f}}`, `node go-unpack.mjs` has not been run here yet.",
    "",
    "## What is in this folder",
    `${g.files.length + 2} files: ${g.top.map((t) => `\`${t}\``).join(", ")}, this page and \`go-unpack.mjs\`.`,
    "",
    "Left out, on purpose:",
    ...list.leaveOut.says.map((x) => `- ${x}`),
    "",
  ];
  return lines.join("\n");
}

export type Plan = { ok: true; project: string; title: string; kind: string; name: string; files: number; bytes: number; top: string[]; leftOut: string[]; handover: string | null };
/** What a press would pack, and how big: read-only. */
export function planPack(list: PackList, places: Places, when = new Date()): Plan {
  const g = gather(list, places);
  return { ok: true, project: list.project, title: list.title, kind: list.kind, name: packName(list, when), files: g.files.length + 2, bytes: g.bytes, top: g.top, leftOut: list.leaveOut.says, handover: g.handover };
}

export type Packed = Plan & { folder: string; zip: string; zipBytes: number; file: { path: string; label: string; kind: string; size: number } };
/** The press: the folder and its zip, under handovers/open/packs/. Older packs of this project beyond KEEP go. */
export function runPack(list: PackList, places: Places, when = new Date()): Packed {
  const g = gather(list, places);
  const name = packName(list, when);
  const dir = packsDir(places.root);
  const folder = join(dir, name);
  const all: PackFile[] = [
    { rel: "START-HERE.md", data: Buffer.from(startHere(list, g, when), "utf8") },
    { rel: "go-unpack.mjs", data: readFileSync(UNPACK) },
    ...g.files,
  ];
  rmSync(folder, { recursive: true, force: true });
  for (const f of all) {
    const at = join(folder, ...f.rel.split("/"));
    mkdirSync(dirname(at), { recursive: true });
    writeFileSync(at, f.data);
  }
  const zip = zipOf(all.map((f) => ({ name: `${name}/${f.rel}`, data: f.data })), when);
  writeFileSync(join(dir, `${name}.zip`), zip);
  // Older packs of this project: the newest KEEP stay.
  const mine = new RegExp(`^${esc(list.project)}-\\d{4}-\\d{2}-\\d{2}$`);
  const old = readdirSync(dir).filter((n) => mine.test(n)).sort().reverse().slice(KEEP);
  for (const n of old) { rmSync(join(dir, n), { recursive: true, force: true }); rmSync(join(dir, `${n}.zip`), { force: true }); }
  const rel = `handovers/open/packs/${name}`;
  return {
    ok: true, project: list.project, title: list.title, kind: list.kind, name, files: all.length, bytes: g.bytes, top: g.top, leftOut: list.leaveOut.says, handover: g.handover,
    folder: rel, zip: `${rel}.zip`, zipBytes: zip.length,
    file: { path: `${rel}.zip`, label: `${list.title}: packed folder`, kind: list.kind, size: zip.length },
  };
}

/** A pack's zip on disk, by its bare name (`polio-builder-2026-11-22.zip`), or null. */
export function packZipAt(root: string, name: string): string | null {
  if (!/^[a-z0-9][a-z0-9-]*\.zip$/.test(name)) return null;
  const at = join(packsDir(root), name);
  try { return existsSync(at) && statSync(at).isFile() ? at : null; } catch { return null; }
}
/** A pack's folder on disk, by its bare name, or null. */
export function packFolderAt(root: string, name: string): string | null {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return null;
  const at = join(packsDir(root), name);
  try { return existsSync(at) && statSync(at).isDirectory() ? at : null; } catch { return null; }
}
