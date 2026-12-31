import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { saveSession } from "../workspace-session";

/**
 * Starts the router's queued tasks as real lanes, through agents/neon/dispatch-opus.mjs and dispatch-codex.mjs.
 *
 * Off until somebody switches it on. A task's status is what its own run left behind: the sender's result file, or the
 * lack of one once its process is gone. So a Builder restart loses nothing, and "done" is never a guess.
 * Everything here is synchronous under one lock file, so two Builders on the same queue never start a task twice.
 * COORD_ROUTER_ROOT points at another workspace folder (the test's holds stub senders).
 */

export type TargetCoord = "neon" | "astra" | "opus" | "fable";
export type TaskStatus = "queued" | "running" | "done" | "failed";

export interface TaskRun {
  startedAt: string;
  /** Missing between taking the task and the process starting. */
  pid?: number;
  finishedAt?: string;
}

export interface RoutedTask {
  id: string;
  at: string;
  text: string;
  target: TargetCoord;
  reason: string;
  status: TaskStatus;
  /** The part of the work: the same name re-prompts the same warm chat. */
  area?: string;
  /** The work-* folder the lane may edit. Without one it only reads. */
  folder?: string;
  run?: TaskRun;
  /** Why it waits, or what the run said. */
  note?: string;
  retryAt?: string;
}

export interface Runner { on: boolean; cap: number }
export interface Queue { runner: Runner; tasks: RoutedTask[] }

export const MAX_LANES = 10;
export const TARGETS: readonly string[] = ["neon", "astra", "opus", "fable"];
const STATUSES: readonly string[] = ["queued", "running", "done", "failed"];
const RETRY_MS = 60_000;
/** Longer than either sender lets a run last; past it a live pid belongs to some other program. */
const LOST_MS = 45 * 60_000;

const root = () => process.env.COORD_ROUTER_ROOT || "C:/Users/Josh/Downloads/New folder";
const sender = (target: TargetCoord) =>
  path.join(/* turbopackIgnore: true */ root(), "agents", "neon", target === "astra" ? "dispatch-codex.mjs" : "dispatch-opus.mjs");
export const sendersFound = () => fs.existsSync(sender("astra")) && fs.existsSync(sender("opus"));

/** Letters, digits, spaces and dashes, starting with a letter: never something a sender could read as an --option. */
export const validArea = (area: unknown): area is string => typeof area === "string" && /^[a-z][a-z0-9 -]{1,39}$/i.test(area);
export const validFolder = (folder: unknown): folder is string =>
  typeof folder === "string" && /^work-[\w-]{1,60}$/.test(folder) && fs.existsSync(path.join(/* turbopackIgnore: true */ root(), folder));

const AREAS: [RegExp, string][] = [
  [/\b(guns?|rifles?|pistols?|smg|shotguns?|snipers?|weapons?|ammo|reload)\b/i, "mc guns"],
  [/\b(mobs?|boss(es)?|zombies?|creatures?|npcs?)\b/i, "mc mobs"],
  [/\b(maps?|terrain|biomes?|world|dungeons?)\b/i, "mc world"],
  [/\b(router|queue|live call|group ?chat|lanes?|c-?panel|dock)\b/i, "builder panel"],
  [/\b(what'?s new|top ?bar|toolbar|menu|workspace|builder)\b/i, "builder workspace"],
];
/** The area a task plainly names, or undefined: a wrong guess would put the job in the wrong warm chat. */
export function guessArea(text: string): string | undefined {
  const hits = AREAS.filter(([re]) => re.test(text));
  return hits.length === 1 ? hits[0]?.[1] : undefined;
}

export function readQueue(file: string): Queue {
  let raw: { tasks?: RoutedTask[]; runner?: Partial<Runner> };
  try {
    if (!fs.existsSync(file)) return { runner: { on: false, cap: MAX_LANES }, tasks: [] };
    raw = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("Cannot read workspace session");
  }
  const cap = Number(raw.runner?.cap);
  return {
    runner: { on: raw.runner?.on === true, cap: Number.isInteger(cap) && cap >= 1 && cap <= MAX_LANES ? cap : MAX_LANES },
    tasks: Array.isArray(raw.tasks) ? raw.tasks.filter((t) => typeof t?.id === "string" &&
      typeof t.text === "string" && typeof t.reason === "string" &&
      STATUSES.includes(t.status) && TARGETS.includes(t.target)) : [],
  };
}

const save = (file: string, q: Queue) => saveSession(file, { updated: new Date().toISOString(), ...q });
const pause = (ms: number) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

function locked<T>(file: string, work: () => T): T {
  const lock = `${file}.lock`;
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  for (let i = 0; ; i++) {
    try { fs.writeFileSync(lock, String(process.pid), { flag: "wx" }); break; } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (code !== "EEXIST" && code !== "EPERM") throw e;
      if (i >= 100) throw new Error("The router queue is busy");
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 30_000) { fs.rmSync(lock, { force: true }); continue; } } catch { /* just released */ }
      pause(20);
    }
  }
  try { return work(); } finally { fs.rmSync(lock, { force: true }); }
}

