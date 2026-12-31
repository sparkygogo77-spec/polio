import type { BenchmarkDelta, BenchmarkPoint, PredictionEstimate } from "./types";

export function validPoint(p: BenchmarkPoint | null): p is BenchmarkPoint {
  return !!p && [p.totalProcesses, p.usedRamMB, p.totalRamMB, p.ramPct, p.totalCpuPct, p.worthyProcs, p.worthyRamMB]
    .every((v) => Number.isFinite(v) && v >= 0) && p.totalRamMB > 0 && p.usedRamMB <= p.totalRamMB && p.ramPct <= 100 && p.totalCpuPct <= 100;
}

const finite = (v: unknown, fallback = 0) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : fallback;

export function formatChange(saved: number) {
  return saved < 0 ? "+" + Math.abs(saved) : String(-saved);
}

export function computeDelta(before: BenchmarkPoint | null, after: BenchmarkPoint | null): BenchmarkDelta | null {
  if (!validPoint(before) || !validPoint(after)) return null;
  return {
    procsSaved: before.totalProcesses - after.totalProcesses,
    ramSavedMB: Math.round(before.usedRamMB - after.usedRamMB),
    cpuDeltaPct: Math.round((before.totalCpuPct - after.totalCpuPct) * 10) / 10,
    ramPctSaved: Math.round((before.ramPct - after.ramPct) * 10) / 10,
  };
}

/**
 * Predicts expected gains for future users BEFORE running optimizations,
 * calibrated from real measured Before -> After benchmark runs.
 */
export function predictOptimizationGains(
  currentWorthyProcs: number,
  currentWorthyRamMB: number,
  history: { before: BenchmarkPoint; after: BenchmarkPoint; delta: BenchmarkDelta }[] = [],
  serverPred?: { processes?: number; ramMB?: number; cpuPct?: number; completedRuns?: number; ramFactor?: number } | null,
): PredictionEstimate {
  const baseProcs = Math.max(0, Math.round(finite(currentWorthyProcs)));
  const baseRam = Math.max(0, Math.round(finite(currentWorthyRamMB)));

  // If the live PC Control Center server already computed a shrinkage-calibrated prediction, use it directly!
  if (serverPred && typeof serverPred.ramMB === "number" && typeof serverPred.processes === "number" && [serverPred.processes, serverPred.ramMB].every((v) => Number.isFinite(v) && v >= 0)) {
    const runs = Math.floor(finite(serverPred.completedRuns));
    const ratio = Math.round(finite(serverPred.ramFactor, 1) * 100) / 100;
    return {
      predictedProcsSaved: Math.max(0, Math.round(serverPred.processes)),
      predictedRamSavedMB: Math.max(0, Math.round(serverPred.ramMB)),
      predictedIdleCpuDropPct: Math.max(0, Math.round((finite(serverPred.cpuPct)) * 10) / 10),
      confidence: runs > 0 ? "calibrated" : "estimated",
      sampleCount: runs,
      calibrationRatio: ratio,
      summary: runs > 0
        ? `Calibrated from ${runs} real run${runs === 1 ? "" : "s"} (${Math.round(ratio * 100)}% measured yield): future users can expect ~${Math.round(serverPred.processes)} fewer processes and ~${Math.round(serverPred.ramMB)} MB reclaimed.`
        : `Pre-run estimate from 3-way audited targets: up to ${Math.round(serverPred.processes)} fewer processes and ~${Math.round(serverPred.ramMB)} MB RAM reclaimed (run a Before → After benchmark to calibrate).`,
    };
  }

  let ramRatio = 1.0;
  let procRatio = 1.0;
  let avgCpuDrop = Math.min(4.5, Math.round(baseProcs * 0.25 * 10) / 10);

  const safeHist = Array.isArray(history) ? history : [];
  const valid = safeHist.filter((h) => h?.before?.worthyRamMB > 0 && h?.before?.worthyProcs > 0 &&
    [h.before.worthyRamMB, h.before.worthyProcs, h.delta?.ramSavedMB, h.delta?.procsSaved, h.delta?.cpuDeltaPct].every(Number.isFinite));
  if (valid.length > 0) {
    const ratiosRam = valid.map((h) => Math.max(0.25, Math.min(1.5, h.delta.ramSavedMB / Math.max(1, h.before.worthyRamMB))));
    const ratiosProc = valid.map((h) => Math.max(0.25, Math.min(1.5, h.delta.procsSaved / Math.max(1, h.before.worthyProcs))));
    ramRatio = ratiosRam.reduce((a, b) => a + b, 0) / ratiosRam.length;
    procRatio = ratiosProc.reduce((a, b) => a + b, 0) / ratiosProc.length;
    const cpuDrops = valid.map((h) => Math.max(0, h.delta.cpuDeltaPct));
    avgCpuDrop = Math.round((cpuDrops.reduce((a, b) => a + b, 0) / cpuDrops.length) * 10) / 10;
  }

  const predictedProcsSaved = Math.round(baseProcs * procRatio);
  const predictedRamSavedMB = Math.round(baseRam * ramRatio);
  const calibrated = valid.length > 0;

  return {
    predictedProcsSaved,
    predictedRamSavedMB,
    predictedIdleCpuDropPct: avgCpuDrop,
    confidence: calibrated ? "calibrated" : "estimated",
    sampleCount: valid.length,
    calibrationRatio: Math.round(ramRatio * 100) / 100,
    summary: calibrated
      ? `Calibrated from ${valid.length} real run${valid.length === 1 ? "" : "s"} (${Math.round(ramRatio * 100)}% measured yield): future users can expect ~${predictedProcsSaved} fewer processes and ~${predictedRamSavedMB} MB reclaimed.`
      : `Pre-run estimate from 3-way audited targets: up to ${predictedProcsSaved} fewer processes and ~${predictedRamSavedMB} MB RAM reclaimed (run a Before → After benchmark to calibrate).`,
  };
}
