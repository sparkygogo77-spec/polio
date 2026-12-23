/**
 * 🛡 PCGUARD (J, 8 Dec 2026: "i need an automated system that stops these processes at appropraite times and routes
 * my processes because my pc is completely unusable here"; 9 Dec: "something made my pc crash out").
 *
 * The pure half of the Helper's PC guard: one look at the PC in, what to stop (and why) out. No clock, no disk, no
 * processes: guard.ts reads and stops, this decides, so tests/pcguard.mjs can hand it a fake PC.
 *
 * What it stops, and only these (the brief: test servers, builds, headless browsers and bash shells a chat started):
 *   · a test server whose chat is gone, once nobody has used it for a minute;
 *   · a test server nobody has used for `serverIdleMin` (5) minutes, unless its label says keep;
 *   · a bash shell a chat started (its command sources ~/.claude/shell-snapshots) whose chat is gone, once it has
 *     done nothing for two looks in a row;
 *   · a build or headless browser a chat started whose chat is gone, once it has done nothing for two looks;
 *   · when free memory falls under `memFloorMb`, the largest test server nobody is using, one per look, and new heavy
 *     jobs wait (queue.ts) until free memory is `memBackMb` above the floor again.
 * It never stops a chat program, the Claude app, the Helper itself, J's browser, Blender or his game: none of them is
 * ever a job here. A job J started himself (no label, its starter still alive, never under a chat) is shown, not stopped.
 */

import { isChatProgram, nodeScript, type Program } from "./programs.ts";
export { isChatProgram };
export type Proc = { pid: number; ppid: number; name: string; path: string | null; cmd: string | null; mb: number; cpuMs: number; startMs: number };
export type Sock = { port: number; state: string; pid: number };
/** One chat program's status file (~/.claude/sessions/<pid>.json). */
export type Session = { pid: number; sessionId: string | null; chat: string | null; name: string; status: string; since: number };
/** One label in agents/running/<pid>.json. */
export type Label = { file: string; pid?: number; port?: number; session?: string; session_id?: string; chat?: string; keep?: unknown; keepUntil?: number };
export type Snapshot = {
  now: number; procs: Proc[]; socks: Sock[]; sessions: Session[]; labels: Label[]; freeMb: number; totalMb: number;
  /** Is this pid alive at all (for a parent outside the snapshot)? */
  alive?: (pid: number) => boolean;
};

export type Config = {
  /** A managed test server nobody used for this long stops. */
  serverIdleMin: number;
  /** A test server whose chat is gone stops once unused this long. */
  orphanMin: number;
  /** Looks in a row a leftover shell, build or browser must sit still before it stops. */
  stillLooks: number;
  /** CPU a job may use between two looks and still count as doing nothing. */
  busyCpuMs: number;
  /** Under this much free memory the guard steps in. */
  memFloorMb: number;
  /** New heavy jobs start again once free memory is this far above the floor. */
  memBackMb: number;
  /** The Helper's own pid: never part of anything it stops. */
  selfPid: number;
};
export const DEFAULTS: Config = { serverIdleMin: 5, orphanMin: 1, stillLooks: 2, busyCpuMs: 2000, memFloorMb: 3072, memBackMb: 1024, selfPid: 0 };

export type JobKind = "server" | "build" | "gradle" | "java" | "browser" | "bash";
export const HEAVY_KINDS: JobKind[] = ["server", "build", "gradle", "browser"];
export type Job = {
  key: string; kind: JobKind; pid: number; pids: number[];
  /** The programs above it, nearest first (who started it). */
  up: number[]; port: number | null; mb: number; cpuMs: number; startMs: number;
  /** The live chat program it belongs to, or null. */
  owner: number | null; session: string | null; label: string | null;
  /** Started by a chat or labelled: the guard may stop it. J's own are shown only. */
  managed: boolean; orphan: boolean; inUse: boolean; keep: boolean;
  /** When it was last used (a connection or CPU); minutes it has sat still. */
  lastUsed: number; stillLooks: number;
};
export type Stop = { pid: number; key: string; kind: JobKind; mb: number; why: string };
/** What the guard keeps from one look to the next: per job, when it was last used and its CPU then. */
export type Memo = { jobs: Record<string, { lastUsed: number; cpuMs: number; still: number; owner: number | null }>; paused: boolean };
export const freshMemo = (): Memo => ({ jobs: {}, paused: false });

