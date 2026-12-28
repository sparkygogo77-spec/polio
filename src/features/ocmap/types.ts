export type MicroclimateZone =
  | "coast"
  | "inland_basin"
  | "north_hills"
  | "south_foothills"
  | "santa_ana_mountains";

export type MapShadingMode =
  | "dark_map"
  | "elevation"
  | "weather_radar"
  | "population_density"
  | "topo_satellite";

export type PopulationMode = "city" | "zip" | "off";

export type PopulationMetric = "population" | "density";

export type WeatherScenarioId =
  | "live"
  | "pacific_rainstorm"
  | "marine_layer"
  | "santa_ana_winds";

export type CameraPresetId =
  | "full_county"
  | "saddleback"
  | "coastal_bluffs"
  | "central_basin"
  | "south_foothills"
  | "top_down";

export interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface WorldXZ {
  x: number;
  z: number;
}

export interface SourceRef {
  label: string;
  org: string;
  url: string;
  note?: string;
}

export interface OcLandmark {
  id: string;
  name: string;
  kind: "peak" | "canyon" | "coastal" | "valley" | "watershed";
  lat: number;
  lng: number;
  elevationFt: number;
  microclimateZone: MicroclimateZone;
  description: string;
  prominenceFt?: number;
}

export interface OcPolylineFeature {
  id: string;
  name: string;
  kind: "freeway" | "river" | "coastline";
  label: string;
  color: string;
  points: LatLng[];
  /** Roads only: smooth out bumps shorter than about this, by lifting the road over the dips. */
  easeKm?: number;
}

export interface TerrainGrid {
  resX: number;
  resZ: number;
  worldWidth: number;
  worldDepth: number;
  maxElevationFt: number;
  elevationsFt: Float32Array;
  landMask: Float32Array;
  ocMask: Float32Array;
}

export interface OcCity {
  id: string;
  name: string;
  kind: "city" | "unincorporated";
  lat: number;
  lng: number;
  elevationFt: number;
  population: number;
  areaSqMi: number;
  densityPerSqMi: number;
  medianIncomeUsd: number;
  zipCodes: string[];
  microclimateZone: MicroclimateZone;
  summary: string;
  terrainNotes: string;
  sources: SourceRef[];
}

export interface OcZipCode {
  zip: string;
  city: string;
  neighborhood: string;
  lat: number;
  lng: number;
  elevationFt: number;
  population: number;
  areaSqMi: number;
  densityPerSqMi: number;
  microclimateZone: MicroclimateZone;
  housingUnits: number;
}

export interface WeatherStationDef {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  elevationFt: number;
  microclimateZone: MicroclimateZone;
}

export interface WeatherStationReading extends WeatherStationDef {
  tempF: number;
  feelsLikeF: number;
  rainInPerHr: number;
  rainProbPct: number;
  cloudCoverPct: number;
  cloudBaseFt: number;
  humidityPct: number;
  windMph: number;
  windGustMph: number;
  windDirDeg: number;
  windDirLabel: string;
  condition: string;
  isRaining: boolean;
  weatherCode?: number;
}

export interface WeatherSnapshot {
  scenarioId: WeatherScenarioId;
  source: "live-open-meteo" | "fallback-climatology" | "scenario";
  label: string;
  summary: string;
  updatedAt: string;
  stations: WeatherStationReading[];
  highElevationAlert?: string;
}

export interface LocalWeatherSample {
  tempF: number;
  feelsLikeF: number;
  rainInPerHr: number;
  rainProbPct: number;
  cloudCoverPct: number;
  cloudBaseFt: number;
  humidityPct: number;
  windMph: number;
  windGustMph: number;
  windDirDeg: number;
  windDirLabel: string;
  condition: string;
  isRaining: boolean;
  rainIntensity: "none" | "drizzle" | "light" | "moderate" | "heavy";
  nearestStationName: string;
}

export interface TerrainProbeResult {
  lat: number;
  lng: number;
  elevationFt: number;
  elevationM: number;
  isLand: boolean;
  isInsideOc: boolean;
  microclimateZone: MicroclimateZone;
  weather: LocalWeatherSample;
  nearestCityName: string;
  nearestZip: string;
  /** The city or community whose official boundary this spot is inside; null outside all of them. */
  cityBoundary: { id: string; name: string } | null;
}

export type SelectedMapEntity =
  | { kind: "city"; id: string }
  | { kind: "zip"; zip: string }
  | { kind: "landmark"; id: string }
  | null;

export interface OcMapLayerState {
  shadingMode: MapShadingMode;
  populationMode: PopulationMode;
  populationMetric: PopulationMetric;
  verticalExaggeration: number;
  showContours: boolean;
  showRainAndClouds: boolean;
  showWeatherBeacons: boolean;
  showFreeways: boolean;
  showStreets: boolean;
  showCityBoundaries: boolean;
  showRivers: boolean;
  showPeaks: boolean;
}
