/**
 * 🫀 HELPERSTEADY: asks the reading thread and never waits long for it. A read is wanted again every few seconds, so when
 * the PC is busy and a new one is not ready within `waitMs`, the last one is given and the new one is there for the next ask.
 * After J changed something (`wrote()`) the next read is always a new one. A thread that dies is started again.
 */
import { Worker } from "node:worker_threads";
import type { JobName } from "./jobs.ts";

export type Read = { text: string; bad: boolean };
type Reply = { id: number; text?: string; bad?: boolean; value?: unknown; error?: string };
type Wait = { done: (r: Reply) => void; fail: (e: Error) => void };

/** Answers kept to give when a new one is slow. */
const MOST_KEPT = 24;

export class Reader {
  private w: Worker | null = null;
  private seq = 0;
  private gen = 0;
  private readonly waits = new Map<number, Wait>();
  private readonly last = new Map<string, Read & { gen: number; at: number }>();
  private readonly going = new Map<string, { gen: number; p: Promise<Read> }>();
  private readonly o: { waitMs: number; keepMs: number };
  // 🧊 HELPERHANG: 750 ms, so a busy PC's answer (the last read) still reaches the Builder within a second.
  constructor(o: Partial<Reader["o"]> = {}) { this.o = { waitMs: 750, keepMs: 120_000, ...o }; }

  private thread(): Worker {
    if (this.w) return this.w;
    const w = new Worker(new URL("./worker.ts", import.meta.url));
    w.unref();
    const gone = (why: string) => { if (this.w !== w) return; this.w = null; for (const x of this.waits.values()) x.fail(new Error(why)); this.waits.clear(); };
    w.on("message", (r: Reply) => { const x = this.waits.get(r.id); this.waits.delete(r.id); if (!x) return; if (r.error !== undefined) x.fail(new Error(r.error)); else x.done(r); });
    w.on("error", (e) => gone(`the reading thread stopped: ${(e as Error).message}`));
    w.on("exit", () => gone("the reading thread stopped"));
    return (this.w = w);
  }
  private ask(name: JobName, arg: unknown): Promise<Reply> {
    return new Promise((done, fail) => { const id = ++this.seq; const w = this.thread(); this.waits.set(id, { done, fail }); w.postMessage({ id, name, arg }); });
  }

  /** J changed something through the Helper: what was read before it no longer counts. */
  wrote() { this.gen++; }

  async read(name: JobName, arg: unknown): Promise<Read> {
    const key = `${name} ${JSON.stringify(arg)}`, gen = this.gen;
    let g = this.going.get(key);
    if (!g || g.gen !== gen) {
      const p = this.ask(name, arg).then((r) => {
        const v = { text: r.text ?? "null", bad: !!r.bad };
        if ((this.last.get(key)?.gen ?? -1) <= gen) { this.last.delete(key); this.last.set(key, { ...v, gen, at: Date.now() }); }
        /* ⚡ ROWSONLY: each read of the chats asks with another tag, so the oldest answers go instead of piling up. */
        for (const k of this.last.keys()) { if (this.last.size <= MOST_KEPT) break; this.last.delete(k); }
        return v;
      }).finally(() => { if (this.going.get(key)?.p === p) this.going.delete(key); });
      p.catch(() => { /* whoever waits hears it */ });
      this.going.set(key, (g = { gen, p }));
    }
    const was = this.last.get(key);
    if (!was || was.gen !== gen || Date.now() - was.at > this.o.keepMs) return g.p;
    let t: ReturnType<typeof setTimeout> | undefined;
    try { return await Promise.race([g.p.catch(() => was), new Promise<Read>((r) => { t = setTimeout(() => r(was), this.o.waitMs); })]); } finally { clearTimeout(t); }
  }
  async value<T>(name: JobName, arg: unknown): Promise<T> { return (await this.ask(name, arg)).value as T; }
  close() { const w = this.w; this.w = null; for (const x of this.waits.values()) x.fail(new Error("the Helper is closing")); this.waits.clear(); void w?.terminate(); }
}
