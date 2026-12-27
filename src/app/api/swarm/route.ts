import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { actionOf, checkLaunch, checkReorder, launchChat, readPriority, readSwarmFiles, remoteReason, tidyLanes, type SpawnFn, type SwarmSnapshot } from "@/features/agents/swarmData";

/**
 * The swarm's live state, where the Builder runs on the PC that has it (a checkout sits next to `handovers/`).
 * On a deployment there is no such folder: `available` is false.
 *
 *   GET   the state, what comes first, whether the STOP file is there, and whether this visitor may press the buttons
 *   POST  this computer only, else 403:
 *         { action: "pause" | "resume" }                    puts the STOP file there or takes it away
 *         { action: "reorder", order, strictLast? }         writes priority.json; without strictLast it stays as it was
 *         { action: "tidy" }                                archives stale finished lanes in handovers/lanes.json
 *         { action: "launch", model, effort, title, prompt } starts a new Opus or Fable chat: the prompt goes to
 *                                                           launch-<id>.md, then `agents/neon/dispatch-opus.mjs` runs on its own
 *
 * Launch is the only one that starts a process; nothing here ends one. `SWARM_DIR`, `LANES_FILE` and `SWARM_DISPATCH`
 * point elsewhere, and `globalThis.__swarmSpawn` stands in for `spawn` (tests: no test starts a real chat).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const dirOf = () => process.env.SWARM_DIR || join(/* turbopackIgnore: true */ process.cwd(), "..", "handovers", "open", "opus-swarm");
const lanesFile = () => process.env.LANES_FILE || join(/* turbopackIgnore: true */ process.cwd(), "..", "handovers", "lanes.json");
const workspace = () => join(/* turbopackIgnore: true */ process.cwd(), "..");
const dispatchScript = () => process.env.SWARM_DISPATCH || join(/* turbopackIgnore: true */ workspace(), "agents", "neon", "dispatch-opus.mjs");
const at = (name: string) => join(/* turbopackIgnore: true */ dirOf(), name);
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const codeOf = (e: unknown) => (e as NodeJS.ErrnoException | null)?.code;

function text(name: string): string | null {
  try { return readFileSync(/* turbopackIgnore: true */ at(name), "utf8"); } catch { return null; }
}
function changedAt(name: string): number {
  try { return statSync(/* turbopackIgnore: true */ at(name)).mtimeMs; } catch { return 0; }
}
const parsed = (raw: string | null): unknown => { try { return raw === null ? null : JSON.parse(raw.replace(/^\uFEFF/, "")); } catch { return undefined; } };
const rest = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Whole or not at all: a copy beside it, then a rename. Windows refuses the rename while somebody reads, so it asks
 *  again. `same` is asked right before: false means the file changed meanwhile, and nothing is written. */
async function writeWhole(file: string, body: string, same: () => boolean = () => true): Promise<boolean> {
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  try {
    writeFileSync(/* turbopackIgnore: true */ tmp, body);
    for (let i = 1; ; i++) {
      if (!same()) return false;
      try { renameSync(/* turbopackIgnore: true */ tmp, file); return true; } catch (e) {
        if (i >= 8 || !["EPERM", "EBUSY", "EACCES"].includes(codeOf(e) ?? "")) throw e;
      }
      await rest(25 * i);
    }
  } finally { rmSync(/* turbopackIgnore: true */ tmp, { force: true }); }
}

/** The lock every writer of lanes.json takes (`agents/lib/atomic-store.mjs`): same file, same rules for a dead one.
 *  null: somebody else held it for five seconds. */
async function lockOf(file: string): Promise<(() => void) | null> {
  const lock = `${file}.lock`, until = Date.now() + 5000;
  for (;;) {
    try {
      writeFileSync(/* turbopackIgnore: true */ lock, `${JSON.stringify({ pid: process.pid, at: Date.now() })}\n`, { flag: "wx" });
      return () => rmSync(/* turbopackIgnore: true */ lock, { force: true });
    } catch (e) { if (codeOf(e) !== "EEXIST" && codeOf(e) !== "EPERM") throw e; }
    try {
      const old = Date.now() - statSync(/* turbopackIgnore: true */ lock).mtimeMs > 30_000;
      const pid = Number((parsed(readFileSync(/* turbopackIgnore: true */ lock, "utf8")) as { pid?: unknown } | null | undefined)?.pid) || null;
      if (old || aliveOf(pid) === false) { rmSync(/* turbopackIgnore: true */ lock, { force: true }); continue; }
    } catch { /* let go this moment: ask again */ }
    if (Date.now() >= until) return null;
    await rest(40);
  }
}

/** Signal 0 only asks. "Not allowed" still means it is there. */
function aliveOf(pid: number | null): boolean | null {
  if (pid === null) return null;
  try { process.kill(pid, 0); return true; } catch (e) { return codeOf(e) === "EPERM"; }
}

function snapshot(canControl: boolean): SwarmSnapshot {
  const available = existsSync(/* turbopackIgnore: true */ dirOf());
  const state = available ? readSwarmFiles(text("state.json"), text("STATUS.md")) : null;
  return {
    available, state, priority: readPriority(available ? parsed(text("priority.json")) : null, state), canControl: available && canControl,
    stop: available && existsSync(/* turbopackIgnore: true */ at("STOP")),
    alive: aliveOf(state?.pid ?? null),
    activityAt: Math.max(state?.heartbeatAt ?? 0, changedAt("swarm.log"), changedAt("state.json")) || null,
    readAt: Date.now(),
  };
}

