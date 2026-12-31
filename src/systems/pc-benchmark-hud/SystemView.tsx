"use client";
import * as React from "react";
import type { SystemMountProps } from "../types";
import { HudInfographic } from "./HudInfographic";
import { computeDelta, formatChange, predictOptimizationGains } from "./predictor";
import { usePcHudFeed } from "./store";
import type { HudCorner } from "./types";

export function PcBenchmarkHudSystemView({ onExit }: SystemMountProps) {
  const { config, updateConfig, feed, cpuHistory, ramHistory, capturePoint, resetBenchmark } = usePcHudFeed();
  const sample = feed.source !== "live";
  const [previewFloating, setPreviewFloating] = React.useState(false);

  const delta = computeDelta(feed.benchmark.before, feed.benchmark.after);
  const pred = predictOptimizationGains(feed.worthyProcs, feed.worthyRamMB, feed.benchmark.history, feed.benchmark.serverPred);

  const card: React.CSSProperties = {
    background: "#111622",
    border: "1px solid #233049",
    borderRadius: 12,
    padding: 16,
  };

  return (
    <div
      style={{
        minHeight: "100%",
        background: "#090c12",
        color: "#eaf0fa",
        padding: 20,
        fontFamily: '"Segoe UI", system-ui, sans-serif',
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>PC Optimization Benchmark &amp; Live Infographic HUD</h2>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "2px 9px",
                borderRadius: 99,
                background: feed.source === "live" ? "rgba(34,197,94,0.16)" : "rgba(99,102,241,0.18)",
                color: feed.source === "live" ? "#86efac" : "#c7d2fe",
                border: feed.source === "live" ? "1px solid rgba(34,197,94,0.4)" : "1px solid rgba(99,102,241,0.4)",
              }}
            >
              {feed.source === "live" ? "LIVE: Connected to Polio PC Control Center" : "SAMPLE DATA: not your PC. Live numbers need the Builder and PC Control Center running on your own PC"}
            </span>
          </div>
          <div style={{ color: "#8a9bb5", fontSize: 13, marginTop: 4 }}>
            Measure real Before vs After gains from Polio Task Manager optimizations, calibrate future-user gain predictions, and customize your corner HUD.
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => setPreviewFloating((v) => !v)}
            style={{
              padding: "8px 13px",
              borderRadius: 8,
              border: "1px solid rgba(99,102,241,0.5)",
              background: previewFloating ? "rgba(99,102,241,0.32)" : "rgba(99,102,241,0.16)",
              color: "#e0e7ff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {previewFloating ? "Hide Corner Preview" : "Pin Corner HUD Preview"}
          </button>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              style={{
                padding: "8px 13px",
                borderRadius: 8,
                border: "1px solid #233049",
                background: "#171e2e",
                color: "#cbd5e1",
                cursor: "pointer",
              }}
            >
              Back to Builder
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: 16, alignItems: "start" }}>
        {/* Left: Benchmark Workflow + Predicted Gains */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={card}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>1. Before → After Optimization Benchmark</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              <button
                type="button"
                onClick={() => capturePoint("before", false)}
                style={{
                  padding: "8px 13px",
                  borderRadius: 8,
                  border: "1px solid rgba(56,189,248,0.45)",
                  background: "rgba(56,189,248,0.14)",
                  color: "#bae6fd",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Capture Baseline (Before)
              </button>
              <button
                type="button"
                disabled={!feed.benchmark.before || !!feed.benchmark.after}
                onClick={() => capturePoint("after", feed.source === "preview")}
                style={{
                  padding: "8px 13px",
                  borderRadius: 8,
                  border: "1px solid rgba(34,197,94,0.45)",
                  background: "rgba(34,197,94,0.15)",
                  color: "#86efac",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {feed.source === "live" ? "Capture Optimized (After)" : "Capture Simulated After"}
              </button>
              <button
                type="button"
                onClick={resetBenchmark}
                style={{
                  padding: "8px 13px",
                  borderRadius: 8,
                  border: "1px solid #233049",
                  background: "#171e2e",
                  color: "#94a3b8",
                  cursor: "pointer",
                }}
              >
                Reset
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 10, background: "#0b0e16", border: "1px solid #1e293b" }}>
                <div style={{ color: "#8a9bb5", fontSize: 11 }}>BEFORE BASELINE{sample ? " (SAMPLE)" : ""}</div>
                {feed.benchmark.before ? (
                  <div style={{ marginTop: 6, fontSize: 13 }}>
                    <div><b>{feed.benchmark.before.totalProcesses}</b> processes</div>
                    <div><b>{(feed.benchmark.before.usedRamMB / 1024).toFixed(1)} GB</b> RAM ({feed.benchmark.before.ramPct}%)</div>
                    <div><b>{feed.benchmark.before.totalCpuPct}%</b> CPU</div>
                  </div>
                ) : (
                  <div style={{ marginTop: 6, color: "#64748b", fontSize: 12 }}>Click Capture Baseline before optimizing.</div>
                )}
              </div>

              <div style={{ padding: 12, borderRadius: 10, background: "#0b0e16", border: "1px solid #1e293b" }}>
                <div style={{ color: "#8a9bb5", fontSize: 11 }}>AFTER OPTIMIZATION{sample ? " (SIMULATED)" : ""}</div>
                {feed.benchmark.after ? (
                  <div style={{ marginTop: 6, fontSize: 13 }}>
                    <div><b>{feed.benchmark.after.totalProcesses}</b> processes</div>
                    <div><b>{(feed.benchmark.after.usedRamMB / 1024).toFixed(1)} GB</b> RAM ({feed.benchmark.after.ramPct}%)</div>
                    <div><b>{feed.benchmark.after.totalCpuPct}%</b> CPU</div>
                  </div>
                ) : (
                  <div style={{ marginTop: 6, color: "#64748b", fontSize: 12 }}>Run Task Manager optimizations, then capture After.</div>
                )}
              </div>

              <div style={{ padding: 12, borderRadius: 10, background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.3)" }}>
                <div style={{ color: "#86efac", fontSize: 11, fontWeight: 700 }}>{sample ? "SIMULATED GAIN (SAMPLE)" : "MEASURED GAIN"}</div>
                {delta ? (
                  <div style={{ marginTop: 6, fontSize: 13, color: "#bbf7d0" }}>
                    <div><b>{formatChange(delta.procsSaved)}</b> processes</div>
                    <div><b>{formatChange(delta.ramSavedMB)} MB</b> RAM</div>
                    <div><b>{formatChange(delta.cpuDeltaPct)}%</b> CPU</div>
                  </div>
                ) : (
                  <div style={{ marginTop: 6, color: "#86efac", fontSize: 12, opacity: 0.75 }}>Waiting for Before + After pair.</div>
                )}
              </div>
            </div>
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>2. Estimated Gains for Future Users (Before Optimizing)</div>
              <span
                style={{
                  fontSize: 11,
                  padding: "2px 8px",
                  borderRadius: 99,
                  background: pred.confidence === "calibrated" ? "rgba(34,197,94,0.16)" : "rgba(245,158,11,0.16)",
                  color: pred.confidence === "calibrated" ? "#86efac" : "#fcd34d",
                }}
              >
                {pred.confidence === "calibrated" ? `Calibrated (${pred.sampleCount} runs · ${pred.calibrationRatio}x)` : "Pre-run Model"}
              </span>
            </div>
            <p style={{ margin: "0 0 12px", color: "#cbd5e1", fontSize: 13 }}>{sample ? "Worked out from sample numbers, not your PC. " : ""}{pred.summary}</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 8, background: "#0b0e16", border: "1px solid #1e293b" }}>
                <div style={{ color: "#8a9bb5", fontSize: 11 }}>Est. Process Drop</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#86efac" }}>{formatChange(pred.predictedProcsSaved)}</div>
              </div>
              <div style={{ padding: 10, borderRadius: 8, background: "#0b0e16", border: "1px solid #1e293b" }}>
                <div style={{ color: "#8a9bb5", fontSize: 11 }}>Est. RAM Reclaimed</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#38bdf8" }}>{pred.predictedRamSavedMB} MB</div>
              </div>
              <div style={{ padding: 10, borderRadius: 8, background: "#0b0e16", border: "1px solid #1e293b" }}>
                <div style={{ color: "#8a9bb5", fontSize: 11 }}>Est. Idle CPU Drop</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#c4b5fd" }}>{formatChange(pred.predictedIdleCpuDropPct)}%</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Customizable Infographic HUD Preview + Toggles */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={card}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>3. Customize Corner Infographic HUD</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12, fontSize: 12.5 }}>
              {(
                [
                  ["cpuSparkline", "CPU Live Sparkline"],
                  ["ramGauge", "RAM Gauge & Trend"],
                  ["processCount", "Process & Worthy Count"],
                  ["beforeAfterDelta", "Before / After Delta"],
                  ["predictedGains", "Future-User Predictor"],
                  ["topProcesses", "Top Active Processes"],
                  ["compact", "Compact Mode"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} style={{ display: "flex", alignItems: "center", gap: 7, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={config[key]}
                    onChange={(e) => updateConfig({ [key]: e.target.checked })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ color: "#8a9bb5", fontSize: 12, marginRight: 4 }}>Corner:</span>
              {(["top-left", "top-right", "bottom-left", "bottom-right"] as HudCorner[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => updateConfig({ corner: c })}
                  style={{
                    padding: "4px 8px",
                    borderRadius: 6,
                    fontSize: 11,
                    border: "1px solid #233049",
                    background: config.corner === c ? "rgba(99,102,241,0.35)" : "#171e2e",
                    color: "#e2e8f0",
                    cursor: "pointer",
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "center" }}>
            <HudInfographic
              feed={feed}
              config={config}
              cpuHistory={cpuHistory}
              ramHistory={ramHistory}
              onChangeConfig={updateConfig}
            />
          </div>
        </div>
      </div>

      {previewFloating && (
        <HudInfographic
          feed={feed}
          config={config}
          cpuHistory={cpuHistory}
          ramHistory={ramHistory}
          onChangeConfig={updateConfig}
          floating
          onClose={() => setPreviewFloating(false)}
        />
      )}
    </div>
  );
}
