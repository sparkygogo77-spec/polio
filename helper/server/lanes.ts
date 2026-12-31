/**
 * What the lanes board reads off this PC: `handovers/lanes.json`, which the
 * coordinator keeps, and the heartbeats the Pleo hooks write on every tool
 * call (`agents/lanes/<session>.json`, {name, at}).
 *
 * Read fresh each time and handed over as it stands; the board makes sense of
 * it (`src/features/agents/lanes.ts`). Both doors use this: the Builder's
 * `/api/lanes` where the Builder runs on this PC, and the helper's `GET /lanes`
 * for the live Builder, which has no such files.
 *
 * The decisions panel adds two things (2026-11-03): the options' pictures,
 * files under `handovers/` served read-only (`lanesFileAt`), and J's answer
 * to a question, the one thing ever written back (`answerLanes`): `answer`
 * and `answeredAt` of that question, nothing else in the file.
 *
 * Names and states only (J, 2026-11-03): an imported site's scripts share the
 * Builder's page and could read what it fetched, so the coordinators' and
 * chats' notes and last lines never left this PC.
 *
 * More, since Orbs 2 (J, 2026-11-10, piece G: "you can include more information
 * because I can't tell much currently"): what the Builder reads from the helper
 * stays in J's browser and is never published, so each chat's note, latest
 * line and whole timeline reach the Agents board too (`forBuilder`). Two limits
 * hold: anything shaped like a key is blanked here, and the board folds pids,
 * paths, command lines and session ids (privacy-rules.md). The Builder never
 * writes any of it into a site, an export or a request (tests/orbs-2.mjs).
 *
 * The Agents manager (J's columns, 2026-11-11) adds: each chat's kind, who
 * runs it, its turns, what it runs on, and whether J hid or archived it; the
 * things to look at (`checks`, `iterations`); two more presses, each as
 * narrow as the answer: `archiveLanes` sets one chat's `archived` and
 * `archivedAt` (never deletes), and `pressLanes` appends one row to
 * handovers/console-presses.json, the file the coordinator reads each turn
 * (a model asked for, a picture chosen, a check ticked); and what each chat
 * costs the PC (`costFor`): sums and kinds, never a pid, a path or a command.
 */
import { retryBusy, withFileLock } from "./fileLock.ts";
import { existsSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve, sep } from "node:path";
import { MARKUP_KINDS, markupRow } from "./markup.ts";
import { MODEL_KIND, markupModelRow } from "./markup-model.ts";
import { DRAWBOX_KIND, drawboxRow } from "./drawbox.ts";
import { readInbox, type InboxRead } from "./inbox.ts";
import { foldAnswers, verdictsOf, type SyncedVerdicts } from "./answered.ts";
import { triesOf } from "./tries.ts";
import { tagWordsOfPresses } from "../../src/features/verdict/verdictRules.ts";
import { LanesWriter } from "../../src/features/agents/lanesDelta.ts";
import { foldFile, plainWords } from "../feeds/tokens.ts";
import { GONE_MS, QUIET_MS, antigravityBrain, antigravityTranscript, claudeRuns, factsOf, newestTranscript, pidAlive, sessionsBeside, statusOf, type ClaudeRun } from "./agentChats.ts";
import { watchDirsFor } from "./watch.ts";
import { clipCodePoints, maskKeys, readAllDesktopTitles, type DesktopTitleDirs, type DesktopTitleMap } from "./desktopTitles.ts";

export type LanesFiles = { file: string; beats: string };
/** `inbox` (📨 INBOX): the Since list, the guides and the Mark up pictures, read beside the feed (`inbox.ts`). */
export type LanesRead = { feed: unknown; beats: { session: string; name: string; at: number; host?: string }[]; now: number; inbox?: InboxRead; /** 🧺 LEFTOVERS: J's repeated phrases from every press (only the phrases, never the notes), offered as tags. */ tagWords?: string[]; /** Canonical ratings map from console-presses.json so local & online Builder stay in sync. */ verdicts?: SyncedVerdicts };

/** Beats older than this can't turn a chat blue, so they aren't worth handing over. */
const KEEP_MS = 10 * 60_000;

/**
 * 🧺 SWEEPUP (audit 8a): the parsed lanes.json and console-presses.json, kept while the file's time and size stay the
 * same, so the Builder's ask every 5 s reads a quiet file once. Only this reader uses it: every writer below reads the
 * file fresh. What is kept is never changed in place (forBuilder, blankKeys and foldAnswers all copy).
 */
type Kept<T> = { file: string; mtimeMs: number; size: number; value: T };
const kept = new Map<string, Kept<unknown>>();
export function readKept<T>(file: string, make: (text: string) => T): T {
  const st = statSync(file);
  const k = kept.get(file);
  if (k && k.mtimeMs === st.mtimeMs && k.size === st.size) return k.value as T;
  const value = make(readFileSync(file, "utf8"));
  kept.set(file, { file, mtimeMs: st.mtimeMs, size: st.size, value });
  return value;
}
/** For the test: forget what is kept. */
export const forgetKept = () => { kept.clear(); transcripts.clear(); };

/**
 * 🧺 SWEEPUP (audit 5, 8d): the live numbers (steps, contextTokens, contextPct) come first from the hooks' own session
 * files, agents/hooks/sessions/<session>.json, which the hooks write on every step; the row's copy can lag. Keyed by
 * the chat's id (hostId); of several sessions for one chat the newest wins. Only files changed in the last `withinMs`.
 */
export type LiveNumbers = { steps?: number; contextTokens?: number; contextPct?: number; at: number };
export function liveNumbersOf(sessionsDir: string, now = Date.now(), withinMs = 6 * 3600_000): Map<string, LiveNumbers> {
  const out = new Map<string, LiveNumbers>();
  let names: string[] = [];
  try { names = readdirSync(sessionsDir); } catch { return out; }
  for (const n of names) {
    if (!n.endsWith(".json")) continue;
    const p = join(sessionsDir, n);
    try {
      const st = statSync(p);
      if (now - st.mtimeMs > withinMs) continue;
      const s = readKept(p, (t) => JSON.parse(t) as Record<string, unknown>);
      const id = typeof s.hostId === "string" ? s.hostId : "";
      if (!id) continue;
      const at = st.mtimeMs, was = out.get(id);
      if (was && was.at >= at) continue;
      const nums: LiveNumbers = { at };
      for (const k of ["steps", "contextTokens", "contextPct"] as const) { const v = plainNumber(s[k]); if (v !== null) nums[k] = v; }
      out.set(id, nums);
    } catch { /* caught mid-write: the next read will do */ }
  }
  return out;
}
/** The feed with each chat's live numbers laid over its row's (new objects; the kept feed is untouched). */
export function withLiveNumbers(feed: unknown, live: Map<string, LiveNumbers>): unknown {
  const f = feed as { coordinators?: unknown } | null;
  if (!live.size || !f || typeof f !== "object" || !Array.isArray(f.coordinators)) return feed;
  return { ...f, coordinators: (f.coordinators as unknown[]).map((c) => {
    const k = c as { chats?: unknown } | null;
    if (!k || typeof k !== "object" || !Array.isArray(k.chats)) return c;
    return { ...k, chats: (k.chats as unknown[]).map((x) => {
      const row = x as { id?: unknown } | null, n = row && typeof row.id === "string" ? live.get(row.id) : undefined;
      if (!n) return x;
      const { at: _at, ...nums } = n;
      return { ...(row as object), ...nums };
    }) };
  }) };
}
/** Where the hooks keep their session files, beside the beats folder (agents/lanes → agents/hooks/sessions). */
export const sessionsDirFor = (beats: string) => join(dirname(beats), "hooks", "sessions");

/* ------------------------------------------------------------ headless runs, live from their transcripts */

/**
 * A chat Neon starts (`claude.exe -p --session-id <id>`) has no hooks here and its row is written twice: when it starts and
 * when it ends. In between, all it does is in its transcript, `~/.claude/projects/<folder>/<id>.jsonl`, line by line.
 *
 *   live   its program runs, or nothing says otherwise and it wrote in the last 30 minutes
 *   done   it ended its turn and its program is gone, but the row was never closed
 *   dead   its program is gone in the middle of a step
 *   quiet  nothing written for 30 minutes: not shown as working, whatever its row or a reused pid says
 *
 * An Antigravity chat (`conversationId` or `desktopId`) is read from Antigravity's own record when Claude has none. Its turn
 * ending is never "done": it waits there for its background work, and is quiet only after the same 30 minutes.
 */
export type RunState = "live" | "done" | "dead" | "quiet";
export interface RunLive {
  state: RunState;
  /** What it does now, in the chat's own short words, never a command line or a path. */
  doing: string;
  /** When it last did anything (ms), and how long it has run (or ran). */
  at: number; elapsedSec: number;
  /** Requests so far, every token they cost, and what the last one read (its context). Null with no transcript yet. */
  steps: number | null; tokens: number | null; contextTokens: number | null;
  effort: string;
}
export const DEAD_WORDS = "Stopped before it finished: its program is gone";
export const QUIET_RUN_WORDS = "Nothing new for over 30 minutes: it may have stopped";
/** What a run's row says: what it does now, or why it is not working. */
export const runWords = (r: RunLive) => (r.state === "dead" ? DEAD_WORDS : r.state === "quiet" ? QUIET_RUN_WORDS : r.doing);

