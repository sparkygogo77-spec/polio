/**
 * 🛡 PCGUARD: the heavy-job line. Builds, gradle, test servers and headless browsers start only while fewer than
 * `slots` heavy jobs run on the PC (default 2), first come, first served; the rest wait their turn, and the Builder's
 * "Running on this PC" shows who waits. While memory is under the guard's floor nobody new starts.
 *
 * A heavy job the guard sees running that never asked (a chat that does not use the line) still takes a slot: the
 * line counts what really runs, not only who asked. A waiting ticket that stops asking for two minutes has gone away;
 * a granted ticket ends with its pid, on done(), or after `holdMs` with no pid.
 *
 * Pure apart from the clock and `alive` given to it. Asked over HTTP: POST /pc/heavy {kind, what, pid} → {id, go,
 * place, why}; ask again with the id until go; POST /pc/heavy/done {id} when finished (helper/pcguard/heavy.mjs does all three).
 */
import { HEAVY_KINDS, type JobKind } from "./decide.ts";

export type Ticket = { id: string; kind: JobKind; what: string; pid: number | null; asked: number; seen: number; granted: number | null };
export type Answer = { ok: true; id: string; go: boolean; place: number; why: "" | "full" | "memory"; slots: number; running: number };
export type QueueView = { slots: number; used: number; running: { kind: JobKind; what: string; forMin: number }[]; waiting: { kind: JobKind; what: string; waitedMin: number }[] };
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

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");

export class HeavyQueue {
  private readonly line: Ticket[] = [];
  private n = 0;
  private readonly deps: QueueDeps;
  constructor(deps: QueueDeps) { this.deps = deps; }

  private tidy(now: number) {
    for (let i = this.line.length - 1; i >= 0; i--) {
      const t = this.line[i]!;
      const gone = t.granted === null ? now - t.seen > LOST_MS : t.pid !== null ? !this.deps.alive(t.pid) : now - t.granted > HOLD_MS;
      if (gone) this.line.splice(i, 1);
    }
  }
  private granted() { return this.line.filter((t) => t.granted !== null); }
  private used() { const g = this.granted(); return g.length + Math.max(0, this.deps.outside(g)); }
  /** Lets in whoever is first while there is room. */
  private admit(now: number) {
    if (this.deps.paused()) return;
    for (const t of this.line) {
      if (t.granted !== null) continue;
      if (this.used() >= Math.max(1, this.deps.slots())) return;
      t.granted = now;
    }
  }

  /** A new ask (no id) joins the line; an ask with an id is the same job asking again. */
  ask(body: unknown): Answer | { ok: false; status: number; error: string } {
    const b = (body ?? {}) as { id?: unknown; kind?: unknown; what?: unknown; pid?: unknown };
    const now = this.deps.clock();
    this.tidy(now);
    let t = typeof b.id === "string" ? this.line.find((x) => x.id === b.id) : undefined;
    if (!t) {
      const kind = HEAVY_KINDS.includes(b.kind as JobKind) ? (b.kind as JobKind) : null;
      if (!kind) return { ok: false, status: 400, error: `kind must be one of ${HEAVY_KINDS.join(", ")}` };
      const pid = typeof b.pid === "number" && Number.isInteger(b.pid) && b.pid > 0 ? b.pid : null;
      t = { id: `h${now.toString(36)}${(++this.n).toString(36)}`, kind, what: text(b.what, 80) || kind, pid, asked: now, seen: now, granted: null };
      this.line.push(t);
    }
    t.seen = now;
    this.admit(now);
    const waiting = this.line.filter((x) => x.granted === null);
    const place = t.granted !== null ? 0 : waiting.indexOf(t) + 1;
    return { ok: true, id: t.id, go: t.granted !== null, place, why: t.granted !== null ? "" : this.deps.paused() ? "memory" : "full", slots: Math.max(1, this.deps.slots()), running: this.used() };
  }

  done(body: unknown): { ok: true; gone: boolean } {
    const id = (body as { id?: unknown } | null)?.id;
    const i = this.line.findIndex((t) => t.id === id);
    if (i >= 0) this.line.splice(i, 1);
    this.admit(this.deps.clock());
    return { ok: true, gone: i < 0 };
  }

  /** After each look of the guard: room may have opened. */
  tick() { const now = this.deps.clock(); this.tidy(now); this.admit(now); }

  view(): QueueView {
    const now = this.deps.clock();
    const min = (t: number) => Math.max(0, Math.floor((now - t) / 60_000));
    return {
      slots: Math.max(1, this.deps.slots()), used: this.used(),
      running: this.granted().map((t) => ({ kind: t.kind, what: t.what, forMin: min(t.granted!) })),
      waiting: this.line.filter((t) => t.granted === null).map((t) => ({ kind: t.kind, what: t.what, waitedMin: min(t.asked) })),
    };
  }
}
