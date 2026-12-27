/**
 * 🛡 PCGUARD: the heavy-job line. Builds, gradle, test servers and headless browsers start only while fewer than
 * `slots` heavy jobs run on the PC (default 2), first come, first served; the rest wait their turn, and the Builder's
 * "Running on this PC" shows who waits. While memory is under the guard's floor nobody new starts.
 *
 * A heavy job the guard sees running that never asked (a chat that does not use the line) still takes a slot: the
 * line counts what really runs, not only who asked. A waiting ticket that stops asking for two minutes has gone away;
 * a granted ticket ends with its pid, on done(), or after `holdMs` with no pid.
 *
 * 🚦 HOLDFIX (16 Dec, J: "our chats are stuck, fix"): a chat's ticket carries the chat program's pid, which lives on
 * while the chat sits idle, so two idle chats held the line for 113 and 98 minutes. Now a granted ticket also ends:
 *   · when the job's own child pid (`child`, sent with the ask or later with the id) has ended;
 *   · when it is past its kind's limit (KIND_MIN) and the guard's looks saw no CPU under its holder for IDLE_MS
 *     (observe(), fed by the guard after each look). Never by the holder's pid alone.
 *
 * 🧹 SLOTSPLIT (27 Dec, the swarm jam): two more ways a turn was held for nothing.
 *   · A dev server that stays up all day is not a build: a server's turn takes a slot only for its first SERVER_START_MS
 *     (the compile burst), and one running without a ticket takes none (guard.ts). The memory floor still covers both.
 *   · A runner that never exits (run-opus-swarm.mjs) and always has some child busy looked "busy" forever, so a turn it
 *     forgot was never stale. The guard now also says whether the holder runs the kind of work the turn is for; none seen
 *     for REAP_MS and the turn is given back, whatever else the holder does.
 * done({id}) or done({lane}) frees a turn from anywhere (the coordinator's `heavy-lock.mjs free <id|lane>`), and the
 * view names each ticket's id, pid, lane and how long its holder has run nothing.
 *
 * Pure apart from the clock and `alive` given to it. Asked over HTTP: POST /pc/heavy {kind, what, pid} → {id, go,
 * place, why}; ask again with the id until go; POST /pc/heavy/done {id} when finished (helper/pcguard/heavy.mjs does all three).
 */
import { HEAVY_KINDS, type JobKind } from "./decide.ts";

export type Ticket = {
  id: string; kind: JobKind; what: string; pid: number | null; asked: number; seen: number; granted: number | null;
  /** 🚦 HOLDFIX: the chat's code word (sent, or the "LANE: " in front of what), the job's own process, the last look that
      saw CPU under the holder and the last look at all (null: the guard has not looked since the turn began). */
  lane: string | null; child: number | null; busyAt: number; lookAt: number | null;
  /** 🧹 SLOTSPLIT: the last look that saw this turn's own kind of work under its holder. */
  workAt: number;
};
export type Answer = { ok: true; id: string; go: boolean; place: number; why: "" | "full" | "memory"; slots: number; running: number };
export type RunningView = { chat?: string | null; id: string; kind: JobKind; what: string; lane: string | null; pid: number | null; child: number | null; forMin: number; idleMin: number | null; stale: boolean };
export type WaitingView = { chat?: string | null; id: string; kind: JobKind; what: string; lane: string | null; pid: number | null; waitedMin: number };
export type QueueView = { slots: number; used: number; running: RunningView[]; waiting: WaitingView[] };
export type QueueDeps = {
  slots(): number;
  /** Free memory under the floor: nobody new starts. */
  paused(): boolean;
  /** Heavy jobs running now that hold no ticket (the guard's last look). */
  outside(granted: Ticket[]): number;
  alive(pid: number): boolean;
  clock(): number;
  /** 🧹 SLOTSPLIT: a leaked turn was given back (for the log). */
  reaped?(t: Ticket): void;
};

