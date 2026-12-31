"use client";
import * as React from "react";
import { AgentsHost, AgentsLeftPanel } from "@/features/agents/AgentsLeft";
import { useAgents, openDock, closeDock } from "@/features/agents/store";
import { ActionsProvider } from "@/core/actions";
import { TooltipProvider } from "@/core/ui/tooltip";
import { ContextMenuProvider } from "@/core/context-menu/ContextMenuProvider";
import { useSystemsHost } from "@/systems/store";
import { SYSTEMS_CATALOG } from "@/systems/registry";
import type { SystemManifest } from "@/systems/types";
import { LiveCallDock } from "./LiveCallDock";

type TabStatus = "unseen" | "viewing" | "checked" | "flagged";
type SwitcherLayout = "constellation" | "orbital" | "bento" | "rail" | "dual";

interface WorkspaceState {
  activeId: string;
  secondaryId: string;
  layout: SwitcherLayout;
  showDiagram: boolean;
  cpanelWidth: number;
  cpanelOpen: boolean;
  statuses: Record<string, TabStatus>;
  notes: Record<string, string>;
}

const STORE_KEY = "polio.workspace.connected.v2";
const FEATURED_IDS = ["bmw-car-screen", "pc-benchmark-hud"] as const;
const PC_CONTROL_ID = "__pc_control__";
const PC_CONTROL_URL = "http://127.0.0.1:47829/";

const DEFAULT_STATE: WorkspaceState = {
  activeId: "bmw-car-screen",
  secondaryId: "pc-benchmark-hud",
  layout: "constellation",
  showDiagram: false,
  cpanelWidth: 420,
  cpanelOpen: true,
  statuses: { "bmw-car-screen": "viewing", "pc-benchmark-hud": "unseen", [PC_CONTROL_ID]: "unseen" },
  notes: {},
};

const VALID_LAYOUTS = new Set<SwitcherLayout>(["constellation", "orbital", "bento", "rail", "dual"]);

