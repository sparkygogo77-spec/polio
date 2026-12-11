/**
 * 🎛 STUDIO (J, 10 Dec: "if i can see iterations and the agent looking at parts of model i want to see it in my builder,
 * i want terminals opened in my builder too so if the program does that and acts like a studio so be it").
 *
 * Two pieces, kept apart because they are open to different callers:
 *
 * 1. Iterations (read-only, the Builder page may ask, like 🎬 LIVE RENDERS in renders.ts).
 *    A modelling job run with `agents/kits/tools/live-render.py` keeps, beside `latest.png` and `progress.json` in
 *    `<Pleo>/agents/running/render/<LANE>/`, a numbered series of every still it made:
 *      iters/0007.png    the picture
 *      iters/0007.json   { "at": <ms>, "what": "back plates, neon pass", "look": { "part": "back plates", "box": [x, y, w, h] } }
 *    `look` is the part of the model the chat is looking at (box: fractions of the picture, 0..1, optional); the same
 *    `look` in progress.json is what it looks at right now. GET /lanes/studio lists the chats that made something in the
 *    last day with their iterations; GET /lanes/studio/<LANE>/<n|latest>.png is one picture (an <img> sends no Origin).
 *    What leaves this PC: code words, plain words, numbers and times. Never a path or a key.
 *
 * 2. Terminals (the dock only: same origin, the pairing token, `by: "j"`; never the Builder page, never a lane ticket).
 *    A terminal is a PowerShell (bash off Windows) started hidden in the Pleo folder or one of its work-* checkouts,
 *    fed one line at a time, its output kept in memory for the dock's terminal page to read. No pseudo-terminal:
 *    full-screen programs (an editor, a chat's own screen) do not draw; plain commands, builds and tests do.
 *    At most TERMS_MAX at once; one nobody has read for TERM_IDLE_MS is stopped, and every one stops with the Helper.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { LANE_RE, PICTURE_MAX, plainWords } from "./renders.ts";

// ---- 1. iterations ---------------------------------------------------------------------------------------------

/** A chat that made nothing for this long drops off the list. */
export const STUDIO_RECENT_MS = 24 * 60 * 60_000;
/** A job whose files changed this recently is "working now". */
export const STUDIO_RUNNING_MS = 2 * 60_000;
export const STUDIO_LANES_MAX = 12;
/** Iterations listed per chat (the newest). */
export const STUDIO_ITERS_MAX = 40;
const ITER_RE = /^(\d{1,6})\.png$/;

export type Look = { part: string; box: [number, number, number, number] | null };
export type StudioIter = { n: number; at: number; what: string; look: Look | null; v: number };
export type StudioLane = {
  lane: string; what: string; look: Look | null; running: boolean;
  frame: number | null; frames: number | null;
  /** latest.png's change time, or null with no picture. */
  v: number | null; updated: number; iters: StudioIter[];
};
export type StudioRead = { ok: true; now: number; lanes: StudioLane[] };

const json = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return null; } };
const mtime = (file: string) => { try { return statSync(file).mtimeMs; } catch { return null; } };
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(Math.round(v), 1_000_000) : null);
const frac = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null);

/** A `look` as plain words and an optional box of fractions; anything odd is null. */
export function lookOf(v: unknown): Look | null {
  if (typeof v === "string") { const part = plainWords(v, 80); return part ? { part, box: null } : null; }
  if (!v || typeof v !== "object") return null;
  const o = v as { part?: unknown; box?: unknown };
  const part = plainWords(o.part, 80);
  let box: Look["box"] = null;
  if (Array.isArray(o.box) && o.box.length === 4) {
    const [x = null, y = null, w = null, h = null] = o.box.map(frac);
    if (x !== null && y !== null && w !== null && h !== null && w > 0 && h > 0) box = [x, y, Math.min(w, 1 - x), Math.min(h, 1 - y)];
  }
  return part || box ? { part, box } : null;
}

function itersOf(laneDir: string): StudioIter[] {
  const dir = join(laneDir, "iters");
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => ITER_RE.test(n)); } catch { return []; }
  const out: StudioIter[] = [];
  for (const name of names) {
    const n = Number(ITER_RE.exec(name)![1]);
    const v = mtime(join(dir, name));
    if (v === null) continue;
    const side = (json(join(dir, `${name.slice(0, -4)}.json`)) ?? {}) as Record<string, unknown>;
    out.push({ n, at: typeof side.at === "number" && Number.isFinite(side.at) && side.at > 0 ? Math.round(side.at) : Math.round(v), what: plainWords(side.what), look: lookOf(side.look), v: Math.round(v) });
  }
  out.sort((a, b) => a.n - b.n);
  return out.slice(-STUDIO_ITERS_MAX);
}