const msOf = (v: unknown) => (typeof v === "string" ? Date.parse(v) || 0 : 0);
/** Where a session's transcript is: looked up again each minute, and every few seconds while there is none yet. */
const transcripts = new Map<string, { file: string | null; until: number }>();
function transcriptFor(projects: string, session: string): string | null {
  const key = `${projects}|${session}`, had = transcripts.get(key), t = Date.now();
  if (had && t < had.until && (!had.file || existsSync(had.file))) return had.file;
  const file = newestTranscript(projects, session);
  transcripts.delete(key);
  transcripts.set(key, { file, until: t + (file ? 60_000 : 3000) });
  if (transcripts.size > 500) transcripts.delete(transcripts.keys().next().value!);
  return file;
}

/** One row's run, or null when it is not a working row with a session or a pid, or nothing can be said yet. */
export function runOf(row: Record<string, unknown>, projects: string, runs: ReadonlyMap<string, ClaudeRun> | null, now = Date.now(), alive: (pid: number) => boolean = pidAlive, brain = antigravityBrain()): RunLive | null {
  if (!/^work(?:ing)?$/i.test(String(row.state ?? "").trim()) || row.archived === true) return null;
  const session = typeof row.sessionId === "string" ? row.sessionId : "";
  const pid = typeof row.pid === "number" && Number.isInteger(row.pid) && row.pid > 0 ? row.pid : null;
  const file = session ? transcriptFor(projects, session) : null, facts = file ? factsOf(file) : null, run = runs?.get(session);
  if (!facts) {
    const agy = [row.conversationId, row.desktopId].map((id) => (typeof id === "string" ? antigravityTranscript(brain, id) : null)).find((f) => f), s = agy ? statusOf("antigravity", agy) : null;
    if (s) {
      const at = Math.min(now, Math.max(s.at, msOf(row.lastSeen))), started = s.turnAt || msOf(row.started);
      const state: RunState = pid !== null && !alive(pid) && now - at > GONE_MS ? "dead" : now - at >= QUIET_MS ? "quiet" : "live";
      return { state, doing: s.statusLine, at, elapsedSec: started ? Math.max(0, Math.round(((state === "live" ? now : at) - started) / 1000)) : 0, steps: null, tokens: null, contextTokens: null, effort: "" };
    }
  }
  if (!session && pid === null) return null;
  const started = run?.startedAt || msOf(row.started) || facts?.startedAt || 0;
  const at = Math.min(now, Math.max(facts?.at ?? 0, msOf(row.lastSeen), started));
  if (!at) return null;
  /* A dead pid is proof. A session on no program's file is not, until it has been quiet a while. */
  const gone = run ? !run.alive : pid !== null ? !alive(pid) : !!runs && !!facts && now - at > GONE_MS;
  const state: RunState = gone ? (facts?.ending === "over" ? "done" : "dead") : now - at >= QUIET_MS ? "quiet" : "live";
  const fold = file ? foldFile(file)?.fold : undefined, last = fold ? [...fold.byId.keys()].pop() : undefined;
  let doing = fold?.live?.doing ?? "";
  if (doing === "think") doing = "Thinking";
  /* A command with no description of its own: the program it runs. */
  else if (/^(?:Bash|PowerShell)$/.test(doing)) { const cmd = [...(fold?.jobs?.values() ?? [])].pop()?.cmd; if (cmd) doing += `: ${cmd}`; }
  else if (!doing) doing = (fold?.live?.said ?? "").split("\n").find((l) => l.trim())?.trim() ?? "";
  return {
    state, doing: clipCodePoints(maskKeys(plainWords(doing)), 160), at,
    elapsedSec: started ? Math.max(0, Math.round(((state === "live" ? now : at) - started) / 1000)) : 0,
    steps: fold ? fold.steps.length : null, tokens: fold ? fold.steps.reduce((a, s) => a + s.tokens, 0) : null,
    contextTokens: (last && fold?.reads?.get(last)) || null, effort: facts?.effort ?? "",
  };
}

/** Every working row's run, by the row's id. */
export function runsOf(rows: Iterable<Record<string, unknown>>, projects: string, now = Date.now(), brain?: string): Map<string, RunLive> {
  const out = new Map<string, RunLive>();
  let runs: Map<string, ClaudeRun> | null | undefined;
  for (const row of rows) {
    if (typeof row?.id !== "string" || (!row.sessionId && !row.pid && !row.conversationId && !row.desktopId)) continue;
    if (runs === undefined) runs = claudeRuns(sessionsBeside(projects));
    const r = runOf(row, projects, runs, now, pidAlive, brain);
    if (r) out.set(row.id, r);
  }
  return out;
}
const chatRows = (feed: unknown): Record<string, unknown>[] => {
  const list = (feed as { coordinators?: unknown } | null)?.coordinators;
  return Array.isArray(list) ? list.flatMap((c: { chats?: unknown } | null) => (Array.isArray(c?.chats) ? c.chats.filter((x: unknown) => x && typeof x === "object") : [])) : [];
};
/** The coordinators' own entries, and every chat's row; one that is only a seat gets the conversation sitting in it. */
function runRows(feed: unknown, seats: ReadonlyMap<string, string>): Record<string, unknown>[] {
  const list = (feed as { coordinators?: unknown } | null)?.coordinators;
  const own = Array.isArray(list) ? list.filter((c): c is Record<string, unknown> => !!c && typeof c === "object" && c.retired !== true) : [];
  return [...own, ...chatRows(feed)].map((x) => {
    const conversationId = typeof x.id === "string" && !x.conversationId && !x.sessionId ? seats.get(x.id) : undefined;
    return conversationId ? { ...x, conversationId } : x;
  });
}
/** The feed with each run laid over its row (new objects; the kept feed is untouched). A run that is not live is not left working. */
export function withRuns(feed: unknown, runs: ReadonlyMap<string, RunLive>): unknown {
  const f = feed as { coordinators?: unknown } | null;
  if (!runs.size || !f || !Array.isArray(f.coordinators)) return feed;
  const over = (x: Record<string, unknown>): Record<string, unknown> => {
    const r = typeof x?.id === "string" ? runs.get(x.id) : undefined;
    if (!r) return x;
    const seen = new Date(r.at).toISOString();
    const said = runWords(r);
    return {
      ...x, lastSeen: seen, statusAt: seen, elapsedSec: r.elapsedSec,
      ...(r.state === "live" ? {} : { state: r.state === "done" ? "done" : r.state === "dead" ? "need" : "park" }),
      ...(said ? { last: said, statusLine: said, ...(r.state === "live" ? { toolStatus: said } : {}) } : {}),
      ...(r.steps !== null ? { steps: r.steps } : {}), ...(r.tokens !== null ? { tokens: r.tokens } : {}), ...(r.contextTokens !== null ? { contextTokens: r.contextTokens } : {}),
      ...(r.effort && !x.effort ? { effort: r.effort } : {}),
    };
  };
  /* A coordinator's own entry gets its words and when it was heard from. No seconds, and the minute only: anything that moves
     there makes the whole feed go out again (`lanesDelta.ts`), not one row. */
  const own = (c: Record<string, unknown>): Record<string, unknown> => {
    const r = typeof c.id === "string" ? runs.get(c.id) : undefined, said = r ? runWords(r) : "";
    if (!r) return c;
    return { ...c, lastSeen: new Date(Math.max(Math.floor(r.at / 60_000) * 60_000, msOf(c.lastSeen))).toISOString(), ...(said ? { statusLine: said, ...(r.state === "live" ? { toolStatus: said } : {}) } : {}) };
  };
  return { ...f, coordinators: (f.coordinators as Record<string, unknown>[]).map((c) => {
    if (!c || typeof c !== "object") return c;
    const mine = own(c);
    return Array.isArray(c.chats) && c.chats.some((x) => runs.has(x?.id)) ? { ...mine, chats: c.chats.map(over) } : mine;
  }) };
}

/** 🌑 A coordinator unheard from for longer than this leaves the Builder (J, 30 Dec: "more than a day at most"). */
export const DARK_MS = 86_400_000;
/**
 * The feed without the coordinators that went dark. Its row's word is no proof of work: a seat that stopped days ago still
 * says "work". Only being heard from counts: itself or a chat it runs, with the live runs already laid over them, so run
 * this after `withRuns`. One with no time at all stays unless it is retired. Nothing in lanes.json changes, and one that is
 * heard from again is back at the next read.
 */
