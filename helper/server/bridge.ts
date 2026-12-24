/**
 * 🌉 HELPER2 (J, 6 Dec 2026: "the helper is … the bridge and apparatus for all of this to work"): the doors today's
 * chats asked for, in one place. Each reads only inside the Pleo folder (`handovers/`, `agents/`) or LanternLive, and
 * the one door that opens anything on the PC (`POST /lanes/start`) builds its link itself from a prepared row of
 * lanes.json: the page names a code word, never a command or a link.
 *
 * - 🏡 MODHOME: `GET /jars` (LanternLive\jars\index.json as `agents/jar/publish.mjs` writes it), `GET /jars/<name>`
 *   (that jar, as an attachment), `GET /jars/log` (handovers/open/jarswap-log.md, newest lines last).
 * - 🚀 STARTER: `POST /lanes/start {code}` (opens the app's new-chat link for that prepared chat on this PC; J still
 *   presses Send), `POST /lanes/stop {id}` (the coordinator's Stop words to that chat as a `say` press, never a kill),
 *   `GET /lanes/running` (`claude agents --json`, as counts and each chat's name and busy / idle).
 * - 📺 TESTVIEW: `GET /testview/runs`, `GET /testview/runs/<id>`, `GET /testview/runs/<id>/frame/<n>`: read-only, over
 *   `agents/testview/<run>/` (meta.json, result.json, f###.jpg). Nothing here starts a recorder.
 */
import { execFile, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { codeOf, isPrepared, startLink, STOP_WORDS, type QueueChat } from "../../src/features/agents/queue/queue.ts";
import { pressLanes } from "./lanes.ts";

type Fail = { ok: false; status: number; error: string };
const inside = (root: string, p: string): string | null => {
  try {
    const r = realpathSync(root), real = realpathSync(p);
    return real.startsWith(r + sep) && statSync(real).isFile() ? real : null;
  } catch { return null; }
};

/* ---------------------------------------------------------------- 🏡 MODHOME: the jars */
export const jarsDirDefault = () => join(homedir(), "Documents", "LanternLive", "jars");
export const JAR_NAME = /^lantern-ring-all[A-Za-z0-9._-]{0,80}\.jar$/;
export function readJarsIndex(dir: string): { status: number; body: unknown } {
  const f = join(dir, "index.json");
  if (!existsSync(f)) return { status: 404, body: { ok: false, error: "no jars index yet: run node agents/jar/publish.mjs" } };
  try {
    const j = JSON.parse(readFileSync(f, "utf8")) as { jars?: unknown };
    if (!j || !Array.isArray(j.jars)) throw 0;
    return { status: 200, body: j };
  } catch { return { status: 409, body: { ok: false, error: "jars index.json does not parse" } }; }
}
export function jarFileAt(dir: string, name: string): { path: string; size: number; name: string } | null {
  if (!JAR_NAME.test(name) || name.includes("..")) return null;
  const real = inside(dir, join(dir, name));
  return real ? { path: real, size: statSync(real).size, name } : null;
}
export function readJarswapLog(handovers: string, max = 200): { ok: true; lines: string[] } | Fail {
  try { const lines = readFileSync(join(handovers, "open", "jarswap-log.md"), "utf8").split(/\r?\n/).filter((l) => l.trim()); return { ok: true, lines: lines.slice(-max) }; }
  catch { return { ok: false, status: 404, error: "no jarswap-log.md yet" }; }
}

/* ---------------------------------------------------------------- 🚀 STARTER: start, stop, running */
type Feed = { coordinators?: { chats?: QueueChat[] }[] };
const readFeed = (lanesFile: string): Feed | null => { try { return JSON.parse(readFileSync(lanesFile, "utf8")) as Feed; } catch { return null; } };
const chatsOf = (f: Feed | null) => (f?.coordinators ?? []).flatMap((c) => (Array.isArray(c?.chats) ? c.chats : [])).filter((x): x is QueueChat => !!x && typeof x.id === "string");

/** What a start link may look like: the app's own scheme and only percent-encoded words (no quote, space, % sign left bare). */
export const SAFE_LINK = /^claude:\/\/code\/new\?q=[A-Za-z0-9%._~!*'()-]+&folder=[A-Za-z0-9%._~!*'()-]+$/;
export type Opener = (link: string) => Promise<void>;
/**
 * Opens the link the way Windows opens any link (`explorer.exe <link>`, no shell, so nothing in it is read as a
 * command; STARTER named `cmd /c start`, whose `%…%` expansion could change a percent-encoded link). It exits at once.
 */
export const openLink: Opener = (link) => new Promise((ok, no) => {
  if (process.platform !== "win32") return no(new Error("only on Windows"));
  const p = spawn("explorer.exe", [link], { stdio: "ignore", windowsHide: true, detached: false });
  p.on("error", no); p.on("spawn", () => ok());
});
export async function startLane(lanesFile: string, body: unknown, open: Opener = openLink): Promise<{ ok: true; code: string; opened: true } | Fail> {
  const raw = (body ?? {}) as { code?: unknown };
  const code = typeof raw.code === "string" ? raw.code.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{2,16}$/.test(code)) return { ok: false, status: 400, error: "it is {code}: a prepared chat's code word" };
  const feed = readFeed(lanesFile);
  if (!feed) return { ok: false, status: 404, error: "there is no lanes.json on this PC" };
  const row = chatsOf(feed).find((x) => isPrepared(x) && codeOf(x) === code);
  if (!row) return { ok: false, status: 404, error: `no prepared chat ${code}: it may have started already` };
  const link = startLink(row);
  if (!SAFE_LINK.test(link)) return { ok: false, status: 400, error: "that chat's start link is not plain: start it from the coordinator" };
  try { await open(link); } catch (e) { return { ok: false, status: 500, error: `couldn't open the link: ${(e as Error).message}` }; }
  return { ok: true, code, opened: true };
}
/** Stop: the coordinator relays J's Stop words to the chat (it finishes its line and hands over); nothing is killed. */
export function stopLane(lanesFile: string, body: unknown, now = new Date()) {
  const raw = (body ?? {}) as { id?: unknown };
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  if (!id || id.length > 120 || id.startsWith("pending:")) return { ok: false as const, status: 400, error: "it is {id}: a running chat's id" };
  const row = chatsOf(readFeed(lanesFile)).find((x) => x.id === id);
  if (!row) return { ok: false as const, status: 404, error: "no chat with that id in lanes.json" };
  return pressLanes(join(dirname(lanesFile), "console-presses.json"), { kind: "say", target: id, text: STOP_WORDS }, now);
}