/** Every chat that made a picture or an iteration in the last day, newest first. A missing folder is an empty list. */
export function readStudio(dir: string, now = Date.now()): StudioRead {
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => LANE_RE.test(n)); } catch { return { ok: true, now, lanes: [] }; }
  const lanes: StudioLane[] = [];
  for (const name of names) {
    const at = join(dir, name);
    const v = mtime(join(at, "latest.png")), pm = mtime(join(at, "progress.json"));
    const iters = itersOf(at);
    const updated = Math.max(v ?? 0, pm ?? 0, iters.at(-1)?.v ?? 0);
    if (!updated || now - updated > STUDIO_RECENT_MS) continue;
    const p = (json(join(at, "progress.json")) ?? {}) as Record<string, unknown>;
    lanes.push({
      lane: name.toUpperCase(), what: plainWords(p.what), look: lookOf(p.look),
      running: p.done !== true && now - updated <= STUDIO_RUNNING_MS,
      frame: count(p.frame), frames: count(p.frames) || null,
      v: v === null ? null : Math.round(v), updated: Math.round(updated), iters,
    });
  }
  lanes.sort((a, b) => Number(b.running) - Number(a.running) || b.updated - a.updated);
  return { ok: true, now, lanes: lanes.slice(0, STUDIO_LANES_MAX) };
}

/** One picture a chat made in the last day: `latest` or an iteration number. Null for anything else. */
export function studioPictureAt(dir: string, lane: string, which: string, now = Date.now()): { file: string; size: number } | null {
  if (!LANE_RE.test(lane) || !/^(latest|\d{1,6})$/.test(which)) return null;
  let real: string | undefined;
  try { real = readdirSync(dir).find((n) => n.toUpperCase() === lane.toUpperCase() && LANE_RE.test(n)); } catch { return null; }
  if (!real) return null;
  let file = join(dir, real, "latest.png");
  if (which !== "latest") {
    const want = Number(which);
    let name: string | undefined;
    try { name = readdirSync(join(dir, real, "iters")).find((f) => ITER_RE.test(f) && Number(ITER_RE.exec(f)![1]) === want); } catch { return null; }
    if (!name) return null;
    file = join(dir, real, "iters", name);
  }
  if (!existsSync(file)) return null;
  try {
    const s = statSync(file);
    if (!s.isFile() || s.size > PICTURE_MAX || now - s.mtimeMs > STUDIO_RECENT_MS) return null;
    return { file, size: s.size };
  } catch { return null; }
}

// ---- 2. terminals ----------------------------------------------------------------------------------------------

export const TERMS_MAX = 4;
/** A terminal nobody has read for this long is stopped (J, 24 Oct: leave nothing running). */
export const TERM_IDLE_MS = 15 * 60_000;
/** Output kept per terminal; the oldest goes first. */
export const TERM_KEEP_BYTES = 256 * 1024;
export const TERM_LINE_MAX = 4000;
const FOLDER_RE = /^(Pleo|work-[A-Za-z0-9_.-]{1,60})$/;

export type TermChunk = { seq: number; kind: "out" | "err" | "in" | "note"; text: string };
export type TermView = { id: string; folder: string; started: number; alive: boolean; exit: number | null };
export type Spawner = (cwd: string) => ChildProcessWithoutNullStreams;

/** PowerShell reading its commands from the pipe (bash off Windows), hidden. */
export const shellSpawner: Spawner = (cwd) => process.platform === "win32"
  ? spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NoExit", "-Command", "-"], { cwd, windowsHide: true, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, TERM: "dumb" } })
  : spawn("bash", ["--noprofile", "--norc", "-s"], { cwd, windowsHide: true, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, TERM: "dumb" } });