export function hideDarkCoordinators(feed: unknown, now = Date.now(), maxAgeMs = DARK_MS): unknown {
  const f = feed as { coordinators?: unknown } | null;
  if (!f || typeof f !== "object" || !Array.isArray(f.coordinators)) return feed;
  type Row = Record<string, unknown>;
  const isRow = (x: unknown): x is Row => !!x && typeof x === "object";
  const heard = (x: Row) => Math.max(msOf(x.lastSeen), msOf(x.statusAt));
  const dark = (at: number, x: Row) => (at ? now - at > maxAgeMs : x.retired === true);
  const coordinators = (f.coordinators as unknown[]).flatMap((c) => {
    if (!isRow(c)) return [c];
    const chats = Array.isArray(c.chats) ? (c.chats as unknown[]) : [];
    if (dark(Math.max(heard(c), ...chats.map((x) => (isRow(x) ? heard(x) : 0))), c)) return [];
    /* The older shape: coordinators as rows among the chats. The chats they ran stay. */
    const left = chats.filter((x) => !isRow(x) || x.kind !== "coordinator" || !dark(heard(x), x) || (x.id === c.id && !dark(heard(c), c)));
    return [left.length === chats.length ? c : { ...c, chats: left }];
  });
  return { ...f, coordinators };
}

/** Attach exact live Desktop App titles (Antigravity, Claude, Codex) onto feed rows without mutating the cached copy. */
export function withDesktopTitles(feed: unknown, titles: DesktopTitleMap): unknown {
  const f = feed as { coordinators?: unknown } | null;
  if (!titles.byId.size || !f || typeof f !== "object" || !Array.isArray(f.coordinators)) return feed;
  let changed = false;
  const resolveRow = (x: Record<string, unknown>): string => {
    if (typeof x.namedAt === "string" && x.namedAt.trim()) return "";
    const id = typeof x.id === "string" ? x.id : "";
    if (!id) return "";
    return titles.resolve(id, {
      cli: typeof x.cliSessionId === "string" ? x.cliSessionId : typeof x.cli === "string" ? x.cli : undefined,
      sessionId: typeof x.sessionId === "string" ? x.sessionId : undefined,
      conversationId: typeof x.conversationId === "string" ? x.conversationId : undefined,
      desktopId: typeof x.desktopId === "string" ? x.desktopId : undefined,
    });
  };
  const coordinators = (f.coordinators as unknown[]).map((c) => {
    if (!c || typeof c !== "object") return c;
    const k = c as Record<string, unknown>;
    const coordTitle = resolveRow(k);
    let chatsChanged = false;
    const chats = Array.isArray(k.chats)
      ? (k.chats as unknown[]).map((row) => {
          if (!row || typeof row !== "object") return row;
          const r = row as Record<string, unknown>;
          const dt = resolveRow(r);
          if (!dt || r.desktopTitle === dt) return row;
          chatsChanged = true;
          return { ...r, desktopTitle: dt };
        })
      : k.chats;
    if (!chatsChanged && (!coordTitle || k.desktopTitle === coordTitle)) return c;
    changed = true;
    return { ...k, ...(coordTitle ? { desktopTitle: coordTitle } : {}), chats };
  });
  return changed ? { ...f, coordinators } : feed;
}

export function readLanes(at: LanesFiles, now = Date.now(), opts?: { desktopDirs?: Partial<DesktopTitleDirs>; projects?: string; brain?: string }): LanesRead {
  let feed: unknown = null, written: unknown = null, seats: ReadonlyMap<string, string> = new Map();
  try {
    /* The desktop apps' names are found by session ids, which `forBuilder` drops: so on the rows as written, first. Made
       again only when the file or a name in an app changed. */
    const titles = readAllDesktopTitles(dirname(at.file), opts?.desktopDirs);
    const lanes = readKept(at.file, (t): { raw: unknown; stamp: string | null; feed: unknown } => ({ raw: JSON.parse(t), stamp: null, feed: null }));
    if (lanes.stamp !== titles.stamp) {
      lanes.feed = blankKeys(forBuilder(withDesktopTitles(lanes.raw, titles)));
      lanes.stamp = titles.stamp;
    }
    feed = lanes.feed;
    written = lanes.raw;
    seats = titles.seatConversationIds;
  } catch { /* not there, or caught mid-write: the board keeps what it has */ }
  /* 🧪 SANDBOXQ 3: every <lane>-try.json under handovers/open/ joins the feed's checks, so it reaches its chat's cube. */
      if (feed && typeof feed === "object") {
        const f = feed as { checks?: unknown };
        feed = { ...f, checks: [...(Array.isArray(f.checks) ? f.checks : []), ...triesOf(join(dirname(at.file), "open"))] };
        try {
          const np = readKept(join(dirname(at.file), "neon-prompts.json"), (t) => {
            const j = JSON.parse(t) as { items?: unknown };
            return Array.isArray(j?.items) ? blankKeys(j.items.slice(-50)) : [];
          });
          if (Array.isArray(np) && np.length) feed = { ...(feed as object), neonPrompts: np };
        } catch { /* no neon-prompts.json yet */ }
      }
  if (feed) feed = withLiveNumbers(feed, liveNumbersOf(sessionsDirFor(at.beats), now));
  /* Found by the session ids on the rows as written, which never leave this PC. */
  if (feed) try { feed = withRuns(feed, runsOf(runRows(written, seats), opts?.projects ?? watchDirsFor(at.file).projects, now, opts?.brain)); } catch { /* the rows stand as written */ }
  if (feed) feed = hideDarkCoordinators(feed, now);
  /* ❓ QFIX item 7: J's own answer presses close their rounds and questions in what the Builder reads (`answered.ts`). */
  let tagWords: string[] = [];
  let verdicts: SyncedVerdicts | undefined;
  if (feed) {
    try {
      const p = readKept(join(dirname(at.file), "console-presses.json"), (t) => {
        const presses = JSON.parse(t);
        return Array.isArray(presses)
          ? { presses: presses as unknown[], tagWords: tagWordsOfPresses(presses), verdicts: verdictsOf(presses) }
          : null;
      });
      if (p) { feed = foldAnswers(feed, p.presses); tagWords = p.tagWords; verdicts = p.verdicts; }
    } catch { /* no presses yet, or caught mid-write */ }
  }
  const beats: LanesRead["beats"] = [];
  let names: string[] = [];
  try { names = readdirSync(at.beats); } catch { /* no hook has run yet */ }
  for (const n of names) {
    if (!n.endsWith(".json")) continue;
    try {
      const b = JSON.parse(readFileSync(join(at.beats, n), "utf8")) as { name?: unknown; at?: unknown; host?: unknown };
      if (typeof b.at === "number" && now - b.at < KEEP_MS) beats.push({ session: n.slice(0, -5), name: typeof b.name === "string" ? b.name : "", at: b.at, ...(typeof b.host === "string" && b.host ? { host: b.host } : {}) }); // 📡 FEEDLINE 3: the chat's own id, so a beat finds its row whatever its folder is called
    } catch { /* a beat caught mid-write: the next one will do */ }
  }
  let inbox: InboxRead | undefined;
  try { inbox = blankKeys(readInbox(dirname(at.file))); } catch { /* the shelf keeps what it has */ }
  return { feed, beats, now, ...(inbox ? { inbox } : {}), ...(tagWords.length ? { tagWords } : {}), ...(verdicts && Object.keys(verdicts).length ? { verdicts } : {}) };
}

/** ⚡ ROWSONLY: the read as text, only what changed since the answer the Builder holds (`lanesDelta.ts`). One writer per board. */
const writers = new Map<string, LanesWriter>();
export function lanesText(at: LanesFiles, have: string, now = Date.now()): string {
  let w = writers.get(at.file);
  if (!w) writers.set(at.file, (w = new LanesWriter()));
  return w.write(readLanes(at, now) as unknown as Record<string, unknown>, have);
}

/** Reads the canonical ratings map directly from console-presses.json beside lanes.json. */
export function readVerdicts(lanesFile: string): SyncedVerdicts {
  try {
    return readKept(join(dirname(lanesFile), "console-presses.json"), (t) => {
      const presses = JSON.parse(t);
      return Array.isArray(presses) ? { presses: presses as unknown[], tagWords: tagWordsOfPresses(presses), verdicts: verdictsOf(presses) } : { presses: [], tagWords: [], verdicts: {} };
    }).verdicts;
  } catch {
    return {};
  }
}

/**
 * A chat's `history`, the details strip's timeline: only the lines the
 * coordinator marked `public: true` reach the Builder (J, 2026-11-08), and of
 * each only its time and words. An unmarked line, like a note, stays on this
 * PC: an imported site's scripts share the Builder's page.
 */
