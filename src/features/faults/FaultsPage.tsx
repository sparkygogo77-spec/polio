"use client";

import * as React from "react";
import {
  Activity,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Eye,
  GraduationCap,
  Layers,
  MapPin,
  Mountain,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Waves,
  Zap,
} from "lucide-react";
import type { RouteProps } from "@/core/types";
import {
  openPage,
  useInWorkspace,
  useWorkspaceOwner,
} from "@/core/shell/workspacePages";
import * as ResearchFloat from "@/features/research/float";
import { usePageDrawers } from "@/features/ocmap/pageDrawers";
import {
  CRUST_LAYERS,
  FAULTS_MAX_DEPTH_KM,
  RUPTURE_SCENARIOS,
  SOCAL_CITIES,
  SOCAL_FAULTS,
  getFaultById,
  getScenarioById,
} from "./data/faults";
import {
  P_WAVE_VELOCITY_KM_S,
  S_WAVE_VELOCITY_KM_S,
  classifyCrustLayer,
  computeWaveSnapshot,
  evaluateCityShaking,
  brittleStrengthFactor,
} from "./data/seismic";
import { FaultsStage, type FaultPickEntity } from "./scene";
import type { FaultCameraPresetId, FaultsViewState } from "./types";

const CAMERA_BUTTONS: Array<{ id: FaultCameraPresetId; label: string }> = [
  { id: "socal_overview", label: "SoCal" },
  { id: "oc_cutaway", label: "OC Cutaway" },
  { id: "puente_hills_slice", label: "Puente Hills" },
  { id: "san_andreas_mojave", label: "San Andreas" },
  { id: "top_down", label: "Top" },
];

function openFaultsReport(section?: string): void {
  ResearchFloat.openFloatPaper("/research/socal-earthquake-faults", {
    dock: "right",
    section,
  });
}

/** The rupture playing when the page opens; the first fault card is its own fault. */
const FIRST_SCENARIO_ID = "shakeout-78";

