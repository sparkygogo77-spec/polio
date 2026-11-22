/**
 * 📦 GO: the one command a pack needs on a new machine. Run it in the unzipped folder:
 *
 *   node go-unpack.mjs
 *
 * A pack never holds the folder path or the user name of the machine that made it: where a file had one, it has a
 * marker. This puts THIS folder's path (and this machine's home folder) where the markers are, and copies the chats'
 * memory notes (claude-memory/) to where Claude reads them for this folder. Safe to run twice.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const home = homedir();
const slug = here.replace(/[^A-Za-z0-9]/g, "-");
const forms = (p) => ({ b: p, bb: p.replace(/\\/g, "\\\\"), f: p.replace(/\\/g, "/") });
const fill = { PLEO: { ...forms(here), slug }, HOME: { ...forms(home), slug: home.replace(/[^A-Za-z0-9]/g, "-"), user: basename(home) } };
const MARK = /\{\{(PLEO|HOME):(bb|b|f|slug|user)\}\}/g;

let changed = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const at = join(dir, name);
    const st = statSync(at);
    if (st.isDirectory()) { if (name !== "node_modules" && name !== ".git") walk(at); continue; }
    if (at === fileURLToPath(import.meta.url) || st.size > 4_000_000) continue;
    const raw = readFileSync(at);
    if (raw.subarray(0, 8000).includes(0)) continue;
    const text = raw.toString("utf8");
    const next = text.replace(MARK, (all, what, form) => fill[what]?.[form] ?? all);
    if (next !== text) { writeFileSync(at, next); changed++; }
  }
}
walk(here);

let notes = 0;
const from = join(here, "claude-memory");
if (existsSync(from)) {
  const to = join(home, ".claude", "projects", slug, "memory");
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    if (!statSync(src).isFile()) continue;
    const dst = join(to, name);
    if (existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue;
    copyFileSync(src, dst);
    notes++;
  }
}
console.log(`This folder's path is now in ${changed} file${changed === 1 ? "" : "s"}; ${notes} memory note${notes === 1 ? "" : "s"} copied.`);
console.log("Next: open the Claude desktop app, Code tab, choose this folder, and paste the line START-HERE.md gives.");