export const LOST_MS = 2 * 60_000;
export const HOLD_MS = 30 * 60_000;
export const SLOTS_DEFAULT = 2;
/** 🚦 HOLDFIX: a turn this old (minutes, by kind) whose holder ran nothing for IDLE_MS is given back. */
export const KIND_MIN: Record<string, number> = { build: 20, gradle: 30, browser: 20, server: 60 };
export const IDLE_MS = 10 * 60_000;
/** 🧹 SLOTSPLIT: a turn whose holder ran none of its kind of work for this long was leaked: given back. */
export const REAP_MS = 15 * 60_000;
/** 🧹 SLOTSPLIT: a server's turn takes a slot only while it starts and first compiles. */
export const SERVER_START_MS = 3 * 60_000;
const kindMin = (k: string) => KIND_MIN[k] ?? 30;
const laneOf = (lane: unknown, what: string) => {
  const l = typeof lane === "string" ? lane : /^([A-Za-z][A-Za-z0-9_-]{0,23}):\s/.exec(what)?.[1] ?? "";
  return l.trim().toUpperCase().slice(0, 24) || null;
};
const pidIn = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");

export class HeavyQueue {
  private readonly line: Ticket[] = [];
  private n = 0;
  private readonly deps: QueueDeps;
  constructor(deps: QueueDeps) { this.deps = deps; }

  private tidy(now: number) {
    for (let i = this.line.length - 1; i >= 0; i--) {
      const t = this.line[i]!;
      if (this.gone(t, now)) this.line.splice(i, 1);
    }
  }
  private gone(t: Ticket, now: number) {
    if (t.granted === null) return now - t.seen > LOST_MS;
    if (t.child !== null && !this.deps.alive(t.child)) return true;
    if (t.pid === null) return now - t.granted > HOLD_MS;
    if (!this.deps.alive(t.pid)) return true;
    if (this.leaked(t)) { this.deps.reaped?.(t); return true; }
    return this.stale(t, now);
  }
  /** 🧹 SLOTSPLIT: by the guard's looks, never by time alone (a guard that cannot read the PC reaps nothing). */
  private leaked(t: Ticket) { return t.lookAt !== null && t.lookAt - t.workAt >= REAP_MS; }
  /** 🚦 HOLDFIX: past its kind's limit and the guard's looks saw its holder run nothing for IDLE_MS. */
  private stale(t: Ticket, now: number) {
    if (t.granted === null || t.lookAt === null) return false;
    return now - t.granted > kindMin(t.kind) * 60_000 && t.lookAt - t.busyAt >= IDLE_MS;
  }
  /** 🚦 HOLDFIX: after each look, the guard says which holders' processes used CPU (true) or not (false); a holder it
      could not see is left out and keeps its time. `work` (🧹 SLOTSPLIT) says the same per ticket id for that turn's own
      kind of work; a ticket it leaves out goes by `busy`. */
  observe(busy: Map<number, boolean>, work?: Map<string, boolean>) {
    const now = this.deps.clock();
    for (const t of this.line) {
      if (t.granted === null) continue;
      const b = t.child !== null && busy.has(t.child) ? busy.get(t.child) : t.pid !== null ? busy.get(t.pid) : undefined;
      if (b === undefined) continue;
      t.lookAt = now;
      if (b) t.busyAt = now;
      if (work?.get(t.id) ?? b) t.workAt = now;
    }
    this.tick();
  }
  /** 🚦 HOLDFIX: the pids the guard should watch: each turn's holder and its job's own process. */
  holders(): number[] { return [...new Set(this.granted().flatMap((t) => [t.pid, t.child]).filter((p): p is number => p !== null))]; }
  /** 🧹 SLOTSPLIT: the turns the guard should look for work under. */
  turns(): { id: string; kind: JobKind; pid: number | null; child: number | null }[] { return this.granted().map(({ id, kind, pid, child }) => ({ id, kind, pid, child })); }
  private granted() { return this.line.filter((t) => t.granted !== null); }
  /** 🧹 SLOTSPLIT: a server past its start no longer takes a slot. */
  private takesSlot(t: Ticket) { return t.kind !== "server" || this.deps.clock() - t.granted! < SERVER_START_MS; }
  private used() { const g = this.granted().filter((t) => this.takesSlot(t)); return g.length + Math.max(0, this.deps.outside(g)); }
  /** Lets in whoever is first while there is room. */
  private admit(now: number) {
    if (this.deps.paused()) return;
    for (const t of this.line) {
      if (t.granted !== null) continue;
      if (this.used() >= Math.max(1, this.deps.slots())) return;
      t.granted = now; t.busyAt = now; t.workAt = now; t.lookAt = null;
    }
  }