export function FaultsPage(_props: RouteProps): React.JSX.Element {
  const inWorkspace = useInWorkspace();
  useWorkspaceOwner("FAULTS 3D", "SoCal Faults 3D");

  const pageRef = React.useRef<HTMLDivElement | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<FaultsStage | null>(null);

  const [selectedFaultId, setSelectedFaultId] = React.useState<string | null>(
    () => getScenarioById(FIRST_SCENARIO_ID)?.faultId ?? null,
  );
  const [selectedCityId, setSelectedCityId] = React.useState<string | null>("santa-ana");
  const [activeScenarioId, setActiveScenarioId] = React.useState<string>(FIRST_SCENARIO_ID);
  const [elapsedSec, setElapsedSec] = React.useState<number>(18);
  const [playing, setPlaying] = React.useState<boolean>(true);
  const [depthSliceKm, setDepthSliceKm] = React.useState<number>(11);
  const [surfaceOpacity, setSurfaceOpacity] = React.useState<number>(0.42);
  const [showPWaves, setShowPWaves] = React.useState<boolean>(true);
  const [showSWaves, setShowSWaves] = React.useState<boolean>(true);
  const [showFaultRibbons, setShowFaultRibbons] = React.useState<boolean>(true);
  const [showCityBeacons, setShowCityBeacons] = React.useState<boolean>(true);
  const { leftOpen, rightOpen, narrow, setLeftOpen, setRightOpen } = usePageDrawers(pageRef, {
    left: true,
    right: true,
  });
  const [hoverLabel, setHoverLabel] = React.useState<string | null>(null);
  const [contextLost, setContextLost] = React.useState<boolean>(false);
  const [stageEpoch, setStageEpoch] = React.useState<number>(0);

  const activeScenario = React.useMemo(
    () => getScenarioById(activeScenarioId) ?? RUPTURE_SCENARIOS[0]!,
    [activeScenarioId],
  );
  const selectedFault = React.useMemo(
    () => getFaultById(selectedFaultId) ?? getFaultById(activeScenario.faultId) ?? null,
    [selectedFaultId, activeScenario.faultId],
  );
  const waveSnap = React.useMemo(
    () => computeWaveSnapshot(elapsedSec, activeScenario.hypocenter.depthKm),
    [elapsedSec, activeScenario.hypocenter.depthKm],
  );
  const cityResults = React.useMemo(
    () => evaluateCityShaking(activeScenario, elapsedSec, SOCAL_CITIES),
    [activeScenario, elapsedSec],
  );
  const sliceLayer = React.useMemo(() => classifyCrustLayer(depthSliceKm), [depthSliceKm]);
  const strengthPct = Math.round(brittleStrengthFactor(depthSliceKm) * 100);

  const viewState = React.useMemo<FaultsViewState>(
    () => ({
      selectedFaultId,
      activeScenarioId,
      elapsedSec,
      playing,
      depthSliceKm,
      surfaceOpacity,
      showPWaves,
      showSWaves,
      showFaultRibbons,
      showCityBeacons,
    }),
    [
      selectedFaultId,
      activeScenarioId,
      elapsedSec,
      playing,
      depthSliceKm,
      surfaceOpacity,
      showPWaves,
      showSWaves,
      showFaultRibbons,
      showCityBeacons,
    ],
  );

  // Mount the Three.js stage; a new stageEpoch rebuilds only this.
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleSelect = (entity: FaultPickEntity) => {
      if (!entity) return;
      if (entity.kind === "fault") {
        setSelectedFaultId(entity.id);
      } else if (entity.kind === "city") {
        setSelectedCityId(entity.id);
      }
    };

    const handleHover = (entity: FaultPickEntity) => {
      if (!entity) {
        setHoverLabel(null);
        return;
      }
      if (entity.kind === "fault") {
        const f = getFaultById(entity.id);
        setHoverLabel(f ? `${f.name} (${f.slipRateRange}, max Mw ${f.maxMw.toFixed(1)})` : null);
      } else {
        const c = SOCAL_CITIES.find((x) => x.id === entity.id);
        setHoverLabel(c ? `${c.name} · ${c.siteClass.replace("_", " ")} (Vs30 ${c.vs30Ms} m/s)` : null);
      }
    };

    let stage: FaultsStage;
    try {
      stage = new FaultsStage({
        container: el,
        state: viewState,
        callbacks: {
          onSelect: handleSelect,
          onHover: handleHover,
          onContextLost: setContextLost,
          onTimeUpdate: (t) => setElapsedSec(t),
        },
      });
    } catch {
      setContextLost(true); // no graphics context to be had right now: leave the restart button up
      return;
    }
    stageRef.current = stage;
    setContextLost(false);

    return () => {
      stage.dispose();
      stageRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageEpoch]);

  const restartStage = () => {
    setHoverLabel(null);
    setStageEpoch((n) => n + 1);
  };

  /** Moves the stage's own clock and the page's copy of it together. */
  const seekTo = (sec: number) => {
    setElapsedSec(sec);
    stageRef.current?.seek(sec);
  };

  React.useEffect(() => {
    stageRef.current?.setState(viewState);
  }, [viewState]);

  const launchScenario = (scenarioId: string) => {
    const sc = getScenarioById(scenarioId);
    if (!sc) return;
    setActiveScenarioId(sc.id);
    setSelectedFaultId(sc.faultId);
    seekTo(0);
    setPlaying(true);
    setDepthSliceKm(Math.min(FAULTS_MAX_DEPTH_KM, Math.round(sc.hypocenter.depthKm)));
  };

  const navLink = (href: string, label: string) => {
    if (inWorkspace) {
      openPage(href, label);
    } else if (typeof window !== "undefined") {
      window.location.assign(href);
    }
  };

  return (
    <div
      ref={pageRef}
      className="relative flex h-full w-full overflow-hidden bg-[#040914] text-slate-100 select-none"
    >
      {/* Left Explorer Drawer */}
      <aside
        data-faults-explorer
        onWheel={(e) => e.stopPropagation()}
        className={`${
          leftOpen ? "w-[300px] max-w-[50%]" : "w-0 border-r-0"
        } shrink-0 z-20 transition-all duration-200 bg-slate-950/88 backdrop-blur-md border-r border-slate-800/80 flex flex-col overflow-hidden relative`}
      >
        <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold tracking-wide text-slate-100 truncate">
                SoCal Faults 3D
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                Subsurface Cutaway · 0–20 km
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLeftOpen(false)}
            className="p-1 rounded hover:bg-slate-800/80 text-slate-400 hover:text-slate-100"
            title="Collapse left panel"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {/* Quick workspace links */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => navLink("/oc-map", "OC Map 3D")}
              className="flex items-center justify-center gap-1.5 rounded border border-slate-800 bg-slate-900/70 hover:bg-slate-800 px-2 py-1.5 text-[11px] text-cyan-300 transition-colors"
            >
              <Mountain className="w-3.5 h-3.5" />
              OC 3D Map
            </button>
            <button
              type="button"
              onClick={() => navLink("/learn", "Learning Hub")}
              className="flex items-center justify-center gap-1.5 rounded border border-slate-800 bg-slate-900/70 hover:bg-slate-800 px-2 py-1.5 text-[11px] text-emerald-300 transition-colors"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Learn Hub
            </button>
          </div>

          {/* Rupture Scenarios */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-400" />
                Rupture Scenarios
              </span>
              <span>{RUPTURE_SCENARIOS.length}</span>
            </div>
            <div className="space-y-1">
              {RUPTURE_SCENARIOS.map((sc) => {
                const active = sc.id === activeScenarioId;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => launchScenario(sc.id)}
                    className={`w-full text-left rounded-md border px-2.5 py-2 transition-colors ${
                      active
                        ? "bg-slate-800/90 border-rose-400/60 text-slate-50"
                        : "bg-slate-900/60 border-slate-800/80 text-slate-300 hover:bg-slate-800/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold truncate">{sc.name}</span>
                      <span
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950/80 border border-slate-700"
                        style={{ color: sc.color }}
                      >
                        M{sc.magnitudeMw.toFixed(1)}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                      {sc.kind === "historic" ? `${sc.year} Historic` : "USGS/SCEC Scenario"} · {sc.hypocenter.depthKm.toFixed(1)} km deep
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Major Faults */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1">
                <Layers className="w-3 h-3 text-cyan-400" />
                Major Faults
              </span>
              <span>{SOCAL_FAULTS.length}</span>
            </div>
            <div className="space-y-1">
              {SOCAL_FAULTS.map((fault) => {
                const selected = fault.id === selectedFaultId;
                return (
                  <button
                    key={fault.id}
                    type="button"
                    onClick={() => setSelectedFaultId(selected ? null : fault.id)}
                    className={`w-full text-left rounded-md border px-2.5 py-1.5 transition-colors flex items-center gap-2 ${
                      selected
                        ? "bg-slate-800/90 border-cyan-400/60 text-white"
                        : "bg-slate-900/50 border-slate-800/70 text-slate-300 hover:bg-slate-800/50"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: fault.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium truncate">{fault.shortName}</div>
                      <div className="text-[9.5px] text-slate-400 truncate">
                        {fault.slipRateRange} · Dip {fault.dipDeg}° · Max M{fault.maxMw.toFixed(1)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Cutaway Sliders */}
          <section className="space-y-3 rounded-md border border-slate-800/80 bg-slate-900/55 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <SlidersHorizontal className="w-3 h-3 text-cyan-400" />
              Cutaway Controls
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Depth Slice</span>
                <span className="font-mono text-cyan-300">{depthSliceKm.toFixed(1)} km</span>
              </div>
              <input
                type="range"
                min={0}
                max={FAULTS_MAX_DEPTH_KM}
                step={0.5}
                value={depthSliceKm}
                onChange={(e) => setDepthSliceKm(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
              <div className="flex items-center justify-between text-[9.5px] text-slate-400">
                <span className="truncate">{sliceLayer.name}</span>
                <span className="font-mono shrink-0 ml-2">Strength {strengthPct}%</span>
              </div>
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Surface Opacity</span>
                <span className="font-mono text-slate-300">{Math.round(surfaceOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.08}
                max={0.95}
                step={0.02}
                value={surfaceOpacity}
                onChange={(e) => setSurfaceOpacity(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </label>

            {/* Layer Toggles */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setShowPWaves((v) => !v)}
                className={`flex items-center justify-center gap-1 rounded border px-2 py-1 text-[10.5px] transition-colors ${
                  showPWaves
                    ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-200"
                    : "bg-slate-950/60 border-slate-800 text-slate-500"
                }`}
              >
                <Waves className="w-3 h-3" /> P-Waves
              </button>
              <button
                type="button"
                onClick={() => setShowSWaves((v) => !v)}
                className={`flex items-center justify-center gap-1 rounded border px-2 py-1 text-[10.5px] transition-colors ${
                  showSWaves
                    ? "bg-orange-500/20 border-orange-400/60 text-orange-200"
                    : "bg-slate-950/60 border-slate-800 text-slate-500"
                }`}
              >
                <Radio className="w-3 h-3" /> S-Waves
              </button>
              <button
                type="button"
                onClick={() => setShowFaultRibbons((v) => !v)}
                className={`flex items-center justify-center gap-1 rounded border px-2 py-1 text-[10.5px] transition-colors ${
                  showFaultRibbons
                    ? "bg-rose-500/20 border-rose-400/60 text-rose-200"
                    : "bg-slate-950/60 border-slate-800 text-slate-500"
                }`}
              >
                <Eye className="w-3 h-3" /> Ribbons
              </button>
              <button
                type="button"
                onClick={() => setShowCityBeacons((v) => !v)}
                className={`flex items-center justify-center gap-1 rounded border px-2 py-1 text-[10.5px] transition-colors ${
                  showCityBeacons
                    ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
                    : "bg-slate-950/60 border-slate-800 text-slate-500"
                }`}
              >
                <MapPin className="w-3 h-3" /> Cities
              </button>
            </div>
          </section>

          {/* Camera Presets */}
          <section className="space-y-1.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <Compass className="w-3 h-3 text-slate-400" />
              Camera Views
            </div>
            <div className="flex flex-wrap gap-1">
              {CAMERA_BUTTONS.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => stageRef.current?.setCameraPreset(btn.id)}
                  className="rounded border border-slate-800 bg-slate-900/70 hover:bg-slate-800 px-2 py-1 text-[10.5px] text-slate-300 hover:text-white transition-colors"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </aside>

      {/* Main 3D Viewport */}
      <main className="relative flex-1 min-w-0 h-full overflow-hidden">
        <div ref={containerRef} data-faults-canvas className="absolute inset-0 h-full w-full" />

        {/* Drawer reopen buttons */}
        {!leftOpen && (
          <button
            type="button"
            onClick={() => setLeftOpen(true)}
            className="absolute left-3 top-3 z-20 flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-950/88 backdrop-blur-md px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-900"
          >
            <ChevronRight className="w-3.5 h-3.5" /> Faults
          </button>
        )}
        {!rightOpen && (
          <button
            type="button"
            onClick={() => setRightOpen(true)}
            className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-950/88 backdrop-blur-md px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-900"
          >
            Details <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Top-center Live Floating HUD & Research Paper Button */}
        <div
          data-faults-hud=""
          className={`pointer-events-none absolute ${narrow ? "top-12" : "top-3"} left-1/2 -translate-x-1/2 z-10 flex w-max max-w-[calc(100%-16px)] flex-wrap items-center justify-center gap-1.5`}
        >
          <div className="pointer-events-auto flex flex-col items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/88 backdrop-blur-md px-3 py-1.5 text-[11px] leading-tight shadow-xl">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: activeScenario.color }}
              />
              <span className="max-w-[200px] truncate font-semibold text-slate-100">
                {activeScenario.name}
              </span>
              <span className="shrink-0 font-mono text-amber-300">
                M{activeScenario.magnitudeMw.toFixed(1)}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[10px] font-mono">
              <span className="text-cyan-300">P {waveSnap.pRadiusKm.toFixed(0)} km</span>
              <span className="text-slate-600">·</span>
              <span className="text-orange-300">S {waveSnap.sRadiusKm.toFixed(0)} km</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openFaultsReport()}
            className="pointer-events-auto flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-cyan-500/45 bg-slate-950/88 hover:bg-cyan-950/70 backdrop-blur-md px-2.5 py-1.5 text-[10.5px] font-medium text-cyan-200 shadow-xl transition-colors"
            title="Open Research v2 paper in floating tab"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            Research
          </button>
        </div>

        {/* Hover Pill */}
        {hoverLabel && (
          <div
            className={`pointer-events-none absolute ${narrow ? "top-[136px]" : "top-[66px]"} left-1/2 -translate-x-1/2 z-10 rounded-md border border-slate-700/80 bg-slate-950/90 backdrop-blur-md px-2.5 py-1 text-[11px] text-slate-100 shadow-lg`}
          >
            {hoverLabel}
          </div>
        )}

        {/* Bottom Floating Wave Transport Bar */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(560px,calc(100%-24px))] rounded-xl border border-slate-700/80 bg-slate-950/90 backdrop-blur-md px-3.5 py-2.5 shadow-2xl">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 transition-colors shrink-0"
              title={playing ? "Pause wave playback" : "Play wave playback"}
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                seekTo(0);
                setPlaying(true);
              }}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors shrink-0"
              title="Restart rupture"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                <span>
                  T + <span className="font-mono text-slate-100">{elapsedSec.toFixed(1)} s</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  P-wave {P_WAVE_VELOCITY_KM_S.toFixed(1)} km/s / S-wave {S_WAVE_VELOCITY_KM_S.toFixed(1)} km/s
                </span>
                <span className="font-mono">{activeScenario.simDurationSec}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={activeScenario.simDurationSec}
                step={0.2}
                value={elapsedSec}
                onChange={(e) => {
                  setPlaying(false);
                  seekTo(Number(e.target.value));
                }}
                className="w-full accent-rose-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* WebGL Context Lost Overlay */}
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/92 p-6">
            <div className="max-w-sm rounded-lg border border-rose-500/40 bg-slate-900 p-4 text-center space-y-2">
              <div className="text-sm font-semibold text-rose-300">3D view paused</div>
              <div className="text-xs text-slate-400">
                The graphics driver paused the subsurface cutaway. Your scenario and settings are kept.
              </div>
              <button
                type="button"
                onClick={restartStage}
                className="rounded-md border border-rose-400/50 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-500/35"
              >
                Restart 3D view
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Right Inspector & City MMI Table */}
      <aside
        data-faults-inspector
        onWheel={(e) => e.stopPropagation()}
        className={`${
          rightOpen ? "w-[330px] max-w-[50%]" : "w-0 border-l-0"
        } shrink-0 z-20 transition-all duration-200 bg-slate-950/88 backdrop-blur-md border-l border-slate-800/80 flex flex-col overflow-hidden relative`}
      >
        <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-800/80">
          <div className="text-xs font-semibold tracking-wide text-slate-100">
            Inspector & Live Shaking
          </div>
          <button
            type="button"
            onClick={() => setRightOpen(false)}
            className="p-1 rounded hover:bg-slate-800/80 text-slate-400 hover:text-slate-100"
            title="Collapse right panel"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
          {/* Selected fault, or the earthquake itself when no fault drawn here caused it */}
          {selectedFault ? (
            <section className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: selectedFault.color }}
                    />
                    <h2 className="text-xs font-semibold text-slate-50 leading-snug">
                      {selectedFault.name}
                    </h2>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{selectedFault.kindLabel}</div>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-300 shrink-0">
                  M{selectedFault.maxMw.toFixed(1)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded bg-slate-950/70 border border-slate-800/80 py-1.5 px-1">
                  <div className="text-[9px] text-slate-500 uppercase">Slip</div>
                  <div className="text-[10.5px] font-mono text-slate-100">{selectedFault.slipRateRange}</div>
                </div>
                <div className="rounded bg-slate-950/70 border border-slate-800/80 py-1.5 px-1">
                  <div className="text-[9px] text-slate-500 uppercase">Dip</div>
                  <div className="text-[10.5px] font-mono text-slate-100">{selectedFault.dipDeg}°</div>
                </div>
                <div className="rounded bg-slate-950/70 border border-slate-800/80 py-1.5 px-1">
                  <div className="text-[9px] text-slate-500 uppercase">Depth</div>
                  <div className="text-[10.5px] font-mono text-slate-100">
                    {selectedFault.topDepthKm}–{selectedFault.bottomDepthKm} km
                  </div>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-300">{selectedFault.summary}</p>
              <div className="rounded bg-rose-950/25 border border-rose-500/25 px-2.5 py-1.5 text-[10.5px] text-rose-200 leading-snug">
                <span className="font-semibold">OC Impact:</span> {selectedFault.ocImpact}
              </div>
              <div className="text-[10px] text-slate-400">
                Recurrence: <span className="text-slate-200">{selectedFault.recurrenceYears}</span> · Last:{" "}
                <span className="text-slate-200">{selectedFault.lastMajorEvent}</span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedFault.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-950/70 hover:bg-slate-800 px-2 py-0.5 text-[10px] text-cyan-300 transition-colors"
                  >
                    {src.org} <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ))}
                <button
                  type="button"
                  onClick={() => openFaultsReport("oc-fault-matrix")}
                  className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/30 hover:bg-cyan-900/50 px-2 py-0.5 text-[10px] text-cyan-200 transition-colors"
                >
                  <BookOpen className="w-2.5 h-2.5" /> Read Report
                </button>
              </div>
            </section>
          ) : (
            <section
              data-faults-event={activeScenario.id}
              className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: activeScenario.color }}
                    />
                    <h2 className="text-xs font-semibold text-slate-50 leading-snug">
                      {activeScenario.name}
                    </h2>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{activeScenario.faultLabel}</div>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-300 shrink-0">
                  M{activeScenario.magnitudeMw.toFixed(1)}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300">{activeScenario.summary}</p>
              <p className="text-[10px] leading-snug text-slate-400">
                This fault is not one of the {SOCAL_FAULTS.length} drawn in the 3D view.
              </p>
              <a
                href={activeScenario.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-950/70 hover:bg-slate-800 px-2 py-0.5 text-[10px] text-cyan-300 transition-colors"
              >
                Source <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </section>
          )}

          {/* Live City Arrival & MMI Table */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                City Wave Arrival & MMI
              </div>
              <span className="text-[10px] text-slate-500">Alluvial amp vs bedrock</span>
            </div>

            <div className="rounded-lg border border-slate-800/80 bg-slate-900/55 overflow-hidden">
              <table className="w-full text-left border-collapse text-[10.5px]">
                <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800/80">
                  <tr>
                    <th className="py-1.5 px-2 font-medium">City</th>
                    <th className="py-1.5 px-1.5 font-medium text-right">P / S (s)</th>
                    <th className="py-1.5 px-1.5 font-medium text-right">Lag</th>
                    <th className="py-1.5 px-2 font-medium text-right">MMI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {cityResults.map((row) => {
                    const selected = row.city.id === selectedCityId;
                    return (
                      <tr
                        key={row.city.id}
                        onClick={() => setSelectedCityId(row.city.id)}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? "bg-slate-800/80"
                            : row.sArrived
                              ? "bg-orange-950/15 hover:bg-slate-800/50"
                              : row.pArrived
                                ? "bg-cyan-950/15 hover:bg-slate-800/50"
                                : "hover:bg-slate-800/40"
                        }`}
                      >
                        <td className="py-1.5 px-2">
                          <div className="font-medium text-slate-100 leading-tight">
                            {row.city.name}
                          </div>
                          <div
                            className="text-[9px] text-slate-500"
                            title="Closest distance to the rupture. Arrival times are from where it started."
                          >
                            {row.ruptureDistanceKm.toFixed(0)} km ·{" "}
                            {row.city.siteClass === "alluvial_basin"
                              ? "Basin"
                              : row.city.siteClass === "bedrock"
                                ? "Rock"
                                : "Soil"}
                          </div>
                        </td>
                        <td className="py-1.5 px-1.5 text-right font-mono text-[10px]">
                          <span className={row.pArrived ? "text-cyan-300" : "text-slate-500"}>
                            {row.pArrivalSec.toFixed(1)}
                          </span>
                          <span className="text-slate-600"> / </span>
                          <span className={row.sArrived ? "text-orange-300" : "text-slate-500"}>
                            {row.sArrivalSec.toFixed(1)}
                          </span>
                        </td>
                        <td className="py-1.5 px-1.5 text-right font-mono text-[10px] text-emerald-300">
                          {row.spLagSec.toFixed(1)}s
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <span
                            className="inline-block min-w-[28px] text-center font-mono font-semibold text-[10px] px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-700/80"
                            style={{ color: row.mmiColor }}
                            title={`MMI ${row.mmi.toFixed(1)} (${row.mmiLabel}) · PGA ${(row.pgaG * 100).toFixed(1)}% g`}
                          >
                            {row.mmiRoman}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 0–20 km Crust Layers */}
          <section className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              0–20 km Brittle–Ductile Crust
            </div>
            <div className="space-y-1">
              {CRUST_LAYERS.map((layer) => {
                const active = layer.id === sliceLayer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setDepthSliceKm((layer.minDepthKm + layer.maxDepthKm) / 2)}
                    className={`w-full text-left rounded-md border px-2.5 py-1.5 transition-colors ${
                      active
                        ? "bg-slate-800/85 border-cyan-400/50"
                        : "bg-slate-900/45 border-slate-800/70 hover:bg-slate-800/45"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="flex items-center gap-1.5 font-medium text-slate-100">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: layer.color }}
                        />
                        {layer.name}
                      </span>
                      <span className="font-mono text-[9.5px] text-slate-400 shrink-0 ml-1">
                        {layer.minDepthKm}–{layer.maxDepthKm} km
                      </span>
                    </div>
                    {active && (
                      <p className="mt-1 text-[10px] leading-snug text-slate-400">{layer.summary}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