export function publicHistory(raw: unknown): { at: unknown; text: unknown }[] {
  if (!Array.isArray(raw)) return [];
  return (raw as unknown[]).flatMap((h) => (h && typeof h === "object" && (h as { public?: unknown }).public === true ? [{ at: (h as { at?: unknown }).at, text: (h as { text?: unknown }).text }] : []));
}
/** 🔢 STEPKEYS (J, 2026-11-15: "let it be known, while also including context usage"): the step count, step budget and context the Pleo hooks write on a row; served as plain numbers (finite, not below 0), anything else as null. */
export const STEP_KEYS = ["steps", "budget", "contextTokens", "contextPct"] as const;
const plainNumber = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
/** What a chat shows the Builder. Since piece G its note and latest line too; since VOID (15 Nov) its log, each line as its time, words and kind only; anything else on it (a pid) stays here. */
const CHAT_KEYS = ["id", "name", "desktopTitle", "appTitle", "lane", "code", "emoji", "state", "sentAt", "lastSeen", "helper", "note", "last", "kind", "runBy", "turns", "model", "effort", "hidden", "archived", "archivedAt", "report", "messages", "area", "log", "naming", "badge", "namedAt", "colour", "seat", "products", "kit", "stuck", "statusAt", "title", "after", "toMerge", "assume", "alt", "veered", "veer", "prompt", "started", ...STEP_KEYS]; // 🌉 HELPER2: statusAt (MCPANEL3), title / after / toMerge (STARTER's queue line). ⏭ NEXTCARDS: assume / alt (the task card). 🚨 STUCK: what stops the chat (Pleo hooks, lib.markStuck). 🌳 SKILLTREE: kit. 🪑 SEAT (28 Nov): the green seat makes a coordinator current in the Builder (manager.ts columnsOf)
/** A chat's log (ECHO writes one short line per step): each line as its time, words and kind, nothing else. */
export function logLines(raw: unknown): { at: unknown; text: unknown; kind: unknown }[] {
  if (!Array.isArray(raw)) return [];
  return (raw as unknown[]).flatMap((l) => (l && typeof l === "object" ? [{ at: (l as { at?: unknown }).at, text: (l as { text?: unknown }).text, kind: (l as { kind?: unknown }).kind, ...chainOf(l as Record<string, unknown>) }] : []));
}
/**
 * 🌉 HELPER2 (CPANEL6 / CPANEL7's spec, `cpanel7-helper-spec.md`): what makes a status line's chain exact. Each field
 * only when written and of its shape (a short word, a repo-relative path, one of the known kinds); `cause: null`
 * starts a chain. `kind: "thought"` needs nothing here: the kind already passes as written.
 */
export const LOG_TOOLS = ["read", "edit", "bash", "test", "build", "agent"];
export const LOG_CHANGED = ["document", "model", "animation", "interface"];
export function chainOf(l: Record<string, unknown>): Record<string, unknown> {
  const short = (v: unknown, max = 80) => (typeof v === "string" && v.trim() && v.length <= max && !/[\r\n\0]/.test(v) ? v.trim() : undefined);
  const out: Record<string, unknown> = {};
  const id = short(l.id); if (id) out.id = id;
  if (l.cause === null) out.cause = null; else { const c = short(l.cause); if (c) out.cause = c; }
  const file = short(l.file, 300);
  if (file && !file.includes("\\") && !/^[a-z]:/i.test(file) && !file.startsWith("/") && !file.split("/").includes("..")) out.file = file;
  if (typeof l.tool === "string" && LOG_TOOLS.includes(l.tool)) out.tool = l.tool;
  const helper = short(l.helper); if (helper) out.helper = helper;
  if (typeof l.changed === "string" && LOG_CHANGED.includes(l.changed)) out.changed = l.changed;
  return out;
}
/** 🌉 HELPER2 (MCPANEL3): when a chat's status last changed: `statusAt` as written, else the newest of `lastSeen` and its log's times; absent when none is a time. */
export function statusAtOf(x: Record<string, unknown>): string | undefined {
  const t = (v: unknown) => (typeof v === "string" || typeof v === "number" ? (Number.isFinite(new Date(v).getTime()) ? new Date(v).getTime() : NaN) : NaN);
  if (Number.isFinite(t(x.statusAt))) return new Date(t(x.statusAt)).toISOString();
  const all = [t(x.lastSeen), ...(Array.isArray(x.log) ? (x.log as { at?: unknown }[]).map((l) => t(l?.at)) : [])].filter(Number.isFinite);
  return all.length ? new Date(Math.max(...all)).toISOString() : undefined;
}
/** The whole timeline (piece G): every line, as its time and words. */
export function allHistory(raw: unknown): { at: unknown; text: unknown }[] {
  if (!Array.isArray(raw)) return [];
  return (raw as unknown[]).flatMap((h) => (h && typeof h === "object" && (h as { public?: boolean }).public !== false ? [{ at: (h as { at?: unknown }).at, text: (h as { text?: unknown }).text }] : []));
}
/** Values shaped like a key (GitHub, Anthropic, OpenAI, Vercel, a bearer header) never leave, wherever they sit. */
const KEY_SHAPED = /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|vc[pk]_[A-Za-z0-9]{20,}|Bearer\s+\S{10,})/g;
export function blankKeys<T>(v: T): T {
  if (typeof v === "string") return v.replace(KEY_SHAPED, "•••") as T;
  if (Array.isArray(v)) return v.map(blankKeys) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blankKeys(x)])) as T;
  return v;
}

/** Keep task text and progress, never arbitrary task metadata or process details. */
function workFields(x: Record<string, unknown>) {
  const fields: Record<string, unknown> = {};
  for (const key of ["status", "statusLine", "toolStatus"]) {
    if (typeof x[key] === "string") fields[key] = x[key].slice(0, 4096).replace(/\bExit\s+null\b/gi, "").trim();
  }
  if (Array.isArray(x.tasks)) fields.tasks = x.tasks.flatMap(t => {
    const title = typeof t === "string" ? t : t?.title ?? t?.content;
    return typeof title === "string" && title.trim()
      ? [{ title: title.slice(0, 2048), done: t.done === true || ["completed", "done"].includes(t.status) }] : [];
  });
  const commit = [x.commit, x.sha, x.commitSha].find(v => typeof v === "string" && /^[a-f0-9]{7,40}$/i.test(v));
  if (commit || x.committed === true) fields.committed = true;
  /* `last` goes out as written: the Builder hides an old dead run by its raw exit line (isZombie), and cleans the words itself. */
  return fields;
}

/** The feed as the Builder gets it (piece G): coordinators with name, note and retired; chats with CHAT_KEYS and their whole timeline; the questions as they are; keys blanked. */
export function forBuilder(raw: unknown): unknown {
  const r = raw as { updated?: unknown; decisions?: unknown; coordinators?: unknown } | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.coordinators)) return null;
  const pick = (x: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(keys.filter((k) => k in x).map((k) => [k, x[k]]));
  return {
    updated: r.updated,
    decisions: r.decisions,
    ...("checks" in r ? { checks: (r as { checks?: unknown }).checks } : {}),
    ...("iterations" in r ? { iterations: (r as { iterations?: unknown }).iterations } : {}),
    /* BAM mark 40: the merges list for the Builder's Merges button: number, title, state, when and a note; nothing else. */
    ...(Array.isArray((r as { merges?: unknown }).merges) ? { merges: ((r as { merges: unknown[] }).merges).map((m) => (m && typeof m === "object" ? pick(m as Record<string, unknown>, ["n", "title", "state", "at", "note", "lane"]) : null)).filter(Boolean) } : {}),
    coordinators: (r.coordinators as unknown[]).map((c) => {
      if (!c || typeof c !== "object") return c;
      const k = c as Record<string, unknown>;
      return { ...pick(k, ["id", "name", "code", "emoji", "title", "desktopTitle", "appTitle", "note", "retired", "seat", "colour", "kind", "model", "lastSeen"]), chats: Array.isArray(k.chats) ? k.chats.map((x) => (x && typeof x === "object" ? { ...pick(x as Record<string, unknown>, CHAT_KEYS), ...workFields(x as Record<string, unknown>), ...Object.fromEntries(STEP_KEYS.filter((s) => s in x).map((s) => [s, plainNumber((x as Record<string, unknown>)[s])])), ...("history" in x ? { history: allHistory((x as { history?: unknown }).history) } : {}), ...("log" in x ? { log: logLines((x as { log?: unknown }).log) } : {}), ...("files" in x ? { files: filesOf((x as { files?: unknown }).files) } : {}), ...withStatusAt(x as Record<string, unknown>) } : x)) : k.chats };
    }),
  };
}
/**
 * 📥 DOWNLOAD (J, 21 Nov): a chat's finished files, `files: [{ path, label, kind, size, version }]` on its row.
 * `path` is from the Pleo root and inside `handovers/open/`; each field as plain words or a number, anything else dropped.
 */
