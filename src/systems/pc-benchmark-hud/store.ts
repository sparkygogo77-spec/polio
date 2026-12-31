"use client";
import * as React from "react";
import { computeDelta, validPoint } from "./predictor";
import {
  DEFAULT_HUD_CONFIG,
  type BenchmarkDelta,
  type BenchmarkPoint,
  type HudWidgetConfig,
  type LiveHudFeed,
} from "./types";

const CONFIG_KEY = "polio.builder.pcHudConfig.v1";
const BENCH_KEY = "polio.builder.pcBenchmark.v1";
const FEED_URL = "http://127.0.0.1:47829/api/hud-feed";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadHudConfig(): HudWidgetConfig {
  const raw = readJson<HudWidgetConfig>(CONFIG_KEY, DEFAULT_HUD_CONFIG);
  const config = { ...DEFAULT_HUD_CONFIG };
  for (const key of Object.keys(config) as (keyof HudWidgetConfig)[]) {
    if (key === "corner") {
      if (["top-left", "top-right", "bottom-left", "bottom-right"].includes(raw.corner)) config.corner = raw.corner;
    } else if (typeof raw[key] === "boolean") config[key] = raw[key];
  }
  return config;
}

export function saveHudConfig(cfg: HudWidgetConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  } catch {}
}

interface StoredBench {
  before: BenchmarkPoint | null;
  after: BenchmarkPoint | null;
  history: { before: BenchmarkPoint; after: BenchmarkPoint; delta: BenchmarkDelta }[];
}

export function loadLocalBench(source: LiveHudFeed["source"] = "preview"): StoredBench {
  const b = readJson<StoredBench>(BENCH_KEY + "." + source, { before: null, after: null, history: [] });
  const before = validPoint(b.before) ? b.before : null;
  const after = before && validPoint(b.after) ? b.after : null;
  const history = source === "live" && Array.isArray(b.history)
    ? b.history.filter((h) => validPoint(h?.before) && validPoint(h?.after) && h.delta).slice(0, 20) : [];
  return { before, after, history };
}

function saveLocalBench(b: StoredBench, source: LiveHudFeed["source"]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BENCH_KEY + "." + source, JSON.stringify(b));
  } catch {}
}

function makePreviewFeed(bench: StoredBench, tick: number): LiveHudFeed {
  const wave = Math.sin(tick * 0.6);
  const cpu = Math.max(2, Math.round((7 + wave * 3.5) * 10) / 10);
  const optimized = Boolean(bench.after && (!bench.before || bench.after.at >= bench.before.at));
  const totalProcesses = optimized ? bench.after!.totalProcesses : 219;
  const usedRamGB = optimized ? Math.round(bench.after!.usedRamMB / 1024 * 10) / 10 : 9.6;
  const totalRamGB = 31;
  return {
    ok: true,
    source: "preview",
    at: Date.now(),
    totalProcesses,
    totalCpuPct: cpu,
    ramPct: optimized ? bench.after!.ramPct : Math.round((usedRamGB / totalRamGB) * 100),
    usedRamGB,
    totalRamGB,
    worthyProcs: optimized ? 0 : 8,
    worthyRamMB: optimized ? 0 : 218,
    topProcesses: [
      { name: "Brave Browser", memMB: 2740, cpuPct: Math.max(0.2, Math.round((1.4 + wave * 0.8) * 10) / 10), verdict: "keep" },
      { name: "Antigravity", memMB: 980, cpuPct: 0.6, verdict: "keep" },
      { name: "Discord", memMB: 860, cpuPct: 0.2, verdict: "optional" },
      { name: "Epic Games Launcher", memMB: optimized ? 0 : 83, cpuPct: 0, verdict: "worthy_opt" },
      { name: "Canon EOS Webcam Utility", memMB: optimized ? 0 : 74, cpuPct: 0, verdict: "worthy_opt" },
    ].filter((p) => p.memMB > 0),
    benchmark: bench,
  };
}

