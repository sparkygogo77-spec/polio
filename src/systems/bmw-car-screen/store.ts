"use client";
import * as React from "react";
import { ALL_CAR_TILES, DEFAULT_CAR_CONFIG, type BmwDriveMode, type CarLayoutMode, type CarScreenConfig, type CarTileId } from "./types";

const KEY = "polio.builder.bmw540i.carScreen.v1";
const PC_FEED_URL = "http://127.0.0.1:47829/api/hud-feed";

export interface CarLivePcSummary {
  live: boolean;
  procs: number;
  cpuPct: number;
  ramPct: number;
  usedRamGB: number;
  totalRamGB: number;
  worthyProcs: number;
  worthyRamMB: number;
}

const PREVIEW_PC: CarLivePcSummary = {
  live: false,
  procs: 218,
  cpuPct: 7,
  ramPct: 42,
  usedRamGB: 12.9,
  totalRamGB: 31,
  worthyProcs: 8,
  worthyRamMB: 221,
};

const VALID_IDS = new Set<CarTileId>(ALL_CAR_TILES.map((t) => t.id));
const VALID_LAYOUTS = new Set<CarLayoutMode>(["split-3", "focus-2", "single", "android-auto"]);
const VALID_SIZES = new Set(["12.3-ultrawide", "10.25-wide"] as const);
const VALID_MODES = new Set<BmwDriveMode>(["COMFORT", "SPORT", "SPORT+", "ECO PRO"]);
const VALID_EQ = new Set(["Harman Car", "Bass Boost", "Vocal Clear", "Flat"] as const);

function readConfig(): CarScreenConfig {
  if (typeof window === "undefined") return DEFAULT_CAR_CONFIG;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_CAR_CONFIG;
    const p = JSON.parse(raw) as Partial<CarScreenConfig>;
    const enabledTiles = Array.isArray(p.enabledTiles)
      ? p.enabledTiles.filter((id): id is CarTileId => VALID_IDS.has(id as CarTileId))
      : DEFAULT_CAR_CONFIG.enabledTiles;
    const seen = new Set<CarTileId>();
    const tileOrder: CarTileId[] = [];
    for (const id of Array.isArray(p.tileOrder) ? p.tileOrder : DEFAULT_CAR_CONFIG.tileOrder) {
      if (VALID_IDS.has(id as CarTileId) && !seen.has(id as CarTileId)) {
        seen.add(id as CarTileId);
        tileOrder.push(id as CarTileId);
      }
    }
    for (const t of ALL_CAR_TILES) if (!seen.has(t.id)) tileOrder.push(t.id);
    return {
      ...DEFAULT_CAR_CONFIG,
      enabledTiles,
      tileOrder,
      layout: VALID_LAYOUTS.has(p.layout as CarLayoutMode) ? (p.layout as CarLayoutMode) : DEFAULT_CAR_CONFIG.layout,
      screenSize: VALID_SIZES.has(p.screenSize as CarScreenConfig["screenSize"]) ? (p.screenSize as CarScreenConfig["screenSize"]) : DEFAULT_CAR_CONFIG.screenSize,
      driveMode: VALID_MODES.has(p.driveMode as BmwDriveMode) ? (p.driveMode as BmwDriveMode) : DEFAULT_CAR_CONFIG.driveMode,
      eqPreset: VALID_EQ.has(p.eqPreset as CarScreenConfig["eqPreset"]) ? (p.eqPreset as CarScreenConfig["eqPreset"]) : DEFAULT_CAR_CONFIG.eqPreset,
      highContrastDrive: Boolean(p.highContrastDrive),
      showIdriveBar: p.showIdriveBar !== false,
      showIdriveDial: p.showIdriveDial !== false,
      builderEndpoint: typeof p.builderEndpoint === "string" && p.builderEndpoint ? p.builderEndpoint : DEFAULT_CAR_CONFIG.builderEndpoint,
    };
  } catch {
    return DEFAULT_CAR_CONFIG;
  }
}