/** Reads the queue, changes it, saves it. `change` returns null to leave the file alone. */
export function updateQueue(file: string, change: (q: Queue) => Queue | null): Queue {
  return locked(file, () => {
    const q = readQueue(file), next = change(q);
    if (!next) return q;
    save(file, next);
    return next;
  });
}

/** The sender and its arguments. Each is its own array item, so nothing in the text is ever read by a shell. */
export function laneCommand(task: RoutedTask): { cwd: string; args: string[] } {
  const cwd = task.folder ? path.join(/* turbopackIgnore: true */ root(), task.folder) : root();
  // Quoted line by line, so text that starts with -- stays text.
  const prompt = [
    "J's request, from the router queue:",
    ...task.text.split(/\r?\n/).map((l) => `> ${l}`),
    "",
    task.folder ? "Work only in this folder. Commit locally; do not push or merge." : "Look and report only: do not change any file.",
    "End with what works, the command that proved it, and what you could not check.",
  ].join("\n");
  const args = [
    sender(task.target),
    "--code", `ROUTER_${task.id.replace(/[^a-z0-9]+/gi, "_").slice(-24)}`,
    "--role", "Router task",
    "--area", task.area ?? "",
    "--cwd", cwd,
    "--prompt", prompt,
  ];
  if (task.target === "astra") args.push("--effort", "medium", "--sandbox", task.folder ? "workspace-write" : "read-only", "--codex");
  else {
    args.push("--model", task.target === "fable" ? "claude-fable-5-2" : "claude-opus-5-6", "--effort", task.target === "fable" ? "medium" : "low");
    args.push("--allowedTools", task.folder ? "Read,Glob,Grep,Bash,Edit,Write" : "Read,Glob,Grep");
  }
  return { cwd, args };
}

const runFile = (file: string, task: RoutedTask, kind: "out" | "err") =>
  path.join(path.dirname(file), "router-runs", `${task.id.replace(/[^\w-]/g, "_")}.${kind}.txt`);
const textOf = (file: string) => { try { return fs.readFileSync(file, "utf8"); } catch { return ""; } };
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 300);
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; } };

interface SenderResult { ok?: unknown; reply?: unknown; codex?: { lastMessage?: unknown; signal?: unknown } | null }
function resultOf(out: string): SenderResult | null {
  const from = out.indexOf("{");
  if (from < 0) return null;
  try {
    const j = JSON.parse(out.slice(from)) as SenderResult;
    return typeof j?.ok === "boolean" ? j : null;
  } catch { return null; }
}

/** What a running task's own run says now. `ended` means this process saw it exit. */
function settle(file: string, task: RoutedTask, now: number, ended: boolean): RoutedTask {
  if (task.status !== "running" || !task.run) return task;
  const { run } = task, age = now - Date.parse(run.startedAt);
  const finish = (status: TaskStatus, note: string): RoutedTask =>
    ({ ...task, status, note: oneLine(note), run: { ...run, finishedAt: new Date(now).toISOString() } });

  const result = resultOf(textOf(runFile(file, task, "out")));
  if (result) {
    const said = String(result.reply || result.codex?.lastMessage || "");
    return result.ok ? finish("done", said || "Finished.") : finish("failed", said || String(result.codex?.signal || "The run failed."));
  }
  if (!ended && (run.pid ? age < LOST_MS && alive(run.pid) : age < RETRY_MS)) return task;

  const err = textOf(runFile(file, task, "err"));
  // The sender's own refusal, before anything paid started: that chat or all five are busy, so the task keeps its place.
  if (/Not sent\./.test(err) && /still working|warm chats are taken/.test(err)) {
    const { run: _run, ...rest } = task;
    return { ...rest, status: "queued", note: oneLine(err), retryAt: new Date(now + RETRY_MS).toISOString() };
  }
  return finish("failed", err || "The run ended without a result.");
}

