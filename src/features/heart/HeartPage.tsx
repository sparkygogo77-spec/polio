"use client";

import * as React from "react";
import type { RouteProps } from "@/core/types";
import { openPage, useInWorkspace } from "@/core/shell/workspacePages";
import * as ResearchFloat from "@/features/research/float";
import { usePageDrawers } from "@/features/ocmap/pageDrawers";
import { placeTooltip } from "@/features/ocmap/stageKit";
import {
  Activity,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Droplets,
  ExternalLink,
  Eye,
  HeartPulse,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  HEART_PHASES,
  HEART_PRESETS,
  HEART_RESEARCH_REPORT_ID,
  HEART_SOUND_MARKERS,
  buildWiggersSeries,
  clampBpm,
  computeHemodynamics,
  getHeartPresetById,
  normalizePhase,
  sampleCardiacCycle,
} from "./data/physiology";
import {
  HEART_CAMERA_PRESETS,
  HEART_STRUCTURES,
  getHeartStructureById,
} from "./data/structures";
import {
  CHART_H,
  CHART_PAD_L,
  CHART_PAD_R,
  CHART_W,
  chartPhaseAt,
  chartPolyline,
  chartX,
} from "./data/wiggersChart";
import { HeartStage } from "./scene";
import type {
  CardiacSample,
  HeartCameraPresetId,
  HeartLayerKey,
  HeartLayerVisibility,
  HeartPresetId,
  HeartStructureCategory,
  WiggersSeriesPoint,
} from "./types";

const LAYER_CONTROLS: readonly {
  key: HeartLayerKey;
  label: string;
  desc: string;
  accent: string;
}[] = [
  { key: "cutawayWall", label: "Cutaway Wall", desc: "Outer myocardium & apex shell", accent: "#f43f5e" },
  { key: "bloodFlow", label: "Blood Flow", desc: "O₂ crimson & deoxy cobalt streams", accent: "#38bdf8" },
  { key: "conduction", label: "Electrical Conduction", desc: "SA → AV → His → Purkinje wave", accent: "#facc15" },
  { key: "valves", label: "Valves", desc: "4 animated hinged leaflet valves", accent: "#fb923c" },
];

const CATEGORY_LABELS: Record<HeartStructureCategory, string> = {
  chamber: "Chambers",
  valve: "Valves",
  vessel: "Great Vessels",
  septum_wall: "Septum & Wall",
  coronary: "Coronary Arteries",
  conduction: "Conduction System",
};

const CATEGORY_ORDER: readonly HeartStructureCategory[] = [
  "chamber",
  "valve",
  "vessel",
  "septum_wall",
  "coronary",
  "conduction",
];

const SPEED_OPTIONS: readonly { label: string; value: number }[] = [
  { label: "0.1×", value: 0.1 },
  { label: "0.25×", value: 0.25 },
  { label: "0.5×", value: 0.5 },
  { label: "1×", value: 1.0 },
];

const DEFAULT_LAYERS: HeartLayerVisibility = {
  cutawayWall: true,
  bloodFlow: true,
  conduction: true,
  valves: true,
};

function openHeartResearch(section?: string, term?: string) {
  ResearchFloat.openFloatPaper(`/research/${HEART_RESEARCH_REPORT_ID}`, {
    title: "Heart Hemodynamics",
    section,
    term,
    dock: "right",
  });
}

interface WiggersChartProps {
  series: readonly WiggersSeriesPoint[];
  phase: number;
  sample: CardiacSample;
  maxPressure: number;
  onScrub: (phase: number) => void;
}

const WIGGERS_COMPACT_LABELS: Record<string, string> = {
  atrial_systole: "Atrial Kick",
  isovolumetric_contraction: "Iso. C",
  rapid_ejection: "Rapid Eject.",
  reduced_ejection: "Reduced Ej.",
  isovolumetric_relaxation: "Iso. R",
  rapid_inflow: "Rapid Inflow",
  diastasis: "Diastasis",
};

