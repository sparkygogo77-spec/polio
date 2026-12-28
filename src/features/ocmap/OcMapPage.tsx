"use client";

import * as React from "react";
import {
  Activity,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudFog,
  CloudRain,
  Compass,
  Droplets,
  ExternalLink,
  Eye,
  Flame,
  Gauge,
  GraduationCap,
  Hash,
  Layers,
  MapPin,
  Mountain,
  Navigation,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Thermometer,
  Users,
  Wind,
  X,
} from "lucide-react";
import type { RouteProps } from "@/core/types";
import { openPage } from "@/core/shell/workspacePages";
import * as ResearchFloat from "@/features/research/float";
import {
  OC_CITIES,
  OC_COUNTY_TOTAL_POPULATION,
  OC_INCORPORATED_CITIES,
  findNearestCity,
  getCityById,
  getCityPopulationRank,
} from "./data/cities";
import {
  OC_LANDMARKS,
  OC_TERRAIN_NOTE,
  OC_TERRAIN_SOURCES,
  classifyMicroclimate,
  sampleElevationFt,
} from "./data/terrain";
import {
  cloudDeckAt,
  cloudDeckText,
  getRainingStations,
  getScenarioWeatherSnapshot,
  interpolateWeatherAt,
} from "./data/weather";
import {
  OC_ZIPS,
  OC_ZIP_SOURCES,
  nearPlaceText,
  getZipByCode,
  getZipPopulationRank,
  getZipsForCity,
} from "./data/zips";
import { legendFor } from "./palette";
import { usePageDrawers } from "./pageDrawers";
import { createLatestRequest } from "./stageKit";
import { placeById } from "./harbors";
import { OcMapStage } from "./scene";
import type {
  CameraPresetId,
  LocalWeatherSample,
  MapShadingMode,
  MicroclimateZone,
  OcCity,
  OcLandmark,
  OcMapLayerState,
  OcZipCode,
  PopulationMetric,
  PopulationMode,
  SelectedMapEntity,
  SourceRef,
  TerrainProbeResult,
  WeatherScenarioId,
  WeatherSnapshot,
  WeatherStationReading,
} from "./types";

function openResearchTab(
  reportId: string,
  opts?: { section?: string; term?: string; dock?: ResearchFloat.Dock },
): void {
  const path = `/research/${reportId}`;
  ResearchFloat.openFloatPaper(path, {
    dock: opts?.dock ?? "right",
    section: opts?.section,
    term: opts?.term,
  });
}

const DEFAULT_LAYERS: OcMapLayerState = {
  shadingMode: "dark_map",
  populationMode: "off",
  populationMetric: "population",
  verticalExaggeration: 1.0,
  showContours: false,
  showRainAndClouds: false,
  showWeatherBeacons: false,
  showFreeways: true,
  showStreets: true,
  showCityBoundaries: true,
  showRivers: true,
  showPeaks: false,
};

const MICROCLIMATE_META: Record<
  MicroclimateZone,
  { label: string; colorClass: string; badgeClass: string }
> = {
  coast: {
    label: "Coastal Marine",
    colorClass: "text-cyan-300",
    badgeClass: "bg-cyan-500/15 text-cyan-200 border-cyan-500/35",
  },
  inland_basin: {
    label: "Inland Basin",
    colorClass: "text-emerald-300",
    badgeClass: "bg-emerald-500/15 text-emerald-200 border-emerald-500/35",
  },
  north_hills: {
    label: "North Hills",
    colorClass: "text-amber-300",
    badgeClass: "bg-amber-500/15 text-amber-200 border-amber-500/35",
  },
  south_foothills: {
    label: "South Foothills",
    colorClass: "text-orange-300",
    badgeClass: "bg-orange-500/15 text-orange-200 border-orange-500/35",
  },
  santa_ana_mountains: {
    label: "Santa Ana Mountains",
    colorClass: "text-violet-300",
    badgeClass: "bg-violet-500/15 text-violet-200 border-violet-500/35",
  },
};

const SCENARIO_BUTTONS: {
  id: WeatherScenarioId;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}[] = [
  {
    id: "live",
    label: "Live Now",
    sub: "Open-Meteo",
    icon: Activity,
    accent: "border-emerald-500/50 bg-emerald-500/15 text-emerald-200",
  },
  {
    id: "pacific_rainstorm",
    label: "Rainstorm",
    sub: "Orographic",
    icon: CloudRain,
    accent: "border-sky-500/50 bg-sky-500/15 text-sky-200",
  },
  {
    id: "marine_layer",
    label: "Marine Layer",
    sub: "Coastal Fog",
    icon: CloudFog,
    accent: "border-cyan-500/50 bg-cyan-500/15 text-cyan-200",
  },
  {
    id: "santa_ana_winds",
    label: "Santa Ana",
    sub: "Offshore Gusts",
    icon: Flame,
    accent: "border-amber-500/50 bg-amber-500/15 text-amber-200",
  },
];

const SHADING_MODES: { id: MapShadingMode; label: string }[] = [
  { id: "dark_map", label: "Dark Map" },
  { id: "elevation", label: "Elevation Relief" },
  { id: "weather_radar", label: "Rain Radar" },
  { id: "population_density", label: "Pop Density" },
  { id: "topo_satellite", label: "Topo Satellite" },
];

const CAMERA_PRESETS: { id: CameraPresetId; label: string }[] = [
  { id: "top_down", label: "North-Up Map" },
  { id: "full_county", label: "Full County 3D" },
  { id: "saddleback", label: "Saddleback Peaks" },
  { id: "coastal_bluffs", label: "Coastal Bluffs" },
  { id: "central_basin", label: "Central Basin" },
  { id: "south_foothills", label: "South Foothills" },
];

type SearchResult =
  | {
      key: string;
      entity: Exclude<SelectedMapEntity, null>;
      title: string;
      subtitle: string;
      badge: string;
      lat: number;
      lng: number;
      elevFt: number;
    };

/** Under this the weather cards would cover the map, so they fold into one line. */
const TIGHT_VIEW_PX = 520;

type DirectoryTab = "cities" | "zips" | "peaks";

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function fmtFtM(ft: number): string {
  const m = Math.round(ft * 0.3048);
  return `${fmtInt(ft)} ft · ${fmtInt(m)} m`;
}

function fmtTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatSourceLabel(source: WeatherSnapshot["source"]): {
  text: string;
  className: string;
} {
  if (source === "live-open-meteo") {
    return {
      text: "Live Open-Meteo",
      className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
    };
  }
  if (source === "scenario") {
    return {
      text: "Scenario Sim",
      className: "bg-sky-500/15 text-sky-300 border-sky-500/35",
    };
  }
  return {
    text: "Climatology Fallback",
    className: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  };
}

function isValidWeatherSnapshot(data: unknown): data is WeatherSnapshot {
  if (!data || typeof data !== "object") return false;
  const snap = data as Partial<WeatherSnapshot>;
  return (
    typeof snap.scenarioId === "string" &&
    typeof snap.source === "string" &&
    Array.isArray(snap.stations) &&
    snap.stations.length > 0
  );
}

