"use client";
import * as React from "react";
import type { SystemMountProps } from "../types";
import { useBmwCarScreen } from "./store";
import { ALL_CAR_TILES, type BmwDriveMode, type CarLayoutMode, type CarTileId } from "./types";

const DRIVE_MODES: BmwDriveMode[] = ["COMFORT", "SPORT", "SPORT+", "ECO PRO"];
const EQ_PRESETS = ["Harman Car", "Bass Boost", "Vocal Clear", "Flat"] as const;

function PreviewBadge() {
  return (
    <span style={{ padding: "2px 7px", borderRadius: 99, background: "rgba(245,158,11,0.2)", border: "1px solid rgba(245,158,11,0.5)", color: "#fcd34d", fontSize: 10, fontWeight: 800, letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
      PREVIEW
    </span>
  );
}

/** What a sample tile does not do, said inside the tile so every layout shows it. */
function PreviewNote({ id }: { id: CarTileId }) {
  const text = ALL_CAR_TILES.find((t) => t.id === id)?.preview;
  if (!text) return null;
  return (
    <div data-preview-note={id} style={{ padding: "6px 9px", borderRadius: 8, background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.32)", color: "#fcd34d", fontSize: 11.5, fontWeight: 600 }}>
      Preview only · {text}
    </div>
  );
}

export function BmwCarScreenSystemView({ onExit }: SystemMountProps) {
  const { config, updateConfig, setTileEnabled, moveTile, resetConfig, pc } = useBmwCarScreen();
  /** Sample tiles always wear the badge; the PC tile wears it until the real feed answers. */
  const isSample = (t: { id: CarTileId; preview?: string }) => Boolean(t.preview) || (t.id === "pc-hud" && !pc.live);
  const [editMode, setEditMode] = React.useState(false);
  const [focusedTile, setFocusedTile] = React.useState<CarTileId>("agents");
  const [aaOpenTile, setAaOpenTile] = React.useState<CarTileId | null>(null);
  const prevLayoutRef = React.useRef<CarLayoutMode>("split-3");
  const [voiceText, setVoiceText] = React.useState("");
  const [listening, setListening] = React.useState(false);
  const [queuedPrompt, setQueuedPrompt] = React.useState("");
  const [playing, setPlaying] = React.useState(true);
  const [trackIdx, setTrackIdx] = React.useState(0);
  const [activeNav, setActiveNav] = React.useState("Home · 14 min");
  const [clock, setClock] = React.useState("12:19 PM");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recRef = React.useRef<any>(null);

  const stopVoice = React.useCallback(() => {
    const rec = recRef.current;
    recRef.current = null;
    try { rec?.abort(); } catch {}
    setListening(false);
  }, []);
  React.useEffect(() => {
    if (!recRef.current) setListening(false);
    return stopVoice;
  }, [stopVoice]);

  const tracks = [
    { title: "Midnight Highway (B58 Mix)", artist: "Harman Kardon · Lossless" },
    { title: "Neon Horizon", artist: "Polio Synth · Car Audio" },
    { title: "Autobahn Pulse", artist: "G30 LCI · Driving Mix" },
  ];

  React.useEffect(() => {
    const tick = () => {
      setClock(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    };
    tick();
    const id = window.setInterval(tick, 15000);
    return () => window.clearInterval(id);
  }, []);

  const visibleTiles = config.tileOrder.filter((id) => config.enabledTiles.includes(id));

  // Keep focusedTile & aaOpenTile valid when tiles are hidden
  React.useEffect(() => {
    if (aaOpenTile && !visibleTiles.includes(aaOpenTile)) setAaOpenTile(null);
    if (visibleTiles.length > 0 && !visibleTiles.includes(focusedTile)) {
      setFocusedTile(visibleTiles[0]!);
    }
  }, [visibleTiles.join(","), aaOpenTile, focusedTile]);

  const agentsRendered =
    config.layout === "android-auto"
      ? aaOpenTile === "agents"
      : config.layout === "single"
        ? (visibleTiles.includes(focusedTile) ? focusedTile : visibleTiles[0]) === "agents"
        : config.layout === "focus-2"
          ? (visibleTiles.includes(focusedTile)
              ? [focusedTile, ...visibleTiles.filter((id) => id !== focusedTile).slice(0, 1)]
              : visibleTiles.slice(0, 2)
            ).includes("agents")
          : visibleTiles.includes("agents");

  React.useEffect(() => {
    if (!agentsRendered && listening) {
      stopVoice();
    }
  }, [agentsRendered, listening, stopVoice]);

  const startVoice = () => {
    if (listening) {
      stopVoice();
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setVoiceText("Voice recognition unavailable in this browser — tap a quick prompt below.");
      return;
    }
    try {
      const rec = new SR();
      recRef.current = rec;
      rec.lang = "en-US";
      rec.interimResults = false;
      setListening(true);
      rec.onresult = (e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => {
        if (recRef.current !== rec) return;
        const txt = e.results?.[0]?.[0]?.transcript || "";
        setVoiceText(txt);
        if (txt) setQueuedPrompt(txt);
        setListening(false);
      };
      rec.onerror = () => { if (recRef.current === rec) setListening(false); };
      rec.onend = () => { if (recRef.current === rec) setListening(false); };
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const modeColor =
    config.driveMode === "SPORT+"
      ? "#f43f5e"
      : config.driveMode === "SPORT"
        ? "#f97316"
        : config.driveMode === "ECO PRO"
          ? "#38bdf8"
          : "#94a3b8";

  const resetScreen = () => {
    stopVoice();
    setVoiceText("");
    setQueuedPrompt("");
    setTrackIdx(0);
    setPlaying(true);
    setActiveNav("Home · 14 min");
    setAaOpenTile(null);
    setFocusedTile("agents");
    prevLayoutRef.current = "split-3";
    resetConfig();
  };

  const selectTile = (id: CarTileId) => {
    setFocusedTile(id);
    if (config.layout === "android-auto") setAaOpenTile(id);
  };

  const rotateDial = (dir: -1 | 1) => {
    if (!visibleTiles.length) return;
    const idx = visibleTiles.indexOf(focusedTile);
    const next = visibleTiles[(idx < 0 ? 0 : idx + dir + visibleTiles.length) % visibleTiles.length];
    if (next) setFocusedTile(next);
  };

  const cols =
    config.layout === "single"
      ? "1fr"
      : config.layout === "focus-2"
        ? "1.25fr 1fr"
        : config.layout === "android-auto"
          ? "repeat(3, 1fr)"
          : `repeat(${Math.max(1, Math.min(3, visibleTiles.length))}, 1fr)`;

  const tilesToShow =
    config.layout === "single"
      ? visibleTiles.includes(focusedTile)
        ? [focusedTile]
        : visibleTiles.slice(0, 1)
      : config.layout === "focus-2"
        ? visibleTiles.includes(focusedTile)
          ? [focusedTile, ...visibleTiles.filter((id) => id !== focusedTile).slice(0, 1)]
          : visibleTiles.slice(0, 2)
        : visibleTiles;

  const renderTileBody = (id: CarTileId) => {
    if (id === "agents") {
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={startVoice}
              style={{
                flex: 1,
                padding: "13px 12px",
                borderRadius: 12,
                border: listening ? "1px solid #f43f5e" : "1px solid rgba(99,102,241,0.55)",
                background: listening ? "rgba(244,63,94,0.22)" : "linear-gradient(135deg, rgba(99,102,241,0.34), rgba(56,189,248,0.18))",
                color: "#fff",
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              {listening ? "● Listening... Speak Prompt" : "🎙 Tap to Speak to Builder"}
            </button>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {["Check agent status", "Summarize inbox", "Run PC benchmark", "Pause all lanes"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  stopVoice();
                  setVoiceText(preset);
                  setQueuedPrompt(preset);
                }}
                style={{
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.14)",
                  background: "rgba(255,255,255,0.06)",
                  color: "#e2e8f0",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {preset}
              </button>
            ))}
          </div>
          <div
            style={{
              marginTop: "auto",
              padding: "8px 10px",
              borderRadius: 10,
              background: "rgba(0,0,0,0.35)",
              border: "1px solid rgba(255,255,255,0.08)",
              fontSize: 12,
              color: queuedPrompt ? "#86efac" : "#94a3b8",
            }}
          >
            {queuedPrompt ? `Draft prompt (local preview): "${queuedPrompt}"` : voiceText || "Voice & quick prompt preview · Companion Android Auto app in Builder Projects"}
          </div>
        </div>
      );
    }

    if (id === "pc-hud") {
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div style={{ padding: 10, borderRadius: 10, background: "rgba(255,255,255,0.05)" }}>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>{pc.live ? "HOME PC CPU" : "SAMPLE CPU"}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#38bdf8" }}>{pc.cpuPct}%</div>
            </div>
            <div style={{ padding: 10, borderRadius: 10, background: "rgba(255,255,255,0.05)" }}>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>{pc.live ? "HOME PC RAM" : "SAMPLE RAM"}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#a78bfa" }}>{pc.ramPct}%</div>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>{pc.usedRamGB}/{pc.totalRamGB} GB</div>
            </div>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.32)", fontSize: 12.5 }}>
            <b style={{ color: "#86efac" }}>{pc.procs} procs</b> · Est. savings: <b>{pc.worthyProcs} procs ({pc.worthyRamMB} MB)</b>
          </div>
          <div style={{ marginTop: "auto", fontSize: 11, color: pc.live ? "#86efac" : "#fcd34d" }}>
            {pc.live ? "● Live feed from PC Control Center" : "Preview telemetry · Sample numbers, not your PC. Live only in the Builder on your own PC"}
          </div>
        </div>
      );
    }

    if (id === "bmw-drive") {
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {DRIVE_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => updateConfig({ driveMode: m })}
                style={{
                  padding: "9px 6px",
                  borderRadius: 9,
                  border: config.driveMode === m ? `1px solid ${modeColor}` : "1px solid rgba(255,255,255,0.12)",
                  background: config.driveMode === m ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.04)",
                  color: config.driveMode === m ? "#fff" : "#94a3b8",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                {m}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: 10, background: "rgba(0,0,0,0.35)" }}>
            <div>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>B58 3.0L I6 TURBO (SIMULATED PREVIEW)</div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>Oil 208°F · Boost 14.2 psi</div>
            </div>
            <div style={{ fontSize: 11, padding: "4px 8px", borderRadius: 8, background: "rgba(245,158,11,0.18)", color: "#fcd34d", fontWeight: 700 }}>
              Preview Only
            </div>
          </div>
          <div style={{ marginTop: "auto", fontSize: 11, color: "#94a3b8" }}>
            2022 BMW 540i (G30 LCI) · iDrive 7 Ultrawide
          </div>
        </div>
      );
    }

    if (id === "media-eq") {
      const tr = tracks[trackIdx % tracks.length] ?? tracks[0]!;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
          <PreviewNote id="media-eq" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tr.title}</div>
            <div style={{ fontSize: 12, color: "#94a3b8" }}>{tr.artist}</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => setTrackIdx((i) => (i + tracks.length - 1) % tracks.length)} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.06)", color: "#fff", fontSize: 15, cursor: "pointer" }}>⏮</button>
            <button type="button" onClick={() => setPlaying((p) => !p)} style={{ flex: 1.4, padding: "10px", borderRadius: 10, border: "1px solid rgba(167,139,250,0.5)", background: "rgba(167,139,250,0.22)", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>{playing ? "⏸" : "▶"}</button>
            <button type="button" onClick={() => setTrackIdx((i) => (i + 1) % tracks.length)} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.06)", color: "#fff", fontSize: 15, cursor: "pointer" }}>⏭</button>
          </div>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: "auto" }}>
            {EQ_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => updateConfig({ eqPreset: p })}
                style={{
                  padding: "5px 8px",
                  borderRadius: 7,
                  fontSize: 11,
                  fontWeight: 600,
                  border: config.eqPreset === p ? "1px solid #a78bfa" : "1px solid rgba(255,255,255,0.12)",
                  background: config.eqPreset === p ? "rgba(167,139,250,0.24)" : "rgba(255,255,255,0.04)",
                  color: "#e2e8f0",
                  cursor: "pointer",
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
        <PreviewNote id="quick-nav" />
        <div style={{ fontSize: 15, fontWeight: 700, color: "#fcd34d" }}>{activeNav}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          {["Home · 14 min", "Work · 22 min", "Shell 93 · 6 min", "Coffee · 4 min"].map((dest) => (
            <button
              key={dest}
              type="button"
              onClick={() => setActiveNav(dest)}
              style={{
                padding: "9px 8px",
                borderRadius: 9,
                border: activeNav === dest ? "1px solid #f59e0b" : "1px solid rgba(255,255,255,0.12)",
                background: activeNav === dest ? "rgba(245,158,11,0.2)" : "rgba(255,255,255,0.05)",
                color: "#e2e8f0",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {dest}
            </button>
          ))}
        </div>
        <div style={{ marginTop: "auto", fontSize: 11, color: "#94a3b8" }}>Layout sample for the Android Auto navigation screen</div>
      </div>
    );
  };

  return (
    <div style={{ minHeight: "100%", background: "#07090e", color: "#eaf0fa", padding: 18, fontFamily: '"Segoe UI", system-ui, sans-serif' }}>
      {/* Top Builder Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>2022 BMW 540i · Ultrawide Builder Car Screen (Android Auto)</h2>
          <div style={{ color: "#8a9bb5", fontSize: 13 }}>
            10.25&quot;/12.3&quot; iDrive 7 ultrawide layout designer — customize, add, remove, or reorder every tile. Companion Android Auto Kotlin app in Builder Projects.
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              border: "1px solid rgba(99,102,241,0.55)",
              background: editMode ? "rgba(99,102,241,0.34)" : "rgba(99,102,241,0.16)",
              color: "#e0e7ff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {editMode ? "Done Customizing" : "Customize / Remove Tiles"}
          </button>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              style={{ padding: "8px 13px", borderRadius: 8, border: "1px solid #233049", background: "#171e2e", color: "#cbd5e1", cursor: "pointer" }}
            >
              Back to Builder
            </button>
          )}
        </div>
      </div>

      {/* Authentic 2022 BMW 540i Ultrawide Bezel (Native Builder Car & Android Auto Emulator) */}
      <div
        data-testid="bmw-540i-screen"
        style={{
          width: "100%",
          maxWidth: config.screenSize === "10.25-wide" ? 1060 : 1240,
          margin: "0 auto 14px",
          borderRadius: 20,
          padding: 10,
          background: "linear-gradient(180deg, #1b202b, #0c0f16)",
          border: "2px solid #2c3547",
          boxShadow: "0 20px 60px rgba(0,0,0,0.65)",
        }}
      >
        <div
          style={{
            display: "flex",
            minHeight: 380,
            borderRadius: 14,
            overflow: "auto",
            background: config.highContrastDrive ? "#000" : "radial-gradient(circle at 20% 0%, #141c2f 0%, #090d16 65%)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {/* Left BMW iDrive 7 Quick Rail */}
          {config.showIdriveBar && (
            <div
              style={{
                width: 66,
                background: "rgba(0,0,0,0.55)",
                borderRight: "1px solid rgba(255,255,255,0.09)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 6px",
              }}
            >
              <div style={{ fontSize: 18, fontWeight: 800, color: "#60a5fa" }}>⌂</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {visibleTiles.map((id) => {
                  const t = ALL_CAR_TILES.find((x) => x.id === id)!;
                  return (
                  <button
                    key={t.id}
                    type="button"
                    title={t.title}
                    onClick={() => selectTile(t.id)}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      border: focusedTile === t.id ? `1px solid ${t.accent}` : "1px solid rgba(255,255,255,0.1)",
                      background: focusedTile === t.id ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.04)",
                      fontSize: 18,
                      cursor: "pointer",
                    }}
                  >
                    {t.icon}
                  </button>
                  );
                })}
              </div>
              <button
                type="button"
                title="Customize"
                onClick={() => setEditMode((v) => !v)}
                style={{ width: 42, height: 42, borderRadius: 10, border: "1px solid rgba(255,255,255,0.14)", background: editMode ? "rgba(99,102,241,0.35)" : "transparent", color: "#cbd5e1", cursor: "pointer" }}
              >
                ⚙
              </button>
            </div>
          )}

          {/* Main Ultrawide Content Area */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "12px 16px" }}>
            {/* BMW iDrive 7 Top Status Strip */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 10, marginBottom: 12, borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontWeight: 800, fontSize: 13, letterSpacing: "0.06em", color: modeColor }}>{config.driveMode}</span>
                <span style={{ fontSize: 12, color: "#94a3b8" }}>BMW 540i · Polio Builder Screen</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                {!config.showIdriveBar && config.layout !== "split-3" && visibleTiles.map((id) => {
                  const t = ALL_CAR_TILES.find((x) => x.id === id)!;
                  return (
                    <button key={id} type="button" onClick={() => selectTile(id)} style={{ padding: "2px 8px", borderRadius: 99, border: focusedTile === id ? `1px solid ${t.accent}` : "1px solid rgba(255,255,255,0.14)", background: focusedTile === id ? "rgba(255,255,255,0.14)" : "transparent", color: "#e2e8f0", fontSize: 11, cursor: "pointer" }}>
                      {t.icon} {t.title.split(" ")[0]}
                    </button>
                  );
                })}
                <span style={{ padding: "2px 8px", borderRadius: 99, background: "rgba(99,102,241,0.18)", color: "#c7d2fe", fontSize: 11, fontWeight: 700 }}>
                  Layout Preview
                </span>
                <b style={{ fontSize: 14 }}>{clock}</b>
              </div>
            </div>

            {/* Empty state first (applies to ALL layouts including Android Auto) */}
            {visibleTiles.length === 0 ? (
              <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10, color: "#94a3b8" }}>
                <div>All tiles removed. Turn tiles back on below or click Reset Defaults.</div>
                <button type="button" onClick={resetScreen} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #6366f1", background: "rgba(99,102,241,0.22)", color: "#fff", cursor: "pointer" }}>
                  Restore Default Tiles
                </button>
              </div>
            ) : config.layout === "android-auto" ? (
              aaOpenTile && visibleTiles.includes(aaOpenTile) ? (
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12, padding: 14, borderRadius: 14, background: "rgba(18,24,38,0.92)", border: "1px solid rgba(99,102,241,0.45)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button type="button" onClick={() => setAaOpenTile(null)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.08)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>
                      ← Back to Android Auto Grid
                    </button>
                    <button type="button" onClick={() => { setTileEnabled(aaOpenTile, false); setAaOpenTile(null); }} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(244,63,94,0.5)", background: "rgba(244,63,94,0.22)", color: "#fda4af", fontWeight: 700, cursor: "pointer" }}>
                      Hide Tile
                    </button>
                  </div>
                  <div style={{ flex: 1 }}>{renderTileBody(aaOpenTile)}</div>
                </div>
              ) : (
                <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
                  {visibleTiles.map((id) => {
                    const meta = ALL_CAR_TILES.find((t) => t.id === id)!;
                    const isFocused = focusedTile === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => { setFocusedTile(id); setAaOpenTile(id); }}
                        style={{
                          borderRadius: 16,
                          padding: 16,
                          textAlign: "left",
                          background: isFocused ? "rgba(99,102,241,0.24)" : "rgba(18,24,38,0.88)",
                          border: `2px solid ${isFocused ? meta.accent : "rgba(255,255,255,0.1)"}`,
                          color: "#fff",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28 }}>{meta.icon}{isSample(meta) && <PreviewBadge />}</div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{meta.title}</div>
                        <div style={{ fontSize: 12, color: "#94a3b8" }}>{meta.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              )
            ) : (
              <div style={{ flex: 1, display: "grid", gridTemplateColumns: cols, gap: 12 }}>
                {tilesToShow.map((id) => {
                  const meta = ALL_CAR_TILES.find((t) => t.id === id)!;
                  return (
                    <div
                      key={id}
                      style={{
                        borderRadius: 14,
                        padding: 14,
                        background: config.highContrastDrive ? "#0d1117" : "rgba(18, 24, 38, 0.85)",
                        border: `1px solid ${editMode ? meta.accent : "rgba(255,255,255,0.1)"}`,
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, fontSize: 13.5 }}>
                          <span>{meta.icon}</span>
                          <span>{meta.title}</span>
                          {isSample(meta) && <PreviewBadge />}
                        </div>
                        {editMode && (
                          <div style={{ display: "flex", gap: 4 }}>
                            <button type="button" onClick={() => moveTile(id, -1)} title="Move left" style={{ padding: "2px 6px", borderRadius: 6, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.08)", color: "#fff", cursor: "pointer" }}>◀</button>
                            <button type="button" onClick={() => moveTile(id, 1)} title="Move right" style={{ padding: "2px 6px", borderRadius: 6, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.08)", color: "#fff", cursor: "pointer" }}>▶</button>
                            <button type="button" onClick={() => setTileEnabled(id, false)} title="Remove tile" style={{ padding: "2px 7px", borderRadius: 6, border: "1px solid rgba(244,63,94,0.5)", background: "rgba(244,63,94,0.22)", color: "#fda4af", cursor: "pointer", fontWeight: 700 }}>×</button>
                          </div>
                        )}
                      </div>
                      <div style={{ flex: 1 }}>{renderTileBody(id)}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive BMW iDrive 7 Rotary Dial Emulator */}
      {config.showIdriveDial && (
        <div style={{ maxWidth: 680, margin: "0 auto 14px", padding: "10px 16px", borderRadius: 999, background: "#111622", border: "1px solid #233049", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: "#8a9bb5", marginRight: 4 }}>iDrive 7 Dial:</span>
          <button type="button" onClick={() => rotateDial(-1)} style={{ padding: "6px 12px", borderRadius: 99, border: "1px solid #2c3a54", background: "#171e2e", color: "#e2e8f0", fontWeight: 700, cursor: "pointer" }}>↺ Rotate Left</button>
          <button
            type="button"
            disabled={!visibleTiles.length}
            onClick={() => {
              if (!visibleTiles.includes(focusedTile)) return;
              if (config.layout === "android-auto") {
                setAaOpenTile(focusedTile);
              } else if (config.layout === "single") {
                updateConfig({ layout: prevLayoutRef.current });
              } else {
                prevLayoutRef.current = config.layout;
                updateConfig({ layout: "single" });
              }
            }}
            style={{ padding: "7px 16px", borderRadius: 99, border: "1px solid #6366f1", background: "rgba(99,102,241,0.28)", color: "#fff", fontWeight: 800, cursor: visibleTiles.length ? "pointer" : "not-allowed", opacity: visibleTiles.length ? 1 : 0.45 }}
          >
            ● Press ({visibleTiles.includes(focusedTile) ? ALL_CAR_TILES.find((t) => t.id === focusedTile)?.icon : "—"})
          </button>
          <button type="button" onClick={() => rotateDial(1)} style={{ padding: "6px 12px", borderRadius: 99, border: "1px solid #2c3a54", background: "#171e2e", color: "#e2e8f0", fontWeight: 700, cursor: "pointer" }}>Rotate Right ↻</button>
          <button
            type="button"
            onClick={() => {
              if (aaOpenTile) setAaOpenTile(null);
              else if (config.layout === "single") updateConfig({ layout: prevLayoutRef.current });
              else setEditMode(false);
            }}
            style={{ padding: "6px 11px", borderRadius: 99, border: "1px solid #2c3a54", background: "#0b0e16", color: "#94a3b8", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
          >
            BACK
          </button>
          <button type="button" onClick={() => { setAaOpenTile(null); updateConfig({ layout: "split-3" }); }} style={{ padding: "6px 11px", borderRadius: 99, border: "1px solid #2c3a54", background: "#0b0e16", color: "#94a3b8", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>HOME</button>
        </div>
      )}

      {/* Customize / Add / Remove Controls Panel */}
      <div style={{ maxWidth: 1240, margin: "0 auto", background: "#111622", border: "1px solid #233049", borderRadius: 14, padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Customize 540i Screen Modules (Add / Remove / Layout)</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {(["split-3", "focus-2", "single", "android-auto"] as CarLayoutMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setAaOpenTile(null); updateConfig({ layout: m }); }}
                style={{
                  padding: "5px 10px",
                  borderRadius: 7,
                  fontSize: 12,
                  border: "1px solid #233049",
                  background: config.layout === m ? "rgba(99,102,241,0.34)" : "#171e2e",
                  color: "#e2e8f0",
                  cursor: "pointer",
                }}
              >
                {m === "split-3" ? "3-Tile Widescreen" : m === "focus-2" ? "2-Tile Focus" : m === "single" ? "Single Fullscreen" : "Android Auto Emulator"}
              </button>
            ))}
            <button
              type="button"
              onClick={() => updateConfig({ screenSize: config.screenSize === "10.25-wide" ? "12.3-ultrawide" : "10.25-wide" })}
              style={{ padding: "5px 10px", borderRadius: 7, fontSize: 12, border: "1px solid #233049", background: "#171e2e", color: "#38bdf8", fontWeight: 600, cursor: "pointer" }}
            >
              {config.screenSize === "10.25-wide" ? '10.25" Touchpad' : '12.3" Ultrawide'}
            </button>
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "#cbd5e1", cursor: "pointer" }}>
              <input type="checkbox" checked={config.highContrastDrive} onChange={(e) => updateConfig({ highContrastDrive: e.target.checked })} />
              High-Contrast Night Drive
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "#cbd5e1", cursor: "pointer" }}>
              <input type="checkbox" checked={config.showIdriveBar} onChange={(e) => updateConfig({ showIdriveBar: e.target.checked })} />
              Left iDrive Rail
            </label>
            <button type="button" onClick={resetScreen} style={{ padding: "5px 10px", borderRadius: 7, fontSize: 12, border: "1px solid #233049", background: "#171e2e", color: "#94a3b8", cursor: "pointer" }}>
              Reset Defaults
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
          {config.tileOrder.map((id) => {
            const meta = ALL_CAR_TILES.find((t) => t.id === id)!;
            const on = config.enabledTiles.includes(id);
            return (
              <div
                key={id}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: on ? "rgba(99,102,241,0.12)" : "#0b0e16",
                  border: `1px solid ${on ? "rgba(99,102,241,0.45)" : "#1e293b"}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
                  <span>{meta.icon} {meta.title} {isSample(meta) && <PreviewBadge />}</span>
                  <input type="checkbox" checked={on} onChange={(e) => setTileEnabled(id, e.target.checked)} />
                </label>
                <div style={{ fontSize: 11.5, color: "#8a9bb5" }}>{meta.subtitle}</div>
                <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
                  <button type="button" onClick={() => moveTile(id, -1)} style={{ flex: 1, padding: "4px", borderRadius: 6, border: "1px solid #233049", background: "#171e2e", color: "#cbd5e1", fontSize: 11, cursor: "pointer" }}>◀ Left</button>
                  <button type="button" onClick={() => moveTile(id, 1)} style={{ flex: 1, padding: "4px", borderRadius: 6, border: "1px solid #233049", background: "#171e2e", color: "#cbd5e1", fontSize: 11, cursor: "pointer" }}>Right ▶</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