export const DOWNLOAD_ROOT = "handovers/open/";
export interface FinishedFile { path: string; label: string; kind: string; size: number | null; version: number | null }
export function filesOf(raw: unknown): FinishedFile[] {
  if (!Array.isArray(raw)) return [];
  return (raw as unknown[]).flatMap((f) => {
    if (!f || typeof f !== "object") return [];
    const x = f as Record<string, unknown>;
    const path = typeof x.path === "string" ? x.path.trim() : "";
    if (!downloadPathOk(path)) return [];
    const name = path.slice(path.lastIndexOf("/") + 1);
    return [{ path, label: typeof x.label === "string" && x.label.trim() ? x.label.trim() : name, kind: typeof x.kind === "string" ? x.kind : "file", size: plainNumber(x.size), version: plainNumber(x.version), ...(Array.isArray(x.ways) ? { ways: x.ways } : {}) }];
  });
}
/** A download path's shape: under handovers/open/, no climbing, no hidden part, no backslash, colon or NUL. */
export function downloadPathOk(rel: string): boolean {
  if (!rel || !rel.startsWith(DOWNLOAD_ROOT) || rel.includes("\0") || rel.includes("\\") || rel.includes(":")) return false;
  return !rel.split("/").some((s) => !s || s === "." || s === ".." || s.startsWith("."));
}
const DOWNLOAD_TYPES: Record<string, string> = {
  ".zip": "application/zip", ".exe": "application/vnd.microsoft.portable-executable", ".msi": "application/x-msi", ".blend": "application/x-blender",
  ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".png": "image/png", ".jpg": "image/jpeg", ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".json": "application/json",
};
/**
 * The file J asked to download, or null: only a path named on some chat's `files` list in lanes.json (exactly), inside
 * `handovers/open/` after links are followed, and a plain file. `pleo` is the folder that holds `handovers/`.
 */
export function downloadFileAt(lanesFile: string, rel: string): { path: string; type: string; size: number; name: string } | null {
  if (!downloadPathOk(rel)) return null;
  let listed = false;
  try {
    const j = JSON.parse(readFileSync(lanesFile, "utf8")) as { coordinators?: { chats?: { files?: unknown }[] }[] };
    listed = (j.coordinators ?? []).some((c) => (c?.chats ?? []).some((x) => filesOf(x?.files).some((f) => f.path === rel)));
  } catch { return null; }
  if (!listed) return null;
  try {
    const pleo = resolve(dirname(lanesFile), "..");
    const root = realpathSync(resolve(pleo, DOWNLOAD_ROOT));
    // These are user downloads on the Helper machine, resolved at request time.
    // They are never build inputs. Keep both path checks on the runtime file.
    const path = resolve(pleo, rel);
    if (!path.startsWith(root + sep) || !existsSync(/* turbopackIgnore: true */ path)) return null;
    const real = realpathSync(/* turbopackIgnore: true */ path);
    if (!real.startsWith(root + sep)) return null;
    const st = statSync(real);
    if (!st.isFile()) return null;
    return { path: real, type: DOWNLOAD_TYPES[extname(real).toLowerCase()] ?? "application/octet-stream", size: st.size, name: real.slice(real.lastIndexOf(sep) + 1) };
  } catch { return null; }
}
/** Headers for a download: always saved, never shown or run in the page. */
export function downloadHeaders(at: { type: string; size: number; name: string }): Record<string, string> {
  const ascii = at.name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return {
    "content-type": at.type, "content-length": String(at.size), "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
    "content-disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(at.name)}`,
    "content-security-policy": "sandbox", "access-control-expose-headers": "content-length, content-disposition",
  };
}

const withStatusAt = (x: Record<string, unknown>) => { const s = statusAtOf(x); return s ? { statusAt: s } : {}; };

/** The old name: the board reads `forBuilder` now. */
export const namesOnly = (raw: unknown): unknown => blankKeys(forBuilder(raw));

/**
 * What a picture may be, and the styles and images an html design pulls in
 * beside it. Never a script file: handovers/ holds probes, and any page could
 * load one as a script. A design runs its own inline scripts.
 */
export const LANES_FILE_TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
};

/**
 * A file under `handovers/` for the panel, or null. `rel` is decoded already.
 * No climbing out (by `..`, an absolute path or a link), no hidden files, and
 * only the kinds above: never lanes.json itself, a note, a script or a key.
 */
export function lanesFileAt(handovers: string, rel: string): { path: string; type: string } | null {
  if (!rel || rel.includes("\0") || rel.includes("\\") || rel.includes(":") || rel.startsWith("/")) return null;
  if (rel.split("/").some((s) => !s || s === "." || s === ".." || s.startsWith("."))) return null;
  /* 📚 RESEARCH: the research chats' reports and timelines, one JSON file each, only from their own folder. */
  /* 🌉 HELPER2 (🎬 SESSIONS): a session's record and their index, `handovers/sessions/<id>.json`, the same way. */
  const type = LANES_FILE_TYPES[extname(rel).toLowerCase()] ?? (/^open\/research\/[a-z0-9][a-z0-9-]*\.json$/i.test(rel) || /^sessions\/[a-z0-9][a-z0-9-]*\.json$/i.test(rel) ? "application/json; charset=utf-8" : undefined);
  if (!type) return null;
  try {
    const root = realpathSync(resolve(handovers));
    const path = resolve(root, rel);
    if (!path.startsWith(root + sep) || !existsSync(path)) return null;
    const real = realpathSync(path);
    if (!real.startsWith(root + sep) || !statSync(real).isFile()) return null;
    return { path: real, type };
  } catch { return null; }
}

/**
 * Headers for such a file. An html page runs sandboxed whatever frames it, so
 * its scripts never share an origin with anything, and only `ancestors` may
 * frame it.
 */
export function lanesFileHeaders(type: string, ancestors: string): Record<string, string> {
  return {
    "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
    "cross-origin-resource-policy": "cross-origin",
    ...(type.startsWith("text/html") ? { "content-security-policy": `sandbox allow-scripts; frame-ancestors ${ancestors}` } : {}),
  };
}

export const MAX_ANSWER = 2000;
export type AnswerResult = { ok: true; id: string; answer: string; answeredAt: string } | { ok: true; id: string; skipped: true; skippedAt: string } | { ok: false; status: number; error: string };
export type AskResult = { ok: true; id: string; ask: string; askedAt: string } | { ok: false; status: number; error: string };
type Wrote = { ok: true; id: string; words: string; at: string } | { ok: false; status: number; error: string };

/**
 * J's answer to one question: `{id, answer}` sets that question's `answer`
 * and `answeredAt` and nothing else.
 */
export function answerLanes(file: string, body: unknown, now = new Date()): AnswerResult {
  const b = (body ?? {}) as { id?: unknown; answer?: unknown; skip?: unknown };
  /* 💬 QHUB4 (J, 29 Nov 05:44: Skip must tell the coordinator): `{id, skip: true}` sets `skipped` and `skippedAt`
     instead, so the coordinator sees J chose not to answer it; the answer stays as it was. */
  if (b.skip === true) {
    const r = writeQuestion(file, b.id, "skipped", "skipped", "skippedAt", now);
    return r.ok ? { ok: true, id: r.id, skipped: true, skippedAt: r.at } : r;
  }
  const r = writeQuestion(file, b.id, b.answer, "answer", "answeredAt", now);
  return r.ok ? { ok: true, id: r.id, answer: r.words, answeredAt: r.at } : r;
}

/**
 * J asking for new options on one question (round 2): `{id, ask}` sets its
 * `ask` and `askedAt` and nothing else; the coordinator clears them when it
 * reposts the question with new options.
 */
export function askLanes(file: string, body: unknown, now = new Date()): AskResult {
  const b = (body ?? {}) as { id?: unknown; ask?: unknown };
  const r = writeQuestion(file, b.id, b.ask, "ask", "askedAt", now);
  return r.ok ? { ok: true, id: r.id, ask: r.words, askedAt: r.at } : r;
}

/**
 * Two fields of one question, words and when. The file keeps its indent and
 * line ends, and is swapped in whole, so the coordinator never reads half of it.
 */
function writeQuestion(file: string, id: unknown, said: unknown, field: string, atField: string, now: Date): Wrote {
  return withFileLock(file, () => questionWritten(file, id, said, field, atField, now));
}
function questionWritten(file: string, id: unknown, said: unknown, field: string, atField: string, now: Date): Wrote {
  if (typeof id !== "string" || !id || typeof said !== "string") return { ok: false, status: 400, error: `it is {id, ${field}}, both words` };
  const words = said.trim();
  if (!words) return { ok: false, status: 400, error: `the ${field} is empty` };
  if (words.length > MAX_ANSWER) return { ok: false, status: 400, error: `an ${field} is at most ${MAX_ANSWER} characters` };
  let text: string;
  try { text = readFileSync(file, "utf8"); } catch { return { ok: false, status: 404, error: "there is no lanes.json on this PC" }; }
  let feed: { decisions?: unknown };
  try { feed = JSON.parse(text); } catch { return { ok: false, status: 409, error: "lanes.json is being written just now: press again" }; }
  const list = Array.isArray(feed?.decisions) ? (feed.decisions as Record<string, unknown>[]) : [];
  const q = list.find((d) => d && typeof d === "object" && d.id === id);
  if (!q) return { ok: false, status: 404, error: "no question with that id: the coordinator may have taken it away" };
  const at = now.toISOString();
  q[field] = field === "skipped" ? true : words;
  q[atField] = at;
  return swapIn(file, text, feed) ?? { ok: true, id, words, at };
}