/** Why this task cannot start beside the ones running, or "". */
function waitsFor(task: RoutedTask, running: RoutedTask[]): string {
  if (!validArea(task.area)) return "Needs an area, e.g. mc guns or builder panel.";
  if (task.folder && !validFolder(task.folder)) return `The folder ${task.folder} is not there.`;
  if (task.folder && running.some((r) => r.folder === task.folder)) return `Waits for the lane already in ${task.folder}.`;
  const family = (t: RoutedTask) => (t.target === "astra" ? "" : t.target === "fable" ? "fable" : "opus");
  const key = (t: RoutedTask) => (t.area ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  // Claude lanes keep one warm chat per area; Codex starts a new one each time.
  if (family(task) && running.some((r) => family(r) === family(task) && key(r) === key(task))) return `Waits for the ${task.area} chat.`;
  return "";
}

function start(file: string, task: RoutedTask): number | undefined {
  const { cwd, args } = laneCommand(task);
  const errFile = runFile(file, task, "err");
  fs.mkdirSync(path.dirname(errFile), { recursive: true });
  const fds: number[] = [];
  const open = (f: string) => { const fd = fs.openSync(f, "w"); fds.push(fd); return fd; };
  try {
    const out = open(runFile(file, task, "out")), err = open(errFile);
    const env = { ...process.env };
    delete env.NODE_OPTIONS; // the Builder's own node flags are not the lane's
    const child = spawn(process.execPath, args, { cwd, env, shell: false, detached: true, windowsHide: true, stdio: ["ignore", out, err] });
    child.on("error", (e) => { try { fs.appendFileSync(errFile, String(e.message)); tick(file, task.id); } catch { /* the next look settles it */ } });
    child.on("exit", () => { try { tick(file, task.id); } catch { /* the next look settles it */ } });
    child.unref();
    return child.pid;
  } finally { for (const fd of fds) fs.closeSync(fd); }
}

/** Settles what ended, then starts what fits. Runs when the queue is read or changed, and when a lane ends. */
export function tick(file: string, endedId = ""): Queue {
  return locked(file, () => {
    const q = readQueue(file), before = JSON.stringify(q), now = Date.now();
    q.tasks = q.tasks.map((t) => settle(file, t, now, t.id === endedId));
    if (q.runner.on) {
      for (const [i, t] of q.tasks.entries()) {
        if (t.status !== "queued" || (t.retryAt && Date.parse(t.retryAt) > now)) continue;
        const running = q.tasks.filter((x) => x.status === "running" && x.run);
        if (running.length >= q.runner.cap) break;
        const why = waitsFor(t, running);
        if (why) { q.tasks[i] = { ...t, note: why }; continue; }
        const { retryAt: _retry, note: _note, ...rest } = t;
        const taken: RoutedTask = { ...rest, status: "running", run: { startedAt: new Date(now).toISOString() } };
        q.tasks[i] = taken;
        // Clear an earlier try's result, then save before starting: a crash here must not start the lane twice.
        for (const k of ["out", "err"] as const) fs.rmSync(runFile(file, t, k), { force: true });
        save(file, q);
        try {
          const pid = start(file, taken);
          if (pid) q.tasks[i] = { ...taken, run: { ...taken.run!, pid } };
        } catch (e) {
          q.tasks[i] = { ...taken, status: "failed", note: oneLine(`Did not start: ${(e as Error).message}`) };
        }
      }
    }
    if (JSON.stringify(q) !== before) save(file, q);
    return q;
  });
}