export type Running = { ok: true; at: number; total: number; busy: number; idle: number; chats: { name: string; status: string }[] } | Fail;
export type AgentsLister = () => Promise<unknown>;
/** The app's own `claude.exe`, newest version first (`%APPDATA%\Claude\claude-code\<version>\<build>\claude.exe`). */
export function findClaudeExe(appData = process.env.APPDATA ?? ""): string | null {
  const root = join(appData, "Claude", "claude-code");
  try {
    const vers = readdirSync(root).filter((v) => /^\d+(\.\d+)*$/.test(v)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const v of vers) for (const b of readdirSync(join(root, v))) { const exe = join(root, v, b, "claude.exe"); if (existsSync(exe)) return exe; }
  } catch { /* no app folder */ }
  return null;
}
export const listAgents: AgentsLister = () => new Promise((ok, no) => {
  const exe = findClaudeExe();
  if (!exe) return no(new Error("the Claude app's claude.exe is not on this PC"));
  execFile(exe, ["agents", "--json"], { timeout: 10_000, windowsHide: true, maxBuffer: 2_000_000 }, (err, out) => {
    if (err) return no(err);
    try { ok(JSON.parse(out)); } catch { no(new Error("claude agents gave no list")); }
  });
});
let cache: { at: number; r: Running } | null = null;
/** Counts and names only: no pid, folder or session id leaves. Kept 15 s, so a busy page runs it at most four times a minute. */
export async function readRunning(list: AgentsLister = listAgents, now = Date.now(), keepMs = 15_000): Promise<Running> {
  if (cache && now - cache.at < keepMs) return cache.r;
  let raw: unknown;
  try { raw = await list(); } catch (e) { return { ok: false, status: 503, error: String((e as Error).message) }; }
  const chats = (Array.isArray(raw) ? raw : []).flatMap((a) => (a && typeof a === "object" ? [{ name: String((a as { name?: unknown }).name ?? "").slice(0, 120), status: String((a as { status?: unknown }).status ?? "") }] : []));
  const r: Running = { ok: true, at: now, total: chats.length, busy: chats.filter((c) => c.status === "busy").length, idle: chats.filter((c) => c.status === "idle").length, chats };
  cache = { at: now, r };
  return r;
}
export const forgetRunning = () => { cache = null; };

/* ---------------------------------------------------------------- 📺 TESTVIEW: the recorded runs, read only */
export const testviewDirFor = (lanesFile: string) => resolve(dirname(lanesFile), "..", "agents", "testview");
const RUN_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const readJson = (f: string): unknown => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
const framesIn = (d: string) => { try { return readdirSync(d).filter((f) => /^f\d{3,5}\.jpg$/.test(f)).length; } catch { return 0; } };
export function readTestRuns(dir: string): { ok: true; runs: { id: string; meta: unknown; frames: number }[] } {
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => RUN_ID.test(n) && statSync(join(dir, n)).isDirectory()); } catch { /* none yet */ }
  return { ok: true, runs: names.sort().reverse().map((id) => ({ id, meta: readJson(join(dir, id, "meta.json")), frames: framesIn(join(dir, id)) })) };
}
export function readTestRun(dir: string, id: string): { ok: true; id: string; meta: unknown; result: unknown; frames: number } | Fail {
  if (!RUN_ID.test(id) || !existsSync(join(dir, id))) return { ok: false, status: 404, error: "no such test run" };
  return { ok: true, id, meta: readJson(join(dir, id, "meta.json")), result: readJson(join(dir, id, "result.json")), frames: framesIn(join(dir, id)) };
}
export function testFrameAt(dir: string, id: string, n: string): { path: string; size: number } | null {
  if (!RUN_ID.test(id) || !/^\d{1,5}$/.test(n)) return null;
  const d = join(dir, id), num = Number(n);
  for (const w of [3, 4, 5]) {
    const real = inside(dir, join(d, `f${String(num).padStart(w, "0")}.jpg`));
    if (real) return { path: real, size: statSync(real).size };
  }
  return null;
}

/** The doors this Helper has, on `/health`: a Builder tells an older Helper by a door missing here, never by a guess. */
export const DOORS = ["lanes", "lanes/file", "lanes/press", "lanes/start", "lanes/stop", "lanes/running", "jars", "jars/log", "jars/now","testview/runs", "sessions", "helper/update", "live/lag", "lanes/looks", "lanes/peek", "lanes/agent-chats"] as const;
export const PRESS_EXTRA = ["iterate", "session-start"] as const;
