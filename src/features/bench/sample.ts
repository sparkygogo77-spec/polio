/**
 * 📊 BENCH: takes the snapshot the probes read (probes.ts): the Builder's half from the page itself,
 * the PC's half from the Polio Helper's `GET /bench`.
 *
 * Runs only while the Bench is open: `startSampler()` begins counting frames and long tasks, `stop()`
 * ends both, and nothing is fetched or counted after it. Reading only.
 */
import { HELPER_ORIGIN } from "@/features/agents/context";
import type { PcNow, Snapshot } from "./probes";

/** Why the PC half is empty: no Helper answered, or one answered that has no /bench yet. */
export type PcState = "ok" | "none" | "old";
const PC_WAIT_MS = 8000, NET_WINDOW_MS = 10_000, KEEP_MS = 6000;

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
function readPc(j: unknown): PcNow | null {
  const p = j as { ok?: unknown; at?: unknown; cores?: unknown; cpu?: unknown; memTotal?: unknown; memFree?: unknown; apps?: unknown } | null;
  if (!p || p.ok !== true || !num(p.memTotal) || !num(p.memFree) || !Array.isArray(p.apps)) return null;
  const apps = (p.apps as { name?: unknown; count?: unknown; cpu?: unknown; memBytes?: unknown; gpu?: unknown }[])
    .filter((a) => a && typeof a.name === "string" && num(a.memBytes))
    .map((a) => ({ name: String(a.name).slice(0, 60), count: num(a.count) ? a.count : 1, cpu: num(a.cpu) ? a.cpu : null, memBytes: a.memBytes as number, gpu: num(a.gpu) ? a.gpu : null }));
  /* 📊 BENCH2: the chat programs; a Helper from before BENCH2 sends none (null: "needs the Helper update"). */
  const raw = (j as { chats?: unknown }).chats;
  const chats = Array.isArray(raw)
    ? (raw as { chat?: unknown; name?: unknown; count?: unknown; cpu?: unknown; memBytes?: unknown; gpu?: unknown }[])
      .filter((c) => c && num(c.memBytes))
      .map((c) => ({ chat: typeof c.chat === "string" && c.chat ? c.chat.slice(0, 80) : null, name: typeof c.name === "string" ? c.name.slice(0, 120) : "", count: num(c.count) ? c.count : 1, cpu: num(c.cpu) ? c.cpu : null, memBytes: c.memBytes as number, gpu: num(c.gpu) ? c.gpu : null }))
    : null;
  return { at: num(p.at) ? p.at : Date.now(), cores: num(p.cores) ? p.cores : 1, cpu: num(p.cpu) ? p.cpu : null, memTotal: p.memTotal, memFree: p.memFree, apps, chats };
}

async function fetchPc(): Promise<{ pc: PcNow | null; state: PcState }> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PC_WAIT_MS);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/bench`, { cache: "no-store", signal: stop.signal });
    const pc = r.ok ? readPc(await r.json().catch(() => null)) : null;
    return pc ? { pc, state: "ok" } : { pc: null, state: "old" };
  } catch { return { pc: null, state: "none" }; } finally { clearTimeout(timer); }
}

type Mem = { usedJSHeapSize?: number; jsHeapSizeLimit?: number };

export type Sampler = { take(): Snapshot; pcState(): PcState | null; stop(): void };

export function startSampler(): Sampler {
  let on = true, raf = 0, last = performance.now();
  const frames: number[] = [];
  const long: { at: number; ms: number }[] = [];
  let pc: PcNow | null = null, state: PcState | null = null, asking = false;

  const tick = (t: number) => {
    if (!on) return;
    frames.push(t);
    while (frames.length && frames[0]! < t - KEEP_MS) frames.shift();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  let watch: PerformanceObserver | null = null;
  try {
    watch = new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push({ at: e.startTime, ms: e.duration }); });
    watch.observe({ type: "longtask" });
  } catch { watch = null; }

  const askPc = () => {
    if (asking || !on) return;
    asking = true;
    void fetchPc().then((r) => { if (on) { pc = r.pc; state = r.state; } }).finally(() => { asking = false; });
  };
  askPc();

  return {
    take() {
      const now = performance.now(), from = last, windowMs = now - from;
      last = now;
      askPc();
      /* A hidden tab draws no frames at all: that is the browser resting, not the Builder being slow. */
      const seen = typeof document !== "undefined" && !document.hidden && windowMs >= 300;
      const f = frames.filter((t) => t >= from);
      let worst = 0;
      for (let i = 1; i < f.length; i++) worst = Math.max(worst, f[i]! - f[i - 1]!);
      while (long.length && long[0]!.at + long[0]!.ms < from - KEEP_MS) long.shift();
      const blocked = long.filter((e) => e.at + e.ms >= from).reduce((n, e) => n + Math.max(0, Math.min(e.at + e.ms, now) - Math.max(e.at, from) - 50), 0);
      const mem = (performance as unknown as { memory?: Mem }).memory;
      const parts = (window as unknown as { __studioNodes?: () => unknown[] }).__studioNodes?.();
      const net = (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter((e) => e.responseEnd >= now - NET_WINDOW_MS);
      return {
        windowMs,
        fps: seen ? Math.max(0, f.length - 1) / (windowMs / 1000) : null,
        worstGapMs: seen && f.length > 1 ? worst : null,
        blockedMs: watch && seen ? blocked : null,
        heapUsed: num(mem?.usedJSHeapSize) && mem!.usedJSHeapSize! > 0 ? mem!.usedJSHeapSize! : null,
        heapLimit: num(mem?.jsHeapSizeLimit) && mem!.jsHeapSizeLimit! > 0 ? mem!.jsHeapSizeLimit! : null,
        dom: document.getElementsByTagName("*").length,
        parts: Array.isArray(parts) ? parts.length : null,
        netCount: net.length,
        netBytes: net.reduce((n, e) => n + (e.transferSize || 0), 0),
        pc,
      };
    },
    pcState: () => state,
    stop() { on = false; cancelAnimationFrame(raf); watch?.disconnect(); pc = null; },
  };
}