export function useBmwCarScreen() {
  const [config, setConfig] = React.useState<CarScreenConfig>(DEFAULT_CAR_CONFIG);
  const [hydrated, setHydrated] = React.useState(false);
  const [pc, setPc] = React.useState<CarLivePcSummary>(PREVIEW_PC);

  React.useEffect(() => {
    setConfig(readConfig());
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try { window.localStorage.setItem(KEY, JSON.stringify(config)); } catch {}
  }, [config, hydrated]);

  const updateConfig = React.useCallback((patch: Partial<CarScreenConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const setTileEnabled = React.useCallback((id: CarTileId, enabled: boolean) => {
    setConfig((prev) => {
      const has = prev.enabledTiles.includes(id);
      if (enabled && !has) return { ...prev, enabledTiles: [...prev.enabledTiles, id] };
      if (!enabled && has) return { ...prev, enabledTiles: prev.enabledTiles.filter((x) => x !== id) };
      return prev;
    });
  }, []);

  const moveTile = React.useCallback((id: CarTileId, dir: -1 | 1) => {
    setConfig((prev) => {
      const order = [...prev.tileOrder];
      const idx = order.indexOf(id);
      if (idx < 0) return prev;
      // Find next visible neighbor so reorder always produces a visible move
      let target = idx + dir;
      while (target >= 0 && target < order.length && !prev.enabledTiles.includes(order[target]!)) {
        target += dir;
      }
      if (target < 0 || target >= order.length) return prev;
      const a = order[idx];
      const b = order[target];
      if (!a || !b) return prev;
      order[idx] = b;
      order[target] = a;
      return { ...prev, tileOrder: order };
    });
  }, []);

  const resetConfig = React.useCallback(() => {
    setConfig(DEFAULT_CAR_CONFIG);
  }, []);

  const pcTileEnabled = config.enabledTiles.includes("pc-hud");

  // Poll local PC Control Center HUD feed ONLY when pc-hud tile is enabled & page is visible
  React.useEffect(() => {
    if (!pcTileEnabled) { setPc(PREVIEW_PC); return; }
    let alive = true;
    let activeCtrl: AbortController | null = null;

    async function poll() {
      if (typeof document !== "undefined" && document.hidden) return;
      activeCtrl?.abort();
      const ctrl = new AbortController();
      activeCtrl = ctrl;
      const t = setTimeout(() => ctrl.abort(), 3500);
      try {
        const r = await fetch(PC_FEED_URL, { signal: ctrl.signal, cache: "no-store" });
        if (r.ok) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const j = (await r.json()) as any;
          if (alive && j?.ok && j.metrics && j.metrics.totalRamMB > 0 && j.metrics.usedRamMB <= j.metrics.totalRamMB &&
              [j.metrics.totalRamMB, j.metrics.usedRamMB, j.metrics.totalProcesses, j.metrics.ramPct, j.metrics.totalCpuPct,
                j.metrics.worthyProcs ?? 0, j.metrics.worthyRamMB ?? 0].every((n) => Number.isFinite(n) && n >= 0) &&
              j.metrics.ramPct <= 100 && j.metrics.totalCpuPct <= 100) {
            const totMB = Number(j.metrics.totalRamMB) || 32768;
            const usedMB = Number(j.metrics.usedRamMB) || 0;
            setPc({
              live: true,
              procs: Number(j.metrics.totalProcesses) || 0,
              cpuPct: Number(j.metrics.totalCpuPct) || 0,
              ramPct: Number(j.metrics.ramPct) || 0,
              usedRamGB: Math.round((usedMB / 1024) * 10) / 10,
              totalRamGB: Math.round(totMB / 1024),
              worthyProcs: Number(j.metrics.worthyProcs) || 0,
              worthyRamMB: Number(j.metrics.worthyRamMB) || 0,
            });
            return;
          }
        }
        if (alive) setPc(PREVIEW_PC);
      } catch {
        if (alive) setPc(PREVIEW_PC);
      } finally {
        clearTimeout(t);
      }
    }

    void poll();
    const id = window.setInterval(() => { void poll(); }, 4000);
    return () => {
      alive = false;
      activeCtrl?.abort();
      window.clearInterval(id);
    };
  }, [pcTileEnabled]);

  return { config, updateConfig, setTileEnabled, moveTile, resetConfig, pc };
}