/** Ends a terminal and everything it started. */
const endTree = (p: ChildProcessWithoutNullStreams) => {
  if (p.exitCode !== null || p.pid === undefined) return;
  if (process.platform === "win32") {
    try { spawn("taskkill", ["/pid", String(p.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" }).on("error", () => {}); } catch { /* gone */ }
  } else { try { p.kill("SIGKILL"); } catch { /* gone */ } }
};

type Term = TermView & { proc: ChildProcessWithoutNullStreams; chunks: TermChunk[]; bytes: number; seq: number; readAt: number };

export class TermHub {
  private terms = new Map<string, Term>();
  private n = 0;
  private sweep: ReturnType<typeof setInterval>;
  private pleo: string;
  private spawner: Spawner;
  private idleMs: number;
  constructor(pleo: string, spawner: Spawner = shellSpawner, idleMs = TERM_IDLE_MS) {
    this.pleo = pleo; this.spawner = spawner; this.idleMs = idleMs;
    this.sweep = setInterval(() => this.stopIdle(), 60_000);
    this.sweep.unref?.();
  }

  /** The folders a terminal may start in: the Pleo folder and its work-* checkouts. */
  folders(): string[] {
    const out = ["Pleo"];
    try { for (const n of readdirSync(this.pleo).sort()) if (FOLDER_RE.test(n) && n !== "Pleo" && existsSync(join(this.pleo, n, ".git"))) out.push(n); } catch { /* none */ }
    return out;
  }
  private dirOf(folder: string): string | null {
    if (typeof folder !== "string" || !FOLDER_RE.test(folder)) return null;
    if (folder === "Pleo") return this.pleo;
    const d = join(this.pleo, folder);
    return dirname(d) === this.pleo && existsSync(join(d, ".git")) ? d : null;
  }
  private view(t: Term): TermView { return { id: t.id, folder: t.folder, started: t.started, alive: t.alive, exit: t.exit }; }
  list(): TermView[] { return [...this.terms.values()].map((t) => this.view(t)); }

  private push(t: Term, kind: TermChunk["kind"], text: string) {
    if (!text) return;
    t.chunks.push({ seq: ++t.seq, kind, text });
    t.bytes += text.length;
    while (t.bytes > TERM_KEEP_BYTES && t.chunks.length > 1) t.bytes -= t.chunks.shift()!.text.length;
  }

  start(folder: unknown): { ok: true; term: TermView } | { ok: false; status: number; error: string } {
    const cwd = this.dirOf(String(folder ?? ""));
    if (!cwd) return { ok: false, status: 400, error: "a terminal starts in the Pleo folder or one of its work-* checkouts" };
    if ([...this.terms.values()].filter((t) => t.alive).length >= TERMS_MAX) return { ok: false, status: 409, error: `${TERMS_MAX} terminals are open: close one first` };
    let proc: ChildProcessWithoutNullStreams;
    try { proc = this.spawner(cwd); } catch (e) { return { ok: false, status: 500, error: String((e as Error).message) }; }
    const id = `t${++this.n}-${Date.now().toString(36)}`;
    const t: Term = { id, folder: String(folder), started: Date.now(), alive: true, exit: null, proc, chunks: [], bytes: 0, seq: 0, readAt: Date.now() };
    this.terms.set(id, t);
    proc.stdout.setEncoding("utf8"); proc.stderr.setEncoding("utf8");
    proc.stdout.on("data", (d: string) => this.push(t, "out", d));
    proc.stderr.on("data", (d: string) => this.push(t, "err", d));
    proc.stdin.on("error", () => { /* closed under us: the exit below says so */ });
    proc.on("error", (e) => { this.push(t, "note", `could not start the shell: ${e.message}\n`); t.alive = false; });
    proc.on("exit", (code) => { t.alive = false; t.exit = code; this.push(t, "note", `\n[terminal ended${code === null ? "" : `, code ${code}`}]\n`); });
    this.push(t, "note", `Terminal in ${t.folder}. Type a command and press Enter.\n`);
    return { ok: true, term: this.view(t) };
  }

  write(id: string, text: unknown): { ok: true } | { ok: false; status: number; error: string } {
    const t = this.terms.get(id);
    if (!t) return { ok: false, status: 404, error: "no such terminal" };
    if (!t.alive) return { ok: false, status: 409, error: "that terminal has ended" };
    if (typeof text !== "string" || text.length > TERM_LINE_MAX) return { ok: false, status: 400, error: `one line of up to ${TERM_LINE_MAX} characters` };
    const line = text.replace(/\r?\n/g, " ");
    this.push(t, "in", `> ${line}\n`);
    try { t.proc.stdin.write(`${line}\n`); } catch (e) { return { ok: false, status: 409, error: String((e as Error).message) }; }
    return { ok: true };
  }

  read(id: string, after: number): { ok: true; term: TermView; chunks: TermChunk[]; seq: number } | { ok: false; status: number; error: string } {
    const t = this.terms.get(id);
    if (!t) return { ok: false, status: 404, error: "no such terminal" };
    t.readAt = Date.now();
    const a = Number.isFinite(after) ? after : 0;
    return { ok: true, term: this.view(t), chunks: t.chunks.filter((c) => c.seq > a), seq: t.seq };
  }

  stop(id: string): { ok: true } | { ok: false; status: number; error: string } {
    const t = this.terms.get(id);
    if (!t) return { ok: false, status: 404, error: "no such terminal" };
    endTree(t.proc);
    this.terms.delete(id);
    return { ok: true };
  }

  stopIdle(now = Date.now()) {
    for (const t of [...this.terms.values()]) if (now - t.readAt > this.idleMs) { endTree(t.proc); this.terms.delete(t.id); }
  }

  close() {
    clearInterval(this.sweep);
    for (const t of this.terms.values()) endTree(t.proc);
    this.terms.clear();
  }
}