function WiggersChart({
  series,
  phase,
  sample,
  maxPressure,
  onScrub,
}: WiggersChartProps) {
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const draggingRef = React.useRef(false);

  const W = CHART_W;
  const H = CHART_H;
  const padL = CHART_PAD_L;
  const padR = CHART_PAD_R;

  // Vertical bands: Phase strip (top 2-25), Pressure, LV Volume, ECG (bottom)
  const pTop = 30;
  const pH = 78;
  const vTop = 117;
  const vH = 34;
  const eTop = 160;
  const eH = 32;

  const yP = (mmHg: number) => pTop + pH - (Math.max(0, Math.min(maxPressure, mmHg)) / maxPressure) * pH;
  const yV = (ml: number) => {
    const lo = 25;
    const hi = 170;
    return vTop + vH - ((Math.max(lo, Math.min(hi, ml)) - lo) / (hi - lo)) * vH;
  };
  const yE = (mv: number) => {
    const lo = -0.45;
    const hi = 1.4;
    return eTop + eH - ((Math.max(lo, Math.min(hi, mv)) - lo) / (hi - lo)) * eH;
  };

  const lvPath = React.useMemo(
    () => chartPolyline(series, (pt) => yP(pt.lvPressureMmHg)),
    [series, maxPressure]
  );
  const aoPath = React.useMemo(
    () => chartPolyline(series, (pt) => yP(pt.aorticPressureMmHg)),
    [series, maxPressure]
  );
  const laPath = React.useMemo(
    () => chartPolyline(series, (pt) => yP(pt.laPressureMmHg)),
    [series, maxPressure]
  );
  const rvPath = React.useMemo(
    () => chartPolyline(series, (pt) => yP(pt.rvPressureMmHg)),
    [series, maxPressure]
  );
  const volPath = React.useMemo(
    () => chartPolyline(series, (pt) => yV(pt.lvVolumeMl)),
    [series]
  );
  const ecgPath = React.useMemo(
    () => chartPolyline(series, (pt) => yE(pt.ecgMv)),
    [series]
  );

  const scrubFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const nextPhase = chartPhaseAt(clientX, svg.getBoundingClientRect());
    if (nextPhase !== null) onScrub(nextPhase);
  };

  const cursorX = chartX(phase);
  const pTicks = maxPressure >= 180 ? [0, 60, 120, 180] : [0, 40, 80, 120, 160];

  return (
    <div
      className="select-none rounded-2xl border border-white/10 bg-[#080e1a]/92 px-3 py-2 shadow-[0_12px_36px_rgba(0,0,0,0.5)] backdrop-blur-md"
      data-heart-wiggers=""
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold uppercase tracking-wider text-slate-300">
            Synchronized Wiggers Diagram
          </span>
          <span className="flex items-center gap-1 text-rose-300">
            <span className="h-1.5 w-3 rounded-full bg-rose-500" /> LV {sample.lvPressureMmHg.toFixed(0)} mmHg
          </span>
          <span className="flex items-center gap-1 text-amber-300">
            <span className="h-1.5 w-3 rounded-full bg-amber-400" /> Ao {sample.aorticPressureMmHg.toFixed(0)}
          </span>
          <span className="flex items-center gap-1 text-pink-300">
            <span className="h-1.5 w-3 rounded-full bg-pink-400" /> LA {sample.laPressureMmHg.toFixed(0)}
          </span>
          <span className="flex items-center gap-1 text-sky-300">
            <span className="h-1.5 w-3 rounded-full bg-sky-400" /> RV {sample.rvPressureMmHg.toFixed(0)}
          </span>
          <span className="flex items-center gap-1 text-cyan-300">
            <span className="h-1.5 w-3 rounded-full bg-cyan-400" /> Vol {sample.lvVolumeMl.toFixed(0)} mL
          </span>
          <span className="flex items-center gap-1 text-emerald-300">
            <span className="h-1.5 w-3 rounded-full bg-emerald-400" /> ECG {sample.ecgMv >= 0 ? "+" : ""}{sample.ecgMv.toFixed(2)} mV
          </span>
        </div>
        <span className="text-[10px] text-slate-400">
          Click or drag curve to scrub phase ·{" "}
          <span className="font-semibold" style={{ color: sample.phaseMeta.color }}>
            {sample.phaseMeta.label}
          </span>
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="h-[150px] w-full cursor-ew-resize md:h-[172px]"
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          scrubFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          scrubFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      >
        {/* 7-Phase stacked top strip: P# badge above compact label so narrow phases never overlap */}
        {HEART_PHASES.map((ph) => {
          const x1 = chartX(ph.start);
          const x2 = chartX(ph.end);
          const segW = Math.max(1, x2 - x1 - 1);
          const midX = (x1 + x2) / 2;
          const isCurrent = ph.id === sample.phaseId;
          const compactLabel = WIGGERS_COMPACT_LABELS[ph.id] ?? ph.shortLabel;
          return (
            <g key={ph.id}>
              <title>{`P${ph.order}: ${ph.label} — ${ph.ecgEvent} · ${ph.heartSound}`}</title>
              <rect
                x={x1 + 0.5}
                y={2}
                width={segW}
                height={23}
                rx={3}
                fill={ph.color}
                fillOpacity={isCurrent ? 0.38 : 0.14}
              />
              {isCurrent && (
                <rect
                  x={x1}
                  y={pTop}
                  width={Math.max(1, x2 - x1)}
                  height={eTop + eH - pTop}
                  fill={ph.color}
                  fillOpacity={0.07}
                />
              )}
              <text
                x={midX}
                y={11.5}
                textAnchor="middle"
                fill={isCurrent ? "#ffffff" : ph.color}
                fontSize={7.8}
                fontWeight={700}
              >
                {`P${ph.order}`}
              </text>
              {segW >= 42 && (
                <text
                  x={midX}
                  y={21.5}
                  textAnchor="middle"
                  fill={isCurrent ? "#f8fafc" : "#cbd5e1"}
                  fontSize={7.6}
                  fontWeight={isCurrent ? 600 : 500}
                >
                  {compactLabel}
                </text>
              )}
            </g>
          );
        })}

        {/* Band labels & horizontal grid */}
        {pTicks.map((tick) => {
          const y = yP(tick);
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(148,163,184,0.14)" strokeWidth={1} />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize={8.5}>
                {tick}
              </text>
            </g>
          );
        })}
        <text x={10} y={pTop + pH / 2} fill="#64748b" fontSize={8} transform={`rotate(-90 10 ${pTop + pH / 2})`} textAnchor="middle">
          mmHg
        </text>

        {/* Divider lines between bands */}
        <line x1={padL} y1={vTop - 4} x2={W - padR} y2={vTop - 4} stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
        <text x={padL - 6} y={vTop + 10} textAnchor="end" fill="#67e8f9" fontSize={8}>
          150
        </text>
        <text x={padL - 6} y={vTop + vH - 2} textAnchor="end" fill="#67e8f9" fontSize={8}>
          40
        </text>
        <text x={10} y={vTop + vH / 2} fill="#67e8f9" fontSize={8} transform={`rotate(-90 10 ${vTop + vH / 2})`} textAnchor="middle">
          mL
        </text>

        <line x1={padL} y1={eTop - 4} x2={W - padR} y2={eTop - 4} stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
        <line x1={padL} y1={yE(0)} x2={W - padR} y2={yE(0)} stroke="rgba(16,185,129,0.2)" strokeWidth={1} strokeDasharray="3 3" />
        <text x={padL - 6} y={eTop + eH / 2 + 3} textAnchor="end" fill="#6ee7b7" fontSize={8}>
          ECG
        </text>

        {/* S1 / S2 acoustic closure vertical markers */}
        {HEART_SOUND_MARKERS.map((m) => {
          const sx = chartX(m.phase);
          return (
            <g key={m.id}>
              <line
                x1={sx}
                y1={pTop}
                x2={sx}
                y2={eTop + eH}
                stroke="rgba(250,204,21,0.38)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <rect x={sx - 10} y={pTop + 2} width={20} height={11} rx={3} fill="rgba(250,204,21,0.22)" />
              <text x={sx} y={pTop + 10.5} textAnchor="middle" fill="#fef08a" fontSize={8} fontWeight={700}>
                {m.shortLabel}
              </text>
            </g>
          );
        })}

        {/* Curves */}
        <polyline fill="none" stroke="#38bdf8" strokeWidth={1.6} strokeOpacity={0.85} points={rvPath} />
        <polyline fill="none" stroke="#f472b6" strokeWidth={1.6} strokeOpacity={0.9} points={laPath} />
        <polyline fill="none" stroke="#fbbf24" strokeWidth={2.0} strokeDasharray="5 3" points={aoPath} />
        <polyline fill="none" stroke="#f43f5e" strokeWidth={2.3} points={lvPath} />
        <polyline fill="none" stroke="#22d3ee" strokeWidth={2.0} points={volPath} />
        <polyline fill="none" stroke="#34d399" strokeWidth={1.9} points={ecgPath} />

        {/* Live moving phase cursor */}
        <line
          x1={cursorX}
          y1={pTop - 4}
          x2={cursorX}
          y2={eTop + eH}
          stroke="#f8fafc"
          strokeWidth={1.6}
          strokeOpacity={0.9}
        />
        <circle cx={cursorX} cy={yP(sample.lvPressureMmHg)} r={3.8} fill="#f43f5e" stroke="#fff" strokeWidth={1.2} />
        <circle cx={cursorX} cy={yP(sample.aorticPressureMmHg)} r={3.3} fill="#fbbf24" stroke="#080e1a" strokeWidth={1} />
        <circle cx={cursorX} cy={yP(sample.laPressureMmHg)} r={2.8} fill="#f472b6" stroke="#080e1a" strokeWidth={0.8} />
        <circle cx={cursorX} cy={yV(sample.lvVolumeMl)} r={3.2} fill="#22d3ee" stroke="#080e1a" strokeWidth={1} />
        <circle cx={cursorX} cy={yE(sample.ecgMv)} r={3.2} fill="#34d399" stroke="#080e1a" strokeWidth={1} />
      </svg>
    </div>
  );
}