export type Decision = { jobs: Job[]; stops: Stop[]; memo: Memo; paused: boolean; low: boolean };

const STARTER_NAME = /^(cmd|powershell|pwsh|bash|sh|node)\.exe$/i;
const STARTER_CMD = /\bnext\b|\bnpm\b|\bnpx\b|start-server|gradlew?\b/i;
const BROWSER_NAME = /^(chrome|chromium|msedge|firefox|headless_shell|chrome-headless-shell)\.exe$/i;
const portIn = (cmd: string | null) => Number(((cmd ?? "").match(/(?:-p|--port)[\s=]+(\d{2,5})\b/) || (cmd ?? "").match(/\bPORT=(\d{2,5})\b/) || [])[1]) || null;

/** The kind of heavy job one process is, or null. Pure; exported for the test. */
export function kindOf(p: Program): JobKind | null {
  const n = p.name.toLowerCase(), c = p.cmd ?? "";
  const script = nodeScript(p);
  if (script && /(?:^|[\\/])next[\\/]dist[\\/]server[\\/]lib[\\/]start-server(?:\.js)?$/i.test(script.path)) return "server";
  if (script && /(?:^|[\\/])next(?:\.js)?$/i.test(script.path)) {
    if (/^(dev|start)$/i.test(script.arg)) return "server";
    if (/^build$/i.test(script.arg)) return "build";
  }
  if (/^javaw?\.exe$/.test(n)) return /gradle/i.test(c) ? "gradle" : "java";
  if (BROWSER_NAME.test(n) && (/headless[_-]shell/.test(n) || /(?:^|\s)--?headless(?:=|\s|$)/i.test(c))) return "browser";
  if (n === "bash.exe" && /shell-snapshots/i.test(c)) return "bash";
  return null;
}

/** Labels lanes write name a chat by session id, the app's chat id, or the code word in the chat's name. */
export function chatOfLabel(sessions: Session[], label: Label): Session | null {
  const ids = [label.session_id, label.session, label.chat].filter((v): v is string => typeof v === "string" && !!v.trim()).map((v) => v.trim());
  for (const id of ids) { const hit = sessions.find((s) => s.sessionId === id || s.chat === id); if (hit) return hit; }
  for (const id of ids) {
    if (!/^[A-Za-z0-9_-]{2,40}$/.test(id) || /^local_/.test(id)) continue;
    const word = new RegExp("(^|[\\s:])" + id.replace(/[-_]/g, "[-_]") + "(?=$|[\\s:,.])", "i");
    const hit = sessions.find((s) => word.test(s.name));
    if (hit) return hit;
  }
  return null;
}

