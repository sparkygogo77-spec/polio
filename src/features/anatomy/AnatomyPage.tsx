"use client";

import * as React from "react";
import type { RouteProps } from "@/core/types";
import { openPage } from "@/core/shell/workspacePages";
import * as floatMod from "@/features/research/float";
import { AnatomyStage } from "./scene";
import {
  ALL_ANATOMY_STRUCTURES,
  ANATOMY_RESEARCH_REPORT_ID,
  CAMERA_PRESETS,
  ROADMAP_RESEARCH_REPORT_ID,
  SYSTEM_META,
  getConnectedStructures,
  getStructureById,
  getSystemCounts,
  searchAnatomyStructures,
} from "./catalog";
import type {
  AnatomyRegion,
  AnatomyStructure,
  AnatomySystem,
  BodyShellMode,
  CameraPresetId,
} from "./types";
import {
  Activity,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  HeartPulse,
  Layers,
  Link2,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from "lucide-react";

type HoverInfo = {
  id: string;
  name: string;
  system: AnatomySystem;
  x: number;
  y: number;
};

type RegionFilter = "all" | AnatomyRegion;

const SYSTEM_ORDER: readonly AnatomySystem[] = [
  "arterial",
  "venous",
  "pulmonary",
  "cns",
  "peripheral",
  "autonomic",
  "organ",
];

const SYSTEM_SHORT_LABELS: Record<AnatomySystem, string> = {
  arterial: "Arteries",
  venous: "Veins",
  pulmonary: "Pulmonary",
  cns: "CNS",
  peripheral: "Peripheral",
  autonomic: "Autonomic",
  organ: "Organs",
};

const SYSTEM_FALLBACK_COLORS: Record<AnatomySystem, string> = {
  arterial: "#ef4444",
  venous: "#3b82f6",
  pulmonary: "#a855f7",
  cns: "#f59e0b",
  peripheral: "#facc15",
  autonomic: "#10b981",
  organ: "#f43f5e",
};

const DEFAULT_VISIBLE_SYSTEMS: Record<AnatomySystem, boolean> = {
  arterial: true,
  venous: true,
  pulmonary: true,
  cns: true,
  peripheral: true,
  autonomic: true,
  organ: true,
};

const SHELL_MODES: readonly { value: BodyShellMode; label: string }[] = [
  { value: "xray", label: "X-Ray" },
  { value: "matte", label: "Matte" },
  { value: "wireframe", label: "Wire" },
  { value: "hidden", label: "Off" },
];

const REGION_OPTIONS: readonly { value: AnatomyRegion; label: string }[] = [
  { value: "head_neck", label: "Head & Neck" },
  { value: "thorax", label: "Thorax" },
  { value: "abdomen_pelvis", label: "Abdomen & Pelvis" },
  { value: "upper_limb", label: "Upper Limb" },
  { value: "lower_limb", label: "Lower Limb" },
  { value: "spine_trunk", label: "Spine & Trunk" },
];

const REGION_LABEL_MAP: Record<AnatomyRegion, string> = {
  head_neck: "Head & Neck",
  thorax: "Thorax",
  abdomen_pelvis: "Abdomen & Pelvis",
  upper_limb: "Upper Limb",
  lower_limb: "Lower Limb",
  spine_trunk: "Spine & Trunk",
};

const FEATURED_PATHWAY_IDS = [
  "art-aorta-arch",
  "cns-cn10-vagus",
  "art-willis-circle",
  "per-sciatic-r",
  "ven-svc",
  "organ-heart",
] as const;

const ANATOMY_REPORT_SECTION_MAP: Record<string, string> = {
  "systemic-arterial-tree": "arterial-system",
  "coronary-circulation": "arterial-system",
  "cerebral-perfusion": "neurovascular-coupling",
  "visceral-and-limb-perfusion": "arterial-system",
  "abdominal-circulation": "arterial-system",
  "pulmonary-circuit": "pulmonary-circuit",
  "venous-return-and-valves": "venous-return",
  "hepatic-portal-system": "venous-return",
  "cerebral-venous-drainage": "venous-return",
  "central-nervous-architecture": "central-nervous",
  "cranial-nerve-pathways": "central-nervous",
  "spinal-cord-and-reflexes": "central-nervous",
  "peripheral-somatic-nerves": "peripheral-nerves",
  "autonomic-regulation": "autonomic-control",
};

function launchResearchFloat(
  reportId: string,
  opts?: { section?: string; term?: string; dock?: "free" | "left" | "right" }
) {
  const path = `/research/${reportId}`;
  const mappedSection = opts?.section
    ? (ANATOMY_REPORT_SECTION_MAP[opts.section] ?? opts.section)
    : undefined;
  floatMod.openFloatPaper(path, {
    section: mappedSection,
    term: opts?.term,
    dock: opts?.dock ?? "right",
  });
}

function getSystemColor(system: AnatomySystem): string {
  return SYSTEM_META[system]?.color ?? SYSTEM_FALLBACK_COLORS[system];
}

function getSystemLabel(system: AnatomySystem): string {
  return SYSTEM_META[system]?.label ?? SYSTEM_SHORT_LABELS[system];
}

function getSystemShortLabel(system: AnatomySystem): string {
  return SYSTEM_META[system]?.shortLabel ?? SYSTEM_SHORT_LABELS[system];
}

function formatRegionLabel(region: AnatomyRegion): string {
  return REGION_LABEL_MAP[region] ?? region;
}

function formatDirection(item: AnatomyStructure): string {
  if (item.flowDirection === 1) return "Outward / Efferent";
  if (item.flowDirection === -1) return "Return / Afferent";
  return "Organ / Center";
}

function getSourceNote(source: AnatomyStructure["sources"][number]): string | undefined {
  return source.note;
}

function getInitialSelectedId(): string | null {
  if (getStructureById("art-aorta-arch")) return "art-aorta-arch";
  if (getStructureById("organ-heart")) return "organ-heart";
  return ALL_ANATOMY_STRUCTURES[0]?.id ?? null;
}

function getSystemIcon(system: AnatomySystem) {
  if (system === "cns" || system === "peripheral" || system === "autonomic") {
    return Brain;
  }
  if (system === "organ" || system === "pulmonary") {
    return HeartPulse;
  }
  return Activity;
}

export function AnatomyPage(_props: RouteProps) {
  const stageContainerRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<AnatomyStage | null>(null);

  const [leftOpen, setLeftOpen] = React.useState(true);
  const [rightOpen, setRightOpen] = React.useState(true);
  const headerRef = React.useRef<HTMLElement | null>(null);
  const [headerMetrics, setHeaderMetrics] = React.useState({ height: 56, compact: false });
  React.useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      setHeaderMetrics((prev) => {
        const next = { height: Math.ceil(r.height), compact: r.width < 1080 };
        return prev.height === next.height && prev.compact === next.compact ? prev : next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const drawerTop = Math.max(74, headerMetrics.height + 20);
  const [simExpanded, setSimExpanded] = React.useState(true);

  const [visibleSystems, setVisibleSystems] = React.useState<Record<AnatomySystem, boolean>>(
    DEFAULT_VISIBLE_SYSTEMS
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [systemFilter, setSystemFilter] = React.useState<"all" | AnatomySystem>("all");
  const [regionFilter, setRegionFilter] = React.useState<RegionFilter>("all");

  const [selectedId, setSelectedId] = React.useState<string | null>(getInitialSelectedId);
  const [highlightConnected, setHighlightConnected] = React.useState(true);
  const [activePreset, setActivePreset] = React.useState<CameraPresetId>("full_body");

  const [shellMode, setShellMode] = React.useState<BodyShellMode>("xray");
  const [shellOpacity, setShellOpacity] = React.useState(0.28);
  const [heartBpm, setHeartBpm] = React.useState(72);
  const [showPulses, setShowPulses] = React.useState(true);
  const [pulseSpeed, setPulseSpeed] = React.useState(1.0);

  const [hoverInfo, setHoverInfo] = React.useState<HoverInfo | null>(null);
  const [contextLost, setContextLost] = React.useState(false);

  const systemCounts = React.useMemo(() => getSystemCounts(), []);

  const filteredStructures = React.useMemo(() => {
    return searchAnatomyStructures({
      query: searchQuery,
      systems: systemFilter === "all" ? undefined : [systemFilter],
      region: regionFilter,
    });
  }, [searchQuery, systemFilter, regionFilter]);

  const selectedItem = React.useMemo(
    () => (selectedId ? getStructureById(selectedId) ?? null : null),
    [selectedId]
  );

  const connectedItems = React.useMemo(
    () => (selectedId ? getConnectedStructures(selectedId) : []),
    [selectedId]
  );

  const featuredItems = React.useMemo(() => {
    const items: AnatomyStructure[] = [];
    for (const id of FEATURED_PATHWAY_IDS) {
      const found = getStructureById(id);
      if (found) items.push(found);
    }
    if (items.length === 0) return ALL_ANATOMY_STRUCTURES.slice(0, 6);
    return items;
  }, []);

  // Keep latest callbacks accessible without remounting the 3D scene
  const handleSceneSelect = React.useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) {
      setRightOpen(true);
    }
  }, []);

  const handleSceneHover = React.useCallback((info: HoverInfo | null) => {
    setHoverInfo(info);
  }, []);

  const handleContextLost = React.useCallback((lost: boolean) => {
    setContextLost(lost);
  }, []);

  // Mount Three.js AnatomyStage
  React.useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    const stage = new AnatomyStage(container, {
      onSelect: handleSceneSelect,
      onHover: handleSceneHover,
      onContextLost: handleContextLost,
    });
    stageRef.current = stage;

    // Initial sync
    stage.setVisibleSystems(DEFAULT_VISIBLE_SYSTEMS);
    stage.setShellMode(shellMode);
    stage.setShellOpacity(shellOpacity);
    stage.setHeartBpm(heartBpm);
    stage.setShowPulses(showPulses);
    stage.setPulseSpeed(pulseSpeed);
    stage.setHighlightConnected(highlightConnected);
    stage.setSelected(selectedId, highlightConnected);

    return () => {
      stage.dispose();
      stageRef.current = null;
    };
    // Intentionally mount/dispose once per component lifetime
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync React state into AnatomyStage
  React.useEffect(() => {
    stageRef.current?.setVisibleSystems(visibleSystems);
  }, [visibleSystems]);

  React.useEffect(() => {
    stageRef.current?.setHighlightConnected(highlightConnected);
    stageRef.current?.setSelected(selectedId, highlightConnected);
  }, [selectedId, highlightConnected]);

  React.useEffect(() => {
    stageRef.current?.setShellMode(shellMode);
  }, [shellMode]);

  React.useEffect(() => {
    stageRef.current?.setShellOpacity(shellOpacity);
  }, [shellOpacity]);

  React.useEffect(() => {
    stageRef.current?.setHeartBpm(heartBpm);
  }, [heartBpm]);

  React.useEffect(() => {
    stageRef.current?.setShowPulses(showPulses);
  }, [showPulses]);

  React.useEffect(() => {
    stageRef.current?.setPulseSpeed(pulseSpeed);
  }, [pulseSpeed]);

  const handleToggleSystem = (system: AnatomySystem) => {
    setVisibleSystems((prev) => ({
      ...prev,
      [system]: !prev[system],
    }));
  };

  const handleIsolateSystem = (system: AnatomySystem) => {
    setVisibleSystems({
      arterial: system === "arterial",
      venous: system === "venous",
      pulmonary: system === "pulmonary",
      cns: system === "cns",
      peripheral: system === "peripheral",
      autonomic: system === "autonomic",
      organ: system === "organ",
    });
    setSystemFilter(system);
  };

  const handleAllSystemsOn = () => {
    setVisibleSystems({ ...DEFAULT_VISIBLE_SYSTEMS });
    setSystemFilter("all");
  };

  const handleSelectStructure = (id: string, focus = true) => {
    const item = getStructureById(id);
    if (!item) return;
    // Ensure its system is visible so highlighting is immediately seen in 3D
    setVisibleSystems((prev) => (prev[item.system] ? prev : { ...prev, [item.system]: true }));
    setSelectedId(id);
    setRightOpen(true);
    if (focus) {
      stageRef.current?.focusStructure(id);
    }
  };

  const handlePresetClick = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    stageRef.current?.goToPreset(presetId);
  };

  const handleResetView = () => {
    setActivePreset("full_body");
    stageRef.current?.goToPreset("full_body");
  };

  const handleOpenAnatomyPaper = (section?: string, term?: string) => {
    launchResearchFloat(ANATOMY_RESEARCH_REPORT_ID, {
      section,
      term,
      dock: "right",
    });
  };

  const handleOpenRoadmapPaper = () => {
    launchResearchFloat(ROADMAP_RESEARCH_REPORT_ID, {
      dock: "right",
    });
  };

  const hiddenSystemCount = SYSTEM_ORDER.filter((s) => !visibleSystems[s]).length;

  // Compute safe tooltip position inside viewport
  const tooltipStyle = React.useMemo<React.CSSProperties>(() => {
    if (!hoverInfo) return { display: "none" };
    const rect = stageContainerRef.current?.getBoundingClientRect();
    const maxW = rect?.width ?? 1280;
    const maxH = rect?.height ?? 720;
    const x = Math.min(Math.max(12, hoverInfo.x + 14), maxW - 220);
    const y = Math.min(Math.max(76, hoverInfo.y - 42), maxH - 72);
    return {
      transform: `translate(${x}px, ${y}px)`,
    };
  }, [hoverInfo]);

  const SelectedIcon = selectedItem ? getSystemIcon(selectedItem.system) : Sparkles;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#060912] text-slate-100 select-none">
      {/* Subtle studio ambient vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(30, 58, 138, 0.16) 0%, rgba(10, 16, 29, 0.12) 45%, rgba(4, 7, 15, 0.72) 100%)",
        }}
      />

      {/* Full-bleed 3D Anatomy Canvas */}
      <div
        ref={stageContainerRef}
        className="relative h-full w-full cursor-grab active:cursor-grabbing"
        data-anatomy-canvas=""
      />

      {/* WebGL Context Lost Recovery Banner */}
      {contextLost && (
        <div className="absolute left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-400/40 bg-amber-950/90 px-4 py-2.5 text-xs text-amber-100 shadow-2xl backdrop-blur-md">
          <Activity className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            WebGL 3D context paused by the graphics driver. Wait a moment or reload to
            restore the human body view.
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md border border-amber-300/40 bg-amber-500/20 px-2.5 py-1 font-medium text-amber-100 transition hover:bg-amber-500/35"
          >
            Reload
          </button>
        </div>
      )}

      {/* Pointer Hover Callout Tooltip */}
      {hoverInfo && (
        <div
          className="pointer-events-none absolute left-0 top-0 z-30 flex items-center gap-2 rounded-lg border border-white/15 bg-[#0a101d]/92 px-3 py-1.5 text-xs shadow-[0_8px_28px_rgba(0,0,0,0.55)] backdrop-blur-md"
          style={tooltipStyle}
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/20"
            style={{ backgroundColor: getSystemColor(hoverInfo.system) }}
          />
          <div className="min-w-0">
            <div className="truncate font-semibold text-slate-100">{hoverInfo.name}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {getSystemLabel(hoverInfo.system)} · Click to inspect
            </div>
          </div>
        </div>
      )}

      {/* 1. Top Floating Studio Bar */}
      <header
        ref={headerRef}
        data-anatomy-header=""
        className="pointer-events-auto absolute left-3 right-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0a101d]/88 px-3 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Brand Badge */}
        <div className="flex items-center gap-2.5 pr-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500/30 via-purple-500/25 to-amber-500/30 ring-1 ring-white/15">
            <HeartPulse className="h-4 w-4 text-rose-300" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-slate-100">
              <span>Human Anatomy 3D</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-300">
                {ALL_ANATOMY_STRUCTURES.length}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              Adult Vascular &amp; Nervous Systems
            </div>
          </div>
        </div>

        {/* Camera Preset Pills — start-aligned + clean wrap/scroll so pills never clip off both sides */}
        <div
          data-anatomy-presets=""
          className={`flex min-w-0 items-center justify-start gap-1 overflow-x-auto px-1 [scrollbar-width:thin] ${
            headerMetrics.compact
              ? "order-3 basis-full flex-wrap border-t border-white/10 pt-1.5"
              : "flex-1 flex-nowrap"
          }`}
          onWheel={(e) => e.stopPropagation()}
        >
          {CAMERA_PRESETS.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetClick(preset.id)}
                className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-medium transition ${
                  isActive
                    ? "bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/50 shadow-[0_0_16px_rgba(56,189,248,0.2)]"
                    : "text-slate-300 hover:bg-white/8 hover:text-white"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Research & Workspace Jump Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              handleOpenAnatomyPaper(
                selectedItem?.researchSectionId,
                selectedItem?.name
              )
            }
            data-anatomy-open-research="topbar"
            className="flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/18 px-2.5 py-1.5 text-[11px] font-medium text-rose-100 transition hover:bg-rose-500/30"
            title="Open Anatomy Research Paper as floating tab"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Research Tab</span>
          </button>

          <button
            type="button"
            onClick={handleOpenRoadmapPaper}
            className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/12"
            title="Open Learning Models Roadmap as floating tab"
          >
            <GraduationCap className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden md:inline">Roadmap</span>
          </button>

          <div className="mx-0.5 hidden h-5 w-px bg-white/10 lg:block" />

          <button
            type="button"
            onClick={() => openPage("/oc-map", "OC Map 3D")}
            className="hidden items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/8 hover:text-white lg:flex"
            title="Jump to OC Map 3D workspace tab"
          >
            <Compass className="h-3.5 w-3.5 text-sky-300" />
            <span>OC Map</span>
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
            onClick={() => setLeftOpen((v) => !v)}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              leftOpen
                ? "border-sky-400/40 bg-sky-500/20 text-sky-100"
                : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
            title={leftOpen ? "Collapse Explorer drawer" : "Open Explorer drawer"}
            aria-label={leftOpen ? "Collapse Explorer drawer" : "Open Explorer drawer"}
          >
            {leftOpen ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <Layers className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              rightOpen
                ? "border-rose-400/40 bg-rose-500/20 text-rose-100"
                : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
            title={rightOpen ? "Collapse Explainer panel" : "Open Explainer panel"}
            aria-label={rightOpen ? "Collapse Explainer panel" : "Open Explainer panel"}
          >
            {rightOpen ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <BookOpen className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* 2. Left Collapsible System Explorer & Controls Drawer */}
      {leftOpen && (
        <aside
          className="pointer-events-auto absolute bottom-4 left-3 z-10 flex w-[310px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0a101d]/88 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
          style={{ top: drawerTop }}
          data-anatomy-explorer=""
          onWheel={(e) => e.stopPropagation()}
        >
          <div
            className="flex-1 space-y-3.5 overflow-y-auto p-3 pb-8"
            onWheel={(e) => e.stopPropagation()}
          >
            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vessel, nerve, Latin, symptom..."
                className="w-full rounded-xl border border-white/10 bg-black/35 py-2 pl-8 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none focus:ring-1 focus:ring-sky-400/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* System Visibility & Isolate Matrix */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  <Layers className="h-3.5 w-3.5 text-sky-300" />
                  <span>Systems</span>
                </div>
                <button
                  type="button"
                  onClick={handleAllSystemsOn}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition ${
                    hiddenSystemCount > 0 || systemFilter !== "all"
                      ? "bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
                      : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200"
                  }`}
                >
                  All On
                </button>
              </div>

              <div className="space-y-1">
                {SYSTEM_ORDER.map((sys) => {
                  const color = getSystemColor(sys);
                  const visible = visibleSystems[sys];
                  const count = systemCounts[sys] ?? 0;
                  const isIsolated =
                    visible &&
                    SYSTEM_ORDER.every((other) => other === sys || !visibleSystems[other]);

                  return (
                    <div
                      key={sys}
                      className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                        visible
                          ? "border-white/8 bg-white/[0.04]"
                          : "border-white/5 bg-black/25 opacity-60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSystem(sys)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        title={visible ? `Hide ${getSystemLabel(sys)}` : `Show ${getSystemLabel(sys)}`}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: color,
                            boxShadow: visible ? `0 0 8px ${color}aa` : "none",
                          }}
                        />
                        <span className="truncate text-xs font-medium text-slate-100">
                          {getSystemShortLabel(sys)}
                        </span>
                        <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-300">
                          {count}
                        </span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleIsolateSystem(sys)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                            isIsolated
                              ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40"
                              : "bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white"
                          }`}
                          title={`Isolate ${getSystemLabel(sys)} only`}
                        >
                          Only
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSystem(sys)}
                          className="rounded p-1 text-slate-300 transition hover:bg-white/12 hover:text-white"
                          aria-label={visible ? `Hide ${sys}` : `Show ${sys}`}
                        >
                          {visible ? (
                            <Eye className="h-3.5 w-3.5 text-slate-200" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Quick Filter Pills + Region Dropdown */}
            <section className="space-y-2 border-t border-white/8 pt-3">
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setSystemFilter("all")}
                  className={`rounded-md px-2 py-1 text-[10px] font-medium transition ${
                    systemFilter === "all"
                      ? "bg-white/18 text-white"
                      : "bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  All
                </button>
                {SYSTEM_ORDER.map((sys) => (
                  <button
                    key={sys}
                    type="button"
                    onClick={() => setSystemFilter(sys)}
                    className={`rounded-md px-2 py-1 text-[10px] font-medium transition ${
                      systemFilter === sys
                        ? "text-slate-950 font-semibold"
                        : "bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                    style={
                      systemFilter === sys
                        ? { backgroundColor: getSystemColor(sys) }
                        : undefined
                    }
                  >
                    {getSystemShortLabel(sys)}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as RegionFilter)}
                  aria-label="Filter by body region"
                  className="w-full rounded-lg border border-white/10 bg-[#0d1526] px-2 py-1.5 text-[11px] text-slate-200 focus:border-sky-400/50 focus:outline-none"
                >
                  <option value="all">All Regions</option>
                  {REGION_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Scrollable Structure List */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Pathways &amp; Organs</span>
                <span className="tabular-nums text-slate-300">
                  {filteredStructures.length} shown
                </span>
              </div>

              <div
                className="max-h-[280px] space-y-1 overflow-y-auto pr-1"
                onWheel={(e) => e.stopPropagation()}
              >
                {filteredStructures.length === 0 ? (
                  <div className="rounded-xl border border-white/8 bg-black/25 px-3 py-5 text-center text-xs text-slate-400">
                    No matching structures found.
                  </div>
                ) : (
                  filteredStructures.map((item) => {
                    const isSelected = selectedId === item.id;
                    const color = getSystemColor(item.system);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectStructure(item.id, true)}
                        className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                          isSelected
                            ? "border-sky-400/50 bg-sky-500/18 text-white shadow-[0_0_16px_rgba(56,189,248,0.16)]"
                            : "border-transparent bg-white/[0.03] text-slate-200 hover:border-white/10 hover:bg-white/[0.08]"
                        }`}
                      >
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-medium">{item.name}</div>
                          <div className="truncate text-[10px] italic text-slate-400">
                            {item.latinName}
                          </div>
                        </div>
                        <span className="mt-0.5 shrink-0 text-[9px] uppercase tracking-wide text-slate-500">
                          {formatRegionLabel(item.region).split(" ")[0]}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* Body & Simulation Controls (Collapsible) */}
            <section className="rounded-xl border border-white/10 bg-black/25">
              <button
                type="button"
                onClick={() => setSimExpanded((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-300 transition hover:text-white"
              >
                <span className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-300" />
                  Body &amp; Simulation
                </span>
                {simExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>

              {simExpanded && (
                <div className="space-y-3 border-t border-white/8 px-3 pb-3 pt-2.5 text-[11px]">
                  {/* Shell Mode Segmented Control */}
                  <div className="space-y-1">
                    <div className="text-[10px] uppercase tracking-wide text-slate-400">
                      Body Shell Mode
                    </div>
                    <div className="grid grid-cols-4 gap-1 rounded-lg bg-black/35 p-1">
                      {SHELL_MODES.map((m) => (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setShellMode(m.value)}
                          className={`rounded-md py-1 text-[10px] font-medium transition ${
                            shellMode === m.value
                              ? "bg-sky-500/30 text-sky-100 ring-1 ring-sky-400/40"
                              : "text-slate-400 hover:bg-white/8 hover:text-slate-200"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Shell Opacity */}
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-slate-300">
                      <span>Shell Opacity</span>
                      <span className="tabular-nums text-sky-300">
                        {Math.round(shellOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      step={1}
                      value={Math.round(shellOpacity * 100)}
                      onChange={(e) => setShellOpacity(Number(e.target.value) / 100)}
                      className="h-1.5 w-full cursor-pointer accent-sky-400"
                    />
                  </label>

                  {/* Heart Rate BPM */}
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1">
                        <HeartPulse className="h-3 w-3 text-rose-400" />
                        Heart Rate
                      </span>
                      <span className="tabular-nums text-rose-300">{heartBpm} BPM</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={160}
                      step={1}
                      value={heartBpm}
                      onChange={(e) => setHeartBpm(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-rose-400"
                    />
                  </label>

                  {/* Flow & Impulse Speed */}
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1">
                        <Zap className="h-3 w-3 text-amber-300" />
                        Flow &amp; Impulse Speed
                      </span>
                      <span className="tabular-nums text-amber-300">
                        {pulseSpeed.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2.5}
                      step={0.1}
                      value={pulseSpeed}
                      onChange={(e) => setPulseSpeed(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-amber-400"
                    />
                  </label>

                  {/* Toggles */}
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setShowPulses((v) => !v)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition ${
                        showPulses
                          ? "border-amber-400/40 bg-amber-500/20 text-amber-100"
                          : "border-white/10 bg-white/5 text-slate-400 hover:bg-white/10"
                      }`}
                    >
                      <Zap className="h-3 w-3" />
                      Pulses {showPulses ? "ON" : "OFF"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setHighlightConnected((v) => !v)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition ${
                        highlightConnected
                          ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                          : "border-white/10 bg-white/5 text-slate-400 hover:bg-white/10"
                      }`}
                    >
                      <Link2 className="h-3 w-3" />
                      Circuit {highlightConnected ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </aside>
      )}

      {/* 3. Right Collapsible Anatomy Explainer & Sources Panel */}
      {rightOpen && (
        <aside
          className="pointer-events-auto absolute bottom-4 right-3 z-10 flex w-[360px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0a101d]/88 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
          style={{ top: drawerTop }}
          data-anatomy-explainer=""
          onWheel={(e) => e.stopPropagation()}
        >
          <div
            className="flex-1 space-y-4 overflow-y-auto p-4 pb-8"
            onWheel={(e) => e.stopPropagation()}
          >
            {selectedItem ? (
              <>
                {/* Header Badges + Title */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-950"
                        style={{ backgroundColor: getSystemColor(selectedItem.system) }}
                      >
                        <SelectedIcon className="h-3 w-3" />
                        {getSystemLabel(selectedItem.system)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/6 px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                        <MapPin className="h-2.5 w-2.5 text-slate-400" />
                        {formatRegionLabel(selectedItem.region)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                      title="Clear selection"
                      aria-label="Clear selection"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div>
                    <h2 className="text-lg font-semibold leading-snug tracking-tight text-white">
                      {selectedItem.name}
                    </h2>
                    <p className="text-xs italic text-slate-400">{selectedItem.latinName}</p>
                  </div>
                </div>

                {/* Action Bar */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => stageRef.current?.focusStructure(selectedItem.id)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/18 px-3 py-2 text-xs font-medium text-sky-100 transition hover:bg-sky-500/30"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      Focus 3D
                    </button>

                    <button
                      type="button"
                      onClick={() => setHighlightConnected((v) => !v)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        highlightConnected
                          ? "border-emerald-400/35 bg-emerald-500/18 text-emerald-100 hover:bg-emerald-500/28"
                          : "border-white/12 bg-white/6 text-slate-300 hover:bg-white/12"
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {highlightConnected ? "Circuit On" : "Highlight Circuit"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleOpenAnatomyPaper(
                        selectedItem.researchSectionId,
                        selectedItem.name
                      )
                    }
                    data-anatomy-open-research="inspector"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-500/30 via-fuchsia-500/25 to-amber-500/25 px-3 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(244,63,94,0.25)] transition hover:from-rose-500/40 hover:via-fuchsia-500/35 hover:to-amber-500/35"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Open Floating Research Tab
                  </button>
                </div>

                {/* Physiological Metrics Grid */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2.5">
                    <div className="text-[10px] uppercase tracking-wide text-slate-400">
                      Caliber
                    </div>
                    <div className="mt-0.5 text-sm font-semibold tabular-nums text-white">
                      {selectedItem.radiusMm.toFixed(1)} mm
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2.5">
                    <div className="text-[10px] uppercase tracking-wide text-slate-400">
                      Direction
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold leading-tight text-slate-100">
                      {formatDirection(selectedItem)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2.5">
                    <div className="text-[10px] uppercase tracking-wide text-slate-400">
                      Speed
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold leading-tight text-amber-200">
                      {selectedItem.signalOrFlowSpeed ?? "—"}
                    </div>
                  </div>
                </div>

                {/* What It Does */}
                <section className="rounded-xl border border-white/8 bg-white/[0.035] p-3">
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                    <Activity className="h-3.5 w-3.5" />
                    What It Does
                  </h3>
                  <p className="text-[12.5px] leading-relaxed text-slate-200">
                    {selectedItem.whatItDoes}
                  </p>
                </section>

                {/* Anatomical Pathway */}
                <section className="rounded-xl border border-white/8 bg-white/[0.035] p-3">
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple-300">
                    <Compass className="h-3.5 w-3.5" />
                    Anatomical Pathway
                  </h3>
                  <p className="text-[12.5px] leading-relaxed text-slate-200">
                    {selectedItem.pathwaySummary}
                  </p>
                </section>

                {/* Connected Structures */}
                {connectedItems.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                      <Link2 className="h-3.5 w-3.5" />
                      Connected Structures ({connectedItems.length})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {connectedItems.map((partner) => {
                        const pColor = getSystemColor(partner.system);
                        return (
                          <button
                            key={partner.id}
                            type="button"
                            onClick={() => handleSelectStructure(partner.id, true)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-100 transition hover:border-white/30 hover:bg-white/[0.12]"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: pColor }}
                            />
                            <span>{partner.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Clinical Relevance */}
                <section className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3">
                  <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    <Zap className="h-3.5 w-3.5" />
                    Clinical Relevance
                  </h3>
                  <p className="text-[12.5px] leading-relaxed text-amber-50/90">
                    {selectedItem.clinicalRelevance}
                  </p>
                </section>

                {/* Did You Know? */}
                {selectedItem.funFact && (
                  <section className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-3">
                    <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      Did You Know?
                    </h3>
                    <p className="text-xs leading-relaxed text-sky-50/90">
                      {selectedItem.funFact}
                    </p>
                  </section>
                )}

                {/* Verified Sources & Citations */}
                <section className="space-y-2 border-t border-white/8 pt-3">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    <BookOpen className="h-3.5 w-3.5 text-rose-300" />
                    Verified Sources &amp; Citations ({selectedItem.sources.length})
                  </h3>

                  <div className="space-y-2">
                    {selectedItem.sources.map((src, idx) => {
                      const note = getSourceNote(src);
                      return (
                        <a
                          key={`${src.url}-${idx}`}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group block rounded-xl border border-white/10 bg-white/[0.04] p-2.5 transition hover:border-sky-400/40 hover:bg-sky-500/10"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <span className="inline-block rounded bg-white/10 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-sky-200">
                                {src.publisher}
                              </span>
                              <div className="text-xs font-medium leading-snug text-slate-100 group-hover:text-white">
                                {src.title}
                              </div>
                            </div>
                            <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-sky-300" />
                          </div>
                          {note && (
                            <p className="mt-1 text-[11px] leading-snug text-slate-400">
                              {note}
                            </p>
                          )}
                        </a>
                      );
                    })}
                  </div>
                </section>
              </>
            ) : (
              /* System Overview Card when nothing is selected */
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                    <Sparkles className="h-3 w-3" />
                    Interactive Atlas
                  </div>
                  <h2 className="text-lg font-semibold text-white">
                    Explore Vascular &amp; Nervous Pathways
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-300">
                    Click any glowing line or organ inside the 3D adult body model to
                    highlight its connected circuit, inspect physiological speed and
                    pathway notes, and open verified citations.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Featured Pathways
                  </div>
                  <div className="space-y-1.5">
                    {featuredItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectStructure(item.id, true)}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left transition hover:border-sky-400/40 hover:bg-white/[0.08]"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: getSystemColor(item.system) }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-slate-100">
                            {item.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {getSystemLabel(item.system)} ·{" "}
                            {formatRegionLabel(item.region)}
                          </div>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Research Paper Launchers */}
            <div className="space-y-1.5 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() =>
                  handleOpenAnatomyPaper(
                    selectedItem?.researchSectionId,
                    selectedItem?.name
                  )
                }
                className="flex w-full items-center justify-between rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-left text-[11px] font-medium text-slate-100 transition hover:border-rose-400/40 hover:bg-rose-500/15"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="h-3.5 w-3.5 text-rose-300" />
                  Open Vascular &amp; Nervous Research Paper
                </span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={handleOpenRoadmapPaper}
                className="flex w-full items-center justify-between rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-left text-[11px] font-medium text-slate-100 transition hover:border-amber-400/40 hover:bg-amber-500/15"
              >
                <span className="flex items-center gap-2">
                  <GraduationCap className="h-3.5 w-3.5 text-amber-300" />
                  Open Learning Roadmap
                </span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* 4. Bottom-Center Interactive Legend Bar */}
      <div
        data-anatomy-legend=""
        className="pointer-events-auto absolute bottom-4 left-1/2 z-10 flex max-w-[calc(100%-32px)] -translate-x-1/2 flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-[#0a101d]/86 px-3.5 py-2 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
        style={
          leftOpen && rightOpen
            ? { maxWidth: "min(680px, calc(100% - 720px))" }
            : undefined
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10.5px] font-medium text-slate-200">
          {(
            ["arterial", "venous", "pulmonary", "cns", "peripheral", "autonomic"] as const
          ).map((sys) => (
            <button
              key={sys}
              type="button"
              onClick={() => handleToggleSystem(sys)}
              className={`inline-flex items-center gap-1.5 transition ${
                visibleSystems[sys] ? "opacity-100" : "opacity-40 line-through"
              }`}
              title={`Toggle ${getSystemLabel(sys)}`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: getSystemColor(sys) }}
              />
              <span>{getSystemShortLabel(sys)}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] text-slate-400">
          <span>Click any line to highlight &amp; inspect · Drag to orbit · Scroll to zoom</span>
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/6 px-2 py-0.5 text-[10px] font-medium text-slate-200 transition hover:bg-white/14"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Reset View
          </button>
          {selectedId && (
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-1 rounded-md border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-100 transition hover:bg-rose-500/25"
            >
              <X className="h-2.5 w-2.5" />
              Clear Selection
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
