"use client";
import * as React from "react";
import { computeDelta, formatChange, predictOptimizationGains } from "./predictor";
import type { HudCorner, HudWidgetConfig, LiveHudFeed } from "./types";

function Sparkline({ values, color, max = 100 }: { values: number[]; color: string; max?: number }) {
  const pts = values.length >= 2 ? values : [0, ...(values.length ? values : [0])];
  const w = 104;
  const h = 24;
  const step = w / Math.max(1, pts.length - 1);
  const d = pts
    .map((v, i) => {
      const x = Math.round(i * step * 10) / 10;
      const y = Math.round((h - (Math.min(max, Math.max(0, v)) / max) * (h - 4) - 2) * 10) / 10;
      return `${i === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block", overflow: "visible" }}>
      <path d={d} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const CORNER_POS: Record<HudCorner, React.CSSProperties> = {
  "top-left": { top: 14, left: 14 },
  "top-right": { top: 14, right: 14 },
  "bottom-left": { bottom: 14, left: 14 },
  "bottom-right": { bottom: 14, right: 14 },
};

export interface HudInfographicProps {
  feed: LiveHudFeed;
  config: HudWidgetConfig;
  cpuHistory: number[];
  ramHistory: number[];
  onChangeConfig: (patch: Partial<HudWidgetConfig>) => void;
  floating?: boolean;
  onClose?: () => void;
}

export function HudInfographic({
  feed,
  config,
  cpuHistory,
  ramHistory,
  onChangeConfig,
  floating = false,
  onClose,
}: HudInfographicProps) {
  const sample = feed.source !== "live";
  const [showCustomize, setShowCustomize] = React.useState(false);
  const delta = computeDelta(feed.benchmark.before, feed.benchmark.after);
  const pred = predictOptimizationGains(feed.worthyProcs, feed.worthyRamMB, feed.benchmark.history, feed.benchmark.serverPred);

  const shellStyle: React.CSSProperties = {
    ...(floating ? { position: "fixed", zIndex: 950, ...CORNER_POS[config.corner] } : {}),
    width: config.compact ? 268 : 324,
    background: "rgba(13, 18, 30, 0.92)",
    backdropFilter: "blur(12px)",
    border: "1px solid rgba(99, 102, 241, 0.36)",
    borderRadius: 14,
    color: "#eaf0fa",
    fontFamily: '"Segoe UI", system-ui, sans-serif',
    fontSize: 12,
    boxShadow: "0 14px 38px rgba(0, 0, 0, 0.55)",
    overflow: "hidden",
  };

  return (
    <div style={shellStyle} data-testid="pc-benchmark-hud">
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 11px",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          background: "rgba(255,255,255,0.03)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, fontSize: 12 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: feed.source === "live" ? "#22c55e" : "#818cf8",
              boxShadow: feed.source === "live" ? "0 0 8px #22c55e" : "0 0 8px #818cf8",
            }}
          />
          <span>Polio PC HUD</span>
          <span
            style={{
              fontSize: 10,
              padding: "1px 6px",
              borderRadius: 99,
              background: feed.source === "live" ? "rgba(34,197,94,0.16)" : "rgba(99,102,241,0.18)",
              color: feed.source === "live" ? "#86efac" : "#c7d2fe",
            }}
          >
            {feed.source === "live" ? "LIVE PC" : "SAMPLE DATA"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            style={{
              background: showCustomize ? "rgba(99,102,241,0.28)" : "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "#e2e8f0",
              borderRadius: 6,
              padding: "2px 7px",
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            {showCustomize ? "Done" : "Widgets"}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close HUD"
              style={{
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                fontSize: 14,
                padding: "0 4px",
              }}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Inline Widget Ticks */}
      {showCustomize && (
        <div
          style={{
            padding: "8px 11px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(9,12,20,0.75)",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "5px 8px",
            fontSize: 11,
          }}
        >
          {(
            [
              ["cpuSparkline", "CPU Sparkline"],
              ["ramGauge", "RAM Gauge"],
              ["processCount", "Process Count"],
              ["beforeAfterDelta", "Before / After"],
              ["predictedGains", "Gain Predictor"],
              ["topProcesses", "Top Processes"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", color: "#cbd5e1" }}>
              <input
                type="checkbox"
                checked={config[key]}
                onChange={(e) => onChangeConfig({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 4, marginTop: 4 }}>
            {(["top-left", "top-right", "bottom-left", "bottom-right"] as HudCorner[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeConfig({ corner: c })}
                style={{
                  flex: 1,
                  padding: "3px 4px",
                  fontSize: 10,
                  borderRadius: 5,
                  border: "1px solid rgba(255,255,255,0.14)",
                  background: config.corner === c ? "rgba(99,102,241,0.35)" : "rgba(255,255,255,0.05)",
                  color: "#e2e8f0",
                  cursor: "pointer",
                }}
              >
                {c.replace("top-", "T").replace("bottom-", "B").replace("left", "L").replace("right", "R")}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active Infographic Widgets */}
      <div style={{ padding: "10px 11px", display: "flex", flexDirection: "column", gap: 9 }}>
        {config.cpuSparkline && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div>
              <div style={{ color: "#8a9bb5", fontSize: 10.5, textTransform: "uppercase" }}>CPU Load</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: feed.totalCpuPct >= 70 ? "#fda4af" : "#e2e8f0" }}>
                {feed.totalCpuPct}%
              </div>
            </div>
            <Sparkline values={cpuHistory} color={feed.totalCpuPct >= 70 ? "#f43f5e" : "#38bdf8"} />
          </div>
        )}

        {config.ramGauge && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "#8a9bb5", fontSize: 10.5, textTransform: "uppercase" }}>Memory</span>
              <span style={{ fontWeight: 600 }}>
                {feed.ramPct}% · {feed.usedRamGB}/{feed.totalRamGB} GB
              </span>
            </div>
            <div style={{ height: 6, borderRadius: 99, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
              <div
                style={{
                  width: `${Math.min(100, feed.ramPct)}%`,
                  height: "100%",
                  background: feed.ramPct >= 80 ? "linear-gradient(90deg,#f59e0b,#f43f5e)" : "linear-gradient(90deg,#6366f1,#38bdf8)",
                }}
              />
            </div>
            {!config.compact && (
              <div style={{ marginTop: 4 }}>
                <Sparkline values={ramHistory} color="#a78bfa" />
              </div>
            )}
          </div>
        )}

        {config.processCount && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 6,
            }}
          >
            <div style={{ padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div style={{ color: "#8a9bb5", fontSize: 10 }}>Processes</div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{feed.totalProcesses}</div>
            </div>
            <div style={{ padding: "6px 8px", borderRadius: 8, background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.28)" }}>
              <div style={{ color: "#86efac", fontSize: 10 }}>Worthy Targets</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#bbf7d0" }}>
                {feed.worthyProcs} <span style={{ fontSize: 11, fontWeight: 500 }}>({feed.worthyRamMB} MB)</span>
              </div>
            </div>
          </div>
        )}

        {config.beforeAfterDelta && (
          <div style={{ padding: "7px 9px", borderRadius: 8, background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.28)" }}>
            <div style={{ color: "#a5b4fc", fontSize: 10.5, fontWeight: 700, marginBottom: 3 }}>BEFORE → AFTER BENCHMARK{sample ? " · SAMPLE" : ""}</div>
            {delta ? (
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#86efac" }}>
                <span>{formatChange(delta.procsSaved)} procs</span>
                <span>{formatChange(delta.ramSavedMB)} MB</span>
                <span>{formatChange(delta.cpuDeltaPct)}% CPU</span>
              </div>
            ) : (
              <div style={{ color: "#94a3b8", fontSize: 11 }}>
                {feed.benchmark.before ? "Baseline captured — optimize & capture After." : "No benchmark captured yet."}
              </div>
            )}
          </div>
        )}

        {config.predictedGains && (
          <div style={{ padding: "7px 9px", borderRadius: 8, background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.22)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", color: "#86efac", fontSize: 10.5, fontWeight: 700, marginBottom: 2 }}>
              <span>ESTIMATED GAINS{sample ? " · SAMPLE" : ""}</span>
              <span>{pred.confidence === "calibrated" ? `Calibrated (${pred.sampleCount})` : "Pre-run est."}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>
              ~{pred.predictedProcsSaved} procs · ~{pred.predictedRamSavedMB} MB · ~{pred.predictedIdleCpuDropPct}% CPU
            </div>
          </div>
        )}

        {config.topProcesses && feed.topProcesses.length > 0 && (
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 6 }}>
            <div style={{ color: "#8a9bb5", fontSize: 10, textTransform: "uppercase", marginBottom: 4 }}>Top Active{sample ? " · sample" : ""}</div>
            {feed.topProcesses.slice(0, 4).map((p) => (
              <div key={p.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, padding: "2px 0" }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 165 }}>{p.name}</span>
                <span style={{ color: "#fcd34d" }}>
                  {Math.round(p.memMB)} MB{p.cpuPct >= 0.1 ? ` · ${p.cpuPct}%` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