export function HeartPage(_props: RouteProps) {
  const inWorkspace = useInWorkspace();
  const pageRef = React.useRef<HTMLDivElement | null>(null);
  const canvasHostRef = React.useRef<HTMLDivElement | null>(null);
  const gapRef = React.useRef<HTMLDivElement | null>(null);
  const tooltipRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<HeartStage | null>(null);

  const [presetId, setPresetId] = React.useState<HeartPresetId>("normal_sinus");
  const [bpm, setBpm] = React.useState<number>(72);
  const [playing, setPlaying] = React.useState<boolean>(true);
  const [speed, setSpeed] = React.useState<number>(0.5);
  const [phase, setPhase] = React.useState<number>(0.08);
  const [layers, setLayers] = React.useState<HeartLayerVisibility>(DEFAULT_LAYERS);
  const [cameraPresetId, setCameraPresetId] = React.useState<HeartCameraPresetId>("anterior_cutaway");
  const [selectedId, setSelectedId] = React.useState<string | null>("left_ventricle");
  const [hoverInfo, setHoverInfo] = React.useState<{ id: string; x: number; y: number } | null>(null);
  const [contextLost, setContextLost] = React.useState(false);
  const [stageEpoch, setStageEpoch] = React.useState(0);
  const { leftOpen, rightOpen, setLeftOpen, setRightOpen } = usePageDrawers(pageRef, {
    left: true,
    right: !inWorkspace,
  });

  // The 3D view frames the heart for the space the header, drawers and chart leave free
  const measureFree = React.useCallback(() => {
    const gap = gapRef.current;
    if (!gap || !pageRef.current?.clientWidth) return; // a hidden workspace tab measures 0
    stageRef.current?.setFreeRect({ x: gap.offsetLeft, y: gap.offsetTop, w: gap.offsetWidth, h: gap.offsetHeight });
  }, []);
  React.useLayoutEffect(() => {
    const seen = new ResizeObserver(measureFree);
    if (gapRef.current) seen.observe(gapRef.current);
    if (pageRef.current) seen.observe(pageRef.current);
    return () => seen.disconnect();
  }, [measureFree]);
  // Swapping one drawer for the other moves the gap without changing its size, which the observer cannot see
  React.useLayoutEffect(measureFree, [measureFree, leftOpen, rightOpen]);

  // Refs synced for the 60fps requestAnimationFrame loop (avoids restarting loop every frame)
  const simRef = React.useRef({
    phase: 0.08,
    bpm: 72,
    playing: true,
    speed: 0.5,
    presetId: "normal_sinus" as HeartPresetId,
    layers: DEFAULT_LAYERS,
    selectedId: "left_ventricle" as string | null,
  });

  // The loop owns the phase (handleScrub writes it straight in): the one held by React is always a little behind.
  React.useEffect(() => {
    simRef.current.bpm = bpm;
    simRef.current.playing = playing;
    simRef.current.speed = speed;
    simRef.current.presetId = presetId;
    simRef.current.layers = layers;
    simRef.current.selectedId = selectedId;
  }, [bpm, playing, speed, presetId, layers, selectedId]);

  // Mount Three.js HeartStage cleanly and dispose on unmount; a new stageEpoch rebuilds only this
  React.useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    let stage: HeartStage;
    try {
      stage = new HeartStage(host, {
        onSelect: (id) => {
          if (id) {
            setSelectedId(id);
            setRightOpen(true);
          } else {
            setSelectedId(null);
          }
        },
        onHover: (info) => setHoverInfo(info),
        onContextLost: (lost) => setContextLost(lost),
      });
    } catch {
      setContextLost(true); // no graphics context to be had right now: leave the restart button up
      return;
    }
    stageRef.current = stage;
    measureFree();
    setContextLost(false);
    if (cameraPresetId !== "anterior_cutaway") stage.setCameraPreset(cameraPresetId);

    let raf = 0;
    let lastTs = performance.now();
    let uiAccum = 0;

    const tick = (now: number) => {
      raf = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = simRef.current;
      if (s.playing) {
        const bps = clampBpm(s.bpm) / 60;
        s.phase = normalizePhase(s.phase + dt * bps * s.speed);
        uiAccum += dt;
        if (uiAccum >= 0.032) {
          uiAccum = 0;
          setPhase(s.phase);
        }
      }
      const sample = sampleCardiacCycle(s.phase, s.presetId, s.bpm);
      stage.renderFrame(sample, s.layers, s.selectedId, dt, s.presetId);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      stage.dispose();
      stageRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageEpoch]);

  const restartStage = () => {
    setHoverInfo(null);
    setStageEpoch((n) => n + 1);
  };

  const preset = React.useMemo(() => getHeartPresetById(presetId), [presetId]);
  const hemo = React.useMemo(() => computeHemodynamics(presetId, bpm), [presetId, bpm]);
  const series = React.useMemo(() => buildWiggersSeries(presetId, 160, bpm), [presetId, bpm]);
  const sample = React.useMemo(() => sampleCardiacCycle(phase, presetId, bpm), [phase, presetId, bpm]);
  const selectedStructure = React.useMemo(() => getHeartStructureById(selectedId), [selectedId]);
  const hoveredStructure = React.useMemo(() => getHeartStructureById(hoverInfo?.id ?? null), [hoverInfo]);

  // Place the tooltip once its own size is known, so all of it stays inside the 3D view
  React.useLayoutEffect(() => {
    const tip = tooltipRef.current;
    const host = canvasHostRef.current;
    if (!tip || !host || !hoverInfo) return;
    const at = placeTooltip(
      hoverInfo,
      { width: tip.offsetWidth, height: tip.offsetHeight },
      { width: host.clientWidth, height: host.clientHeight }
    );
    tip.style.left = `${at.left}px`;
    tip.style.top = `${at.top}px`;
  }, [hoverInfo, hoveredStructure]);

  const maxPressure = React.useMemo(
    () => (preset.lvPeakMmHg > 155 ? 200 : 165),
    [preset.lvPeakMmHg]
  );

  const handleSelectPreset = (nextId: HeartPresetId) => {
    const spec = getHeartPresetById(nextId);
    setPresetId(nextId);
    setBpm(spec.defaultBpm);
    simRef.current.presetId = nextId;
    simRef.current.bpm = spec.defaultBpm;
  };

  const handleScrub = (nextPhase: number) => {
    const norm = normalizePhase(nextPhase);
    setPlaying(false);
    setPhase(norm);
    simRef.current.playing = false;
    simRef.current.phase = norm;
  };

  const handleToggleLayer = (key: HeartLayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCameraPreset = (id: HeartCameraPresetId) => {
    setCameraPresetId(id);
    stageRef.current?.setCameraPreset(id);
  };

  const handleFocusStructure = (id: string) => {
    setSelectedId(id);
    setRightOpen(true);
    const st = getHeartStructureById(id);
    if (st) stageRef.current?.focusPosition(st.focusPosition);
  };

  const structuresByCategory = React.useMemo(() => {
    const map = new Map<HeartStructureCategory, typeof HEART_STRUCTURES[number][]>();
    for (const cat of CATEGORY_ORDER) map.set(cat, []);
    for (const s of HEART_STRUCTURES) {
      map.get(s.category)?.push(s);
    }
    return map;
  }, []);

  return (
    <div
      ref={pageRef}
      className="relative h-full w-full overflow-hidden bg-[#060b14] text-slate-100"
      data-heart-studio=""
    >
      {/* Full-bleed WebGL 3D Heart Cutaway Canvas */}
      <div
        ref={canvasHostRef}
        className="absolute inset-0 z-0"
        data-heart-canvas=""
      />

      {contextLost && (
        <div className="pointer-events-auto absolute left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-950/90 px-4 py-2 text-xs text-amber-100 shadow-lg backdrop-blur-md">
          <ShieldAlert className="h-4 w-4 text-amber-300" />
          <span>The graphics driver paused the 3D heart.</span>
          <button
            type="button"
            onClick={restartStage}
            className="shrink-0 rounded-md border border-amber-300/40 bg-amber-500/20 px-2 py-0.5 font-semibold"
          >
            Restart 3D view
          </button>
        </div>
      )}

      {/* Hover Tooltip */}
      {hoverInfo && hoveredStructure && (
        <div
          ref={tooltipRef}
          className="pointer-events-none absolute left-0 top-0 z-30 flex w-max max-w-[calc(100%-16px)] items-center gap-2 rounded-lg border border-white/15 bg-[#0a101d]/94 px-2.5 py-1.5 text-xs shadow-xl backdrop-blur-md"
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: hoveredStructure.color }}
          />
          <div>
            <div className="font-semibold text-slate-100">{hoveredStructure.name}</div>
            <div className="text-[10px] text-slate-400">{hoveredStructure.pressureRange}</div>
          </div>
        </div>
      )}

      {/* Floating HUD Layout */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col gap-2 p-2.5">
        {/* Top Floating Studio Header */}
        <header
          data-heart-header=""
          className="pointer-events-auto shrink-0 rounded-2xl border border-white/10 bg-[#0a101d]/88 px-3 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.48)] backdrop-blur-md"
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Title + Phase Badge */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500/35 via-red-500/25 to-sky-500/30 ring-1 ring-white/15">
                <HeartPulse className="h-4 w-4 text-rose-300" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5 text-sm font-semibold tracking-tight">
                  <span>Heart Hemodynamics 3D</span>
                  <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-rose-200 ring-1 ring-rose-400/30">
                    {bpm} BPM
                  </span>
                  <span
                    className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-white/15"
                    style={{
                      backgroundColor: `${sample.phaseMeta.color}28`,
                      color: sample.phaseMeta.color,
                    }}
                  >
                    {sample.phaseMeta.shortLabel}
                  </span>
                </div>
                <div className="text-[10.5px] text-slate-400">
                  4-Chamber Cutaway · 7-Phase Wiggers · Lead II ECG · SA→AV→His→Purkinje
                </div>
              </div>
            </div>

            {/* 6 Clinical Presets */}
            <div
              className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-black/35 p-1"
              role="group"
              aria-label="Clinical Hemodynamic Presets"
              data-heart-presets=""
            >
              {HEART_PRESETS.map((p) => {
                const active = p.id === presetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
                      active
                        ? "bg-rose-500/30 text-rose-100 ring-1 ring-rose-400/55 shadow-[0_0_16px_rgba(244,63,94,0.28)]"
                        : "text-slate-300 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    {p.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Right Quick Actions */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => openHeartResearch(selectedStructure?.researchSectionId, selectedStructure?.name)}
                data-heart-open-research=""
                className="flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 transition hover:bg-sky-500/28"
                title="Open Human Heart Hemodynamics paper in floating tab"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Research</span>
              </button>

              <button
                type="button"
                onClick={() => openPage("/anatomy", "Human Anatomy 3D")}
                className="hidden items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/8 hover:text-white lg:flex"
                title="Jump to Human Anatomy 3D workspace tab"
              >
                <Activity className="h-3.5 w-3.5 text-rose-300" />
                <span>Anatomy</span>
              </button>

              <button
                type="button"
                onClick={() => openPage("/learn", "Learning Hub")}
                className="hidden items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/8 hover:text-white lg:flex"
                title="Jump to Learning Hub workspace tab"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                <span>Learn</span>
              </button>

              <div className="mx-0.5 h-5 w-px bg-white/10" />

              <button
                type="button"
                onClick={() => setLeftOpen(!leftOpen)}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                  leftOpen
                    ? "border-rose-400/40 bg-rose-500/20 text-rose-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
                title="Toggle Controls drawer"
              >
                {leftOpen ? <ChevronLeft className="h-4 w-4" /> : <Layers className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setRightOpen(!rightOpen)}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                  rightOpen
                    ? "border-sky-400/40 bg-sky-500/20 text-sky-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
                title="Toggle Structure Inspector drawer"
              >
                {rightOpen ? <ChevronRight className="h-4 w-4" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </header>

        {/* Middle Row: Left Controls Drawer + Open 3D Viewport + Right Inspector Drawer */}
        <div className="flex min-h-0 flex-1 items-stretch justify-between gap-2.5">
          {/* Left Controls Drawer */}
          {leftOpen && (
            <aside
              data-heart-controls=""
              onWheel={(e) => e.stopPropagation()}
              className="pointer-events-auto flex w-[272px] max-w-[50%] shrink-0 flex-col gap-2.5 overflow-y-auto rounded-2xl border border-white/10 bg-[#0a101d]/86 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              {/* Playback & Slow-Mo */}
              <div className="space-y-2 rounded-xl border border-white/8 bg-black/28 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                    Playback &amp; Speed
                  </span>
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      playing
                        ? "bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/40"
                        : "bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/40"
                    }`}
                  >
                    {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {playing ? "Pause" : "Play"}
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSpeed(opt.value)}
                      className={`rounded-md py-1 text-[10.5px] font-semibold transition ${
                        speed === opt.value
                          ? "bg-sky-500/30 text-sky-100 ring-1 ring-sky-400/50"
                          : "bg-white/6 text-slate-300 hover:bg-white/12"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-[10.5px] text-slate-300">
                    <span>Heart Rate</span>
                    <span className="font-semibold tabular-nums text-rose-200">{bpm} BPM</span>
                  </div>
                  <input
                    type="range"
                    min={preset.minBpm}
                    max={preset.maxBpm}
                    step={1}
                    value={bpm}
                    onChange={(e) => setBpm(clampBpm(Number(e.target.value), preset.defaultBpm))}
                    className="h-1.5 w-full cursor-pointer accent-rose-400"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-[10.5px] text-slate-300">
                    <span>Cycle Scrubber</span>
                    <span className="font-semibold tabular-nums text-cyan-200">
                      {Math.round(phase * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={999}
                    step={1}
                    value={Math.round(phase * 999)}
                    onChange={(e) => handleScrub(Number(e.target.value) / 999)}
                    className="h-1.5 w-full cursor-pointer accent-cyan-400"
                  />
                </label>
              </div>

              {/* Hemodynamic Telemetry */}
              <div className="rounded-xl border border-white/8 bg-black/28 p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                    Hemodynamics
                  </span>
                  <span className="text-[10px] font-semibold" style={{ color: preset.badgeColor }}>
                    {preset.shortLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="rounded-lg bg-white/5 px-2 py-1.5">
                    <div className="text-[9.5px] text-slate-400">Stroke Vol</div>
                    <div className="font-semibold tabular-nums text-slate-100">{hemo.strokeVolumeMl} mL</div>
                  </div>
                  <div className="rounded-lg bg-white/5 px-2 py-1.5">
                    <div className="text-[9.5px] text-slate-400">Cardiac Output</div>
                    <div className="font-semibold tabular-nums text-emerald-200">{hemo.cardiacOutputLpm} L/m</div>
                  </div>
                  <div className="rounded-lg bg-white/5 px-2 py-1.5">
                    <div className="text-[9.5px] text-slate-400">Ejection Frac</div>
                    <div className="font-semibold tabular-nums text-cyan-200">{hemo.ejectionFractionPct}%</div>
                  </div>
                  <div className="rounded-lg bg-white/5 px-2 py-1.5">
                    <div className="text-[9.5px] text-slate-400">Aortic BP</div>
                    <div className="font-semibold tabular-nums text-amber-200">
                      {hemo.systolicMmHg}/{hemo.diastolicMmHg}
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 text-[10px] leading-snug text-slate-400">
                  {preset.keyFinding}
                </div>
                {hemo.lvAorticGradientMmHg > 5 && (
                  <div className="mt-1.5 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 py-1 text-[10px] text-rose-200">
                    LV→Ao Gradient: <strong>{hemo.lvAorticGradientMmHg} mmHg</strong>
                  </div>
                )}
              </div>

              {/* Layer Toggles */}
              <div className="space-y-1.5 rounded-xl border border-white/8 bg-black/28 p-2.5" data-heart-layers="">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                  3D Layers
                </div>
                {LAYER_CONTROLS.map((layer) => {
                  const on = layers[layer.key];
                  return (
                    <button
                      key={layer.key}
                      type="button"
                      onClick={() => handleToggleLayer(layer.key)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                        on
                          ? "border-white/15 bg-white/10 text-slate-100"
                          : "border-white/5 bg-black/25 text-slate-500 hover:bg-white/5"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: on ? layer.accent : "#475569" }}
                        />
                        <div>
                          <div className="font-medium leading-tight">{layer.label}</div>
                          <div className="text-[9.5px] text-slate-400">{layer.desc}</div>
                        </div>
                      </div>
                      <span className="text-[9.5px] font-semibold uppercase">
                        {on ? "ON" : "OFF"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Camera Presets */}
              <div className="space-y-1.5 rounded-xl border border-white/8 bg-black/28 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                    <Camera className="h-3 w-3 text-sky-300" /> Views
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraPresetId("anterior_cutaway");
                      stageRef.current?.resetView();
                    }}
                    className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {HEART_CAMERA_PRESETS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleCameraPreset(cam.id)}
                      className={`rounded-md px-2 py-1 text-[10.5px] font-medium transition ${
                        cameraPresetId === cam.id
                          ? "bg-sky-500/28 text-sky-100 ring-1 ring-sky-400/45"
                          : "bg-white/6 text-slate-300 hover:bg-white/12"
                      }`}
                    >
                      {cam.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Structure Explorer List */}
              <div className="space-y-2 rounded-xl border border-white/8 bg-black/28 p-2.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                  Structures ({HEART_STRUCTURES.length})
                </div>
                {CATEGORY_ORDER.map((cat) => {
                  const items = structuresByCategory.get(cat) ?? [];
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-500">
                        {CATEGORY_LABELS[cat]}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {items.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleFocusStructure(st.id)}
                            className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] transition ${
                              selectedId === st.id
                                ? "bg-sky-500/30 text-white ring-1 ring-sky-400/55"
                                : "bg-white/6 text-slate-300 hover:bg-white/12"
                            }`}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: st.color }}
                            />
                            {st.shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>
          )}

          {/* Open Center Spacer (Orbit/Zoom happens directly on underlying canvas) */}
          <div ref={gapRef} data-heart-free="" className="min-w-0 flex-1" />

          {/* Right Structure & Phase Inspector Drawer */}
          {rightOpen && (
            <aside
              data-heart-inspector=""
              onWheel={(e) => e.stopPropagation()}
              className="pointer-events-auto flex w-[288px] max-w-[50%] shrink-0 flex-col gap-2.5 overflow-y-auto rounded-2xl border border-white/10 bg-[#0a101d]/86 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              {/* Selected Structure Detail Card */}
              {selectedStructure ? (
                <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: selectedStructure.color }}
                        />
                        <h2 className="text-sm font-semibold text-white">
                          {selectedStructure.name}
                        </h2>
                      </div>
                      {selectedStructure.latinName && (
                        <div className="text-[10.5px] italic text-slate-400">
                          {selectedStructure.latinName}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 rounded bg-white/8 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-slate-300">
                      {CATEGORY_LABELS[selectedStructure.category]}
                    </span>
                  </div>

                  <p className="text-[11.5px] leading-relaxed text-slate-200">
                    {selectedStructure.description}
                  </p>

                  <div className="space-y-1.5 rounded-lg bg-white/5 p-2 text-[10.5px]">
                    <div className="flex items-center gap-1 font-semibold text-sky-200">
                      <Droplets className="h-3 w-3" /> Pressure / Rate
                    </div>
                    <div className="text-slate-200">{selectedStructure.pressureRange}</div>
                    {selectedStructure.wallNote && (
                      <div className="text-slate-400">{selectedStructure.wallNote}</div>
                    )}
                  </div>

                  <div className="space-y-1 text-[11px]">
                    <div className="font-semibold text-emerald-300">Hemodynamic Role</div>
                    <p className="leading-relaxed text-slate-300">
                      {selectedStructure.hemodynamicRole}
                    </p>
                  </div>

                  <div className="space-y-1 rounded-lg border border-amber-400/20 bg-amber-500/10 p-2 text-[10.5px]">
                    <div className="font-semibold text-amber-200">Clinical Correlation</div>
                    <p className="leading-relaxed text-amber-100/90">
                      {selectedStructure.clinicalNote}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openHeartResearch(selectedStructure.researchSectionId, selectedStructure.name)
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/18 py-1.5 text-[11px] font-semibold text-sky-100 transition hover:bg-sky-500/30"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Read Section in Floating Paper
                  </button>

                  {selectedStructure.relatedIds.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Connected Structures
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {selectedStructure.relatedIds.map((rid) => {
                          const rel = getHeartStructureById(rid);
                          if (!rel) return null;
                          return (
                            <button
                              key={rid}
                              type="button"
                              onClick={() => handleFocusStructure(rid)}
                              className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] text-slate-200 transition hover:bg-white/16"
                            >
                              {rel.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Citations */}
                  <div className="space-y-1 border-t border-white/8 pt-2">
                    <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
                      Verified Citations
                    </div>
                    {selectedStructure.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-start gap-1 text-[10px] text-sky-300 transition hover:text-sky-200"
                      >
                        <ExternalLink className="mt-0.5 h-2.5 w-2.5 shrink-0" />
                        <span>
                          {src.title} <span className="text-slate-400">({src.publisher})</span>
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/15 bg-black/25 p-3 text-center text-[11px] text-slate-400">
                  Click any chamber, valve, vessel, or glowing conduction node in the 3D heart to inspect its physiology and citations.
                </div>
              )}

              {/* Live Valve Opening Gauges */}
              <div className="space-y-1.5 rounded-xl border border-white/8 bg-black/28 p-2.5">
                <div className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                  <Zap className="h-3 w-3 text-amber-300" /> Valve Opening State
                </div>
                {(
                  [
                    ["Tricuspid", sample.valves.tricuspid, "#60a5fa"],
                    ["Pulmonary", sample.valves.pulmonary, "#38bdf8"],
                    ["Mitral", sample.valves.mitral, "#f43f5e"],
                    ["Aortic", sample.valves.aortic, "#fb923c"],
                  ] as const
                ).map(([label, val, color]) => (
                  <div key={label} className="space-y-0.5">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">{label}</span>
                      <span className="tabular-nums text-slate-400">{Math.round(val * 100)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-[width] duration-75"
                        style={{ width: `${Math.round(val * 100)}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* 7 Phases Reference */}
              <div className="space-y-1 rounded-xl border border-white/8 bg-black/28 p-2.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                  7 Cardiac Cycle Phases
                </div>
                {HEART_PHASES.map((ph) => {
                  const active = ph.id === sample.phaseId;
                  return (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => handleScrub((ph.start + ph.end) / 2)}
                      className={`w-full rounded-lg border px-2 py-1.5 text-left transition ${
                        active
                          ? "border-white/20 bg-white/12 text-white"
                          : "border-transparent bg-white/3 text-slate-400 hover:bg-white/8 hover:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-semibold">
                        <span className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: ph.color }}
                          />
                          {ph.order}. {ph.label}
                        </span>
                        <span className="text-[9.5px] opacity-75">{ph.ecgEvent.split(" ")[0]}</span>
                      </div>
                      {active && (
                        <p className="mt-1 text-[10px] leading-snug text-slate-300">
                          {ph.summary}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>
          )}
        </div>

        {/* Bottom Docked Synchronized Wiggers Diagram */}
        <div className="pointer-events-auto shrink-0">
          <WiggersChart
            series={series}
            phase={phase}
            sample={sample}
            maxPressure={maxPressure}
            onScrub={handleScrub}
          />
        </div>
      </div>
    </div>
  );
}