function readState(): WorkspaceState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return DEFAULT_STATE;
    const p = JSON.parse(raw) as Partial<WorkspaceState>;
    const known = (id: unknown) => id === PC_CONTROL_ID || SYSTEMS_CATALOG.some((s) => s.id === id);
    return {
      activeId: p.activeId && known(p.activeId) ? p.activeId : DEFAULT_STATE.activeId,
      secondaryId: p.secondaryId && known(p.secondaryId) ? p.secondaryId : DEFAULT_STATE.secondaryId,
      layout: VALID_LAYOUTS.has(p.layout as SwitcherLayout) ? (p.layout as SwitcherLayout) : DEFAULT_STATE.layout,
      showDiagram: Boolean(p.showDiagram),
      cpanelWidth: typeof p.cpanelWidth === "number" ? Math.max(280, Math.min(680, p.cpanelWidth)) : DEFAULT_STATE.cpanelWidth,
      cpanelOpen: p.cpanelOpen !== false,
      statuses: p.statuses && typeof p.statuses === "object" ? p.statuses : DEFAULT_STATE.statuses,
      notes: p.notes && typeof p.notes === "object" ? p.notes : {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface ProjectNode {
  id: string;
  label: string;
  tagline: string;
  category: string;
  accent: string;
  icon: string;
  kind: "system" | "pc-control";
}

const ICONS: Record<string, string> = {
  "bmw-car-screen": "540",
  "pc-benchmark-hud": "HUD",
  [PC_CONTROL_ID]: "PC",
  equalizer: "EQ",
  "nano-banana": "NB",
  "phone-teardown": "PH",
  "car-service": "CAR",
  "mod-workshop": "MOD",
  "vfx-studio": "VFX",
  "demolition-sim": "DEM",
  "aero-sim": "AER",
  "lightsaber-lab": "SAB",
};

function SystemSlot({
  projectId,
  systemsMap,
  pcLive,
  onLoadState,
}: {
  projectId: string;
  systemsMap: Map<string, SystemManifest>;
  pcLive: boolean;
  onLoadState?: (ok: boolean) => void;
}) {
  const enabled = useSystemsHost((s) => s.enabledIds.includes(projectId));
  const [Loaded, setLoaded] = React.useState<{ id: string; Comp: React.ComponentType<{ systemId: string }> } | null>(null);
  const [err, setErr] = React.useState("");

  React.useEffect(() => {
    if (projectId === PC_CONTROL_ID) {
      setLoaded(null);
      setErr("");
      onLoadState?.(pcLive);
      return;
    }
    if (!enabled) { setLoaded(null); onLoadState?.(false); return; }
    const manifest = systemsMap.get(projectId);
    if (!manifest) {
      setLoaded(null);
      setErr("Project not found.");
      onLoadState?.(false);
      return;
    }
    let alive = true;
    setErr("");
    onLoadState?.(false);
    manifest
      .load()
      .then((m) => {
        if (alive) {
          setLoaded({ id: projectId, Comp: m.default });
          onLoadState?.(true);
        }
      })
      .catch((e) => {
        if (alive) {
          setErr(String(e?.message || e));
          onLoadState?.(false);
        }
      });
    return () => { alive = false; };
  }, [projectId, systemsMap, enabled, onLoadState, projectId === PC_CONTROL_ID && pcLive]);

  if (projectId === PC_CONTROL_ID) {
    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>Polio PC Control Center &amp; Task Manager</div>
        <div style={{ color: "#94a3b8", fontSize: 13, maxWidth: 460 }}>
          {pcLive
            ? "Running live on 127.0.0.1:47829 (isolated from iframes for security; live telemetry is feeding your HUD & BMW screen)."
            : "PC Control Center is currently closed. Launch it from your Polio Helper tray (PC Control Center)."}
        </div>
        {pcLive && (
          <a
            href={PC_CONTROL_URL}
            target="_blank"
            rel="noreferrer"
            style={{ padding: "9px 16px", borderRadius: 9, background: "#6366f1", color: "#fff", textDecoration: "none", fontWeight: 700, fontSize: 13 }}
          >
            Open PC Control Center Window
          </a>
        )}
      </div>
    );
  }
  if (!enabled) return <div style={{ padding: 24 }}>This system is disabled. Enable it on the Systems shelf to open it.</div>;
  if (err) return <div style={{ padding: 24, color: "#fda4af" }}>Could not load project: {err}</div>;
  if (!Loaded || Loaded.id !== projectId) return <div style={{ padding: 24, color: "#94a3b8" }}>Loading project...</div>;
  const Comp = Loaded.Comp;
  return <Comp systemId={projectId} />;
}

export default function ConnectedWorkspacePage() {
  return <ActionsProvider><TooltipProvider><ContextMenuProvider>
    <Workspace />
  </ContextMenuProvider></TooltipProvider></ActionsProvider>;
}

function Workspace() {
  const open = useAgents((s) => s.open);
  const [state, setState] = React.useState<WorkspaceState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = React.useState(false);
  const [activeLoaded, setActiveLoaded] = React.useState(false);
  const [pcLive, setPcLive] = React.useState(false);
  const [pcStats, setPcStats] = React.useState<{ procs: number; ramPct: number; cpuPct: number } | null>(null);
  const [flagInput, setFlagInput] = React.useState("");
  const [showFlagBox, setShowFlagBox] = React.useState(false);

  React.useEffect(() => {
    const saved = readState();
    useSystemsHost.getState().hydrate();
    if (saved.cpanelOpen) openDock();
    else closeDock();
    setState(saved);
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...state, cpanelOpen: open })); } catch {}
  }, [state, hydrated, open]);

  // The root document owns the launcher heartbeat. Only poll PC stats here.
  React.useEffect(() => {
    const isLocal = window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost";
    if (!isLocal) return;
    let request: AbortController | undefined;
    const ping = () => {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      fetch("http://127.0.0.1:47829/api/hud-feed", { cache: "no-store", signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (signal.aborted) return;
          if (j?.ok && j.metrics && j.metrics.ramPct <= 100 && j.metrics.totalCpuPct <= 100 && [j.metrics.totalProcesses, j.metrics.ramPct, j.metrics.totalCpuPct].every((n) => Number.isFinite(n) && n >= 0)) {
            setPcLive(true);
            setPcStats({ procs: j.metrics.totalProcesses, ramPct: j.metrics.ramPct, cpuPct: j.metrics.totalCpuPct });
          } else {
            setPcLive(false); setPcStats(null);
          }
        })
        .catch(() => { if (!signal.aborted) { setPcLive(false); setPcStats(null); } });
    };
    ping();
    const id = window.setInterval(ping, 20000);
    return () => { request?.abort(); window.clearInterval(id); };
  }, []);

  const systemsMap = React.useMemo(() => new Map<string, SystemManifest>(SYSTEMS_CATALOG.map((s) => [s.id, s])), []);

  const projects = React.useMemo<ProjectNode[]>(() => {
    const list: ProjectNode[] = [];
    for (const id of FEATURED_IDS) {
      const s = systemsMap.get(id);
      if (s) list.push({ id: s.id, label: s.shortName, tagline: s.tagline, category: "New", accent: s.accent, icon: ICONS[s.id] || "◆", kind: "system" });
    }
    list.push({
      id: PC_CONTROL_ID,
      label: "PC Task Manager",
      tagline: pcStats ? `${pcStats.procs} procs · CPU ${pcStats.cpuPct}% · RAM ${pcStats.ramPct}%` : "3-way peer-reviewed PC Control Center",
      category: "New",
      accent: "#22c55e",
      icon: "⚙",
      kind: "pc-control",
    });
    for (const s of SYSTEMS_CATALOG) {
      if (!FEATURED_IDS.includes(s.id as (typeof FEATURED_IDS)[number])) {
        list.push({ id: s.id, label: s.shortName, tagline: s.tagline, category: s.category, accent: s.accent, icon: ICONS[s.id] || "◆", kind: "system" });
      }
    }
    return list;
  }, [systemsMap, pcStats]);

  const openProject = (nextId: string) => {
    setShowFlagBox(false);
    setFlagInput("");
    setState((prev) => {
      const nextStatuses = { ...prev.statuses };
      if (prev.activeId !== nextId && activeLoaded && nextStatuses[prev.activeId] !== "flagged") {
        nextStatuses[prev.activeId] = "checked";
      }
      if (nextStatuses[nextId] !== "flagged") nextStatuses[nextId] = "viewing";
      return { ...prev, activeId: nextId, showDiagram: false, statuses: nextStatuses };
    });
  };

  const flagActive = () => {
    const note = flagInput.trim() || "Flagged for review";
    setState((prev) => ({
      ...prev,
      statuses: { ...prev.statuses, [prev.activeId]: "flagged" },
      notes: { ...prev.notes, [prev.activeId]: note },
    }));
    setFlagInput("");
    setShowFlagBox(false);
  };

  const statusColor = (id: string) => {
    const st = state.statuses[id] || (state.activeId === id ? "viewing" : "unseen");
    if (st === "flagged") return "#f43f5e";
    if (st === "checked") return "#22c55e";
    if (st === "unseen") return "#818cf8";
    return "#38bdf8";
  };

  const statusLabel = (id: string) => {
    const st = state.statuses[id] || (state.activeId === id ? "viewing" : "unseen");
    return st === "flagged" ? "⚠ Flagged" : st === "checked" ? "✓ Checked" : st === "unseen" ? "● New" : "● Active";
  };

  const activeProj = projects.find((p) => p.id === state.activeId) || projects[0]!;

  if (!hydrated) return null;

  // ---- Render Visual Project Layout Diagrams (No boring overhead tab row!)
  const renderDiagramView = () => {
    if (state.layout === "constellation") {
      // Original Builder Constellation / Node-Graph Diagram
      const w = 860;
      const h = 480;
      const cx = w / 2;
      const cy = h / 2;
      return (
        <div style={{ padding: 20, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <div style={{ fontSize: 13, color: "#94a3b8" }}>Constellation Project Map — click any node to open it in the workspace</div>
          <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", maxWidth: 880, height: "auto", background: "radial-gradient(circle at 50% 50%, #131a2c 0%, #090c12 72%)", borderRadius: 18, border: "1px solid #1e293b" }}>
            {projects.map((p, i) => {
              const angle = (i / projects.length) * Math.PI * 2 - Math.PI / 2;
              const rx = i < 3 ? 175 : 325;
              const ry = i < 3 ? 120 : 188;
              const x = cx + Math.cos(angle) * rx;
              const y = cy + Math.sin(angle) * ry;
              const active = p.id === state.activeId;
              const stCol = statusColor(p.id);
              return (
                <g key={p.id} style={{ cursor: "pointer" }} onClick={() => openProject(p.id)}>
                  <line x1={cx} y1={cy} x2={x} y2={y} stroke={active ? p.accent : "rgba(148,163,184,0.22)"} strokeWidth={active ? 2.2 : 1.2} strokeDasharray={i < 3 ? "" : "4 4"} />
                  <circle cx={x} cy={y} r={active ? 34 : 27} fill="#0f1524" stroke={active ? p.accent : stCol} strokeWidth={active ? 2.6 : 1.6} />
                  <text x={x} y={y + 5} textAnchor="middle" fill={active ? "#ffffff" : p.accent} fontSize="13" fontWeight="800">{p.icon}</text>
                  <text x={x} y={y + 46} textAnchor="middle" fill="#e2e8f0" fontSize="11.5" fontWeight={active ? "700" : "600"}>{p.label}</text>
                </g>
              );
            })}
            <circle cx={cx} cy={cy} r={42} fill="#111827" stroke="#6366f1" strokeWidth="2.4" />
            <text x={cx} y={cy - 4} textAnchor="middle" fill="#c7d2fe" fontSize="11" fontWeight="800">BUILDER</text>
            <text x={cx} y={cy + 12} textAnchor="middle" fill="#94a3b8" fontSize="10">{projects.length} projects</text>
          </svg>
        </div>
      );
    }

    if (state.layout === "orbital") {
      // Original Builder Radial Fan / Orbital Ring Diagram (wide oval so 12 buttons never overlap)
      const ow = 680;
      const oh = 470;
      const cx = ow / 2;
      const cy = oh / 2;
      return (
        <div style={{ padding: 20, minHeight: "100%", minWidth: ow + 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
          <div style={{ fontSize: 13, color: "#94a3b8" }}>Orbital Fan Ring — click any spoke to jump straight into that creation</div>
          <div style={{ position: "relative", width: ow, height: oh, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.14) 0%, rgba(15,23,42,0.5) 68%, transparent 72%)", border: "1px dashed rgba(99,102,241,0.35)" }}>
            <div style={{ position: "absolute", left: cx - 58, top: cy - 58, width: 116, height: 116, borderRadius: "50%", background: "#0d1322", border: "2px solid #6366f1", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 6 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: "#a5b4fc" }}>{activeProj.icon}</div>
              <div style={{ fontSize: 11, fontWeight: 700, marginTop: 2 }}>{activeProj.label}</div>
            </div>
            {projects.map((p, i) => {
              const a = (i / projects.length) * Math.PI * 2 - Math.PI / 2;
              const x = cx + Math.cos(a) * 265 - 52;
              const y = cy + Math.sin(a) * 188 - 20;
              const isAct = p.id === state.activeId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openProject(p.id)}
                  style={{
                    position: "absolute",
                    left: x,
                    top: y,
                    width: 104,
                    height: 40,
                    borderRadius: 11,
                    border: `1.5px solid ${isAct ? p.accent : statusColor(p.id)}`,
                    background: isAct ? "rgba(99,102,241,0.28)" : "#101626",
                    color: "#fff",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    padding: "0 6px",
                  }}
                >
                  <span style={{ color: p.accent, fontSize: 10, fontWeight: 800 }}>{p.icon}</span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    // Bento Visual Deck
    return (
      <div style={{ padding: 20, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
        {projects.map((p) => {
          const isAct = p.id === state.activeId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => openProject(p.id)}
              style={{
                textAlign: "left",
                padding: 14,
                borderRadius: 14,
                background: isAct ? "rgba(99,102,241,0.18)" : "#111622",
                border: `1.5px solid ${isAct ? p.accent : "#233049"}`,
                color: "#eaf0fa",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 22 }}>{p.icon}</span>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: statusColor(p.id) }}>{statusLabel(p.id)}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{p.label}</div>
              <div style={{ fontSize: 12, color: "#8a9bb5", lineHeight: 1.35 }}>{p.tagline}</div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw", background: "#07090e", color: "#eaf0fa", fontFamily: '"Segoe UI", system-ui, sans-serif', overflow: "hidden" }}>
      <AgentsHost />
      {/* CONNECTED LEFT PANE: Real Builder Coordinator Panel (exact AgentsLeftPanel with SideEdge, HelperFrame, PairStrip, QuoteComposer) */}
      {open && <AgentsLeftPanel />}

      {/* Optional Slim Left Icon Rail Layout */}
      {state.layout === "rail" && (
        <div style={{ width: 54, background: "#0c101a", borderRight: "1px solid #1e293b", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "8px 4px", overflowY: "auto", flexShrink: 0 }}>
          {projects.map((p) => {
            const isAct = p.id === state.activeId;
            return (
              <button
                key={p.id}
                type="button"
                title={`${p.label} (${statusLabel(p.id)})`}
                onClick={() => openProject(p.id)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 11,
                  border: `1.5px solid ${isAct ? p.accent : "transparent"}`,
                  background: isAct ? "rgba(99,102,241,0.22)" : "rgba(255,255,255,0.04)",
                  color: isAct ? "#fff" : p.accent,
                  fontSize: 10.5,
                  fontWeight: 800,
                  cursor: "pointer",
                  position: "relative",
                }}
              >
                {p.icon}
                <span style={{ position: "absolute", right: 3, bottom: 3, width: 7, height: 7, borderRadius: "50%", background: statusColor(p.id) }} />
              </button>
            );
          })}
        </div>
      )}

      {/* CONNECTED RIGHT PANE: Builder Workspace Canvas + Visual Diagram Switcher */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
        {/* Minimal Corner Harness Strip (Layout Diagram Switcher + C-Panel toggle + Flag; clears C-Panel top model chips) */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, padding: "5px 12px", background: "#0c1019", borderBottom: "1px solid #1e293b", flexShrink: 0, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginRight: "auto", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => open ? closeDock() : openDock()}
              style={{ padding: "4px 9px", borderRadius: 7, border: "1px solid #233049", background: open ? "rgba(99,102,241,0.2)" : "#141b29", color: "#e2e8f0", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
            >
              {open ? "◧ C-Panel" : "◨ Show C-Panel"}
            </button>
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, showDiagram: !prev.showDiagram }))}
              style={{ padding: "4px 10px", borderRadius: 7, border: "1px solid #6366f1", background: state.showDiagram ? "rgba(99,102,241,0.34)" : "rgba(99,102,241,0.14)", color: "#e0e7ff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              {state.showDiagram ? "✕ Close Map" : `${activeProj.icon} ${activeProj.label} ▾`}
            </button>
            <span style={{ fontSize: 11, color: statusColor(activeProj.id), fontWeight: 700 }}>{statusLabel(activeProj.id)}</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
            {(
              [
                ["constellation", "✦ Map"],
                ["orbital", "◎ Ring"],
                ["bento", "▦ Deck"],
                ["rail", "▮ Rail"],
                ["dual", "◫ Dual"],
              ] as [SwitcherLayout, string][]
            ).map(([lay, lbl]) => (
              <button
                key={lay}
                type="button"
                onClick={() => setState((prev) => ({ ...prev, layout: lay, showDiagram: lay === "constellation" || lay === "orbital" || lay === "bento" }))}
                style={{
                  padding: "4px 8px",
                  borderRadius: 7,
                  border: state.layout === lay ? "1px solid #6366f1" : "1px solid #1e293b",
                  background: state.layout === lay ? "rgba(99,102,241,0.24)" : "transparent",
                  color: state.layout === lay ? "#fff" : "#94a3b8",
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const note = state.notes[state.activeId];
                if (!showFlagBox) setFlagInput(typeof note === "string" ? note : "");
                setShowFlagBox((v) => !v);
              }}
              style={{ padding: "4px 9px", borderRadius: 7, border: "1px solid #233049", background: "#141b29", color: "#fda4af", fontSize: 11.5, fontWeight: 600, cursor: "pointer" }}
            >
              ⚠ Flag
            </button>
          </div>
        </div>

        {showFlagBox && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 12px", background: "#16121d", borderBottom: "1px solid rgba(244,63,94,0.35)" }}>
            <input
              value={flagInput}
              onChange={(e) => setFlagInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") flagActive(); else if (e.key === "Escape") { e.stopPropagation(); setShowFlagBox(false); } }}
              placeholder="Note what's problematic on this project..."
              style={{ flex: 1, padding: "5px 9px", borderRadius: 6, border: "1px solid #334155", background: "#090c12", color: "#fff", fontSize: 12 }}
            />
            <button type="button" onClick={flagActive} style={{ padding: "5px 11px", borderRadius: 6, border: "1px solid #f43f5e", background: "rgba(244,63,94,0.24)", color: "#fecdd3", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              Save Flag
            </button>
            {state.statuses[state.activeId] === "flagged" && (
              <button
                type="button"
                onClick={() => {
                  setState((prev) => {
                    const nextStatuses = { ...prev.statuses, [prev.activeId]: "viewing" as TabStatus };
                    const nextNotes = { ...prev.notes };
                    delete nextNotes[prev.activeId];
                    return { ...prev, statuses: nextStatuses, notes: nextNotes };
                  });
                  setFlagInput("");
                  setShowFlagBox(false);
                }}
                style={{ padding: "5px 11px", borderRadius: 6, border: "1px solid #475569", background: "transparent", color: "#cbd5e1", fontWeight: 600, fontSize: 12, cursor: "pointer" }}
              >
                Clear Flag
              </button>
            )}
          </div>
        )}

        {/* Active Project Canvas OR Visual Layout Diagram OR Dual Split */}
        <div style={{ flex: 1, overflow: "auto", position: "relative" }}>
          {state.showDiagram && renderDiagramView()}
          <React.Activity mode={state.showDiagram ? "hidden" : "visible"}>
            <div style={{ display: "grid", gridTemplateColumns: state.layout === "dual" ? "1fr 1fr" : "1fr", height: "100%", gap: 2, background: "#1e293b" }}>
              <div style={{ background: "#07090e", overflow: "auto" }}>
                <SystemSlot projectId={state.activeId} systemsMap={systemsMap} pcLive={pcLive} onLoadState={setActiveLoaded} />
              </div>
              {state.layout === "dual" && <div style={{ background: "#07090e", overflow: "auto", display: "flex", flexDirection: "column" }}>
                <div style={{ padding: "4px 10px", background: "#0e131e", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "#94a3b8" }}>Right Split:</span>
                  <select
                    value={state.secondaryId}
                    onChange={(e) => { const secondaryId = e.currentTarget.value; setState((prev) => ({ ...prev, secondaryId })); }}
                    style={{ background: "#141b29", color: "#fff", border: "1px solid #233049", borderRadius: 6, fontSize: 11.5, padding: "2px 6px" }}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.icon} {p.label}</option>
                    ))}
                  </select>
                </div>
                <div style={{ flex: 1, overflow: "auto" }}>
                  <SystemSlot projectId={state.secondaryId} systemsMap={systemsMap} pcLive={pcLive} />
                </div>
              </div>}
            </div>
          </React.Activity>
        </div>

        {/* Temporary Live Call & Real-Time Lane Status Dock */}
        <LiveCallDock />
      </div>
    </div>
  );
}