/** Every heavy job and chat shell as one tree each (its starter, the job, everything under it). */
export function findJobs(snap: Snapshot, selfPid = 0): Omit<Job, "lastUsed" | "stillLooks" | "inUse">[] {
  const { procs, sessions, labels, socks } = snap;
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const kids = new Map<number, Proc[]>();
  for (const p of procs) { const l = kids.get(p.ppid) ?? []; l.push(p); kids.set(p.ppid, l); }
  // a pid Windows gave again to a newer program is not the parent
  const parentOf = (p: Proc) => { const q = byPid.get(p.ppid); return q && q.pid !== p.pid && q.startMs <= p.startMs ? q : null; };
  const parentGone = (p: Proc) => !parentOf(p) && !(snap.alive?.(p.ppid) ?? false);
  const liveChats = new Set(sessions.filter((s) => { const p = byPid.get(s.pid); return !!p && isChatProgram(p); }).map((s) => s.pid));
  for (const p of procs) if (isChatProgram(p)) liveChats.add(p.pid);
  const realKids = (p: Proc) => (kids.get(p.pid) ?? []).filter((k) => k.pid !== p.pid && k.startMs >= p.startMs && !/^conhost\.exe$/i.test(k.name));
  const kindBy = new Map<number, JobKind>();
  for (const p of procs) { const k = kindOf(p); if (k) kindBy.set(p.pid, k); }
  // tops: a heavy process with no heavy process above it (a server's workers, a browser's renderers, a shell's subshells)
  const heavyAbove = (p: Proc) => { for (let q = parentOf(p), i = 0; q && i < 64; q = parentOf(q), i++) if (kindBy.has(q.pid) && (kindBy.get(q.pid) !== "bash" || kindBy.get(p.pid) === "bash")) return true; return false; };
  const tops = procs.filter((p) => kindBy.has(p.pid) && kindBy.get(p.pid) !== "bash" && !heavyAbove(p));
  const out: Omit<Job, "lastUsed" | "stillLooks" | "inUse">[] = [];
  const taken = new Set<number>();
  const tree = (root: Proc) => {
    const all: Proc[] = [], seen = new Set<number>(), walk = [root];
    while (walk.length) { const p = walk.pop()!; if (seen.has(p.pid)) continue; seen.add(p.pid); all.push(p); walk.push(...realKids(p)); }
    return all;
  };
  const place = (top: Proc, kind: JobKind, climb: boolean) => {
    let root = top;
    if (climb) for (let q = parentOf(root), i = 0; q && i < 8 && !liveChats.has(q.pid) && !isChatProgram(q) && STARTER_NAME.test(q.name) && STARTER_CMD.test(q.cmd ?? "") && realKids(q).length <= 1; q = parentOf(q), i++) root = q;
    const all = tree(root);
    if (all.some((p) => p.pid === selfPid || liveChats.has(p.pid))) return;
    const pids = all.map((p) => p.pid);
    for (const p of pids) taken.add(p);
    const ports = new Set<number>();
    for (const p of all) { const n = portIn(p.cmd); if (n) ports.add(n); }
    for (const s of socks) if (s.state === "Listen" && pids.includes(s.pid)) ports.add(s.port);
    const up: Proc[] = [];
    for (let q = parentOf(root), i = 0; q && i < 64; q = parentOf(q), i++) up.push(q);
    if (up.some((q) => q.pid === selfPid)) return; // the Helper's own jobs are the Helper's business
    const label = labels.find((l) => pids.includes(Number(l.pid)) || up.some((q) => q.pid === Number(l.pid) && !isChatProgram(q)))
      || labels.find((l) => l.port && ports.has(Number(l.port)) && (l.session_id || l.session || l.chat));
    let owner = up.find((q) => liveChats.has(q.pid) || isChatProgram(q))?.pid ?? null;
    if (owner === null && label) owner = chatOfLabel(sessions, label)?.pid ?? null;
    const keepUntil = Number(label?.keepUntil) || 0;
    const gone = parentGone(root);
    const underChat = up.some((q) => isChatProgram(q));
    // A standalone JVM could be the user's game. Only lane-owned or labelled JVMs are jobs.
    if (kind === "java" && !underChat && !label) return;
    out.push({
      key: `${kind}:${root.pid}@${root.startMs}`, kind, pid: root.pid, pids, up: up.map((q) => q.pid), port: [...ports].sort((a, b) => a - b)[0] ?? null,
      mb: Math.round(all.reduce((a, p) => a + p.mb, 0)), cpuMs: all.reduce((a, p) => a + p.cpuMs, 0), startMs: top.startMs,
      owner, session: typeof label?.session === "string" ? label.session : null, label: label?.file ?? null,
      // a job counts as a chat's when a chat is above it, a label names it, or its starter is gone (a gradle daemon always
      // outlives its starter, so it counts only when labelled or once seen under a chat)
      managed: !!label || underChat || owner !== null || (gone && kind !== "gradle"),
      orphan: owner === null && (gone || !!label),
      keep: !!label?.keep && (!keepUntil || keepUntil > snap.now),
    });
  };
  for (const top of tops) if (!taken.has(top.pid)) place(top, kindBy.get(top.pid)!, true);
  // chat shells: the top shell of each, when no heavy job already holds it
  for (const p of procs) {
    if (kindBy.get(p.pid) !== "bash" || taken.has(p.pid) || heavyAbove(p)) continue;
    const all = tree(p);
    if (all.some((q) => taken.has(q.pid))) continue; // a shell running a server or build goes with that job
    place(p, "bash", false);
  }
  return out;
}