/** The file written back whole, keeping its indent and line ends, so the coordinator never reads half of it. Null when it worked. */
function swapIn(file: string, text: string, feed: unknown): { ok: false; status: number; error: string } | null {
  const indent = /^[{[]\r?\n([ \t]+)/.exec(text)?.[1] ?? 2;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  let out = JSON.stringify(feed, null, indent);
  if (eol !== "\n") out = out.replace(/\n/g, eol);
  if (/\n$/.test(text)) out += eol;
  return replaceFile(file, out);
}

/** Keep the old file intact if Windows won't let us replace it. */
function replaceFile(file: string, out: string): { ok: false; status: number; error: string } | null {
  const tmp = `${file}.${process.pid}-${Date.now()}.tmp`;
  try {
    writeFileSync(tmp, out);
    retryBusy(() => renameSync(tmp, file));
  } catch (e) {
    try { retryBusy(() => unlinkSync(tmp)); } catch { /* keep the original error */ }
    return { ok: false, status: 500, error: `couldn't write ${basename(file)}: ${(e as Error).message}` };
  }
  kept.delete(file);
  return null;
}

export type ArchiveResult = { ok: true; id: string; archived: boolean; archivedAt: string } | { ok: false; status: number; error: string };
/**
 * One press to archive a chat, or to put it back (the manager's piece F):
 * `{id, archived}` sets that chat's `archived` and `archivedAt` and nothing
 * else. Archived means left off the board and marked in the feed; the row
 * and its history stay. Nothing is ever deleted here.
 */
export function archiveLanes(file: string, body: unknown, now = new Date()): ArchiveResult {
  return withFileLock(file, () => archiveWritten(file, body, now));
}
function archiveWritten(file: string, body: unknown, now: Date): ArchiveResult {
  const b = (body ?? {}) as { id?: unknown; archived?: unknown };
  if (typeof b.id !== "string" || !b.id || typeof b.archived !== "boolean") return { ok: false, status: 400, error: "it is {id, archived}: a chat's id and true or false" };
  let text: string;
  try { text = readFileSync(file, "utf8"); } catch { return { ok: false, status: 404, error: "there is no lanes.json on this PC" }; }
  let feed: { coordinators?: unknown };
  try { feed = JSON.parse(text); } catch { return { ok: false, status: 409, error: "lanes.json is being written just now: press again" }; }
  const chats = (Array.isArray(feed?.coordinators) ? (feed.coordinators as { chats?: unknown }[]) : []).flatMap((c) => (c && Array.isArray(c.chats) ? (c.chats as Record<string, unknown>[]) : []));
  const x = chats.find((c) => c && typeof c === "object" && c.id === b.id);
  if (!x) return { ok: false, status: 404, error: "no chat with that id" };
  const at = now.toISOString();
  x.archived = b.archived;
  x.archivedAt = at;
  return swapIn(file, text, feed) ?? { ok: true, id: b.id, archived: b.archived, archivedAt: at };
}

/**
 * The presses the Builder may save for the coordinator, and nothing else: a model asked for, a picture chosen, a
 * check ticked; and, from the manager's terminal (BAM, J 2026-11-11: "a terminal … is how you chat"), words: said
 * to the coordinator, a note on a question or a chat, or the brief of a new chat.
 */
export const PRESS_KINDS = ["model", "choose", "check", "say", "note", "new-chat", "delete", "end", "continue", "new-coordinator", "merge", "name", "colour", "rehash", "verdict", "new-mob", "iterate", "session-start", "term-rate", ...MARKUP_KINDS, MODEL_KIND, DRAWBOX_KIND] as const; // 🌉 HELPER2: iterate (ROUNDS3), session-start (🎬 SESSIONS)
/**
 * BAM (J, 2026-11-11: "I should be able to delete questions and end the orbs from the builder"): `delete` a question or
 * a picture round (the coordinator closes it in lanes.json with a backup), `end` a chat (the coordinator stops or
 * retires it), `continue` a carried question in a new chat (`text` optional), and `new-coordinator` with `mode` fresh or
 * carry, a model and an effort (`text` optional), as the console writes it.
 */
export const COORD_MODES = ["fresh", "carry"];
/** ✍️ WORDS: what J types is never cut, and only a broken page sends more than this (J, 18 Nov 2026). */
export const MAX_SAY = 100_000;
export const PRESS_MODELS = ["Fable 5.2", "Opus 5.5", "Sonnet 5.5", "Haiku 5.5"];
export const PRESS_EFFORTS = ["low", "medium", "high", "xhigh", "max"];
export type PressResult = { ok: true; at: string; kind: string; target: string } | { ok: false; status: number; error: string };
/**
 * One press saved for the coordinator (the manager's piece G, and its cube):
 * a row appended to handovers/console-presses.json, the same file and the
 * same shape the console writes, one press a line. `{kind: "model", target,
 * model, effort}` asks for a chat to run on another model (only the
 * coordinator can set it); `{kind: "choose", target, option}` picks a
 * picture round's option; `{kind: "check", target}` ticks a thing looked at.
 * A file that is there and does not parse is never overwritten.
 */
export function pressLanes(file: string, body: unknown, now = new Date()): PressResult {
  const b = (body ?? {}) as Record<string, unknown>;
  const word = (v: unknown, max = 120) => (typeof v === "string" && v.trim() && v.length <= max && !/[\r\n\0]/.test(v) ? v.trim() : null);
  const kind = PRESS_KINDS.find((k) => k === b.kind), target = word(b.target);
  /* 🎯 BOARDIN (J, 27 Nov): plain words, not `{kind, target}`; the list stays at the end so the Builder can tell an older Helper. */
  if (!kind) return { ok: false, status: 400, error: `this Helper does not know the press "${typeof b.kind === "string" ? b.kind.slice(0, 40) : ""}" (it knows kind one of ${PRESS_KINDS.join(", ")})` };
  if (!target) return { ok: false, status: 400, error: "the press does not say what it is for" };
  const row: Record<string, unknown> = { at: now.toISOString(), kind, target, from: "builder" };
  /* 🏷 VERDICT tags (J, 1 Dec): any press may carry J's ticked tags, each a name and what it means, for the chat to do. */
  if (b.tags !== undefined) {
    const tags = Array.isArray(b.tags) ? b.tags.map((t) => (t ?? {}) as Record<string, unknown>).map((t) => ({ name: word(t.name, 40), means: typeof t.means === "string" ? t.means.replace(/\s+/g, " ").trim() : "" })) : null;
    if (!tags || tags.length > 20 || tags.some((t) => !t.name || !t.means || t.means.length > 400)) return { ok: false, status: 400, error: "tags are a list of at most 20, each a name (up to 40 characters) and what it means (up to 400)" };
    if (tags.length) row.tags = tags;
  }
  if (kind === "model") {
    if (!PRESS_MODELS.includes(b.model as string) || !PRESS_EFFORTS.includes(b.effort as string)) return { ok: false, status: 400, error: "a model press names one of the four models and an effort" };
    row.model = b.model; row.effort = b.effort;
  }
  if (kind === "choose") {
    const option = word(b.option, 40);
    if (!option) return { ok: false, status: 400, error: "a choose press names the option" };
    row.option = option;
  }
  /* 👍 VERDICT: J's Pick, Bad attempt or Try again on one option, with his words when he gave some. */
  if (kind === "verdict") {
    const option = word(b.option, 40);
    if (!option || !["pick", "bad", "again"].includes(b.level as string)) return { ok: false, status: 400, error: "a verdict press names the option and a level: pick, bad or again" };
    row.option = option; row.level = b.level;
    const text = typeof b.text === "string" ? b.text.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim() : "";
    if (text.length > MAX_SAY) return { ok: false, status: 400, error: `at most ${MAX_SAY} characters` };
    if (text) row.text = text;
  }
  /* 📖 TERMTABS: how useful one explained word was (1 too obvious, 5 super helpful) and his level in its topic after it. */
  if (kind === "term-rate") {
    const five = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5, topic = word(b.topic, 40);
    if (!topic || !five(b.score) || !five(b.level)) return { ok: false, status: 400, error: "a term-rate press names the topic, with a score and a level from 1 to 5" };
    row.score = b.score; row.topic = topic; row.level = b.level;
  }
  /* 🌉 HELPER2 (ROUNDS3): "3 new + polish this" on one picked option: new options for the round, the picked one polished. */
  if (kind === "iterate") {
    const option = word(b.option, 40), round = b.round === undefined ? target : word(b.round);
    const n = b.new === undefined ? 3 : b.new;
    if (!option || !round || typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 9 || (b.polishOriginal !== undefined && typeof b.polishOriginal !== "boolean")) return { ok: false, status: 400, error: "an iterate press names the option, and may give the round, new (1 to 9) and polishOriginal (true or false)" };
    row.option = option; row.round = round; row.new = n; row.polishOriginal = b.polishOriginal !== false;
  }
  /* 🌉 HELPER2 (🎬 SESSIONS): Start a session; its optional words (at most 120 characters) go on the row like continue's. */
  if (kind === "session-start") {
    const text = typeof b.text === "string" ? b.text.replace(/\s+/g, " ").trim() : "";
    if (text.length > 120) return { ok: false, status: 400, error: "a session's words are at most 120 characters" };
    if (text) row.text = text;
  }
  if (kind === "say" || kind === "note" || kind === "new-chat" || kind === "new-mob") {
    const text = typeof b.text === "string" ? b.text.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim() : "";
    if (!text) return { ok: false, status: 400, error: "there are no words to save" };
    if (text.length > MAX_SAY) return { ok: false, status: 400, error: `at most ${MAX_SAY} characters` };
    row.text = text;
  }
  if (kind === "continue" || kind === "new-coordinator") {
    const text = typeof b.text === "string" ? b.text.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim() : "";
    if (text.length > MAX_SAY) return { ok: false, status: 400, error: `at most ${MAX_SAY} characters` };
    row.text = text;
  }
  /* 🪡 MEND: a Merge press keeps the chat's code word beside the merge number, so the coordinator knows whose merge it is. */
  if (kind === "merge") {
    const code = word(b.text, 60);
    if (code) row.text = code;
  }
  /* 🗂️ HEADER step 5: the head's Rehash pill queues a job over the questions open longer than a day, with what it counted
     and its cost estimate, for the coordinator to run on J's next message. */
  if (kind === "rehash") {
    const n = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);
    const questions = n(b.questions, 10_000), chats = n(b.chats, 10_000), estTokens = n(b.estTokens, 1e9);
    if (questions === null || chats === null || estTokens === null) return { ok: false, status: 400, error: "a rehash press counts its questions, its chats and its estimate in tokens, each a whole number" };
    row.questions = questions; row.chats = chats; row.estTokens = estTokens;
  }
  if (kind === "new-coordinator") {
    if (!COORD_MODES.includes(b.mode as string)) return { ok: false, status: 400, error: "a new coordinator is fresh or carry" };
    if (!PRESS_MODELS.includes(b.model as string) || !PRESS_EFFORTS.includes(b.effort as string)) return { ok: false, status: 400, error: "a new coordinator names one of the four models and an effort" };
    row.mode = b.mode; row.model = b.model; row.effort = b.effort;
  }
  /* 🏷️ NAMETAG: a name J picked on the naming card, for a chat (its id) or for the chat a press asked for ("press:<at>"). */
  if (kind === "name") {
    const n = readName(b);
    if (!n.ok) return n;
    Object.assign(row, n.name);
  }
  /* ✍️ MARKUP: what J drew, each stroke with the elements it touched; its pictures are written beside, the words go in the row. */
  if (kind === "markup" || kind === "snapshot") {
    if (existsSync(file)) { try { if (!Array.isArray(JSON.parse(readFileSync(file, "utf8").trim() || "[]"))) throw 0; } catch { return { ok: false, status: 409, error: "console-presses.json does not parse, so nothing was saved: ask the coordinator to fix it" }; } }
    const m = markupRow(dirname(file), kind, b, now);
    if (!m.ok) return m;
    Object.assign(row, m.extra);    /* ✍️ WORDS: New chat pressed with marks (and maybe no words): the coordinator starts a new chat with all of it; with
       🪐 SKY's "Next send goes to a new coordinator" ticked, a new coordinator. */
    if (kind === "markup" && (b.ask === "new-chat" || b.ask === "new-coordinator")) row.ask = b.ask;
  }
  /* 📶 QBAR: J's own colour for a coordinator, `{kind: "colour", target: <its chat id>, value: "#rrggbb"}`: saved on its
     lanes.json row as `colour` (the column, ring and button take it on the next read), and kept as a press row too. */
  if (kind === "colour") {
    const value = typeof b.value === "string" && /^#[0-9a-f]{6}$/i.test(b.value.trim()) ? b.value.trim().toLowerCase() : null;
    if (!value) return { ok: false, status: 400, error: "a colour press names a colour as #rrggbb" };
    const set = colourRow(join(dirname(file), "lanes.json"), target, value);
    if (!set.ok) return set;
    row.value = value;
  }
  /* 🎯 MARK3D: corrections drawn on a 3D model; the data file and pictures are written beside, the sentences go in the row. */
  if (kind === MODEL_KIND) {
    if (existsSync(file)) { try { if (!Array.isArray(JSON.parse(readFileSync(file, "utf8").trim() || "[]"))) throw 0; } catch { return { ok: false, status: 409, error: "console-presses.json does not parse, so nothing was saved: ask the coordinator to fix it" }; } }
    const m = markupModelRow(dirname(file), b, now);
    if (!m.ok) return m;
    Object.assign(row, m.extra);
  }
  /* 🔲 DRAWBOX: boxes drawn where an interface should live; the data file and picture are written beside, one line per box in the row. */
  if (kind === DRAWBOX_KIND) {
    const d = drawboxRow(dirname(file), b, now);
    if (!d.ok) return d;
    Object.assign(row, d.extra);
  }
  // Colour and name can touch both files. Always take the board lock before the presses lock.
  return withFileLock(file, () => appendPress(file, row, kind, target));
}

/** 🧹 DUPEGUARD (J, 30 Dec): the same verdict on the same option inside this time is one press, however often it is sent. */
export const SAME_PRESS_MS = 10 * 60_000;

function appendPress(file: string, row: Record<string, unknown>, kind: string, target: string): PressResult {
  let list: unknown[] = [];
  try {
    const j = JSON.parse(readFileSync(file, "utf8").trim() || "[]") as unknown;
    if (!Array.isArray(j)) throw new Error("not a list");
    list = j;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") return { ok: false, status: 409, error: "console-presses.json does not parse, so nothing was saved: ask the coordinator to fix it" };
  }
  // A rating carries its score in the text. Keep changed feedback and allow
  // a return to a previous score after another rating or a take-back.
  if (kind === "verdict") {
    const rated = typeof row.text === "string" && /^Rated (10|[1-9])\/10\b/.test(row.text);
    const now = Date.parse(row.at as string);
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i] as Record<string, unknown> | null;
      if (!p || typeof p.at !== "string") continue;
      const age = now - Date.parse(p.at);
      if (age >= SAME_PRESS_MS) break;
      if (p.kind === "note" && String(p.text).startsWith("Took back:") &&
          (target === p.target || target.startsWith(`${p.target}/`))) break;
      if (p.kind !== kind || p.target !== target) continue;
      /* A pick moves between options, so A, B, A is three presses; a score belongs to its own option. */
      if (p.option !== row.option) { if (rated) continue; break; }
      if (age >= 0 && p.level === row.level && p.text === row.text && JSON.stringify(p.tags) === JSON.stringify(row.tags)) {
        return { ok: true, at: p.at, kind, target };
      }
      break;
    }
  }
  list.push(row);
  const out = `[\n${list.map((p) => `  ${JSON.stringify(p)}`).join(",\n")}\n]\n`;
  return replaceFile(file, out) ?? { ok: true, at: row.at as string, kind, target };
}