  /** A new ask (no id) joins the line; an ask with an id is the same job asking again. */
  ask(body: unknown): Answer | { ok: false; status: number; error: string } {
    const b = (body ?? {}) as { id?: unknown; kind?: unknown; what?: unknown; pid?: unknown; child?: unknown; lane?: unknown };
    const now = this.deps.clock();
    this.tidy(now);
    let t = typeof b.id === "string" ? this.line.find((x) => x.id === b.id) : undefined;
    if (!t) {
      const kind = HEAVY_KINDS.includes(b.kind as JobKind) ? (b.kind as JobKind) : null;
      if (!kind) return { ok: false, status: 400, error: `kind must be one of ${HEAVY_KINDS.join(", ")}` };
      const what = text(b.what, 80) || kind;
      t = { id: `h${now.toString(36)}${(++this.n).toString(36)}`, kind, what, pid: pidIn(b.pid), asked: now, seen: now, granted: null, lane: laneOf(b.lane, what), child: null, busyAt: now, lookAt: null, workAt: now };
      this.line.push(t);
    }
    // 🚦 HOLDFIX: the job's own process, sent with the ask or later with the id; the turn ends with it
    const child = pidIn(b.child);
    if (child !== null && child !== t.child) { t.child = child; t.busyAt = now; t.workAt = now; }
    t.seen = now;
    this.admit(now);
    const waiting = this.line.filter((x) => x.granted === null);
    const place = t.granted !== null ? 0 : waiting.indexOf(t) + 1;
    return { ok: true, id: t.id, go: t.granted !== null, place, why: t.granted !== null ? "" : this.deps.paused() ? "memory" : "full", slots: Math.max(1, this.deps.slots()), running: this.used() };
  }

  /** {id}: that ticket; {lane}: every ticket of that chat (🚦 HOLDFIX: the coordinator frees a stuck turn). */
  done(body: unknown): { ok: true; gone: boolean; freed: string[] } {
    const b = (body ?? {}) as { id?: unknown; lane?: unknown };
    const lane = typeof b.lane === "string" && b.lane.trim() ? b.lane.trim().toUpperCase() : null;
    const freed: string[] = [];
    for (let i = this.line.length - 1; i >= 0; i--) {
      const t = this.line[i]!;
      if ((typeof b.id === "string" && t.id === b.id) || (lane !== null && t.lane === lane)) { freed.unshift(t.id); this.line.splice(i, 1); }
    }
    this.admit(this.deps.clock());
    return { ok: true, gone: freed.length === 0, freed };
  }

  /** After each look of the guard: room may have opened. */
  tick() { const now = this.deps.clock(); this.tidy(now); this.admit(now); }

  view(): QueueView {
    const now = this.deps.clock();
    const min = (t: number) => Math.max(0, Math.floor((now - t) / 60_000));
    return {
      slots: Math.max(1, this.deps.slots()), used: this.used(),
      running: this.granted().map((t) => ({
        id: t.id, kind: t.kind, what: t.what, lane: t.lane, pid: t.pid, child: t.child, forMin: min(t.granted!),
        idleMin: t.lookAt === null ? null : Math.max(0, Math.floor((t.lookAt - t.busyAt) / 60_000)),
        stale: t.lookAt !== null && t.lookAt - t.busyAt >= IDLE_MS,
      })),
      waiting: this.line.filter((t) => t.granted === null).map((t) => ({ id: t.id, kind: t.kind, what: t.what, lane: t.lane, pid: t.pid, waitedMin: min(t.asked) })),
    };
  }
}
