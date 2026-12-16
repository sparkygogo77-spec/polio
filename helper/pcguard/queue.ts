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
};

export const LOST_MS = 2 * 60_000;
export const HOLD_MS = 30 * 60_000;
export const SLOTS_DEFAULT = 2;
/** 🚦 HOLDFIX: a turn this old (minutes, by kind) whose holder ran nothing for IDLE_MS is given back. */
export const KIND_MIN: Record<string, number> = { build: 20, gradle: 30, browser: 20, server: 60 };
export const IDLE_MS = 10 * 60_000;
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
    return this.stale(t, now);
  }
  /** 🚦 HOLDFIX: past its kind's limit and the guard's looks saw its holder run nothing for IDLE_MS. */
  private stale(t: Ticket, now: number) {
    if (t.granted === null || t.lookAt === null) return false;
    return now - t.granted > kindMin(t.kind) * 60_000 && t.lookAt - t.busyAt >= IDLE_MS;
  }
  /** 🚦 HOLDFIX: after each look, the guard says which holders' processes used CPU (true) or not (false); a holder it
      could not see is left out and keeps its time. */
  observe(busy: Map<number, boolean>) {
    const now = this.deps.clock();
    for (const t of this.line) {
      if (t.granted === null) continue;
      const b = t.child !== null && busy.has(t.child) ? busy.get(t.child) : t.pid !== null ? busy.get(t.pid) : undefined;
      if (b === undefined) continue;
      t.lookAt = now;
      if (b) t.busyAt = now;
    }
    this.tick();
  }
  /** 🚦 HOLDFIX: the pids the guard should watch: each turn's holder and its job's own process. */
  holders(): number[] { return [...new Set(this.granted().flatMap((t) => [t.pid, t.child]).filter((p): p is number => p !== null))]; }
  private granted() { return this.line.filter((t) => t.granted !== null); }
  private used() { const g = this.granted(); return g.length + Math.max(0, this.deps.outside(g)); }
  /** Lets in whoever is first while there is room. */
  private admit(now: number) {
    if (this.deps.paused()) return;
    for (const t of this.line) {
      if (t.granted !== null) continue;
      if (this.used() >= Math.max(1, this.deps.slots())) return;
      t.granted = now; t.busyAt = now; t.lookAt = null;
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
      t = { id: `h${now.toString(36)}${(++this.n).toString(36)}`, kind, what, pid: pidIn(b.pid), asked: now, seen: now, granted: null, lane: laneOf(b.lane, what), child: null, busyAt: now, lookAt: null };
      this.line.push(t);
    }
    // 🚦 HOLDFIX: the job's own process, sent with the ask or later with the id; the turn ends with it
    const child = pidIn(b.child);
    if (child !== null && child !== t.child) { t.child = child; t.busyAt = now; }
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