/**
 * 📶 QBAR: sets one coordinator row's `colour` in lanes.json, touching nothing else. Only a coordinator's own row
 * (`kind: "coordinator"` or a "Coordinator <n>" name) takes it; a file that does not parse is never overwritten.
 */
export function colourRow(file: string, id: string, value: string): { ok: true } | { ok: false; status: number; error: string } {
  return withFileLock(file, () => colourWritten(file, id, value));
}
function colourWritten(file: string, id: string, value: string): ReturnType<typeof colourRow> {
  if (!existsSync(file)) return { ok: false, status: 404, error: "there is no lanes.json to save the colour in" };
  let text: string;
  let j: { coordinators?: { chats?: Record<string, unknown>[] }[] };
  try { text = readFileSync(file, "utf8"); j = JSON.parse(text); if (!j || typeof j !== "object" || !Array.isArray(j.coordinators)) throw 0; }
  catch { return { ok: false, status: 409, error: "lanes.json does not parse, so the colour was not saved: ask the coordinator to fix it" }; }
  const row = j.coordinators.flatMap((c) => (Array.isArray(c.chats) ? c.chats : [])).find((x) => x && x.id === id);
  if (!row) return { ok: false, status: 404, error: "no chat with that id in lanes.json" };
  const isCoord = row.kind === "coordinator" || (!row.kind && /coordinator\s*\d/i.test(String(row.name ?? "")));
  if (!isCoord) return { ok: false, status: 400, error: "only a coordinator takes a colour" };
  row.colour = value;
  return swapIn(file, text, j) ?? { ok: true };
}

/* ---- what each chat costs the PC (the manager's piece E) ---- */

