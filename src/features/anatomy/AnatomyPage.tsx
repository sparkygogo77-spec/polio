"use client";

import * as React from "react";
import { VirtualList } from "@/core/ui";
import type { RouteProps } from "@/core/types";
import {
  openPage,
  useInWorkspace,
  useWorkspaceOwner,
} from "@/core/shell/workspacePages";
import * as floatMod from "@/features/research/float";
import { AnatomyStage } from "./scene";
import {
  ALL_ANATOMY_STRUCTURES,
  ALL_SYSTEMS,
  ANATOMY_LAYERS,
  ANATOMY_PRESETS,
  ANATOMY_RESEARCH_REPORT_ID,
  CAMERA_PRESETS,
  ROADMAP_RESEARCH_REPORT_ID,
  SYSTEM_META,
  getConnectedStructures,
  getInjuryCascade,
  getLayerStructures,
  getStructureById,
  getStructureLayerDepth,
  getSystemCounts,
  searchAnatomyStructures,
  type AnatomyPreset,
  type AnatomyPresetId,
} from "./catalog";
import type {
  AnatomyLayerDepth,
  AnatomyPhysiologyState,
  AnatomyRegion,
  AnatomySliceState,
  AnatomyStructure,
  AnatomySystem,
  AnatomyViewMode,
  BodyShellMode,
  CameraPresetId,
} from "./types";
import {
  Activity,
  AlertTriangle,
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
  Pause,
  Play,
  RotateCcw,
  Scan,
  Scissors,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Wind,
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

const SYSTEM_ORDER: readonly AnatomySystem[] = ALL_SYSTEMS;

const SYSTEM_DISPLAY_LABELS: Record<AnatomySystem, string> = {
  integumentary: "Skin & Fascia",
  muscular: "Muscles",
  skeletal: "Skeleton",
  arterial: "Arteries",
  venous: "Veins",
  pulmonary: "Pulmonary & Airway",
  cns: "CNS",
  peripheral: "PNS",
  autonomic: "Autonomic",
  organ: "Organs & Digestive",
  lymphatic: "Lymphatic & Immune",
};

const SYSTEM_FALLBACK_COLORS: Record<AnatomySystem, string> = {
  integumentary: "#d4a373",
  muscular: "#c84b31",
  skeletal: "#e2e8f0",
  arterial: "#ef4444",
  venous: "#3b82f6",
  pulmonary: "#a855f7",
  cns: "#f59e0b",
  peripheral: "#eab308",
  autonomic: "#10b981",
  organ: "#ec4899",
  lymphatic: "#84cc16",
};

function makeAllSystemsVisibility(enabled: boolean): Record<AnatomySystem, boolean> {
  return {
    integumentary: enabled,
    muscular: enabled,
    skeletal: enabled,
    arterial: enabled,
    venous: enabled,
    pulmonary: enabled,
    cns: enabled,
    peripheral: enabled,
    autonomic: enabled,
    organ: enabled,
    lymphatic: enabled,
  };
}

const DEFAULT_VISIBLE_SYSTEMS: Record<AnatomySystem, boolean> =
  makeAllSystemsVisibility(true);

const VIEW_MODES: readonly {
  value: AnatomyViewMode;
  label: string;
  shortLabel: string;
}[] = [
  { value: "xray", label: "X-Ray", shortLabel: "X-Ray" },
  { value: "ct_slice", label: "CT Slice", shortLabel: "CT Slice" },
  { value: "peel", label: "Peel Layers", shortLabel: "Peel" },
  { value: "solid", label: "Solid", shortLabel: "Solid" },
  { value: "wireframe", label: "Wireframe", shortLabel: "Wire" },
];

const SHELL_MODES: readonly { value: BodyShellMode; label: string }[] = [
  { value: "xray", label: "X-Ray" },
  { value: "matte", label: "Matte" },
  { value: "wireframe", label: "Wire" },
  { value: "hidden", label: "Off" },
];

const DEFAULT_SLICE_STATE: AnatomySliceState = {
  enabled: false,
  axialY: 1.24,
  sagittalX: 0.44,
  coronalZ: 0.22,
};

const DEFAULT_PHYSIOLOGY_STATE: AnatomyPhysiologyState = {
  bpm: 72,
  breathsPerMin: 14,
  flowSpeed: 1.0,
  showPulses: true,
  paused: false,
};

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
  "organ-heart",
  "art-aorta-arch",
  "bone-femur-left",
  "musc-diaphragm",
  "cns-cn10-vagus",
  "lymph-thoracic-duct",
] as const;

const ANATOMY_REPORT_SECTION_MAP: Record<string, string> = {
  "systemic-arterial-tree": "arterial-system",
  "cardiovascular-overview": "arterial-system",
  "coronary-circulation": "arterial-system",
  "cerebral-perfusion": "neurovascular-coupling",
  "visceral-and-limb-perfusion": "arterial-system",
  "abdominal-circulation": "arterial-system",
  "pulmonary-circuit": "pulmonary-circuit",
  "cardiopulmonary-exchange": "pulmonary-circuit",
  "venous-return-and-valves": "venous-return",
  "systemic-venous-return": "venous-return",
  "hepatic-portal-system": "venous-return",
  "cerebral-venous-drainage": "venous-return",
  "lymphatic-immune-system": "venous-return",
  "central-nervous-architecture": "central-nervous",
  "central-nervous-system": "central-nervous",
  "cranial-nerve-pathways": "central-nervous",
  "spinal-cord-and-reflexes": "central-nervous",
  "peripheral-somatic-nerves": "peripheral-nerves",
  "peripheral-nerves": "peripheral-nerves",
  "autonomic-regulation": "autonomic-control",
  "autonomic-nervous-system": "autonomic-control",
  "integumentary-barrier": "peripheral-nerves",
  "musculoskeletal-mechanics": "peripheral-nerves",
  "skeletal-architecture": "central-nervous",
  "organ-landmarks": "arterial-system",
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
  return SYSTEM_META[system]?.label ?? SYSTEM_DISPLAY_LABELS[system];
}

function getSystemDisplayLabel(system: AnatomySystem): string {
  return SYSTEM_DISPLAY_LABELS[system] ?? SYSTEM_META[system]?.shortLabel ?? system;
}

function formatRegionLabel(region: AnatomyRegion): string {
  return REGION_LABEL_MAP[region] ?? region;
}

function formatDirection(item: AnatomyStructure): string {
  if (item.flowDirection === 1) return "Outward / Efferent";
  if (item.flowDirection === -1) return "Return / Afferent";
  return "Structural / Organ";
}

function describeAxialLevel(y: number): string {
  if (y >= 1.54) return "Head & Brain";
  if (y >= 1.42) return "Neck & Cervical";
  if (y >= 1.14) return "Heart & Thorax";
  if (y >= 0.94) return "Abdomen";
  if (y >= 0.78) return "Pelvis & Hips";
  if (y >= 0.45) return "Thighs & Knees";
  return "Shins & Feet";
}

function describeSagittalPos(x: number): string {
  if (Math.abs(x) < 0.03) return "Midline";
  return x > 0 ? `Left +${Math.round(x * 100)} cm` : `Right ${Math.round(x * 100)} cm`;
}

function describeCoronalPos(z: number): string {
  if (Math.abs(z) < 0.02) return "Mid-Coronal";
  return z > 0 ? `Anterior +${Math.round(z * 100)} cm` : `Posterior ${Math.round(z * 100)} cm`;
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
  if (system === "pulmonary") {
    return Wind;
  }
  if (system === "organ") {
    return HeartPulse;
  }
  if (system === "skeletal" || system === "muscular" || system === "integumentary") {
    return Layers;
  }
  return Activity;
}

