export type HudCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface HudWidgetConfig {
  cpuSparkline: boolean;
  ramGauge: boolean;
  processCount: boolean;
  beforeAfterDelta: boolean;
  predictedGains: boolean;
  topProcesses: boolean;
  corner: HudCorner;
  compact: boolean;
}

export interface BenchmarkPoint {
  at: string;
  label: string;
  totalProcesses: number;
  usedRamMB: number;
  totalRamMB: number;
  ramPct: number;
  totalCpuPct: number;
  worthyProcs: number;
  worthyRamMB: number;
}

export interface BenchmarkDelta {
  procsSaved: number;
  ramSavedMB: number;
  cpuDeltaPct: number;
  ramPctSaved: number;
}

export interface PredictionEstimate {
  predictedProcsSaved: number;
  predictedRamSavedMB: number;
  predictedIdleCpuDropPct: number;
  confidence: "estimated" | "calibrated";
  sampleCount: number;
  calibrationRatio: number;
  summary: string;
}

export interface LiveHudFeed {
  ok: boolean;
  source: "live" | "preview";
  at: number;
  totalProcesses: number;
  totalCpuPct: number;
  ramPct: number;
  usedRamMB?: number;
  totalRamMB?: number;
  usedRamGB: number;
  totalRamGB: number;
  worthyProcs: number;
  worthyRamMB: number;
  topProcesses: { name: string; memMB: number; cpuPct: number; verdict: string }[];
  benchmark: {
    before: BenchmarkPoint | null;
    after: BenchmarkPoint | null;
    history: { before: BenchmarkPoint; after: BenchmarkPoint; delta: BenchmarkDelta }[];
    serverPred?: { processes?: number; ramMB?: number; cpuPct?: number; completedRuns?: number; ramFactor?: number } | null;
  };
}

export const DEFAULT_HUD_CONFIG: HudWidgetConfig = {
  cpuSparkline: true,
  ramGauge: true,
  processCount: true,
  beforeAfterDelta: true,
  predictedGains: true,
  topProcesses: false,
  corner: "bottom-right",
  compact: false,
};