/** One look: the jobs with how long each sat still, what to stop, and whether new heavy jobs must wait for memory. */
export function decide(snap: Snapshot, memo: Memo, cfg: Config = DEFAULTS): Decision {
  const now = snap.now;
  const nextJobs: Memo["jobs"] = {};
  const jobs: Job[] = findJobs(snap, cfg.selfPid).map((j) => {
    const before = memo.jobs[j.key];
    const cpuDelta = before ? j.cpuMs - before.cpuMs : Infinity;
    const busy = cpuDelta > cfg.busyCpuMs;
    const connected = j.kind === "server" && snap.socks.some((s) => s.state === "Established" && j.pids.includes(s.pid) && (j.port === null || s.port === j.port));
    // first sight counts as used now: its past is not known
    const lastUsed = !before || busy || connected ? now : before.lastUsed;
    const stillLooks = !before || busy || connected ? 0 : before.still + 1;
    // a job whose chat was seen keeps that chat: once the chat is gone, the job is an orphan
    let owner = j.owner, orphan = j.orphan;
    if (owner === null && before?.owner) orphan = true;
    if (owner !== null && j.managed) orphan = false;
    nextJobs[j.key] = { lastUsed, cpuMs: j.cpuMs, still: stillLooks, owner: owner ?? before?.owner ?? null };
    const managed = j.managed || !!before?.owner;
    return { ...j, owner, managed, orphan: orphan && managed, inUse: connected || busy, lastUsed, stillLooks };
  });

  const stops: Stop[] = [];
  const stop = (j: Job, why: string) => { if (!stops.some((s) => s.key === j.key)) stops.push({ pid: j.pid, key: j.key, kind: j.kind, mb: j.mb, why }); };
  const unusedMin = (j: Job) => (now - j.lastUsed) / 60_000;
  for (const j of jobs) {
    if (!j.managed || j.keep || j.kind === "java") continue;
    if (j.kind === "server") {
      if (j.orphan && unusedMin(j) >= cfg.orphanMin) stop(j, `test server${j.port ? ` on port ${j.port}` : ""}: its chat is gone`);
      else if (unusedMin(j) >= cfg.serverIdleMin) stop(j, `test server${j.port ? ` on port ${j.port}` : ""}: no use for ${Math.floor(unusedMin(j))} min`);
    } else if (j.orphan && j.stillLooks >= cfg.stillLooks) {
      stop(j, `${j.kind === "bash" ? "bash shell" : j.kind === "browser" ? "headless browser" : j.kind}: its chat is gone and it sits still`);
    }
  }

  // memory: under the floor, the largest test server nobody is using goes first (one a look), and heavy starts wait
  const low = snap.freeMb > 0 && snap.freeMb < cfg.memFloorMb;
  const paused = low || (memo.paused && snap.freeMb < cfg.memFloorMb + cfg.memBackMb);
  if (low) {
    const freed = stops.reduce((a, s) => a + s.mb, 0);
    if (snap.freeMb + freed < cfg.memFloorMb) {
      const pick = jobs.filter((j) => j.kind === "server" && j.managed && !j.keep && !j.inUse && !stops.some((s) => s.key === j.key)).sort((a, b) => b.mb - a.mb)[0];
      if (pick) stop(pick, `test server${pick.port ? ` on port ${pick.port}` : ""}, ${pick.mb} MB: memory low (${snap.freeMb} MB free, floor ${cfg.memFloorMb} MB)`);
    }
  }
  return { jobs, stops, memo: { jobs: nextJobs, paused }, paused, low };
}