async function reorder(body: { order: unknown; strictLast?: unknown }) {
  const file = parsed(text("priority.json"));
  /* Unreadable, and the caller did not say what stays last: writing would drop it without a word. */
  if (body.strictLast === undefined && (file === undefined || (file === null && existsSync(/* turbopackIgnore: true */ at("priority.json"))))) return answer({ error: "The order file could not be read. Try again." }, 409);
  const next = checkReorder(body, file, readSwarmFiles(text("state.json"), text("STATUS.md")));
  if (typeof next === "string") return answer({ error: next }, 400);
  const others = typeof file === "object" && !Array.isArray(file) ? file : null;
  try { await writeWhole(at("priority.json"), `${JSON.stringify({ ...others, ...next }, null, 2)}\n`); }
  catch (e) { return answer({ error: `The order could not be saved (${codeOf(e) ?? "unknown"}).` }, 500); }
  return answer(snapshot(true));
}

async function tidy() {
  const file = lanesFile();
  if (!existsSync(/* turbopackIgnore: true */ file)) return answer({ error: "There is no lanes list on this computer." }, 404);
  const mark = () => { const s = statSync(/* turbopackIgnore: true */ file); return `${s.mtimeMs} ${s.size}`; };
  let release: (() => void) | null = null;
  try {
    release = await lockOf(file);
    /* A few older writers take no lock: if one wrote while this read, read again. */
    for (let i = 0; release && i < 5; i++) {
      const before = mark(), lanes = parsed(readFileSync(/* turbopackIgnore: true */ file, "utf8"));
      if (lanes === undefined) { await rest(40); continue; }
      const st = readSwarmFiles(text("state.json"), text("STATUS.md"));
      if (st?.domains.some((d) => (d.pendingReview > 0 || d.unmergedLanes > 0) && !d.unmergedCodes.length)) {
        return answer({ ...snapshot(true), tidied: 0 });
      }
      const busy = st?.domains.flatMap((d) => [...d.activeCodes, ...d.unmergedCodes]);
      const tidied = tidyLanes(lanes, Date.now(), busy);
      if (!tidied.length || await writeWhole(file, `${JSON.stringify(lanes, null, 1)}\n`, () => mark() === before)) return answer({ ...snapshot(true), tidied: tidied.length });
    }
    return answer({ error: "The lanes list is busy. Nothing was changed; try again." }, 503);
  } catch (e) {
    return answer({ error: `The lanes list could not be tidied (${codeOf(e) ?? "unknown"}).` }, 500);
  } finally { release?.(); }
}

function launch(body: unknown) {
  const cmd = checkLaunch(body);
  if (typeof cmd === "string") return answer({ error: cmd }, 400);
  const script = dispatchScript();
  if (!existsSync(/* turbopackIgnore: true */ script)) return answer({ error: "The chat starter is not on this computer." }, 404);
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  try {
    mkdirSync(/* turbopackIgnore: true */ dirOf(), { recursive: true });
    const launched = launchChat(cmd, {
      id, node: process.execPath, script, cwd: workspace(), promptFile: at(`launch-${id}.md`),
      write: (file, words) => writeFileSync(/* turbopackIgnore: true */ file, words, { flag: "wx" }),
      spawnFn: (globalThis as { __swarmSpawn?: SpawnFn }).__swarmSpawn ?? ((command, args, options) => spawn(command, args, options)),
    });
    return answer({ ...snapshot(true), launched });
  } catch (e) {
    return answer({ error: `The chat could not be started (${codeOf(e) ?? "unknown"}).` }, 500);
  }
}

export async function GET(req: Request) {
  return answer(snapshot(remoteReason(req.headers) === null));
}

export async function POST(req: Request) {
  const why = remoteReason(req.headers);
  if (why) return answer({ error: `Only the Builder on this PC can do that (${why}).` }, 403);
  /* A form on another page can post plain text without asking first; JSON it cannot. */
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return answer({ error: "Send JSON." }, 415);
  const body: unknown = await req.json().catch(() => null);
  const action = actionOf(body);
  if (!action) return answer({ error: "The action is pause, resume, reorder, tidy or launch." }, 400);
  if (action === "tidy") return tidy();
  if (action === "launch") return launch(body);
  if (!existsSync(/* turbopackIgnore: true */ dirOf())) return answer({ error: "There is no swarm on this computer." }, 404);

  if (action === "reorder") return reorder(body as { order: unknown; strictLast?: unknown });

  /* One step each, with no look first: "wx" makes the file or says it was there; the removal does the same. */
  let changed = true;
  try {
    if (action === "pause") writeFileSync(/* turbopackIgnore: true */ at("STOP"), `Paused from the Builder's swarm panel, ${new Date().toISOString()}\n`, { flag: "wx" });
    else rmSync(/* turbopackIgnore: true */ at("STOP"));
  } catch (e) {
    if (codeOf(e) !== (action === "pause" ? "EEXIST" : "ENOENT")) return answer({ error: `The STOP file could not be ${action === "pause" ? "written" : "removed"} (${codeOf(e) ?? "unknown"}).` }, 500);
    changed = false;
  }
  return answer({ ...snapshot(true), changed });
}