export function OcMapPage(_props: RouteProps) {
  const pageRef = React.useRef<HTMLDivElement | null>(null);
  const stageContainerRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<OcMapStage | null>(null);
  const weatherCardsRef = React.useRef<HTMLDivElement | null>(null);
  const weatherLineRef = React.useRef<HTMLButtonElement | null>(null);
  const bottomStripRef = React.useRef<HTMLDivElement | null>(null);

  const [layers, setLayers] = React.useState<OcMapLayerState>(DEFAULT_LAYERS);
  const [scenarioId, setScenarioId] = React.useState<WeatherScenarioId>("live");
  const [weatherRequest] = React.useState(createLatestRequest);
  const [weather, setWeather] = React.useState<WeatherSnapshot>(() =>
    getScenarioWeatherSnapshot("live"),
  );
  const [weatherLoading, setWeatherLoading] = React.useState<boolean>(false);
  const [weatherError, setWeatherError] = React.useState<string | null>(null);

  const [selected, setSelected] = React.useState<SelectedMapEntity>(null);
  const [hoveredEntity, setHoveredEntity] = React.useState<SelectedMapEntity>(null);
  const [probe, setProbe] = React.useState<TerrainProbeResult | null>(null);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [dirTab, setDirTab] = React.useState<DirectoryTab>("cities");
  const { leftOpen, rightOpen, narrow, setLeftOpen, setRightOpen } = usePageDrawers(pageRef, {
    left: true,
    right: true,
  });
  const [tightView, setTightView] = React.useState(false);
  const [weatherOpen, setWeatherOpen] = React.useState(false);
  const weatherFolds = narrow || tightView;
  const [activePreset, setActivePreset] = React.useState<CameraPresetId>("top_down");
  const [stageError, setStageError] = React.useState<string | null>(null);
  const [contextLost, setContextLost] = React.useState(false);
  const [stageEpoch, setStageEpoch] = React.useState(0);

  // Refs holding latest state for initial OcMapStage mount without recreating WebGL context
  const initialLayersRef = React.useRef(layers);
  const initialWeatherRef = React.useRef(weather);
  const initialSelectedRef = React.useRef(selected);

  // Mount Three.js stage cleanly; a new stageEpoch rebuilds only this (OcMapStage owns its own ResizeObserver & synchronous resize render)
  React.useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    let stage: OcMapStage | null = null;
    try {
      stage = new OcMapStage({
        container,
        layers: initialLayersRef.current,
        weather: initialWeatherRef.current,
        selected: initialSelectedRef.current,
        callbacks: {
          onSelect: (entity) => {
            if (entity) {
              setSelected(entity);
              setRightOpen(true);
            }
          },
          onProbe: (nextProbe) => {
            setProbe(nextProbe);
          },
          onHoverEntity: (entity) => {
            setHoveredEntity(entity);
          },
          onContextLost: (lost) => {
            setContextLost(lost);
          },
          onViewWidth: (width) => setTightView(width < TIGHT_VIEW_PX),
          // Folded weather counts as its one line, also while the user has it open over the map.
          freeRect: () => {
            const view = container.getBoundingClientRect();
            const above = (weatherLineRef.current ?? weatherCardsRef.current)?.getBoundingClientRect().bottom ?? view.top;
            const below = bottomStripRef.current?.getBoundingClientRect().top ?? view.bottom;
            return { x: 0, y: above - view.top, w: view.width, h: below - above };
          },
        },
      });
      stageRef.current = stage;
      setStageError(null);
      setContextLost(false);
    } catch (err) {
      setStageError(
        err instanceof Error
          ? err.message
          : "WebGL 3D terrain stage could not initialize.",
      );
      return;
    }

    return () => {
      stage?.dispose();
      stageRef.current = null;
    };
  }, [stageEpoch, setRightOpen]);

  const restartStage = () => {
    initialLayersRef.current = layers;
    initialWeatherRef.current = weather;
    initialSelectedRef.current = selected;
    setHoveredEntity(null);
    setProbe(null);
    setStageEpoch((n) => n + 1);
  };

  // Push state updates cleanly into the Three.js stage
  React.useEffect(() => {
    stageRef.current?.setLayers(layers);
  }, [layers]);

  React.useEffect(() => {
    stageRef.current?.setWeather(weather);
  }, [weather]);

  // The weather cards changed height: frame the map for the space that is left now
  React.useEffect(() => {
    stageRef.current?.refit();
  }, [weather, weatherFolds]);

  // Place names keep clear of the cards; the stage measures them, and again whenever one changes size
  React.useEffect(() => {
    const over = stageContainerRef.current?.parentElement?.querySelectorAll<HTMLElement>("[data-oc-over-map]");
    stageRef.current?.setCards(over ? [...over] : []);
  }, [stageEpoch, leftOpen, rightOpen, narrow]);

  React.useEffect(() => {
    stageRef.current?.setSelected(selected);
  }, [selected]);

  // Fetch live Open-Meteo weather snapshot from API route
  const fetchLiveWeather = React.useCallback(async (forceRefresh = false) => {
    const { signal, isCurrent } = weatherRequest.start();
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const url = forceRefresh
        ? "/api/ocmap/weather?refresh=1"
        : "/api/ocmap/weather";
      const res = await fetch(url, { cache: "no-store", signal });
      if (!res.ok) {
        throw new Error(`Weather API returned HTTP ${res.status}`);
      }
      const payload: unknown = await res.json();
      if (!isValidWeatherSnapshot(payload)) {
        throw new Error("Invalid weather payload received");
      }
      if (isCurrent()) setWeather(payload);
    } catch (err) {
      if (!isCurrent()) return;
      setWeather(getScenarioWeatherSnapshot("live"));
      setWeatherError(
        err instanceof Error
          ? `Using climatology fallback (${err.message})`
          : "Using climatology fallback",
      );
    } finally {
      if (isCurrent()) setWeatherLoading(false);
    }
  }, [weatherRequest]);

  // Load live weather once on mount; leaving the page drops whatever is still on its way
  React.useEffect(() => {
    void fetchLiveWeather(false);
    return () => weatherRequest.cancel();
  }, [fetchLiveWeather, weatherRequest]);

  const handleSelectScenario = React.useCallback(
    (nextId: WeatherScenarioId) => {
      setScenarioId(nextId);
      if (nextId === "live") {
        void fetchLiveWeather(false);
      } else {
        weatherRequest.cancel();
        setWeatherLoading(false);
        setWeatherError(null);
        setWeather(getScenarioWeatherSnapshot(nextId));
      }
    },
    [fetchLiveWeather, weatherRequest],
  );

  const handleSelectEntity = React.useCallback(
    (entity: Exclude<SelectedMapEntity, null>, fly = true) => {
      setSelected(entity);
      setRightOpen(true);
      if (!fly) return;
      if (entity.kind === "city") {
        const city = getCityById(entity.id);
        if (city) stageRef.current?.flyToLatLng(city.lat, city.lng, city.elevationFt);
      } else if (entity.kind === "zip") {
        const z = getZipByCode(entity.zip);
        if (z) stageRef.current?.flyToLatLng(z.lat, z.lng, z.elevationFt);
      } else if (entity.kind === "landmark") {
        const lm = placeById(entity.id);
        if (lm) stageRef.current?.flyToLatLng(lm.lat, lm.lng, lm.elevationFt);
      }
    },
    [setRightOpen],
  );

  const handleCameraPreset = React.useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    stageRef.current?.focusCamera(preset);
  }, []);

  // Pre-sorted directories
  const rankedCities = React.useMemo(
    () => [...OC_CITIES].sort((a, b) => b.population - a.population),
    [],
  );
  const maxCityPop = rankedCities[0]?.population ?? 1;

  const rankedZips = React.useMemo(
    () =>
      [...OC_ZIPS].sort((a, b) =>
        layers.populationMetric === "density"
          ? b.densityPerSqMi - a.densityPerSqMi
          : b.population - a.population,
      ),
    [layers.populationMetric],
  );
  const maxZipMetric =
    layers.populationMetric === "density"
      ? (rankedZips[0]?.densityPerSqMi ?? 1)
      : (rankedZips[0]?.population ?? 1);

  const rankedPeaks = React.useMemo(
    () => [...OC_LANDMARKS].sort((a, b) => b.elevationFt - a.elevationFt),
    [],
  );
  const maxPeakElev = rankedPeaks[0]?.elevationFt ?? 5689;

  // Search index across all cities, ZIPs, and peaks/landmarks
  const searchResults = React.useMemo<SearchResult[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchResult[] = [];

    for (const city of OC_CITIES) {
      if (
        city.name.toLowerCase().includes(q) ||
        city.summary.toLowerCase().includes(q) ||
        city.zipCodes.some((z) => z.includes(q))
      ) {
        hits.push({
          key: `city:${city.id}`,
          entity: { kind: "city", id: city.id },
          title: city.name,
          subtitle: `${fmtInt(city.population)} pop · ${fmtInt(city.elevationFt)} ft`,
          badge: city.kind === "city" ? "City" : "Community",
          lat: city.lat,
          lng: city.lng,
          elevFt: city.elevationFt,
        });
      }
    }

    for (const z of OC_ZIPS) {
      if (
        z.zip.includes(q) ||
        z.city.toLowerCase().includes(q) ||
        z.neighborhood.toLowerCase().includes(q)
      ) {
        hits.push({
          key: `zip:${z.zip}`,
          entity: { kind: "zip", zip: z.zip },
          title: `ZIP ${z.zip} · ${z.city}`,
          subtitle: `${z.neighborhood} · ${fmtInt(z.population)} pop`,
          badge: "ZIP",
          lat: z.lat,
          lng: z.lng,
          elevFt: z.elevationFt,
        });
      }
    }

    for (const lm of OC_LANDMARKS) {
      if (
        lm.name.toLowerCase().includes(q) ||
        lm.kind.toLowerCase().includes(q) ||
        lm.description.toLowerCase().includes(q)
      ) {
        hits.push({
          key: `landmark:${lm.id}`,
          entity: { kind: "landmark", id: lm.id },
          title: lm.name,
          subtitle: `${fmtInt(lm.elevationFt)} ft · ${MICROCLIMATE_META[lm.microclimateZone].label}`,
          badge: lm.kind === "peak" ? "Peak" : "Landmark",
          lat: lm.lat,
          lng: lm.lng,
          elevFt: lm.elevationFt,
        });
      }
    }

    return hits.slice(0, 14);
  }, [searchQuery]);

  // Derived active rain & peak vs coast overlays
  const rainingStations = React.useMemo(
    () =>
      [...getRainingStations(weather)].sort(
        (a, b) => b.rainInPerHr - a.rainInPerHr,
      ),
    [weather],
  );

  const santiagoReading = React.useMemo<WeatherStationReading | null>(() => {
    const found = weather.stations.find(
      (s) =>
        s.id.toLowerCase().includes("santiago") ||
        s.name.toLowerCase().includes("santiago"),
    );
    if (found) return found;
    return (
      [...weather.stations].sort((a, b) => b.elevationFt - a.elevationFt)[0] ??
      null
    );
  }, [weather]);

  const coastReading = React.useMemo<WeatherStationReading | null>(() => {
    const found = weather.stations.find(
      (s) =>
        s.id.toLowerCase().includes("laguna") ||
        s.id.toLowerCase().includes("huntington"),
    );
    if (found) return found;
    return weather.stations.find((s) => s.microclimateZone === "coast") ?? null;
  }, [weather]);

  // Selected entity details
  const selectedCity = React.useMemo<OcCity | null>(() => {
    if (!selected || selected.kind !== "city") return null;
    return getCityById(selected.id) ?? null;
  }, [selected]);

  const selectedZip = React.useMemo<OcZipCode | null>(() => {
    if (!selected || selected.kind !== "zip") return null;
    return getZipByCode(selected.zip) ?? null;
  }, [selected]);

  const selectedLandmark = React.useMemo<OcLandmark | null>(() => {
    if (!selected || selected.kind !== "landmark") return null;
    return placeById(selected.id) ?? null;
  }, [selected]);

  const selectedWeather = React.useMemo<LocalWeatherSample | null>(() => {
    if (selectedCity) {
      return interpolateWeatherAt(
        selectedCity.lat,
        selectedCity.lng,
        selectedCity.elevationFt,
        weather,
      );
    }
    if (selectedZip) {
      return interpolateWeatherAt(
        selectedZip.lat,
        selectedZip.lng,
        selectedZip.elevationFt,
        weather,
      );
    }
    if (selectedLandmark) {
      return interpolateWeatherAt(
        selectedLandmark.lat,
        selectedLandmark.lng,
        selectedLandmark.elevationFt,
        weather,
      );
    }
    return null;
  }, [selectedCity, selectedZip, selectedLandmark, weather]);

  const selectedCityZips = React.useMemo<OcZipCode[]>(() => {
    if (!selectedCity) return [];
    const matched = getZipsForCity(selectedCity.name);
    if (matched.length > 0) return matched;
    return selectedCity.zipCodes
      .map((code) => getZipByCode(code))
      .filter((item): item is OcZipCode => item !== undefined);
  }, [selectedCity]);

  const parentCityForZip = React.useMemo<OcCity | null>(() => {
    if (!selectedZip) return null;
    const exact = OC_CITIES.find(
      (c) => c.name.toLowerCase() === selectedZip.city.toLowerCase(),
    );
    if (exact) return exact;
    const partial = OC_CITIES.find((c) =>
      selectedZip.city.toLowerCase().includes(c.name.toLowerCase()),
    );
    return partial ?? findNearestCity(selectedZip.lat, selectedZip.lng);
  }, [selectedZip]);

  const hoverLabel = React.useMemo<string | null>(() => {
    if (!hoveredEntity) return null;
    if (hoveredEntity.kind === "city") {
      const c = getCityById(hoveredEntity.id);
      return c ? `${c.name} · ${fmtInt(c.population)} pop` : null;
    }
    if (hoveredEntity.kind === "zip") {
      const z = getZipByCode(hoveredEntity.zip);
      return z ? `ZIP ${z.zip} · ${z.city}` : null;
    }
    const lm = placeById(hoveredEntity.id);
    return lm ? `${lm.name} · ${fmtInt(lm.elevationFt)} ft` : null;
  }, [hoveredEntity]);

  const sourceBadge = formatSourceLabel(weather.source);

  const updateLayer = <K extends keyof OcMapLayerState>(
    key: K,
    value: OcMapLayerState[K],
  ) => {
    setLayers((prev) => ({ ...prev, [key]: value }));
  };

  const flyToSelected = () => {
    if (selectedCity) {
      stageRef.current?.flyToLatLng(
        selectedCity.lat,
        selectedCity.lng,
        selectedCity.elevationFt,
      );
    } else if (selectedZip) {
      stageRef.current?.flyToLatLng(
        selectedZip.lat,
        selectedZip.lng,
        selectedZip.elevationFt,
      );
    } else if (selectedLandmark) {
      stageRef.current?.flyToLatLng(
        selectedLandmark.lat,
        selectedLandmark.lng,
        selectedLandmark.elevationFt,
      );
    }
  };

  return (
    <div
      ref={pageRef}
      className="bg-[#070b14] text-slate-100 h-full w-full flex overflow-hidden relative select-none"
    >
      {/* LEFT CONTROL DRAWER */}
      <aside
        className={`${
          leftOpen ? "w-[268px] max-w-[50%] translate-x-0" : "w-0 -translate-x-full border-r-0"
        } shrink-0 z-20 transition-all duration-200 bg-slate-950/88 backdrop-blur-md border-r border-slate-800/80 flex flex-col overflow-hidden relative`}
      >
        <div className="px-3 py-3 border-b border-slate-800/80 shrink-0">
          <div className="flex items-start justify-between gap-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-md bg-gradient-to-br from-cyan-500/30 to-violet-500/30 border border-cyan-400/30 flex items-center justify-center shrink-0">
                <Mountain className="w-4 h-4 text-cyan-300" />
              </div>
              <div className="min-w-0">
                <div
                  data-oc-drawer-title=""
                  title="Orange County, CA · 3D GIS Studio"
                  className="text-[10px] font-semibold tracking-[0.06em] text-cyan-300/95 uppercase leading-snug"
                >
                  Orange County, CA · 3D GIS
                </div>
                <div className="text-[10.5px] text-slate-400 leading-snug">
                  {OC_INCORPORATED_CITIES.length} Cities · {OC_ZIPS.length} ZIPs · 5,689 ft Peak
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLeftOpen(false)}
              title="Collapse controls"
              className="p-1 shrink-0 rounded hover:bg-slate-800/80 text-slate-400 hover:text-slate-100 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400 bg-slate-900/70 border border-slate-800/70 rounded px-2.5 py-1.5">
            <span>County Population</span>
            <span className="font-mono font-semibold text-slate-100">
              {fmtInt(OC_COUNTY_TOTAL_POPULATION)}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => openPage("/faults", "SoCal Faults 3D")}
              className="flex items-center justify-center gap-1.5 rounded border border-slate-800 bg-slate-900/70 hover:bg-slate-800 px-2 py-1 text-[11px] text-rose-300 transition-colors"
            >
              <Activity className="w-3.5 h-3.5" />
              Faults 3D
            </button>
            <button
              type="button"
              onClick={() => openPage("/learn", "Learning Hub")}
              className="flex items-center justify-center gap-1.5 rounded border border-slate-800 bg-slate-900/70 hover:bg-slate-800 px-2 py-1 text-[11px] text-emerald-300 transition-colors"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Learn Hub
            </button>
          </div>

          {/* INSTANT SEARCH */}
          <div className="mt-2.5 relative">
            <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-700/70 focus-within:border-cyan-400/60 rounded-md px-2.5 py-1.5 transition-colors">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setSearchFocused(false), 160);
                }}
                placeholder="Search city, ZIP, or peak..."
                className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 outline-none select-text"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-slate-400 hover:text-slate-100"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div
                onWheel={(e) => e.stopPropagation()}
                className="absolute left-0 right-0 top-full mt-1 max-h-64 overflow-y-auto rounded-md bg-slate-950/98 border border-slate-700/80 shadow-2xl z-40 divide-y divide-slate-800/70"
              >
                {searchResults.length === 0 ? (
                  <div className="px-3 py-2.5 text-[11px] text-slate-400">
                    No matching city, ZIP, or landmark.
                  </div>
                ) : (
                  searchResults.map((hit) => (
                    <button
                      key={hit.key}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectEntity(hit.entity, true);
                        setSearchQuery("");
                        setSearchFocused(false);
                      }}
                      className="w-full text-left px-2.5 py-2 hover:bg-slate-800/80 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100 truncate">
                          {hit.title}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {hit.subtitle}
                        </div>
                      </div>
                      <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700 shrink-0">
                        {hit.badge}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Left Controls Body */}
        <div
          onWheel={(e) => e.stopPropagation()}
          className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4"
        >
          {/* POPULATION LAYER SWITCHER */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Population Layer</span>
            </div>
            <div className="grid grid-cols-3 gap-1 bg-slate-900/80 p-1 rounded-md border border-slate-800/80">
              {(
                [
                  { id: "city", label: "By City" },
                  { id: "zip", label: "By ZIP" },
                  { id: "off", label: "Off" },
                ] as { id: PopulationMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateLayer("populationMode", opt.id)}
                  className={`py-1.5 px-1 text-[11px] font-medium rounded transition-all ${
                    layers.populationMode === opt.id
                      ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 shadow-sm"
                      : "text-slate-400 hover:text-slate-200 border border-transparent"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: "population", label: "Total Population" },
                  { id: "density", label: "Density (/mi²)" },
                ] as { id: PopulationMetric; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateLayer("populationMetric", m.id)}
                  className={`py-1 px-2 text-[10px] font-medium rounded border transition-colors ${
                    layers.populationMetric === m.id
                      ? "bg-slate-800 text-slate-100 border-emerald-400/40"
                      : "bg-slate-900/50 text-slate-400 border-slate-800/80 hover:text-slate-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </section>

          {/* AREA WEATHER & RAIN SWITCHER ("ON HIGH") */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                <span>Area Weather &amp; Rain</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScenarioId("live");
                  void fetchLiveWeather(true);
                }}
                disabled={weatherLoading}
                className="flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200 disabled:opacity-50"
                title="Refresh live Open-Meteo data"
              >
                <RefreshCw
                  className={`w-3 h-3 ${weatherLoading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {SCENARIO_BUTTONS.map((sc) => {
                const Icon = sc.icon;
                const active = scenarioId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScenario(sc.id)}
                    className={`flex items-start gap-1.5 p-2 rounded-md border text-left transition-all ${
                      active
                        ? sc.accent
                        : "bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700 hover:bg-slate-800/60"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold leading-tight truncate">
                        {sc.label}
                      </div>
                      <div className="text-[9px] opacity-75 truncate">{sc.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px] bg-slate-900/60 border border-slate-800/70 rounded px-2 py-1.5">
              <span
                className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${sourceBadge.className}`}
              >
                {sourceBadge.text}
              </span>
              <span className="text-slate-400 font-mono truncate">
                {weatherLoading ? "Updating..." : fmtTimeShort(weather.updatedAt)}
              </span>
            </div>
            {weatherError && (
              <div className="text-[10px] text-amber-300/90 leading-snug">
                {weatherError}
              </div>
            )}
          </section>

          {/* TERRAIN SHADING MODE */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>Terrain Shading</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SHADING_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => updateLayer("shadingMode", mode.id)}
                  className={`py-1.5 px-2 text-[11px] font-medium rounded border text-left transition-all ${
                    layers.shadingMode === mode.id
                      ? "bg-amber-500/15 border-amber-400/50 text-amber-200"
                      : "bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </section>

          {/* VERTICAL EXAGGERATION */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold uppercase tracking-[0.12em] text-slate-400">
                Vertical Exaggeration
              </span>
              <span className="font-mono font-semibold text-cyan-300">
                {layers.verticalExaggeration.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              step={0.1}
              value={layers.verticalExaggeration}
              onChange={(e) =>
                updateLayer("verticalExaggeration", Number(e.target.value))
              }
              className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
            />
            <div className="flex justify-between text-[9px] text-slate-500 font-mono">
              <span>1.0× Flattest</span>
              <span>2.8×</span>
              <span>6.0× Dramatic</span>
            </div>
          </section>

          {/* 3D LAYER TOGGLES */}
          <section className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Eye className="w-3.5 h-3.5 text-violet-400" />
              <span>3D Layers</span>
            </div>
            <div className="space-y-1">
              {(
                [
                  { key: "showContours", label: "Elevation Contours" },
                  {
                    key: "showRainAndClouds",
                    label: "3D Clouds & Falling Rain",
                  },
                  {
                    key: "showWeatherBeacons",
                    label: "High-Altitude Weather Badges",
                  },
                  {
                    key: "showFreeways",
                    label: "Major Freeways (I-5, 405, 605, 55, 91, 73, 241, 74, PCH)",
                  },
                  {
                    key: "showStreets",
                    label: "Streets & Names (small streets as you zoom in)",
                  },
                  {
                    key: "showCityBoundaries",
                    label: "City Boundaries",
                  },
                  {
                    key: "showRivers",
                    label: "Rivers & Creeks (Santa Ana River)",
                  },
                  {
                    key: "showPeaks",
                    label: "Mountain Peaks & Landmarks",
                  },
                ] as {
                  key:
                    | "showContours"
                    | "showRainAndClouds"
                    | "showWeatherBeacons"
                    | "showFreeways"
                    | "showStreets"
                    | "showCityBoundaries"
                    | "showRivers"
                    | "showPeaks";
                  label: string;
                }[]
              ).map((item) => {
                const checked = layers[item.key];
                return (
                  <label
                    key={item.key}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded border cursor-pointer transition-colors ${
                      checked
                        ? "bg-slate-800/70 border-slate-700/80 text-slate-100"
                        : "bg-slate-900/40 border-slate-800/60 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => updateLayer(item.key, e.target.checked)}
                      className="accent-cyan-400 w-3.5 h-3.5 shrink-0"
                    />
                    <span className="text-[11px] leading-tight">{item.label}</span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* CAMERA PRESETS */}
          <section className="space-y-2 pb-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Compass className="w-3.5 h-3.5 text-cyan-400" />
              <span>Camera Presets</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleCameraPreset(preset.id)}
                  className={`py-1.5 px-2 text-[10.5px] font-medium rounded border transition-colors ${
                    activePreset === preset.id
                      ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-100"
                      : "bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700 hover:text-white"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </aside>

      {/* CENTER FULL-BLEED 3D CANVAS */}
      <main className="flex-1 relative min-w-0 h-full overflow-hidden">
        <div ref={stageContainerRef} className="w-full h-full" />

        {stageError && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 z-30 p-6">
            <div className="max-w-md rounded-lg border border-red-500/40 bg-slate-900/95 p-5 text-center space-y-2">
              <div className="text-sm font-semibold text-red-300">
                3D Terrain Stage Unavailable
              </div>
              <p className="text-xs text-slate-300">{stageError}</p>
            </div>
          </div>
        )}

        {/* Collapse / Reopen Floating Rail Buttons */}
        {!leftOpen && (
          <button
            type="button"
            data-oc-over-map=""
            onClick={() => setLeftOpen(true)}
            className="absolute left-3 top-3 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-950/88 backdrop-blur-md border border-slate-700/80 text-xs text-slate-100 hover:border-cyan-400/60 shadow-lg"
          >
            <ChevronRight className="w-3.5 h-3.5 text-cyan-300" />
            <span>Controls</span>
          </button>
        )}

        {!rightOpen && (
          <button
            type="button"
            data-oc-over-map=""
            onClick={() => setRightOpen(true)}
            className="absolute right-3 top-3 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-950/88 backdrop-blur-md border border-slate-700/80 text-xs text-slate-100 hover:border-cyan-400/60 shadow-lg"
          >
            <span>Inspector</span>
            <ChevronLeft className="w-3.5 h-3.5 text-cyan-300" />
          </button>
        )}

        {/* TOP-RIGHT FLOATING "ACTIVE RAIN & HIGH-ELEVATION WEATHER" CHIPS */}
        <div
          ref={weatherCardsRef}
          data-oc-over-map=""
          className={`absolute ${
            narrow ? "top-12 left-3 right-3" : rightOpen ? "top-3 right-3" : "top-3 right-28"
          } z-10 flex flex-col items-end gap-2 max-w-[380px] pointer-events-none`}
        >
          {weatherFolds && (
            <button
              ref={weatherLineRef}
              type="button"
              data-oc-weather-line=""
              aria-expanded={weatherOpen}
              onClick={() => setWeatherOpen((open) => !open)}
              className="pointer-events-auto flex max-w-full items-center gap-1.5 rounded-md bg-slate-950/88 backdrop-blur-md border border-slate-700/80 hover:border-cyan-400/60 px-2.5 py-1.5 text-[11px] text-slate-100 shadow-lg"
            >
              {rainingStations.length > 0 ? (
                <CloudRain className="w-3.5 h-3.5 shrink-0 text-sky-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              )}
              <span className="truncate">
                {rainingStations.length > 0
                  ? `Rain in ${rainingStations.length} zone${rainingStations.length === 1 ? "" : "s"}`
                  : "Dry"}
                {coastReading && ` · Coast ${Math.round(coastReading.tempF)}°F`}
                {santiagoReading && ` · Peak ${Math.round(santiagoReading.tempF)}°F`}
              </span>
              <ChevronRight className={`w-3.5 h-3.5 shrink-0 text-cyan-300 transition-transform ${weatherOpen ? "rotate-90" : ""}`} />
            </button>
          )}
          {(!weatherFolds || weatherOpen) && (
          <>
          {/* Rain Watch Chip */}
          <div className="pointer-events-auto rounded-lg bg-slate-950/82 backdrop-blur-md border border-slate-700/75 shadow-xl px-3 py-2 text-[11px] w-full">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                {rainingStations.length > 0 ? (
                  <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>
                  {rainingStations.length > 0
                    ? `Rain Watch · Raining in ${rainingStations.length} zone${
                        rainingStations.length === 1 ? "" : "s"
                      }`
                    : scenarioId === "santa_ana_winds"
                      ? "Dry offshore Santa Ana winds"
                      : scenarioId === "marine_layer"
                        ? "Coastal marine layer · Dry inland"
                        : "Dry across OC right now"}
                </span>
              </div>
              <span className="text-[9px] uppercase tracking-wider text-slate-400">
                {weather.label}
              </span>
            </div>

            {rainingStations.length > 0 ? (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {rainingStations.slice(0, 4).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      stageRef.current?.flyToLatLng(
                        st.lat,
                        st.lng,
                        st.elevationFt,
                      )
                    }
                    className="px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-100 text-[10px] font-mono transition-colors"
                    title={`Fly camera to ${st.name}`}
                  >
                    {st.name} {st.rainInPerHr.toFixed(2)}&quot;/hr
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-[10px] text-slate-400">
                {weather.summary}
              </div>
            )}
          </div>

          {/* Santiago Peak vs Coast Side-by-Side Contrast */}
          {(santiagoReading || coastReading) && (
            <div className="pointer-events-auto grid grid-cols-2 gap-1.5 w-full">
              {santiagoReading && (
                <button
                  type="button"
                  onClick={() =>
                    handleSelectEntity(
                      { kind: "landmark", id: "santiago-peak" },
                      true,
                    )
                  }
                  className="text-left rounded-lg bg-slate-950/82 backdrop-blur-md border border-violet-500/40 hover:border-violet-400/80 px-2.5 py-1.5 shadow-lg transition-colors"
                >
                  <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-violet-300 font-semibold">
                    <span>Peak · 5,689 ft</span>
                    <Mountain className="w-3 h-3" />
                  </div>
                  <div className="flex items-baseline justify-between mt-0.5">
                    <span className="text-sm font-bold font-mono text-white">
                      {Math.round(santiagoReading.tempF)}°F
                    </span>
                    <span className="text-[10px] font-mono text-sky-300">
                      {santiagoReading.rainInPerHr > 0
                        ? `${santiagoReading.rainInPerHr.toFixed(2)}"/hr`
                        : `${Math.round(santiagoReading.windGustMph)} mph`}
                    </span>
                  </div>
                  <div className="text-[9.5px] text-slate-400 truncate">
                    {cloudDeckText(santiagoReading, santiagoReading.elevationFt)}
                  </div>
                </button>
              )}

              {coastReading && (
                <button
                  type="button"
                  onClick={() =>
                    stageRef.current?.flyToLatLng(
                      coastReading.lat,
                      coastReading.lng,
                      coastReading.elevationFt,
                    )
                  }
                  className="text-left rounded-lg bg-slate-950/82 backdrop-blur-md border border-cyan-500/40 hover:border-cyan-400/80 px-2.5 py-1.5 shadow-lg transition-colors"
                >
                  <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-cyan-300 font-semibold">
                    <span className="truncate">
                      Coast · {coastReading.name.split(" ")[0]}
                    </span>
                    <Cloud className="w-3 h-3 shrink-0" />
                  </div>
                  <div className="flex items-baseline justify-between mt-0.5">
                    <span className="text-sm font-bold font-mono text-white">
                      {Math.round(coastReading.tempF)}°F
                    </span>
                    <span className="text-[10px] font-mono text-cyan-300">
                      {coastReading.rainInPerHr > 0
                        ? `${coastReading.rainInPerHr.toFixed(2)}"/hr`
                        : `${Math.round(coastReading.cloudCoverPct)}% cloud`}
                    </span>
                  </div>
                  <div className="text-[9.5px] text-slate-400 truncate">
                    {coastReading.condition}
                  </div>
                </button>
              )}
            </div>
          )}
          </>
          )}
        </div>

        {/* Hover Entity Floating Tag */}
        {contextLost && (
          <div
            data-oc-context-lost=""
            className="absolute inset-x-4 top-20 z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-950/92 px-3.5 py-2.5 text-xs text-amber-100 shadow-2xl backdrop-blur-md"
          >
            <span>The graphics driver paused the 3D map. Your layers and selection are kept.</span>
            <button
              type="button"
              onClick={restartStage}
              className="shrink-0 rounded-md border border-amber-300/40 bg-amber-500/20 px-2.5 py-1 font-medium text-amber-100 hover:bg-amber-500/35"
            >
              Restart 3D view
            </button>
          </div>
        )}
        {hoverLabel && (
          <div
            className={`absolute ${
              leftOpen ? "left-3" : "left-28"
            } top-3 z-10 pointer-events-none px-2.5 py-1 rounded-md bg-slate-950/85 backdrop-blur-md border border-cyan-400/40 text-[11px] font-medium text-cyan-100 shadow-lg`}
          >
            {hoverLabel}
          </div>
        )}

        {/* BOTTOM LIVE TELEMETRY STRIP */}
        <div ref={bottomStripRef} data-oc-over-map="" className="absolute bottom-3 left-3 right-3 z-10 pointer-events-none flex flex-wrap items-end justify-between gap-2">
          <div className="rounded-lg bg-slate-950/85 backdrop-blur-md border border-slate-800/90 px-3 py-1.5 shadow-xl text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1 max-w-[78%]">
            {probe ? (
              <>
                <span className="font-mono text-slate-300">
                  {probe.lat.toFixed(4)}°N, {Math.abs(probe.lng).toFixed(4)}°W
                </span>
                <span className="text-slate-600">|</span>
                <span className="font-mono text-amber-200 font-semibold">
                  {probe.isLand
                    ? fmtFtM(probe.elevationFt)
                    : `Ocean (${Math.round(probe.elevationFt)} ft)`}
                </span>
                <span className="text-slate-600">|</span>
                <span className={MICROCLIMATE_META[probe.microclimateZone].colorClass}>
                  {MICROCLIMATE_META[probe.microclimateZone].label}
                </span>
                <span className="text-slate-600">|</span>
                <span className="font-mono text-white">
                  {Math.round(probe.weather.tempF)}°F
                </span>
                <span
                  className={`font-mono ${
                    probe.weather.rainInPerHr > 0
                      ? "text-sky-300 font-semibold"
                      : "text-slate-400"
                  }`}
                >
                  {probe.weather.rainInPerHr.toFixed(2)}&quot;/hr
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-emerald-200 truncate">
                  {nearPlaceText(probe)}
                </span>
              </>
            ) : (
              <span className="text-slate-400">
                Hover terrain to probe elevation &amp; rain · Click any City/ZIP pillar or Peak ·{" "}
                {activePreset === "top_down" ? "Drag to move, right-drag to tilt, scroll to zoom" : "Drag to orbit, scroll to zoom"}
              </span>
            )}
          </div>

          <ShadingLegend mode={layers.shadingMode} />
        </div>
      </main>

      {/* RIGHT INSPECTOR & RESEARCH DRAWER */}
      <aside
        data-oc-inspector={rightOpen ? "open" : "closed"}
        className={`${
          rightOpen ? "w-[292px] max-w-[50%] translate-x-0" : "w-0 translate-x-full border-l-0"
        } shrink-0 z-20 transition-all duration-200 bg-slate-950/90 backdrop-blur-md border-l border-slate-800/80 flex flex-col overflow-hidden`}
      >
        <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-cyan-400" />
            <span>Entity Inspector</span>
          </div>
          <button
            type="button"
            onClick={() => setRightOpen(false)}
            title="Collapse inspector"
            className="p-1 rounded hover:bg-slate-800/80 text-slate-400 hover:text-slate-100"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Inspector + Directory */}
        <div
          onWheel={(e) => e.stopPropagation()}
          className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4"
        >
          {/* SELECTED ENTITY CARD */}
          {selectedCity && (
            <div className="rounded-lg bg-slate-900/75 border border-slate-800/90 p-3 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-base font-bold text-white leading-tight">
                      {selectedCity.name}
                    </h2>
                    <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/35">
                      {selectedCity.kind === "city"
                        ? "Incorporated City"
                        : "Unincorporated"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    OC Rank #{getCityPopulationRank(selectedCity.id)} of{" "}
                    {OC_CITIES.length} ·{" "}
                    <span
                      className={
                        MICROCLIMATE_META[selectedCity.microclimateZone]
                          .colorClass
                      }
                    >
                      {MICROCLIMATE_META[selectedCity.microclimateZone].label}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={flyToSelected}
                  className="shrink-0 flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-100 text-[10px] font-medium"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Fly</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <StatTile label="Population" value={fmtInt(selectedCity.population)} />
                <StatTile
                  label="Density"
                  value={`${fmtInt(selectedCity.densityPerSqMi)} /mi²`}
                />
                <StatTile
                  label="Area"
                  value={`${selectedCity.areaSqMi.toFixed(1)} mi²`}
                />
                <StatTile
                  label="Median Income"
                  value={`$${fmtInt(selectedCity.medianIncomeUsd)}`}
                />
                <StatTile
                  label="Elevation"
                  value={fmtFtM(selectedCity.elevationFt)}
                  wide
                />
              </div>

              {selectedWeather && (
                <WeatherCard
                  sample={selectedWeather}
                  elevationFt={selectedCity.elevationFt}
                />
              )}

              {selectedCityZips.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    ZIP Codes ({selectedCityZips.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {selectedCityZips.map((z) => (
                      <button
                        key={z.zip}
                        type="button"
                        onClick={() =>
                          handleSelectEntity({ kind: "zip", zip: z.zip }, true)
                        }
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-cyan-500/25 border border-slate-700 hover:border-cyan-400/50 text-[10.5px] font-mono text-cyan-200 transition-colors"
                      >
                        {z.zip}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1 text-[11px] text-slate-300 leading-relaxed">
                <p>{selectedCity.summary}</p>
                <p className="text-slate-400 text-[10.5px]">
                  {selectedCity.terrainNotes}
                </p>
              </div>

              <SourceLinks
                sources={
                  selectedCity.sources.length > 0
                    ? selectedCity.sources
                    : OC_TERRAIN_SOURCES
                }
              />
            </div>
          )}

          {selectedZip && (
            <div className="rounded-lg bg-slate-900/75 border border-slate-800/90 p-3 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-base font-bold text-white leading-tight font-mono">
                      ZIP {selectedZip.zip}
                    </h2>
                    <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-500/35">
                      ZCTA
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {selectedZip.city} · {selectedZip.neighborhood}
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5">
                    OC ZIP Rank #{getZipPopulationRank(selectedZip.zip)} of{" "}
                    {OC_ZIPS.length} ·{" "}
                    <span
                      className={
                        MICROCLIMATE_META[selectedZip.microclimateZone]
                          .colorClass
                      }
                    >
                      {MICROCLIMATE_META[selectedZip.microclimateZone].label}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={flyToSelected}
                  className="shrink-0 flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-100 text-[10px] font-medium"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Fly</span>
                </button>
              </div>

              {parentCityForZip && (
                <button
                  type="button"
                  onClick={() =>
                    handleSelectEntity(
                      { kind: "city", id: parentCityForZip.id },
                      true,
                    )
                  }
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-emerald-200 transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Inspect City: {parentCityForZip.name}</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <StatTile label="Population" value={fmtInt(selectedZip.population)} />
                <StatTile
                  label="Density"
                  value={`${fmtInt(selectedZip.densityPerSqMi)} /mi²`}
                />
                <StatTile
                  label="Housing Units"
                  value={fmtInt(selectedZip.housingUnits)}
                />
                <StatTile
                  label="Area"
                  value={`${selectedZip.areaSqMi.toFixed(1)} mi²`}
                />
                <StatTile
                  label="Elevation"
                  value={fmtFtM(selectedZip.elevationFt)}
                  wide
                />
              </div>

              {selectedWeather && (
                <WeatherCard
                  sample={selectedWeather}
                  elevationFt={selectedZip.elevationFt}
                />
              )}

              <SourceLinks sources={OC_ZIP_SOURCES} />
            </div>
          )}

          {selectedLandmark && (
            <div className="rounded-lg bg-slate-900/75 border border-violet-500/35 p-3 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-base font-bold text-white leading-tight">
                      {selectedLandmark.name}
                    </h2>
                    <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/40">
                      {selectedLandmark.kind}
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-200 font-mono mt-0.5">
                    {fmtFtM(selectedLandmark.elevationFt)}
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5">
                    {selectedLandmark.prominenceFt !== undefined
                      ? `Prominence ${fmtInt(selectedLandmark.prominenceFt)} ft · `
                      : ""}
                    <span
                      className={
                        MICROCLIMATE_META[selectedLandmark.microclimateZone]
                          .colorClass
                      }
                    >
                      {
                        MICROCLIMATE_META[selectedLandmark.microclimateZone]
                          .label
                      }
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={flyToSelected}
                  className="shrink-0 flex items-center gap-1 px-2 py-1 rounded bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/50 text-violet-100 text-[10px] font-medium"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Fly</span>
                </button>
              </div>

              {selectedWeather && (
                <WeatherCard
                  sample={selectedWeather}
                  elevationFt={selectedLandmark.elevationFt}
                  highlightCloudBase
                />
              )}

              <p className="text-[11px] text-slate-300 leading-relaxed">
                {selectedLandmark.description}
              </p>

              <div className="text-[10px] font-mono text-slate-500">
                Sampled terrain:{" "}
                {fmtInt(
                  sampleElevationFt(selectedLandmark.lat, selectedLandmark.lng),
                )}{" "}
                ft · Zone:{" "}
                {
                  MICROCLIMATE_META[
                    classifyMicroclimate(
                      selectedLandmark.lat,
                      selectedLandmark.lng,
                      selectedLandmark.elevationFt,
                    )
                  ].label
                }
              </div>

              <SourceLinks sources={OC_TERRAIN_SOURCES} />
              <p className="text-[10px] text-slate-400 leading-relaxed">{OC_TERRAIN_NOTE}</p>
            </div>
          )}

          {/* RANKED QUICK-JUMP DIRECTORY */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Ranked Quick-Jump Directory</span>
            </div>

            <div className="grid grid-cols-3 gap-1 bg-slate-900/80 p-1 rounded-md border border-slate-800/80">
              {(
                [
                  { id: "cities", label: "Top Cities", icon: Building2 },
                  { id: "zips", label: "Top ZIPs", icon: Hash },
                  { id: "peaks", label: "Peaks", icon: Mountain },
                ] as {
                  id: DirectoryTab;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }[]
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDirTab(tab.id)}
                    className={`flex items-center justify-center gap-1 py-1.5 text-[10px] font-medium rounded transition-colors ${
                      dirTab === tab.id
                        ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              onWheel={(e) => e.stopPropagation()}
              className="max-h-64 overflow-y-auto space-y-1 pr-0.5"
            >
              {dirTab === "cities" &&
                rankedCities.map((city, idx) => {
                  const active =
                    selected?.kind === "city" && selected.id === city.id;
                  const pct = Math.max(
                    4,
                    Math.round((city.population / maxCityPop) * 100),
                  );
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() =>
                        handleSelectEntity({ kind: "city", id: city.id }, true)
                      }
                      className={`w-full text-left px-2.5 py-1.5 rounded border transition-colors ${
                        active
                          ? "bg-emerald-500/15 border-emerald-400/45"
                          : "bg-slate-900/55 border-slate-800/70 hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-100 truncate">
                          <span className="text-slate-500 font-mono mr-1.5">
                            #{idx + 1}
                          </span>
                          {city.name}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-300 shrink-0 ml-2">
                          {fmtInt(city.population)}
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full rounded bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}

              {dirTab === "zips" &&
                rankedZips.map((z, idx) => {
                  const active =
                    selected?.kind === "zip" && selected.zip === z.zip;
                  const metricVal =
                    layers.populationMetric === "density"
                      ? z.densityPerSqMi
                      : z.population;
                  const pct = Math.max(
                    4,
                    Math.round((metricVal / maxZipMetric) * 100),
                  );
                  return (
                    <button
                      key={z.zip}
                      type="button"
                      onClick={() =>
                        handleSelectEntity({ kind: "zip", zip: z.zip }, true)
                      }
                      className={`w-full text-left px-2.5 py-1.5 rounded border transition-colors ${
                        active
                          ? "bg-cyan-500/15 border-cyan-400/45"
                          : "bg-slate-900/55 border-slate-800/70 hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-100 truncate">
                          <span className="text-slate-500 font-mono mr-1.5">
                            #{idx + 1}
                          </span>
                          <span className="font-mono text-cyan-200">{z.zip}</span>{" "}
                          <span className="text-slate-400 text-[10px]">
                            {z.city}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-cyan-300 shrink-0 ml-2">
                          {layers.populationMetric === "density"
                            ? `${fmtInt(metricVal)}/mi²`
                            : fmtInt(metricVal)}
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full rounded bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-500 to-sky-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}

              {dirTab === "peaks" &&
                rankedPeaks.map((lm, idx) => {
                  const active =
                    selected?.kind === "landmark" && selected.id === lm.id;
                  const pct = Math.max(
                    4,
                    Math.round((lm.elevationFt / maxPeakElev) * 100),
                  );
                  return (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() =>
                        handleSelectEntity(
                          { kind: "landmark", id: lm.id },
                          true,
                        )
                      }
                      className={`w-full text-left px-2.5 py-1.5 rounded border transition-colors ${
                        active
                          ? "bg-violet-500/20 border-violet-400/50"
                          : "bg-slate-900/55 border-slate-800/70 hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-100 truncate">
                          <span className="text-slate-500 font-mono mr-1.5">
                            #{idx + 1}
                          </span>
                          {lm.name}
                        </span>
                        <span className="font-mono text-[10px] text-amber-200 shrink-0 ml-2">
                          {fmtInt(lm.elevationFt)} ft
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full rounded bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-violet-500 to-amber-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
            </div>
          </section>
        </div>

        {/* PINNED FLOATING RESEARCH TAB LAUNCHERS */}
        <div className="px-3.5 py-3 border-t border-slate-800/90 bg-slate-950/95 space-y-1.5 shrink-0">
          <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1">
            Floating Research Tabs
          </div>
          <button
            type="button"
            data-oc-open-research="oc"
            onClick={() => {
              const section =
                scenarioId === "pacific_rainstorm"
                  ? "orographic-rain-storms"
                  : scenarioId === "marine_layer" || scenarioId === "santa_ana_winds"
                    ? "marine-layer-santa-ana-winds"
                    : selectedLandmark
                      ? "santa-ana-mountains"
                      : selectedZip
                        ? "zip-density-corridors"
                        : "city-population-patterns";
              const term = selectedLandmark?.name ?? selectedCity?.name ?? selectedZip?.city;
              openResearchTab("oc-terrain-weather-population", { section, term, dock: "right" });
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-100 text-[11px] font-semibold transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <BookOpen className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="truncate">
                Open OC Terrain &amp; Weather Research
              </span>
            </span>
            <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
          </button>
          <button
            type="button"
            data-oc-open-research="roadmap"
            onClick={() => openResearchTab("learning-models-roadmap", { dock: "right" })}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/40 text-violet-100 text-[11px] font-semibold transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
              <span className="truncate">Open Learning Models Roadmap</span>
            </span>
            <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
          </button>
        </div>
      </aside>
    </div>
  );
}

function StatTile({
  label,
  value,
  wide = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div
      className={`rounded bg-slate-950/75 border border-slate-800/80 px-2 py-1.5 ${
        wide ? "col-span-2" : ""
      }`}
    >
      <div className="text-[9.5px] uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="font-mono font-semibold text-slate-100 text-[11.5px] truncate">
        {value}
      </div>
    </div>
  );
}

function WeatherCard({
  sample,
  elevationFt,
  highlightCloudBase = false,
}: {
  sample: LocalWeatherSample;
  elevationFt: number;
  highlightCloudBase?: boolean;
}) {
  const deck = cloudDeckAt(sample, elevationFt);
  const inClouds = highlightCloudBase && deck === "inside";
  return (
    <div className="rounded-md bg-slate-950/85 border border-sky-500/30 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold text-sky-200">
          {sample.isRaining ? (
            <CloudRain className="w-3.5 h-3.5 shrink-0 text-sky-400" />
          ) : (
            <Thermometer className="w-3.5 h-3.5 shrink-0 text-amber-300" />
          )}
          <span>{sample.condition}</span>
        </div>
        <span
          title={sample.nearestStationName}
          className="min-w-0 truncate text-right text-[9px] font-mono text-slate-400"
        >
          {sample.nearestStationName}
        </span>
      </div>

      {inClouds && (
        <div className="px-2 py-1 rounded bg-sky-500/20 border border-sky-400/50 text-[10px] font-semibold text-sky-100 uppercase tracking-wide flex items-center gap-1.5">
          <Cloud className="w-3 h-3 shrink-0" />
          <span>
            Summit inside cloud deck (base {fmtInt(sample.cloudBaseFt)} ft)
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
        <div>
          <div className="text-[9px] text-slate-500">Temp / Feels</div>
          <div className="font-mono text-white font-semibold">
            {Math.round(sample.tempF)}° / {Math.round(sample.feelsLikeF)}°F
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-500 flex items-center gap-0.5">
            <Droplets className="w-2.5 h-2.5 text-sky-400" />
            <span>Rain Rate</span>
          </div>
          <div className="font-mono text-sky-300 font-semibold">
            {sample.rainInPerHr.toFixed(2)}&quot;/hr
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-500 flex items-center gap-0.5">
            <Wind className="w-2.5 h-2.5 text-cyan-300" />
            <span>Wind / Gust</span>
          </div>
          <div className="font-mono text-slate-100">
            {Math.round(sample.windMph)}/{Math.round(sample.windGustMph)}
          </div>
        </div>
      </div>

      <div
        data-oc-weather-metrics=""
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-slate-400 border-t border-slate-800/80 pt-1.5 font-mono"
      >
        <span className="whitespace-nowrap">Prob {Math.round(sample.rainProbPct)}%</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="whitespace-nowrap">Cloud {Math.round(sample.cloudCoverPct)}%</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="whitespace-nowrap">{deck === "none" ? "No cloud deck" : `Base ${fmtInt(sample.cloudBaseFt)} ft`}</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
          <Gauge className="w-2.5 h-2.5 shrink-0" />
          {Math.round(sample.humidityPct)}% RH
        </span>
      </div>
    </div>
  );
}

function SourceLinks({ sources }: { sources: SourceRef[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="space-y-1 border-t border-slate-800/70 pt-2">
      <div className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold">
        Verified Sources
      </div>
      <div className="flex flex-wrap gap-1.5">
        {sources.map((src) => (
          <a
            key={`${src.org}:${src.url}`}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            title={src.note ?? src.label}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 text-[9.5px] text-slate-300 hover:text-cyan-200 transition-colors"
          >
            <span>{src.org}</span>
            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
          </a>
        ))}
      </div>
    </div>
  );
}

function ShadingLegend({ mode }: { mode: MapShadingMode }) {
  const legend = legendFor(mode);
  return (
    <div data-oc-legend="" className="rounded-lg bg-slate-950/85 backdrop-blur-md border border-slate-800/90 px-2.5 py-1.5 shadow-xl text-[9.5px] w-[190px]">
      <div className="h-2 rounded-full" style={{ background: legend.gradient }} />
      <div className="relative mt-1 h-3 text-slate-300">
        {legend.ticks.map((tick) => (
          <span
            key={tick.text}
            className="absolute whitespace-nowrap leading-3"
            style={{ left: `${tick.at * 100}%`, transform: `translateX(-${tick.at * 100}%)` }}
          >
            {tick.text}
          </span>
        ))}
      </div>
    </div>
  );
}
