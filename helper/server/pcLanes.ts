import { dirname, join } from "node:path";
import { findJobs, type Proc } from "../pcguard/decide.ts";
import { chatSessions, readSeats } from "../pcguard/programs.ts";
import { applyProcesses, type Apply, type ProcessAction } from "../pcguard/control.ts";
import type { PcGuard } from "../pcguard/guard.ts";
import { RESTED_MIN, pairRuns, runName } from "./chatsNow.ts";

type Scan = NonNullable<Awaited<ReturnType<PcGuard["scanLanes"]>>>;
type Guard = Pick<PcGuard, "scanLanes"> & Partial<Pick<PcGuard, "forget">>;
const fail = (status: number, error: string) => ({ ok: false as const, status, error });
/** A chat's title in its desktop app, "" when it has none. Only the name shown: who may be stopped never depends on it. */
export type TitleOf = (chat: string | null, sessionId: string | null) => string;
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 120);

/** The process graph and session identifiers stay local. Only row fields leave this module. */
function inventory(scan: Scan, seats: ReturnType<typeof readSeats>, paused: Set<string>, titleOf: TitleOf) {
  const { procs, now } = scan;
  const sessions = chatSessions(procs, scan.sessions, seats);
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const jobs = findJobs({ ...scan, sessions, freeMb: 0, totalMb: 0 }, -1);
  const coordinators = new Set(sessions.filter((s) => s.coord).map((s) => s.pid));
  const kids = new Map<number, Proc[]>();
  for (const p of procs) {
    if (seats.matches({ pid: p.pid })) coordinators.add(p.pid);
    const parent = byPid.get(p.ppid);
    if (!parent || parent.pid === p.pid || parent.startMs > p.startMs || /^conhost\.exe$/i.test(p.name)) continue;
    const children = kids.get(parent.pid) ?? [];
    children.push(p);
    kids.set(parent.pid, children);
  }
  const tree = (pid: number) => {
    const targets = new Set([byPid.get(pid)!]);
    for (const p of targets) for (const child of kids.get(p.pid) ?? []) targets.add(child);
    return [...targets];
  };
  const isCoord = (s: { pid: number }) => coordinators.has(s.pid);
  /* One dispatched run, one row: the chat's, with its dispatcher's memory and code. A coordinator's chat under a plain
     dispatcher keeps both: the dispatcher's row is the one that says why it cannot be stopped. */
  const into = pairRuns(sessions, (chat, by) => isCoord(chat) && !isCoord(by));
  const runBy = new Map([...into].map(([by, pid]) => [pid, sessions.find((s) => s.pid === by)!]));
  const rows = [...sessions, ...jobs].map((lane) => {
    const { pid, kind } = lane;
    const top = byPid.get(pid)!;
    const targets = tree(pid);
    const chat = "status" in lane ? lane : null;
    const by = runBy.get(pid);
    const from = "owner" in lane ? lane.owner : null, owner = from === null ? null : into.get(from) ?? from;
    const coord = coordinators.has(pid) || (!!by && isCoord(by));
    // Force only applies to the named PID. It cannot reach a coordinator through a parent.
    const blocked = targets.some((p) => p.pid <= 4 || p.pid === process.pid || p.pid === process.ppid ||
      !p.startMs || (p.pid !== pid && coordinators.has(p.pid)));
    const key = pid + "@" + top.startMs;
    /* Its dispatcher is up, so its run is not over, also between two turns. */
    const status = paused.has(key) ? "paused" : by && chat?.status === "idle" ? "running" : chat?.status ?? "running";
    const idleMin = status === "idle" && chat?.since ? Math.max(0, Math.floor((now - chat.since) / 60_000)) : 0;
    const idle = !!chat && idleMin >= RESTED_MIN && !coord && !blocked && targets.length === 1 &&
      !jobs.some((j) => j.owner === pid) && !(chat.sessionId && scan.helpers?.(chat.sessionId));
    const row = {
      pid, kind, name: clean((chat && titleOf(chat.chat, chat.sessionId)) || (chat ? (by ? runName(chat, by) : chat.name) : kind)), status: clean(status), idleMin, idle, coord, blocked, owner,
      startMs: top.startMs, port: "port" in lane ? lane.port : null, mb: "mb" in lane ? lane.mb : top.mb + (by ? byPid.get(by.pid)!.mb : 0),
    };
    return { row, targets, key, merged: into.has(pid) };
  });
  return rows;
}

/** Only installed behind local bearer authentication. No force flag is accepted on a sweep. */
export function pcLaneControl(lanesFile: string, guard: Guard, apply: Apply = applyProcesses, titles: () => TitleOf = () => () => "") {
  const paused = new Set<string>();
  let busy = false;
  return async (body: unknown) => {
    const b = body as { action?: unknown; pid?: unknown; force?: unknown; startMs?: unknown } | null;
    const action = b?.action;
    if (action !== "list" && action !== "stop-idle" && action !== "stop" && action !== "pause" && action !== "wake")
      return fail(400, "expected list, stop, stop-idle, pause or wake");
    const single = action !== "list" && action !== "stop-idle";
    if (!b || Object.keys(b).some((k) => !(single ? ["action", "pid", "force", "startMs"] : ["action"]).includes(k)) ||
        (single && (typeof b.pid !== "number" || !Number.isSafeInteger(b.pid) || b.pid <= 0 ||
          (b.force !== undefined && typeof b.force !== "boolean") || (b.startMs !== undefined && !Number.isSafeInteger(b.startMs)))))
      return fail(400, "invalid lane control parameters");
    if (busy) return fail(409, "another PC lane request is in progress");
    busy = true;
    try {
      const scan = await guard.scanLanes();
      if (!scan) return fail(503, "could not read running programs");
      const seats = readSeats(join(dirname(lanesFile), "seats.json"));
      if (!seats.readable) return fail(503, "cannot verify coordinator seats");
      const lanes = inventory(scan, seats, paused, action === "list" ? titles() : () => "");
      for (const k of paused) if (!lanes.some((l) => l.key === k)) paused.delete(k);
      if (action === "list") return { ok: true as const, now: scan.now, lanes: lanes.filter((l) => !l.merged).map((l) => l.row) };
      const selection = lanes.filter(({ row }) => action === "stop-idle" ? row.idle : row.pid === b.pid);
      if (single) {
        const row = selection[0]?.row;
        if (!row) return fail(404, "no such running lane");
        if (b.startMs !== undefined && b.startMs !== row.startMs) return fail(409, "the process has changed");
        if (row.blocked) return fail(409, "protected or unverified process tree");
        if (row.coord && b.force !== true) return fail(409, "coordinator requires an explicit force target");
      }
      const op: ProcessAction = action === "stop-idle" ? "stop" : action;
      const targets = selection.flatMap((l) => l.targets.map(({ pid, startMs }) => ({ pid, startMs })));
      if (targets.length && !await apply(op, targets)) return fail(409, "Windows could not verify or control the process tree");
      for (const t of targets) {
        const key = t.pid + "@" + t.startMs;
        if (op === "pause") paused.add(key); else paused.delete(key);
        if (op === "stop") guard.forget?.(t.pid);
      }
      const pids = selection.map((l) => l.row.pid);
      return { ok: true as const, action, pids, ...(op === "stop" ? { stopped: pids.length } : {}) };
    } catch {
      return fail(503, "PC lane control unavailable");
    } finally { busy = false; }
  };
}
