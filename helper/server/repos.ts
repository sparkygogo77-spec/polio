/**
 * 🗂 MODLIB: A PROJECT TIED TO ITS REPO (J, 28 Nov 2026: "I want to be able to connect a project from the builder to
 * its repo for the agents to interact with … we may need the helper to access github or have access to a repo?").
 *
 * The Helper does it with Git on J's PC and J's own sign-in (Git Credential Manager): no key ever reaches the
 * Builder or this file. A link is a project (a model project such as Lanterns, or a Builder build) and a folder on
 * the PC that holds its source, a git checkout or a plain folder:
 *
 *   GET  /repos                         every link with where it stands (branch, last change, files changed)
 *   POST /repos/connect {project, name, source}
 *                                       source = a folder on this PC, or https://github.com/<owner>/<repo>: a repo
 *                                       is cloned once into Documents\PolioRepos\<repo> (an existing clone is reused)
 *   POST /repos/pull {project}          the repo's latest (fetch, then fast-forward only: never a merge, never a reset)
 *   POST /repos/forget {project}        the link goes (the folder stays)
 *   GET  /repos/download?project=       the newest built mod in the repo (build/libs, dist, out: .jar .zip .mrpack)
 *
 * Links live in `agents/project-repos.json` in the Pleo folder, which chats read to find a project's source.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, isAbsolute, join, resolve } from "node:path";

export interface RepoLink { project: string; name: string; dir: string; url?: string; at: number }
export interface RepoState extends RepoLink { git: boolean; there: boolean; branch?: string; last?: { sha: string; at: number; words: string }; changed?: number; behind?: number; built?: { file: string; size: number; at: number } | null }
type R<T> = ({ ok: true } & T) | { ok: false; status: number; error: string };

export const reposFileFor = (lanesFile: string) => join(lanesFile, "..", "..", "agents", "project-repos.json");
export const cloneHome = () => join(homedir(), "Documents", "PolioRepos");

/** A GitHub address J can paste (with or without .git, a trailing slash, or /tree/<branch>), else null. */
export function githubOf(s: string): { owner: string; repo: string; url: string } | null {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/(?:tree\/[^?#]*)?)?\/?$/.exec(s.trim());
  if (!m || m[2] === "." || m[2] === "..") return null;
  return { owner: m[1]!, repo: m[2]!, url: `https://github.com/${m[1]}/${m[2]}.git` };
}

export function readLinks(file: string): RepoLink[] {
  try {
    const j = JSON.parse(readFileSync(file, "utf8")) as { links?: RepoLink[] };
    return Array.isArray(j.links) ? j.links.filter((l) => l && typeof l.project === "string" && typeof l.dir === "string") : [];
  } catch { return []; }
}
function writeLinks(file: string, links: RepoLink[]) {
  mkdirSync(join(file, ".."), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify({ about: "Polio projects and the folder holding each one's source (MODLIB). Chats: work in `dir`.", links }, null, 2) + "\n");
  renameSync(tmp, file);
}

export type Git = (args: string[], cwd: string, ms?: number) => Promise<{ code: number; out: string; err: string }>;
/** Git, hidden, never asking on a terminal (a sign-in goes through Git Credential Manager's own window). */
export const runGit: Git = (args, cwd, ms = 120_000) => new Promise((done) => {
  const kid = spawn("git", args, { cwd, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
  let out = "", err = "";
  const t = setTimeout(() => { kid.kill(); err += "\ntook too long"; }, ms);
  kid.stdout.on("data", (d) => { out += d; });
  kid.stderr.on("data", (d) => { err += d; });
  kid.on("close", (code) => { clearTimeout(t); done({ code: code ?? -1, out, err }); });
  kid.on("error", (e) => { clearTimeout(t); done({ code: -1, out, err: String(e) }); });
});

const BUILT_DIRS = ["build/libs", "dist", "out", "build"];
const BUILT = /\.(jar|zip|mrpack|mcpack)$/i;
/** The newest built mod in a repo: what a press on Download gives. Sources and dev jars are passed over. */
export function builtOf(dir: string): { file: string; size: number; at: number } | null {
  let best: { file: string; size: number; at: number } | null = null;
  for (const d of BUILT_DIRS) {
    const at = join(dir, d);
    let names: string[] = [];
    try { names = readdirSync(at); } catch { continue; }
    for (const n of names) {
      if (!BUILT.test(n) || /-(sources|dev|javadoc)\.jar$/i.test(n)) continue;
      try { const s = statSync(join(at, n)); if (s.isFile() && (!best || s.mtimeMs > best.at)) best = { file: join(at, n), size: s.size, at: Math.round(s.mtimeMs) }; } catch { /* gone */ }
    }
  }
  return best;
}

const line = (s: string) => s.trim().split("\n").filter(Boolean).pop() ?? "";

export async function stateOf(l: RepoLink, git: Git = runGit): Promise<RepoState> {
  const there = existsSync(l.dir);
  const isGit = there && existsSync(join(l.dir, ".git"));
  const s: RepoState = { ...l, there, git: isGit, built: there ? builtOf(l.dir) : null };
  if (!isGit) return s;
  const [b, last, st, behind] = await Promise.all([
    git(["rev-parse", "--abbrev-ref", "HEAD"], l.dir, 15_000),
    git(["log", "-1", "--format=%h%x09%ct%x09%s"], l.dir, 15_000),
    git(["status", "--porcelain"], l.dir, 15_000),
    git(["rev-list", "--count", "HEAD..@{u}"], l.dir, 15_000),
  ]);
  if (b.code === 0) s.branch = b.out.trim();
  if (last.code === 0 && last.out.trim()) { const [sha, at, ...w] = last.out.trim().split("\t"); s.last = { sha: sha ?? "", at: Number(at) * 1000, words: w.join("\t").slice(0, 140) }; }
  if (st.code === 0) s.changed = st.out.split("\n").filter(Boolean).length;
  if (behind.code === 0) s.behind = Number(behind.out.trim()) || 0;
  return s;
}

export async function listLinks(file: string, git: Git = runGit): Promise<{ ok: true; links: RepoState[]; home: string }> {
  return { ok: true, links: await Promise.all(readLinks(file).map((l) => stateOf(l, git))), home: cloneHome() };
}

function fields(b: unknown): { project: string; name: string; source: string } | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const project = typeof o.project === "string" ? o.project.trim().slice(0, 80) : "";
  if (!/^[\w.:-]+$/.test(project)) return null;
  const name = typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 80) : project;
  const source = typeof o.source === "string" ? o.source.trim().slice(0, 400) : "";
  return { project, name, source };
}

/** Ties a project to a folder on this PC or a GitHub repo (cloned once, with J's own sign-in). */
export async function connectRepo(file: string, b: unknown, opts: { git?: Git; home?: string } = {}): Promise<R<{ link: RepoState }>> {
  const f = fields(b);
  if (!f || !f.source) return { ok: false, status: 400, error: "send {project, name, source}: source is a folder on this PC or https://github.com/<owner>/<repo>" };
  const git = opts.git ?? runGit;
  let link: RepoLink;
  const gh = githubOf(f.source);
  if (gh) {
    const home = opts.home ?? cloneHome();
    const dir = join(home, gh.repo);
    if (!existsSync(join(dir, ".git"))) {
      if (existsSync(dir) && readdirSync(dir).length) return { ok: false, status: 409, error: `${dir} is there and is not a git checkout: move it or connect it as a folder` };
      mkdirSync(home, { recursive: true });
      const r = await git(["clone", gh.url, dir], home, 10 * 60_000);
      if (r.code !== 0) return { ok: false, status: 502, error: `git clone didn't go: ${line(r.err) || "no reason given"} (sign in to GitHub once with Git on this PC)` };
    }
    link = { project: f.project, name: f.name, dir, url: `https://github.com/${gh.owner}/${gh.repo}`, at: Date.now() };
  } else {
    if (/^[\\/]{2}/.test(f.source)) return { ok: false, status: 400, error: "a folder on this PC, not a network share" };
    if (!isAbsolute(f.source)) return { ok: false, status: 400, error: "a folder must be a full path (C:\\…) or a GitHub address" };
    const dir = resolve(f.source);
    let isDir = false;
    try { isDir = statSync(dir).isDirectory(); } catch { /* not there */ }
    if (!isDir) return { ok: false, status: 404, error: `no folder at ${dir}` };
    let url: string | undefined;
    if (existsSync(join(dir, ".git"))) {
      const r = await git(["remote", "get-url", "origin"], dir, 15_000);
      const g = r.code === 0 ? githubOf(r.out.trim()) : null;
      if (g) url = `https://github.com/${g.owner}/${g.repo}`;
    }
    link = { project: f.project, name: f.name, dir, ...(url ? { url } : {}), at: Date.now() };
  }
  writeLinks(file, [link, ...readLinks(file).filter((l) => l.project !== f.project)]);
  return { ok: true, link: await stateOf(link, git) };
}

/** The repo's latest: fetch, then fast-forward only. Changes J has not committed stop it, said plainly. */
export async function pullRepo(file: string, b: unknown, git: Git = runGit): Promise<R<{ link: RepoState; said: string }>> {
  const f = fields(b);
  const l = f && readLinks(file).find((x) => x.project === f.project);
  if (!l) return { ok: false, status: 404, error: "that project has no repo connected" };
  if (!existsSync(join(l.dir, ".git"))) return { ok: false, status: 409, error: "that project is a plain folder, not a git repo: nothing to pull" };
  const r = await git(["pull", "--ff-only"], l.dir, 5 * 60_000);
  if (r.code !== 0) return { ok: false, status: 409, error: `git pull didn't go: ${line(r.err) || line(r.out) || "no reason given"}` };
  return { ok: true, said: line(r.out) || "up to date", link: await stateOf(l, git) };
}

export function forgetRepo(file: string, b: unknown): R<{ links: number }> {
  const f = fields(b);
  if (!f) return { ok: false, status: 400, error: "send {project}" };
  const all = readLinks(file);
  const left = all.filter((l) => l.project !== f.project);
  if (left.length === all.length) return { ok: false, status: 404, error: "that project has no repo connected" };
  writeLinks(file, left);
  return { ok: true, links: left.length };
}

/** The built mod to hand back for a project, or why there is none. */
export function downloadOf(file: string, project: string | null): R<{ file: string; name: string; size: number }> {
  const l = readLinks(file).find((x) => x.project === project);
  if (!l) return { ok: false, status: 404, error: "that project has no repo connected" };
  const b = builtOf(l.dir);
  if (!b) return { ok: false, status: 404, error: "no built mod in the repo yet (build/libs, dist or out)" };
  return { ok: true, file: b.file, name: basename(b.file), size: b.size };
}