type CostKind = "shell" | "host" | "node" | "browser" | "other";
const COST_KIND: Record<string, CostKind> = { shell: "shell", "terminal-tab": "shell", console: "host", node: "node", "dev-server": "node", build: "node", test: "node", npm: "node", browser: "browser" };
type PcLike = { at?: unknown; memory?: { totalBytes?: unknown }; groups?: unknown };
type ItemLike = { kind?: unknown; cpu?: unknown; memBytes?: unknown; created?: unknown; startedBy?: unknown; pid?: unknown; parentPid?: unknown };
export type CostOwner = { key: string; title: string; memBytes: number; cpu: number | null; startedAt: number; kinds: { kind: CostKind; count: number; memBytes: number; cpu: number | null }[] };
/**
 * The PC view (helper/pc) as the Builder's manager gets it: one row per
 * owner (a chat's session by its id and title; a labelled job by its label's
 * `session` word, so the tray is TRAY and never "no session"), each with its
 * memory, CPU, oldest start and its processes counted by kind. No pid, port,
 * folder, command line or label text leaves: the Builder's page is shared
 * with an imported site's scripts, and sums are all the panes show.
 */
export function costFor(pc: unknown): { at: number; memTotal: number; owners: CostOwner[] } {
  const p = (pc ?? {}) as PcLike;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  const owners = new Map<string, CostOwner>();
  const add = (key: string, title: string, it: ItemLike, part: boolean) => {
    let o = owners.get(key);
    if (!o) { o = { key, title, memBytes: 0, cpu: null, startedAt: 0, kinds: [] }; owners.set(key, o); }
    const kind = COST_KIND[String(it.kind)] ?? "other", mem = num(it.memBytes), cpu = typeof it.cpu === "number" ? num(it.cpu) : null, at = num(it.created);
    o.memBytes += mem;
    if (cpu !== null) o.cpu = (o.cpu ?? 0) + cpu;
    if (at && (!o.startedAt || at < o.startedAt)) o.startedAt = at;
    let k = o.kinds.find((x) => x.kind === kind);
    if (!k) { k = { kind, count: 0, memBytes: 0, cpu: null }; o.kinds.push(k); }
    /* 📊 USAGELINES (J, 12 Dec: "is it accurate? it says 9 19 16 43 and 48 and im not even running that many"): one test
       browser is 5 to 11 Windows programs. What a program of the same kind started is a part of it, not one more. */
    if (!part || !k.count) k.count++;
    k.memBytes += mem;
    if (cpu !== null) k.cpu = (k.cpu ?? 0) + cpu;
  };
  for (const g of Array.isArray(p.groups) ? (p.groups as { id?: unknown; kind?: unknown; title?: unknown; items?: unknown }[]) : []) {
    if (!g || !Array.isArray(g.items)) continue;
    const kindBy = new Map((g.items as ItemLike[]).filter((it) => typeof it?.pid === "number").map((it) => [it.pid, COST_KIND[String(it.kind)] ?? "other"]));
    const partOf = (it: ItemLike) => it.parentPid !== it.pid && kindBy.get(it.parentPid) === (COST_KIND[String(it.kind)] ?? "other");
    for (const it of g.items as ItemLike[]) {
      if (!it) continue;
      /* A labelled job inside a session's tree still counts under its label's word when that is a badge of its own. */
      if (g.kind === "session" && typeof g.id === "string") add(g.id, typeof g.title === "string" ? g.title : "", it, partOf(it));
      /* Left running: a labelled job belongs to its label's session word; an unlabelled orphan to nobody by name. */
      else if (g.kind === "left") add(typeof it.startedBy === "string" && !/^no session/i.test(it.startedBy) ? it.startedBy : "unlabelled", "", it, partOf(it));
    }
  }
  for (const o of owners.values()) o.kinds.sort((a, b) => b.memBytes - a.memBytes);
  return { at: num(p.at), memTotal: num(p.memory?.totalBytes), owners: [...owners.values()] };
}

/* ------------------------------------------------------------------ 🏷️ NAMETAG: the naming card (J, 17 Nov 2026) */
/** A badge J made in the emoji library: the emoji on a ring or a tile in one colour. */
export type NameBadge = { shape: "ring" | "tile"; colour: string };
export type ChatName = { code: string; emoji: string; badge?: NameBadge };
/** One code word: letters and digits, 2 to 16, kept upper case as every chat's code is. */
export const codeOf = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const c = v.normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "").toUpperCase();
  return c.length >= 2 && c.length <= 16 ? c : null;
};
/** One emoji (a short run of pictographs, joiners and selectors), never words. */
export const emojiOf = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const e = v.trim();
  if (!e || e.length > 16 || !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(e)) return null;
  return /[\p{L}\p{N}\s]/u.test(e.replace(/[\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}#*0-9]/gu, "")) ? null : e;
};
function readName(b: Record<string, unknown>): { ok: true; name: ChatName } | { ok: false; status: number; error: string } {
  const code = codeOf(b.code), emoji = emojiOf(b.emoji);
  if (!code || !emoji) return { ok: false, status: 400, error: "a name is {code, emoji}: one code word of 2 to 16 letters or digits, and one emoji" };
  const name: ChatName = { code, emoji };
  const g = b.badge as { shape?: unknown; colour?: unknown } | undefined;
  if (g && typeof g === "object") {
    if ((g.shape !== "ring" && g.shape !== "tile") || typeof g.colour !== "string" || !/^#[0-9a-f]{6}$/i.test(g.colour)) return { ok: false, status: 400, error: "a badge is {shape: ring or tile, colour: #rrggbb}" };
    name.badge = { shape: g.shape, colour: g.colour.toLowerCase() };
  }
  return { ok: true, name };
}

export type NameResult = { ok: true; id: string; code: string; emoji: string; namedAt: string } | { ok: false; status: number; error: string };
/**
 * J picked a name on the naming card for a chat that is already running:
 * `{id, code, emoji, badge?}` sets that chat's `code`, `emoji`, `badge` and
 * `namedAt` in lanes.json at once (the console and the Builder show it on
 * their next read), and saves a `name` press beside it so the coordinator
 * also retitles the chat's session, which only it can do. The chat is never
 * paused or told to wait.
 */
export function nameLanes(file: string, body: unknown, now = new Date()): NameResult {
  return withFileLock(file, () => nameWritten(file, body, now));
}
function nameWritten(file: string, body: unknown, now: Date): NameResult {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !b.id || b.id.length > 120) return { ok: false, status: 400, error: "it is {id, code, emoji}: a chat's id and its new name" };
  const n = readName(b);
  if (!n.ok) return n;
  let text: string;
  try { text = readFileSync(file, "utf8"); } catch { return { ok: false, status: 404, error: "there is no lanes.json on this PC" }; }
  let feed: { coordinators?: unknown };
  try { feed = JSON.parse(text); } catch { return { ok: false, status: 409, error: "lanes.json is being written just now: press again" }; }
  const chats = (Array.isArray(feed?.coordinators) ? (feed.coordinators as { chats?: unknown }[]) : []).flatMap((c) => (c && Array.isArray(c.chats) ? (c.chats as Record<string, unknown>[]) : []));
  const x = chats.find((c) => c && typeof c === "object" && c.id === b.id);
  if (!x) return { ok: false, status: 404, error: "no chat with that id" };
  const at = now.toISOString();
  x.code = n.name.code; x.emoji = n.name.emoji;
  if (n.name.badge) x.badge = n.name.badge; else delete x.badge;
  x.namedAt = at;
  if (x.naming && typeof x.naming === "object") (x.naming as Record<string, unknown>).chosen = { code: n.name.code, emoji: n.name.emoji };
  const bad = swapIn(file, text, feed);
  if (bad) return bad;
  const p = pressLanes(join(dirname(file), "console-presses.json"), { kind: "name", target: b.id, ...n.name }, now);
  if (!p.ok) return p;
  return { ok: true, id: b.id, code: n.name.code, emoji: n.name.emoji, namedAt: at };
}

/**
 * 🌱 GROW: the coordinator's grouping of J's Mark up sends, `handovers/marks-status.json`, for the Builder to read
 * (GET /lanes/marks). Read-only: only the coordinator writes it. No file is an empty list; one that does not parse
 * says so and is left alone.
 */
export function readMarks(handovers: string): { status: number; body: Record<string, unknown> } {
  const file = join(handovers, "marks-status.json");
  if (!existsSync(file)) return { status: 200, body: { ok: true, groups: [] } };
  try {
    const j = JSON.parse(readFileSync(file, "utf8")) as { updated?: unknown; by?: unknown; groups?: unknown };
    if (!j || !Array.isArray(j.groups)) throw new Error("no groups");
    return { status: 200, body: { ok: true, updated: j.updated, by: j.by, groups: j.groups } };
  } catch {
    return { status: 409, body: { ok: false, error: "marks-status.json does not parse: ask the coordinator to fix it" } };
  }
}