export function usePcHudFeed() {
  const [config, setConfigState] = React.useState<HudWidgetConfig>(DEFAULT_HUD_CONFIG);
  const [localBench, setLocalBench] = React.useState<StoredBench>({ before: null, after: null, history: [] });
  const [feed, setFeed] = React.useState<LiveHudFeed>(() => makePreviewFeed({ before: null, after: null, history: [] }, 0));
  const historySource = React.useRef<LiveHudFeed["source"]>("preview");
  const [cpuHistory, setCpuHistory] = React.useState<number[]>([6, 8, 7, 9, 6, 7]);
  const [ramHistory, setRamHistory] = React.useState<number[]>([31, 31, 31, 31, 31, 31]);

  React.useEffect(() => {
    setConfigState(loadHudConfig());
    const b = loadLocalBench();
    setLocalBench(b);
    setFeed(makePreviewFeed(b, 0));
  }, []);

  const updateConfig = React.useCallback((patch: Partial<HudWidgetConfig>) => {
    setConfigState((prev) => {
      const next = { ...prev, ...patch };
      saveHudConfig(next);
      return next;
    });
  }, []);

  React.useEffect(() => {
    let alive = true;
    let tick = 0;
    let active: AbortController | undefined;

    async function poll() {
      if (active) return;
      tick++;
      let nextFeed: LiveHudFeed | null = null;
      try {
        const ctrl = new AbortController();
        active = ctrl;
        const t = setTimeout(() => ctrl.abort(), 4000);
        try {
          const r = await fetch(FEED_URL, { signal: ctrl.signal, cache: "no-store" });
          if (r.ok) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const j = (await r.json()) as any;
            if (j && j.ok) {
              const m = j.metrics || j;
              const totRamMB = m.totalRamMB ?? (Number.isFinite(j.totalRamGB) ? j.totalRamGB * 1024 : NaN);
              const usedRamMB = m.usedRamMB ?? (Number.isFinite(j.usedRamGB) ? j.usedRamGB * 1024 : NaN);
              if (!validPoint({ ...m, totalRamMB: totRamMB, usedRamMB, worthyProcs: m.worthyProcs ?? 0, worthyRamMB: m.worthyRamMB ?? 0 })) {
                throw new Error("Incomplete PC telemetry");
              }
              const rawTop = Array.isArray(j.top) ? j.top : Array.isArray(j.topProcesses) ? j.topProcesses : [];
              const sb = j.benchmark;
              const localB = loadLocalBench("live");
              const localOverride = readJson(BENCH_KEY + ".live", null) !== null;
              nextFeed = {
                ok: true,
                source: "live",
                at: Number(j.at) || Date.now(),
                totalProcesses: Number(m.totalProcesses) || 0,
                totalCpuPct: Number(m.totalCpuPct) || 0,
                ramPct: Number(m.ramPct) || 0,
                usedRamMB, totalRamMB: totRamMB,
                usedRamGB: Math.round((usedRamMB / 1024) * 10) / 10,
                totalRamGB: Math.round(totRamMB / 1024),
                worthyProcs: Number(m.worthyProcs) || 0,
                worthyRamMB: Number(m.worthyRamMB) || 0,
                topProcesses: rawTop.filter(Boolean).map((t: any) => ({
                  name: String(t.name || ""),
                  memMB: Number(t.ramMB ?? t.memMB) || 0,
                  cpuPct: Number(t.cpuPct) || 0,
                  verdict: String(t.verdict || ""),
                })),
                benchmark: {
                  ...(localOverride ? localB : {
                    before: validPoint(sb?.before) ? sb.before : null,
                    after: validPoint(sb?.before) && validPoint(sb?.after) ? sb.after : null,
                    history: Array.isArray(sb?.history) ? sb.history : [],
                  }),
                  serverPred: sb?.predicted && (!localB.history.length || sb.completedRuns > 0)
                    ? { ...sb.predicted, completedRuns: sb.completedRuns, ramFactor: sb.calibration?.ramFactor }
                    : null,
                },
              };
            }
          }
        } finally {
          clearTimeout(t);
          active = undefined;
        }
      } catch {
        // Offline / PC Control Center not running -> seamless Builder preview mode
      }
      if (!alive) return;
      const resolved = nextFeed ?? makePreviewFeed(loadLocalBench(), tick);
      const changed = historySource.current !== resolved.source;
      historySource.current = resolved.source;
      setFeed(resolved);
      setCpuHistory((h) => [...(changed ? [] : h.slice(-23)), resolved.totalCpuPct]);
      setRamHistory((h) => [...(changed ? [] : h.slice(-23)), resolved.ramPct]);
    }

    void poll();
    const id = window.setInterval(() => { void poll(); }, 2500);
    return () => {
      alive = false;
      active?.abort();
      window.clearInterval(id);
    };
  }, []);

  const capturePoint = React.useCallback(
    (phase: "before" | "after", simulateAfterOpt = false) => {
      const point: BenchmarkPoint = {
        at: new Date().toISOString(),
        label: phase === "before" ? "Before Optimization" : "After Optimization",
        totalProcesses: simulateAfterOpt ? Math.max(120, feed.totalProcesses - Math.max(8, feed.worthyProcs)) : feed.totalProcesses,
        usedRamMB: feed.usedRamMB ?? Math.round((simulateAfterOpt ? Math.max(2, feed.usedRamGB - Math.max(0.22, feed.worthyRamMB / 1024)) : feed.usedRamGB) * 1024),
        totalRamMB: feed.totalRamMB ?? Math.round(feed.totalRamGB * 1024),
        ramPct: simulateAfterOpt ? Math.max(10, feed.ramPct - 1) : feed.ramPct,
        totalCpuPct: simulateAfterOpt ? Math.max(1, Math.round((feed.totalCpuPct - 1.2) * 10) / 10) : feed.totalCpuPct,
        worthyProcs: simulateAfterOpt ? 0 : feed.worthyProcs,
        worthyRamMB: simulateAfterOpt ? 0 : feed.worthyRamMB,
      };
      const cur = feed.benchmark;
      if (phase === "after" && (!cur.before || cur.after)) return;
      let next: StoredBench;
      if (phase === "before") {
        next = { before: point, after: null, history: cur.history };
      } else {
        const delta = computeDelta(cur.before, point);
        // Only record real (non-simulated) runs into calibration history
        const hist = feed.source === "live" && !simulateAfterOpt && cur.before && delta
          ? [{ before: cur.before, after: point, delta }, ...cur.history].slice(0, 20)
          : cur.history;
        next = { before: cur.before, after: point, history: hist };
      }
      saveLocalBench(next, feed.source);
      setLocalBench(next);
      setFeed((prev) => ({ ...prev, benchmark: next }));
    },
    [feed],
  );

  const resetBenchmark = React.useCallback(() => {
    const empty: StoredBench = { before: null, after: null, history: [] };
    saveLocalBench(empty, feed.source);
    setLocalBench(empty);
    setFeed((prev) => ({ ...prev, benchmark: empty }));
  }, [feed.source]);

  return { config, updateConfig, feed, localBench, cpuHistory, ramHistory, capturePoint, resetBenchmark };
}