export function AnatomyPage(_props: RouteProps) {
  const inWorkspace = useInWorkspace();
  useWorkspaceOwner("ANATOMY 3D", "Human Anatomy 3D");

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const stageContainerRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<AnatomyStage | null>(null);

  const [compactHost, setCompactHost] = React.useState(false);
  const [singleDrawer, setSingleDrawer] = React.useState(false);
  const [drawers, setDrawers] = React.useState({ left: true, right: true });
  const { left: leftOpen, right: rightOpen } = drawers;
  const setLeftOpen = (left: boolean) =>
    setDrawers(prev => ({ left, right: left && singleDrawer ? false : prev.right }));
  const setRightOpen = (right: boolean) =>
    setDrawers(prev => ({ right, left: right && singleDrawer ? false : prev.left }));

  /* Collapsible left-sidebar sections so controls stay crisp and never clutter. */
  const [layersExpanded, setLayersExpanded] = React.useState(true);
  const [systemsExpanded, setSystemsExpanded] = React.useState(true);
  const [sliceExpanded, setSliceExpanded] = React.useState(false);
  const [physExpanded, setPhysExpanded] = React.useState(false);
  const [listExpanded, setListExpanded] = React.useState(true);

  /* Core visual & anatomical state */
  const [viewMode, setViewMode] = React.useState<AnatomyViewMode>("xray");
  const [activePresetId, setActivePresetId] = React.useState<AnatomyPresetId | null>("full_xray");
  const [layerPeelDepth, setLayerPeelDepth] = React.useState<AnatomyLayerDepth>(0);
  const [visibleSystems, setVisibleSystems] = React.useState<Record<AnatomySystem, boolean>>(
    DEFAULT_VISIBLE_SYSTEMS
  );

  /* CT / MRI Cross-Section Slice state */
  const [sliceState, setSliceState] = React.useState<AnatomySliceState>(DEFAULT_SLICE_STATE);

  /* Live Physiology state */
  const [physiology, setPhysiology] = React.useState<AnatomyPhysiologyState>(
    DEFAULT_PHYSIOLOGY_STATE
  );
  const [shellMode, setShellMode] = React.useState<BodyShellMode>("xray");
  const [shellOpacity, setShellOpacity] = React.useState(0.24);

  /* Injury / System Impact Mode */
  const [injuryMode, setInjuryMode] = React.useState(false);
  const [injuryTargetId, setInjuryTargetId] = React.useState<string | null>(null);
  const [showAllSecondary, setShowAllSecondary] = React.useState(false);

  /* Search, filtering & selection */
  const [searchQuery, setSearchQuery] = React.useState("");
  const [regionFilter, setRegionFilter] = React.useState<RegionFilter>("all");
  const [filterByVisibleSystems, setFilterByVisibleSystems] = React.useState(true);

  const [selectedId, setSelectedId] = React.useState<string | null>(getInitialSelectedId);
  const [highlightConnected, setHighlightConnected] = React.useState(true);
  const [activeCameraPreset, setActiveCameraPreset] = React.useState<CameraPresetId>("full_body");

  const [hoverInfo, setHoverInfo] = React.useState<HoverInfo | null>(null);
  const [contextLost, setContextLost] = React.useState(false);

  /* Track injuryMode in a ref so Three.js click callback reads the freshest value without remounting. */
  const injuryModeRef = React.useRef(injuryMode);
  React.useEffect(() => {
    injuryModeRef.current = injuryMode;
  }, [injuryMode]);

  /* Adapt drawer footprint cleanly when hosted in a narrow Builder floating tab. */
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let previousWidth = Infinity;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? window.innerWidth;
      const isCompact = width < 1080;
      setCompactHost(isCompact);
      setSingleDrawer(width < 940);
      if (width < 940 && previousWidth >= 940) {
        setDrawers(prev => ({ ...prev, right: false }));
      }
      previousWidth = width;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const systemCounts = React.useMemo(() => getSystemCounts(), []);

  const activeSystemsList = React.useMemo(
    () => SYSTEM_ORDER.filter((sys) => visibleSystems[sys]),
    [visibleSystems]
  );

  const exposedAtDepthCount = React.useMemo(
    () => getLayerStructures(layerPeelDepth).length,
    [layerPeelDepth]
  );

  const visibleStructureCount = React.useMemo(() => {
    if (activeSystemsList.length === 0) return 0;
    return searchAnatomyStructures({
      systems: activeSystemsList,
      peelDepth: layerPeelDepth,
    }).length;
  }, [activeSystemsList, layerPeelDepth]);

  const filteredStructures = React.useMemo(() => {
    if (filterByVisibleSystems && activeSystemsList.length === 0) {
      return [];
    }
    return searchAnatomyStructures({
      query: searchQuery,
      systems: filterByVisibleSystems ? activeSystemsList : undefined,
      region: regionFilter,
      peelDepth: filterByVisibleSystems ? layerPeelDepth : undefined,
    });
  }, [searchQuery, filterByVisibleSystems, activeSystemsList, regionFilter, layerPeelDepth]);

  const selectedItem = React.useMemo(
    () => (selectedId ? getStructureById(selectedId) ?? null : null),
    [selectedId]
  );

  React.useEffect(() => {
    if (selectedItem && (!visibleSystems[selectedItem.system] ||
        getStructureLayerDepth(selectedItem) < layerPeelDepth)) {
      setSelectedId(null);
      setInjuryTargetId(null);
    }
  }, [selectedItem, visibleSystems, layerPeelDepth]);

  const connectedItems = React.useMemo(
    () => (selectedId ? getConnectedStructures(selectedId) : []),
    [selectedId]
  );

  const effectiveInjuryId = injuryMode ? (injuryTargetId ?? selectedId) : null;
  const injuryCascade = React.useMemo(
    () => (effectiveInjuryId ? getInjuryCascade(effectiveInjuryId) : null),
    [effectiveInjuryId]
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

  const currentLayerMeta =
    ANATOMY_LAYERS[layerPeelDepth] ?? ANATOMY_LAYERS[0]!;

  // Keep latest callbacks accessible without remounting the 3D scene
  const handleSceneSelect = React.useCallback((id: string | null) => {
    setSelectedId(id);
    setShowAllSecondary(false);
    if (id) {
      setDrawers(prev => ({
        left: (rootRef.current?.clientWidth ?? 0) >= 940 && prev.left,
        right: true,
      }));
      if (injuryModeRef.current) {
        setInjuryTargetId(id);
      }
    } else if (injuryModeRef.current) {
      setInjuryTargetId(null);
    }
  }, []);

  const handleSceneHover = React.useCallback((info: HoverInfo | null) => {
    setHoverInfo(info);
  }, []);

  const handleContextLost = React.useCallback((lost: boolean) => {
    setContextLost(lost);
  }, []);

  // Mount Three.js AnatomyStage once
  React.useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    const stage = new AnatomyStage(container, {
      onSelect: handleSceneSelect,
      onHover: handleSceneHover,
      onContextLost: handleContextLost,
    });
    stageRef.current = stage;

    // Initial full state sync
    stage.setSystemVisibility(visibleSystems);
    stage.setViewMode(viewMode);
    stage.setShellMode(shellMode);
    stage.setShellOpacity(shellOpacity);
    stage.setLayerPeelDepth(layerPeelDepth);
    stage.setSliceState(sliceState);
    stage.setPhysiology(physiology);
    stage.setInjuryTarget(effectiveInjuryId);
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
    stageRef.current?.setSystemVisibility(visibleSystems);
  }, [visibleSystems]);

  React.useEffect(() => {
    stageRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  React.useEffect(() => {
    stageRef.current?.setLayerPeelDepth(layerPeelDepth);
  }, [layerPeelDepth]);

  React.useEffect(() => {
    stageRef.current?.setSliceState(sliceState);
  }, [sliceState]);

  React.useEffect(() => {
    stageRef.current?.setPhysiology(physiology);
  }, [physiology]);

  React.useEffect(() => {
    stageRef.current?.setInjuryTarget(effectiveInjuryId);
  }, [effectiveInjuryId]);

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

  const handleViewModeChange = (mode: AnatomyViewMode) => {
    setViewMode(mode);
    setActivePresetId(null);
    if (mode === "ct_slice") {
      setSliceState((prev) => ({ ...prev, enabled: true }));
      setSliceExpanded(true);
      setLeftOpen(true);
    } else if (mode === "peel") {
      setLayersExpanded(true);
      setLeftOpen(true);
      if (layerPeelDepth === 0) {
        setLayerPeelDepth(1);
      }
      if (sliceState.enabled) {
        setSliceState((prev) => ({ ...prev, enabled: false }));
      }
    } else {
      if (sliceState.enabled) {
        setSliceState((prev) => ({ ...prev, enabled: false }));
      }
      if (mode === "xray") setShellMode("xray");
      if (mode === "solid") setShellMode("matte");
      if (mode === "wireframe") setShellMode("wireframe");
    }
  };

  const handleApplyPreset = (preset: AnatomyPreset) => {
    setActivePresetId(preset.id);
    setViewMode(preset.viewMode);
    setShellMode(preset.shellMode);
    setShellOpacity(preset.shellOpacity);
    setLayerPeelDepth(preset.layerPeelDepth);
    setSliceState((prev) => ({ ...prev, enabled: preset.viewMode === "ct_slice" }));
    const nextVis = makeAllSystemsVisibility(false);
    for (const sys of preset.systems) {
      nextVis[sys] = true;
    }
    setVisibleSystems(nextVis);
    setActiveCameraPreset(preset.cameraPreset);
    stageRef.current?.goToPreset(preset.cameraPreset);
    const focus = preset.focusId ?? null;
    setSelectedId(focus);
    setInjuryTargetId(injuryMode ? focus : null);
    setShowAllSecondary(false);
  };

  const handlePeelDepthChange = (nextDepth: AnatomyLayerDepth) => {
    setLayerPeelDepth(nextDepth);
    setActivePresetId(null);
  };

  const handleToggleSystem = (system: AnatomySystem) => {
    setActivePresetId(null);
    setVisibleSystems((prev) => ({
      ...prev,
      [system]: !prev[system],
    }));
  };

  const handleIsolateSystem = (system: AnatomySystem) => {
    setActivePresetId(null);
    const next = makeAllSystemsVisibility(false);
    next[system] = true;
    setVisibleSystems(next);
    const sysDepth = SYSTEM_META[system]?.layerDepth ?? 0;
    if (layerPeelDepth > sysDepth) {
      setLayerPeelDepth(sysDepth);
    }
  };

  const handleAllSystemsOn = () => {
    setVisibleSystems(makeAllSystemsVisibility(true));
    setLayerPeelDepth(0);
    setActivePresetId(null);
  };

  const handleToggleInjuryMode = () => {
    setInjuryMode(!injuryMode);
    const target = selectedId ?? searchAnatomyStructures({
      systems: activeSystemsList, peelDepth: layerPeelDepth,
    })[0]?.id;
    if (!injuryMode && target && activeSystemsList.length) {
      setSelectedId(target);
      setInjuryTargetId(target);
      setRightOpen(true);
    } else {
      setInjuryTargetId(null);
    }
  };

  const handleSimulateInjuryOnSelected = () => {
    if (!selectedItem) return;
    if (injuryMode && injuryTargetId === selectedItem.id) {
      setInjuryMode(false);
      setInjuryTargetId(null);
      return;
    }
    setInjuryMode(true);
    setInjuryTargetId(selectedItem.id);
    setShowAllSecondary(false);
    setRightOpen(true);
  };

  const handleSelectStructure = (id: string, focus = true) => {
    const item = getStructureById(id);
    if (!item) return;
    setVisibleSystems((prev) =>
      prev[item.system] ? prev : { ...prev, [item.system]: true }
    );
    const itemDepth = getStructureLayerDepth(item);
    if (!visibleSystems[item.system] || layerPeelDepth > itemDepth) setActivePresetId(null);
    if (layerPeelDepth > itemDepth && itemDepth < 5) {
      setLayerPeelDepth(itemDepth);
    }
    setSelectedId(id);
    setShowAllSecondary(false);
    setRightOpen(true);
    if (injuryMode) {
      setInjuryTargetId(id);
    }
    if (focus) {
      stageRef.current?.focusStructure(id);
    }
  };

  const handleCameraPresetClick = (presetId: CameraPresetId) => {
    setActiveCameraPreset(presetId);
    stageRef.current?.goToPreset(presetId);
  };

  const handleResetSlice = () => {
    setSliceState({ ...DEFAULT_SLICE_STATE, enabled: sliceState.enabled });
  };

  const handleResetView = () => {
    setActiveCameraPreset("full_body");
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

  const visibleSystemCount = activeSystemsList.length;

  // Compute safe tooltip position inside container
  const tooltipStyle = React.useMemo<React.CSSProperties>(() => {
    if (!hoverInfo) return { display: "none" };
    const rect = stageContainerRef.current?.getBoundingClientRect();
    const root = rootRef.current?.getBoundingClientRect();
    if (!rect || !root) return { display: "none" };
    const x = Math.max(0, Math.min(rect.left - root.left + hoverInfo.x + 14, root.width - 236));
    const y = Math.max(0, Math.min(rect.top - root.top + hoverInfo.y - 44, root.height - 76));
    return {
      maxWidth: "min(236px, 100%)",
      transform: `translate(${x}px, ${y}px)`,
    };
  }, [hoverInfo]);

  const SelectedIcon = selectedItem ? getSystemIcon(selectedItem.system) : Sparkles;

  const secondaryList = injuryCascade
    ? showAllSecondary
      ? injuryCascade.secondaryConnections
      : injuryCascade.secondaryConnections.slice(0, 8)
    : [];

  return (
    <div
      ref={rootRef}
      data-anatomy-root=""
      data-in-workspace={inWorkspace ? "true" : "false"}
      className="relative h-full w-full min-h-0 overflow-hidden bg-[#060912] text-slate-100 select-none"
    >
      {/* Studio Ambient Vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(30, 58, 138, 0.18) 0%, rgba(10, 16, 29, 0.14) 48%, rgba(4, 7, 15, 0.78) 100%)",
        }}
      />



      {/* WebGL Context Lost Recovery Banner */}
      {contextLost && (
        <div className="absolute left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-400/40 bg-amber-950/92 px-4 py-2.5 text-xs text-amber-100 shadow-2xl backdrop-blur-md">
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
          className="pointer-events-none absolute left-0 top-0 z-30 flex items-center gap-2 rounded-lg border border-white/15 bg-[#0a101d]/94 px-3 py-1.5 text-xs shadow-[0_8px_28px_rgba(0,0,0,0.6)] backdrop-blur-md"
          style={tooltipStyle}
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/20"
            style={{ backgroundColor: getSystemColor(hoverInfo.system) }}
          />
          <div className="min-w-0">
            <div className="truncate font-semibold text-slate-100">{hoverInfo.name}</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {getSystemDisplayLabel(hoverInfo.system)} ·{" "}
              {injuryMode ? "Click to simulate injury" : "Click to inspect"}
            </div>
          </div>
        </div>
      )}

      {/* Responsive Non-Overlapping HUD Shell (works both standalone & docked in Builder floating tabs) */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col gap-2.5 p-2.5">
        {/* 1. Top Floating Diagnostic Studio Bar */}
        <header
          data-anatomy-header=""
          className="pointer-events-auto max-h-[40%] shrink-0 overflow-auto rounded-2xl border border-white/10 bg-[#0a101d]/88 px-3 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.48)] backdrop-blur-md"
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Brand + Live Structure Counter */}
            <div className="flex items-center gap-2.5 pr-1">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/30 via-indigo-500/25 to-rose-500/30 ring-1 ring-white/15">
                <HeartPulse className="h-4 w-4 text-sky-300" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-slate-100">
                  <span>Human Anatomy 3D</span>
                  <span
                    className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-sky-200 ring-1 ring-sky-400/30"
                    title="Total standard human anatomical structures"
                  >
                    {ALL_ANATOMY_STRUCTURES.length}
                  </span>
                  {visibleStructureCount < ALL_ANATOMY_STRUCTURES.length && (
                    <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-300">
                      {visibleStructureCount} shown
                    </span>
                  )}
                </div>
                <div className="text-[10.5px] text-slate-400">
                  11 Standard Systems · Multi-Layer X-Ray &amp; CT Studio
                </div>
              </div>
            </div>

            {/* View Mode Pills (X-Ray · CT Slice · Peel Layers · Solid · Wireframe) */}
            <div
              className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-black/35 p-1"
              role="group"
              aria-label="Diagnostic View Mode"
              data-anatomy-view-modes=""
            >
              {VIEW_MODES.map((m) => {
                const isActive = viewMode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => handleViewModeChange(m.value)}
                    className={`rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition ${
                      isActive
                        ? m.value === "ct_slice"
                          ? "bg-cyan-500/30 text-cyan-100 ring-1 ring-cyan-400/50 shadow-[0_0_16px_rgba(34,211,238,0.25)]"
                          : "bg-sky-500/28 text-sky-100 ring-1 ring-sky-400/50 shadow-[0_0_16px_rgba(56,189,248,0.22)]"
                        : "text-slate-300 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    {compactHost ? m.shortLabel : m.label}
                  </button>
                );
              })}
            </div>

            {/* Right Quick Actions */}
            <div className="flex max-w-full shrink-0 items-center gap-1.5 overflow-x-auto [&>*]:shrink-0">
              <button
                type="button"
                onClick={handleToggleInjuryMode}
                data-anatomy-injury-toggle=""
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  injuryMode
                    ? "border-rose-400/55 bg-rose-500/28 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.3)]"
                    : "border-white/12 bg-white/6 text-slate-200 hover:border-rose-400/35 hover:bg-rose-500/15"
                }`}
                title="Click a structure to explore its connections across systems"
              >
                <ShieldAlert className="h-3.5 w-3.5 text-rose-300" />
                <span className="hidden sm:inline">
                  {injuryMode ? "Injury Mode ON" : "Injury Mode"}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleOpenAnatomyPaper(
                    selectedItem?.researchSectionId,
                    selectedItem?.name
                  )
                }
                data-anatomy-open-research="topbar"
                className="flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 transition hover:bg-sky-500/28"
                title="Open Anatomy Research Paper as floating tab"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Research</span>
              </button>

              <button
                type="button"
                onClick={handleOpenRoadmapPaper}
                className="hidden items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/12 xl:flex"
                title="Open Learning Models Roadmap as floating tab"
              >
                <GraduationCap className="h-3.5 w-3.5 text-amber-300" />
                <span>Roadmap</span>
              </button>

              <button
                type="button"
                onClick={() => openPage("/oc-map", "OC Map 3D")}
                className="hidden items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/8 hover:text-white 2xl:flex"
                title="Jump to OC Map 3D workspace tab"
              >
                <Compass className="h-3.5 w-3.5 text-sky-300" />
                <span>OC Map</span>
              </button>

              <button
                type="button"
                onClick={() => openPage("/learn", "Learning Hub")}
                className="hidden items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/8 hover:text-white 2xl:flex"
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
                    ? "border-sky-400/40 bg-sky-500/20 text-sky-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
                title={leftOpen ? "Hide Inspector drawer" : "Show Inspector drawer"}
                aria-label={leftOpen ? "Hide Inspector drawer" : "Show Inspector drawer"}
              >
                {leftOpen ? (
                  <ChevronLeft className="h-4 w-4" />
                ) : (
                  <Layers className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setRightOpen(!rightOpen)}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                  rightOpen
                    ? "border-rose-400/40 bg-rose-500/20 text-rose-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
                title={rightOpen ? "Hide Detail panel" : "Show Detail panel"}
                aria-label={rightOpen ? "Hide Detail panel" : "Show Detail panel"}
              >
                {rightOpen ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Second Row: Region Camera Tabs */}
          <div
            className="mt-1.5 flex items-center justify-between gap-2 border-t border-white/8 pt-1.5"
            onWheel={(e) => e.stopPropagation()}
          >
            <div
              data-anatomy-presets=""
              className={`flex min-w-0 flex-1 items-center justify-start gap-1 overflow-x-auto [scrollbar-width:thin] ${compactHost ? "flex-wrap" : "flex-nowrap"}`}
            >
              <span className="mr-1 hidden shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-500 sm:inline">
                Camera:
              </span>
              {CAMERA_PRESETS.map((preset) => {
                const isActive = activeCameraPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleCameraPresetClick(preset.id)}
                    className={`shrink-0 rounded-lg px-2 py-0.5 text-[10.5px] font-medium transition ${
                      isActive
                        ? "bg-indigo-500/28 text-indigo-100 ring-1 ring-indigo-400/45"
                        : "text-slate-300 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden shrink-0 items-center gap-2 text-[10px] text-slate-400 lg:flex">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <HeartPulse className="h-3 w-3 text-rose-400" />
                {physiology.bpm} BPM
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Wind className="h-3 w-3 text-sky-400" />
                {physiology.breathsPerMin}/min
              </span>
              {sliceState.enabled && (
                <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-1.5 py-0.5 font-semibold text-cyan-200">
                  <Scan className="h-3 w-3" />
                  CT Active
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Row: Left Drawer · Open Center Viewport · Right Drawer */}
        <div className="relative flex min-h-0 flex-1 items-stretch justify-between gap-2.5">
          {/* 2. Left Collapsible Inspector Sidebar */}
          {leftOpen && (
            <aside
              className={`pointer-events-auto flex h-full shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0a101d]/88 shadow-[0_12px_40px_rgba(0,0,0,0.48)] backdrop-blur-md ${
                singleDrawer ? "absolute inset-y-0 left-0 z-10 w-[278px] max-w-full" : compactHost ? "w-[278px]" : "w-[320px]"
              }`}
              data-anatomy-explorer=""
              onWheel={(e) => e.stopPropagation()}
            >
              {/* Sticky Search Input */}
              <div className="shrink-0 border-b border-white/8 p-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search 330 structures, Latin, system, region..."
                    className="w-full rounded-xl border border-white/10 bg-black/40 py-1.5 pl-8 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none focus:ring-1 focus:ring-sky-400/30"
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
              </div>

              {/* Scrollable Inspector Sections */}
              <div
                className="flex-1 space-y-2.5 overflow-y-auto p-2.5 pb-8"
                onWheel={(e) => e.stopPropagation()}
              >
                {/* Section A: Layer Peel Depth & Quick Clinical Presets */}
                <section
                  className="rounded-xl border border-white/10 bg-white/[0.03]"
                  data-anatomy-layers=""
                >
                  <button
                    type="button"
                    onClick={() => setLayersExpanded((v) => !v)}
                    className="flex w-full items-center justify-between px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 transition hover:text-white"
                  >
                    <span className="flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-sky-300" />
                      Layers &amp; Presets
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9.5px] font-medium normal-case text-sky-200">
                        {currentLayerMeta.shortLabel}
                      </span>
                      {layersExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </span>
                  </button>

                  {layersExpanded && (
                    <div className="space-y-3 border-t border-white/8 px-2.5 pb-2.5 pt-2">
                      {/* Layer Peel Depth Slider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-slate-300">
                            Layer Peel Depth
                          </span>
                          <span className="tabular-nums text-[10.5px] font-semibold text-sky-300">
                            L{layerPeelDepth} · {exposedAtDepthCount} exposed
                          </span>
                        </div>

                        <input
                          type="range"
                          min={0}
                          max={5}
                          step={1}
                          value={layerPeelDepth}
                          aria-label="Layer Peel Depth"
                          onChange={(e) =>
                            handlePeelDepthChange(
                              Number(e.target.value) as AnatomyLayerDepth
                            )
                          }
                          className="h-1.5 w-full cursor-pointer accent-sky-400"
                        />

                        <div className="grid grid-cols-6 gap-0.5">
                          {ANATOMY_LAYERS.map((layer) => {
                            const active = layerPeelDepth === layer.depth;
                            const peeled = layer.depth < layerPeelDepth;
                            return (
                              <button
                                key={layer.depth}
                                type="button"
                                onClick={() => handlePeelDepthChange(layer.depth)}
                                title={layer.label}
                                className={`rounded py-0.5 text-[9px] font-medium transition ${
                                  active
                                    ? "bg-sky-500/30 text-sky-100 ring-1 ring-sky-400/50"
                                    : peeled
                                    ? "bg-black/30 text-slate-600 line-through hover:text-slate-300"
                                    : "bg-white/5 text-slate-300 hover:bg-white/12"
                                }`}
                              >
                                {layer.depth === 0
                                  ? "Skin"
                                  : layer.depth === 1
                                  ? "Muscle"
                                  : layer.depth === 2
                                  ? "Bone"
                                  : layer.depth === 3
                                  ? "Organ"
                                  : layer.depth === 4
                                  ? "Nerve"
                                  : "Core"}
                              </button>
                            );
                          })}
                        </div>

                        <p className="text-[10.5px] leading-snug text-slate-400">
                          <span className="font-medium text-slate-200">
                            {currentLayerMeta.label}:
                          </span>{" "}
                          {currentLayerMeta.description}
                        </p>
                      </div>

                      {/* Quick Preset Chips */}
                      <div className="space-y-1.5 border-t border-white/8 pt-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Quick Presets
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {ANATOMY_PRESETS.map((preset) => {
                            const isActive = activePresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleApplyPreset(preset)}
                                title={preset.description}
                                className={`rounded-lg border px-2 py-1 text-[10px] font-medium transition ${
                                  isActive
                                    ? "border-sky-400/55 bg-sky-500/25 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.2)]"
                                    : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white"
                                }`}
                              >
                                {preset.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Section B: All 11 Standard Human Systems */}
                <section
                  className="rounded-xl border border-white/10 bg-white/[0.03]"
                  data-anatomy-systems=""
                >
                  <div className="flex items-center justify-between px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => setSystemsExpanded((v) => !v)}
                      className="flex flex-1 items-center gap-1.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-200 transition hover:text-white"
                    >
                      <Activity className="h-3.5 w-3.5 text-indigo-300" />
                      <span>All 11 Systems</span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9.5px] font-medium tabular-nums text-slate-300">
                        {visibleSystemCount}/11
                      </span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleAllSystemsOn}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                          visibleSystemCount < SYSTEM_ORDER.length || layerPeelDepth > 0
                            ? "bg-sky-500/22 text-sky-200 hover:bg-sky-500/32"
                            : "bg-white/6 text-slate-400 hover:bg-white/12 hover:text-slate-200"
                        }`}
                      >
                        All On
                      </button>
                      <button
                        type="button"
                        onClick={() => setSystemsExpanded((v) => !v)}
                        className="rounded p-0.5 text-slate-400 hover:text-white"
                        aria-label="Toggle Systems section"
                      >
                        {systemsExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {systemsExpanded && (
                    <div className="space-y-1 border-t border-white/8 p-2">
                      {SYSTEM_ORDER.map((sys) => {
                        const color = getSystemColor(sys);
                        const visible = visibleSystems[sys];
                        const count = systemCounts[sys] ?? 0;
                        const sysDepth = SYSTEM_META[sys]?.layerDepth ?? 3;
                        const peeledAway = layerPeelDepth > sysDepth && sysDepth < 4;
                        const isIsolated =
                          visible &&
                          SYSTEM_ORDER.every(
                            (other) => other === sys || !visibleSystems[other]
                          );

                        return (
                          <div
                            key={sys}
                            className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1 transition ${
                              visible && !peeledAway
                                ? "border-white/8 bg-white/[0.04]"
                                : "border-white/5 bg-black/25 opacity-55"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleSystem(sys)}
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                              title={
                                visible
                                  ? `Hide ${getSystemLabel(sys)}`
                                  : `Show ${getSystemLabel(sys)}`
                              }
                            >
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: color,
                                  boxShadow:
                                    visible && !peeledAway
                                      ? `0 0 8px ${color}99`
                                      : "none",
                                }}
                              />
                              <span className="truncate text-[11.5px] font-medium text-slate-100">
                                {getSystemDisplayLabel(sys)}
                              </span>
                              <span className="shrink-0 rounded bg-white/8 px-1.5 py-0.2 text-[9.5px] tabular-nums text-slate-300">
                                {count}
                              </span>
                            </button>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleIsolateSystem(sys)}
                                className={`rounded px-1.5 py-0.5 text-[9.5px] font-medium transition ${
                                  isIsolated
                                    ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/45"
                                    : "bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white"
                                }`}
                                title={`Isolate ${getSystemLabel(sys)} only`}
                              >
                                Only
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleSystem(sys)}
                                className="rounded p-0.5 text-slate-300 transition hover:bg-white/12 hover:text-white"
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
                  )}
                </section>

                {/* Section C: CT / MRI Cross-Section Slice Panel */}
                <section
                  className="rounded-xl border border-white/10 bg-white/[0.03]"
                  data-anatomy-ct-slice=""
                >
                  <button
                    type="button"
                    onClick={() => setSliceExpanded((v) => !v)}
                    className="flex w-full items-center justify-between px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 transition hover:text-white"
                  >
                    <span className="flex items-center gap-1.5">
                      <Scissors className="h-3.5 w-3.5 text-cyan-300" />
                      CT / MRI Slice Planes
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                          sliceState.enabled
                            ? "bg-cyan-500/25 text-cyan-200"
                            : "bg-white/8 text-slate-400"
                        }`}
                      >
                        {sliceState.enabled ? "ON" : "OFF"}
                      </span>
                      {sliceExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </span>
                  </button>

                  {sliceExpanded && (
                    <div className="space-y-2.5 border-t border-white/8 px-2.5 pb-2.5 pt-2 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!sliceState.enabled) handleViewModeChange("ct_slice");
                            else if (viewMode === "ct_slice") handleViewModeChange("xray");
                            else setSliceState(prev => ({ ...prev, enabled: false }));
                          }}
                          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10.5px] font-semibold transition ${
                            sliceState.enabled
                              ? "border-cyan-400/50 bg-cyan-500/24 text-cyan-100"
                              : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/12"
                          }`}
                        >
                          <Scan className="h-3.5 w-3.5" />
                          {sliceState.enabled ? "Cross-Section ON" : "Enable CT Slice"}
                        </button>

                        <button
                          type="button"
                          onClick={handleResetSlice}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[10px] font-medium text-slate-300 transition hover:bg-white/12 hover:text-white"
                          title="Reset Axial, Sagittal, and Coronal slice planes"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reset
                        </button>
                      </div>

                      {/* Axial (Height Y) */}
                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-slate-300">
                          <span>Axial (Height Y)</span>
                          <span className="tabular-nums text-[10px] text-cyan-300">
                            {sliceState.axialY.toFixed(2)} m ·{" "}
                            {describeAxialLevel(sliceState.axialY)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1.8}
                          step={0.01}
                          value={sliceState.axialY}
                          onChange={(e) =>
                            setSliceState((prev) => ({
                              ...prev,
                              enabled: true,
                              axialY: Number(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer accent-cyan-400"
                        />
                      </label>

                      {/* Sagittal (Left/Right X) */}
                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-slate-300">
                          <span>Sagittal (L/R X)</span>
                          <span className="tabular-nums text-[10px] text-sky-300">
                            {sliceState.sagittalX > 0.415
                              ? "Uncut"
                              : describeSagittalPos(sliceState.sagittalX)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-0.42}
                          max={0.44}
                          step={0.01}
                          value={sliceState.sagittalX}
                          onChange={(e) =>
                            setSliceState((prev) => ({
                              ...prev,
                              enabled: true,
                              sagittalX: Number(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer accent-sky-400"
                        />
                      </label>

                      {/* Coronal (Front/Back Z) */}
                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-slate-300">
                          <span>Coronal (F/B Z)</span>
                          <span className="tabular-nums text-[10px] text-indigo-300">
                            {sliceState.coronalZ > 0.195
                              ? "Uncut"
                              : describeCoronalPos(sliceState.coronalZ)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-0.2}
                          max={0.22}
                          step={0.005}
                          value={sliceState.coronalZ}
                          onChange={(e) =>
                            setSliceState((prev) => ({
                              ...prev,
                              enabled: true,
                              coronalZ: Number(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer accent-indigo-400"
                        />
                      </label>
                    </div>
                  )}
                </section>

                {/* Section D: Live Physiology Simulation Panel */}
                <section
                  className="rounded-xl border border-white/10 bg-white/[0.03]"
                  data-anatomy-physiology=""
                >
                  <button
                    type="button"
                    onClick={() => setPhysExpanded((v) => !v)}
                    className="flex w-full items-center justify-between px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 transition hover:text-white"
                  >
                    <span className="flex items-center gap-1.5">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-300" />
                      Live Physiology
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="rounded bg-white/8 px-1.5 py-0.5 text-[9.5px] font-medium tabular-nums text-rose-200">
                        {physiology.paused ? "Paused" : `${physiology.bpm} BPM`}
                      </span>
                      {physExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </span>
                  </button>

                  {physExpanded && (
                    <div className="space-y-2.5 border-t border-white/8 px-2.5 pb-2.5 pt-2 text-[11px]">
                      {/* Playback & Pulses Controls */}
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setPhysiology((p) => ({ ...p, paused: !p.paused }))
                          }
                          className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold transition ${
                            physiology.paused
                              ? "border-amber-400/45 bg-amber-500/20 text-amber-100"
                              : "border-emerald-400/40 bg-emerald-500/18 text-emerald-100"
                          }`}
                        >
                          {physiology.paused ? (
                            <>
                              <Play className="h-3 w-3" />
                              Play
                            </>
                          ) : (
                            <>
                              <Pause className="h-3 w-3" />
                              Pause
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setPhysiology((p) => ({
                              ...p,
                              showPulses: !p.showPulses,
                            }))
                          }
                          className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-[10px] font-medium transition ${
                            physiology.showPulses
                              ? "border-amber-400/40 bg-amber-500/20 text-amber-100"
                              : "border-white/10 bg-white/5 text-slate-400"
                          }`}
                        >
                          <Zap className="h-3 w-3" />
                          Pulses
                        </button>

                        <button
                          type="button"
                          onClick={() => setHighlightConnected((v) => !v)}
                          className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-[10px] font-medium transition ${
                            highlightConnected
                              ? "border-sky-400/40 bg-sky-500/20 text-sky-100"
                              : "border-white/10 bg-white/5 text-slate-400"
                          }`}
                        >
                          <Link2 className="h-3 w-3" />
                          Circuit
                        </button>
                      </div>

                      {/* Heart Rate BPM (40-180) */}
                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-slate-300">
                          <span className="flex items-center gap-1">
                            <HeartPulse className="h-3 w-3 text-rose-400" />
                            Heart Rate
                          </span>
                          <span className="tabular-nums text-rose-300">
                            {physiology.bpm} BPM
                          </span>
                        </div>
                        <input
                          type="range"
                          min={40}
                          max={180}
                          step={1}
                          value={physiology.bpm}
                          onChange={(e) =>
                            setPhysiology((p) => ({
                              ...p,
                              bpm: Number(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer accent-rose-400"
                        />
                      </label>

                      {/* Breathing Rate (8-30 /min) */}
                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-slate-300">
                          <span className="flex items-center gap-1">
                            <Wind className="h-3 w-3 text-sky-300" />
                            Breathing Rate
                          </span>
                          <span className="tabular-nums text-sky-300">
                            {physiology.breathsPerMin} /min
                          </span>
                        </div>
                        <input
                          type="range"
                          min={8}
                          max={30}
                          step={1}
                          value={physiology.breathsPerMin}
                          onChange={(e) =>
                            setPhysiology((p) => ({
                              ...p,
                              breathsPerMin: Number(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer accent-sky-400"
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
                            {physiology.flowSpeed.toFixed(1)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={2.5}
                          step={0.1}
                          value={physiology.flowSpeed}
                          onChange={(e) =>
                            setPhysiology((p) => ({
                              ...p,
                              flowSpeed: Number(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer accent-amber-400"
                        />
                      </label>

                      {/* Outer Body Shell Controls */}
                      <div className="space-y-1.5 border-t border-white/8 pt-2">
                        <div className="text-[10px] uppercase tracking-wide text-slate-400">
                          Outer Silhouette Shell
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
                            onChange={(e) =>
                              setShellOpacity(Number(e.target.value) / 100)
                            }
                            className="h-1.5 w-full cursor-pointer accent-sky-400"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </section>

                {/* Section E: Injury / System Impact Mode Banner */}
                <div
                  className={`rounded-xl border p-2.5 transition ${
                    injuryMode
                      ? "border-rose-400/45 bg-rose-500/14"
                      : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-100">
                        <AlertTriangle
                          className={`h-3.5 w-3.5 shrink-0 ${
                            injuryMode ? "text-rose-300" : "text-amber-300"
                          }`}
                        />
                        <span>Injury / System Impact</span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
                        {injuryMode
                          ? "Click a structure to trace its direct and indirect connections."
                          : "Enable to highlight connections around an injury."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleInjuryMode}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition ${
                        injuryMode
                          ? "bg-rose-500/35 text-rose-100 ring-1 ring-rose-300/50"
                          : "bg-white/8 text-slate-200 hover:bg-white/15"
                      }`}
                    >
                      {injuryMode ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>

                {/* Section F: Searchable Pathways & Structures List */}
                <section className="rounded-xl border border-white/10 bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={() => setListExpanded((v) => !v)}
                    className="flex w-full items-center justify-between px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 transition hover:text-white"
                  >
                    <span>Structures &amp; Pathways</span>
                    <span className="flex items-center gap-1.5">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9.5px] font-medium tabular-nums text-slate-300">
                        {filteredStructures.length}
                      </span>
                      {listExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </span>
                  </button>

                  {listExpanded && (
                    <div className="space-y-2 border-t border-white/8 p-2">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <select
                          value={regionFilter}
                          onChange={(e) =>
                            setRegionFilter(e.target.value as RegionFilter)
                          }
                          aria-label="Filter by body region"
                          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0d1526] px-2 py-1 text-[11px] text-slate-200 focus:border-sky-400/50 focus:outline-none"
                        >
                          <option value="all">All Regions</option>
                          {REGION_OPTIONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setFilterByVisibleSystems((v) => !v)}
                          className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-medium transition ${
                            filterByVisibleSystems
                              ? "border-sky-400/35 bg-sky-500/18 text-sky-200"
                              : "border-white/10 bg-white/5 text-slate-400"
                          }`}
                          title="Toggle between showing only active systems or all 330 structures"
                        >
                          {filterByVisibleSystems ? "Active" : "All"}
                        </button>
                      </div>

                      <div
                        className="max-h-[260px] space-y-1 overflow-y-auto pr-0.5"
                        onWheel={(e) => e.stopPropagation()}
                      >
                        {filteredStructures.length === 0 ? (
                          <div className="rounded-lg border border-white/8 bg-black/25 px-3 py-4 text-center text-[11px] text-slate-400">
                            No matching structures for current filters.
                          </div>
                        ) : (
                          <VirtualList
                            items={filteredStructures}
                            getKey={item => item.id}
                            estimateSize={48}
                            className="h-[260px]"
                            renderItem={(item) => {
                            const isSelected = selectedId === item.id;
                            const isInjured = effectiveInjuryId === item.id;
                            const color = getSystemColor(item.system);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleSelectStructure(item.id, true)}
                                className={`flex w-full items-start gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                                  isInjured
                                    ? "border-rose-400/55 bg-rose-500/20 text-white"
                                    : isSelected
                                    ? "border-sky-400/50 bg-sky-500/18 text-white shadow-[0_0_14px_rgba(56,189,248,0.16)]"
                                    : "border-transparent bg-white/[0.03] text-slate-200 hover:border-white/10 hover:bg-white/[0.08]"
                                }`}
                              >
                                <span
                                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[11.5px] font-medium">
                                    {item.name}
                                  </div>
                                  <div className="truncate text-[10px] italic text-slate-400">
                                    {item.latinName}
                                  </div>
                                </div>
                                <span className="mt-0.5 shrink-0 rounded bg-white/6 px-1 py-0.5 text-[9px] uppercase tracking-wide text-slate-400">
                                  L{getStructureLayerDepth(item)}
                                </span>
                              </button>
                            );
                          }}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </aside>
          )}

          {/* Center Viewport Area + Bottom Legend Pill */}
          <div className="relative flex min-w-0 flex-1 flex-col items-center justify-end pb-0.5">
            <div
              ref={stageContainerRef}
              className="pointer-events-auto min-h-0 w-full flex-1 cursor-grab active:cursor-grabbing"
              data-anatomy-canvas=""
            />
            <div
              data-anatomy-legend=""
              className="pointer-events-auto flex max-h-[28%] max-w-full shrink-0 flex-col items-center gap-1 overflow-auto rounded-2xl border border-white/10 bg-[#0a101d]/84 px-3 py-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
              onWheel={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10px] font-medium text-slate-200">
                {SYSTEM_ORDER.map((sys) => (
                  <button
                    key={sys}
                    type="button"
                    onClick={() => handleToggleSystem(sys)}
                    className={`inline-flex items-center gap-1 transition ${
                      visibleSystems[sys] ? "opacity-100" : "opacity-35 line-through"
                    }`}
                    title={`Toggle ${getSystemLabel(sys)}`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: getSystemColor(sys) }}
                    />
                    <span>{SYSTEM_META[sys]?.shortLabel ?? sys}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] text-slate-400">
                <span>
                  Click any bone, muscle, vessel, organ, or nerve · Drag to orbit · Scroll to zoom
                </span>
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
                    onClick={() => {
                      setSelectedId(null);
                      setInjuryTargetId(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-100 transition hover:bg-rose-500/25"
                  >
                    <X className="h-2.5 w-2.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 3. Right Collapsible Anatomy Explainer & Injury Impact Panel */}
          {rightOpen && (
            <aside
              className={`pointer-events-auto flex h-full shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0a101d]/88 shadow-[0_12px_40px_rgba(0,0,0,0.48)] backdrop-blur-md ${
                singleDrawer ? "absolute inset-y-0 right-0 z-10 w-[310px] max-w-full" : compactHost ? "w-[310px]" : "w-[366px]"
              }`}
              data-anatomy-explainer=""
              onWheel={(e) => e.stopPropagation()}
            >
              <div
                className="flex-1 space-y-3.5 overflow-y-auto p-3.5 pb-8"
                onWheel={(e) => e.stopPropagation()}
              >
                {selectedItem ? (
                  <>
                    {/* Header Badges + Title */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-950"
                            style={{
                              backgroundColor: getSystemColor(selectedItem.system),
                            }}
                          >
                            <SelectedIcon className="h-3 w-3" />
                            {getSystemDisplayLabel(selectedItem.system)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/6 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                            <MapPin className="h-2.5 w-2.5 text-slate-400" />
                            {formatRegionLabel(selectedItem.region)}
                          </span>
                          <span className="rounded-full border border-sky-400/25 bg-sky-500/12 px-2 py-0.5 text-[10px] font-medium text-sky-200">
                            Layer {getStructureLayerDepth(selectedItem)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(null);
                            setInjuryTargetId(null);
                          }}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                          title="Clear selection"
                          aria-label="Clear selection"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div>
                        <h2 className="text-base font-semibold leading-snug tracking-tight text-white">
                          {selectedItem.name}
                        </h2>
                        <p className="text-xs italic text-slate-400">
                          {selectedItem.latinName} ·{" "}
                          <span className="not-italic text-slate-500">
                            {selectedItem.subsystem}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            stageRef.current?.focusStructure(selectedItem.id)
                          }
                          className="flex items-center justify-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/18 px-2 py-1.5 text-[11px] font-medium text-sky-100 transition hover:bg-sky-500/30"
                        >
                          <Crosshair className="h-3.5 w-3.5" />
                          Focus
                        </button>

                        <button
                          type="button"
                          onClick={() => setHighlightConnected((v) => !v)}
                          className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-medium transition ${
                            highlightConnected
                              ? "border-emerald-400/35 bg-emerald-500/18 text-emerald-100"
                              : "border-white/12 bg-white/6 text-slate-300"
                          }`}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          Circuit
                        </button>

                        <button
                          type="button"
                          onClick={handleSimulateInjuryOnSelected}
                          className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                            injuryMode && injuryTargetId === selectedItem.id
                              ? "border-rose-400/55 bg-rose-500/30 text-rose-100"
                              : "border-amber-400/30 bg-amber-500/14 text-amber-100 hover:bg-amber-500/24"
                          }`}
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Injury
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
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-gradient-to-r from-rose-500/28 via-indigo-500/24 to-sky-500/24 px-3 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(56,189,248,0.18)] transition hover:from-rose-500/38 hover:via-indigo-500/34 hover:to-sky-500/34"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Open Floating Research Tab
                      </button>
                    </div>

                    {/* Active Injury / System Impact Cascade Card */}
                    {injuryCascade && (
                      <section
                        className="space-y-2.5 rounded-xl border border-rose-400/45 bg-gradient-to-b from-rose-950/65 to-amber-950/35 p-3 shadow-[0_0_24px_rgba(244,63,94,0.16)]"
                        data-anatomy-injury-card=""
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
                            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                          Injury connections
                          </h3>
                          <span className="rounded-full bg-rose-500/30 px-2 py-0.5 text-[9.5px] font-semibold tabular-nums text-rose-100">
                            {injuryCascade.impactedSystems.length} systems
                          </span>
                        </div>

                        <p className="text-[12px] leading-relaxed text-rose-50/95">
                          {injuryCascade.summary}
                        </p>

                        {/* Impacted Systems */}
                        <div className="space-y-1">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-300/80">
                            Affected Body Systems
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {injuryCascade.impactedSystems.map((sys) => (
                              <span
                                key={sys}
                                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-2 py-0.5 text-[10px] font-medium text-slate-100"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: getSystemColor(sys) }}
                                />
                                {SYSTEM_META[sys]?.shortLabel ?? sys}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Direct & Secondary Downstream Jump Links */}
                        {injuryCascade.directConnections.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/90">
                              Direct connections ({injuryCascade.directConnections.length})
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {injuryCascade.directConnections.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleSelectStructure(item.id, true)}
                                  className="inline-flex items-center gap-1 rounded-full border border-rose-300/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-100 transition hover:bg-rose-500/30"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{
                                      backgroundColor: getSystemColor(item.system),
                                    }}
                                  />
                                  {item.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {injuryCascade.secondaryConnections.length > 0 && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                              <span>
                                Two links away (
                                {injuryCascade.secondaryConnections.length})
                              </span>
                              {injuryCascade.secondaryConnections.length > 8 && (
                                <button
                                  type="button"
                                  onClick={() => setShowAllSecondary((v) => !v)}
                                  className="text-[10px] font-medium normal-case text-sky-300 hover:text-sky-200"
                                >
                                  {showAllSecondary ? "Show fewer" : "Show all"}
                                </button>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {secondaryList.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleSelectStructure(item.id, true)}
                                  className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-black/30 px-2 py-0.5 text-[10px] text-slate-200 transition hover:border-white/30 hover:bg-white/12"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{
                                      backgroundColor: getSystemColor(item.system),
                                    }}
                                  />
                                  {item.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </section>
                    )}

                    {/* Physiological Metrics Grid */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2">
                        <div className="text-[9.5px] uppercase tracking-wide text-slate-400">
                          Caliber
                        </div>
                        <div className="mt-0.5 text-xs font-semibold tabular-nums text-white">
                          {selectedItem.radiusMm.toFixed(1)} mm
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2">
                        <div className="text-[9.5px] uppercase tracking-wide text-slate-400">
                          Role
                        </div>
                        <div className="mt-0.5 text-[10.5px] font-semibold leading-tight text-slate-100">
                          {formatDirection(selectedItem)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2">
                        <div className="text-[9.5px] uppercase tracking-wide text-slate-400">
                          Speed / Layer
                        </div>
                        <div className="mt-0.5 text-[10.5px] font-semibold leading-tight text-amber-200">
                          {selectedItem.signalOrFlowSpeed ??
                            `Depth ${getStructureLayerDepth(selectedItem)}`}
                        </div>
                      </div>
                    </div>

                    {/* What It Does */}
                    <section className="rounded-xl border border-white/8 bg-white/[0.035] p-3">
                      <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                        <Activity className="h-3.5 w-3.5" />
                        What It Does
                      </h3>
                      <p className="text-[12px] leading-relaxed text-slate-200">
                        {selectedItem.whatItDoes}
                      </p>
                    </section>

                    {/* Anatomical Pathway */}
                    <section className="rounded-xl border border-white/8 bg-white/[0.035] p-3">
                      <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                        <Compass className="h-3.5 w-3.5" />
                        Pathway &amp; Attachments
                      </h3>
                      <p className="text-[12px] leading-relaxed text-slate-200">
                        {selectedItem.pathwaySummary}
                      </p>
                    </section>

                    {/* Clinical / Injury Impact */}
                    <section className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3">
                      <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                        <Zap className="h-3.5 w-3.5" />
                        Clinical / Injury Impact
                      </h3>
                      <p className="text-[12px] leading-relaxed text-amber-50/90">
                        {selectedItem.clinicalImpact ?? selectedItem.clinicalRelevance}
                      </p>
                      {selectedItem.clinicalImpact &&
                        selectedItem.clinicalImpact !==
                          selectedItem.clinicalRelevance && (
                          <p className="mt-1.5 border-t border-amber-300/15 pt-1.5 text-[11.5px] leading-relaxed text-amber-100/80">
                            {selectedItem.clinicalRelevance}
                          </p>
                        )}
                    </section>

                    {/* Connected Structures (clickable jump links) */}
                    {connectedItems.length > 0 && (
                      <section className="space-y-1.5">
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
                                onClick={() =>
                                  handleSelectStructure(partner.id, true)
                                }
                                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10.5px] font-medium text-slate-100 transition hover:border-sky-400/40 hover:bg-white/[0.12]"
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

                    {/* Fun Fact */}
                    {selectedItem.funFact && (
                      <section className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-3">
                        <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          Fun Fact
                        </h3>
                        <p className="text-[11.5px] leading-relaxed text-sky-50/90">
                          {selectedItem.funFact}
                        </p>
                      </section>
                    )}

                    {/* Verified Sources & Citations */}
                    <section className="space-y-2 border-t border-white/8 pt-3">
                      <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                        <BookOpen className="h-3.5 w-3.5 text-rose-300" />
                        Verified References ({selectedItem.sources.length})
                      </h3>

                      <div className="space-y-1.5">
                        {selectedItem.sources.map((src, idx) => (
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
                            {src.note && (
                              <p className="mt-1 text-[11px] leading-snug text-slate-400">
                                {src.note}
                              </p>
                            )}
                          </a>
                        ))}
                      </div>
                    </section>
                  </>
                ) : (
                  /* Overview Card when nothing is selected */
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                        <Sparkles className="h-3 w-3" />
                        Multi-Layer Diagnostic Atlas
                      </div>
                      <h2 className="text-base font-semibold text-white">
                        Explore All 11 Human Body Systems
                      </h2>
                      <p className="text-xs leading-relaxed text-slate-300">
                        Use the View Modes above for X-Ray, CT cross-section slicing, or
                        layer-by-layer peeling from skin down to deep nerves. Click any
                        structure in 3D to inspect its pathway, clinical impact, and
                        connected circuit.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                        Featured Structures Across Systems
                      </div>
                      <div className="space-y-1.5">
                        {featuredItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectStructure(item.id, true)}
                            className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-left transition hover:border-sky-400/40 hover:bg-white/[0.08]"
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor: getSystemColor(item.system),
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-slate-100">
                                {item.name}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {getSystemDisplayLabel(item.system)} ·{" "}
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
                      Open Anatomy Research Paper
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
        </div>
      </div>
    </div>
  );
}
