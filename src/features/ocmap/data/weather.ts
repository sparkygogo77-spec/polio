import type {
  LocalWeatherSample,
  SourceRef,
  WeatherScenarioId,
  WeatherSnapshot,
  WeatherStationDef,
  WeatherStationReading,
} from "../types.ts";

export const OC_WEATHER_STATIONS: WeatherStationDef[] = [
  {
    id: "seal-beach",
    name: "Seal Beach Coast",
    region: "North Coast",
    lat: 33.741,
    lng: -118.105,
    elevationFt: 15,
    microclimateZone: "coast",
  },
  {
    id: "huntington-beach",
    name: "Huntington Beach Pier",
    region: "Central Coast",
    lat: 33.658,
    lng: -118.002,
    elevationFt: 22,
    microclimateZone: "coast",
  },
  {
    id: "newport-beach",
    name: "Newport Beach / Back Bay",
    region: "Central Coast",
    lat: 33.618,
    lng: -117.928,
    elevationFt: 35,
    microclimateZone: "coast",
  },
  {
    id: "laguna-beach",
    name: "Laguna Beach Cove",
    region: "South Coast",
    lat: 33.542,
    lng: -117.785,
    elevationFt: 45,
    microclimateZone: "coast",
  },
  {
    id: "san-clemente",
    name: "San Clemente Bluffs",
    region: "South Coast",
    lat: 33.427,
    lng: -117.612,
    elevationFt: 165,
    microclimateZone: "coast",
  },
  {
    id: "anaheim",
    name: "Anaheim Basin",
    region: "North Basin",
    lat: 33.837,
    lng: -117.914,
    elevationFt: 158,
    microclimateZone: "inland_basin",
  },
  {
    id: "santa-ana",
    name: "Santa Ana / SNA",
    region: "Central Basin",
    lat: 33.746,
    lng: -117.868,
    elevationFt: 115,
    microclimateZone: "inland_basin",
  },
  {
    id: "irvine",
    name: "Irvine Great Park",
    region: "Central Basin",
    lat: 33.685,
    lng: -117.826,
    elevationFt: 130,
    microclimateZone: "inland_basin",
  },
  {
    id: "fullerton-brea",
    name: "Fullerton / Brea Hills",
    region: "North Hills",
    lat: 33.905,
    lng: -117.905,
    elevationFt: 410,
    microclimateZone: "north_hills",
  },
  {
    id: "yorba-linda",
    name: "Yorba Linda / Santa Ana Canyon",
    region: "Santa Ana Canyon",
    lat: 33.889,
    lng: -117.785,
    elevationFt: 460,
    microclimateZone: "north_hills",
  },
  {
    id: "mission-viejo-rsm",
    name: "Mission Viejo / RSM Foothills",
    region: "South Foothills",
    lat: 33.628,
    lng: -117.638,
    elevationFt: 720,
    microclimateZone: "south_foothills",
  },
  {
    id: "santiago-peak",
    name: "Santiago Peak · Saddleback High",
    region: "Santa Ana Mountains",
    lat: 33.711,
    lng: -117.534,
    elevationFt: 5689,
    microclimateZone: "santa_ana_mountains",
  },
];

export const WEATHER_SCENARIO_META: Record<
  WeatherScenarioId,
  {
    id: WeatherScenarioId;
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  live: {
    id: "live",
    label: "Live Hyperlocal Telemetry",
    shortLabel: "Live",
    description:
      "Current 12-station Open-Meteo observations across Orange County with elevation lapse-rate adjustment for Saddleback and foothills.",
  },
  pacific_rainstorm: {
    id: "pacific_rainstorm",
    label: "Pacific Atmospheric River",
    shortLabel: "Rainstorm",
    description:
      "Moist SW onshore storm bringing heavy orographic rainfall over Santiago Peak and Saddleback foothills, moderate basin rain, and lighter coastal bands.",
  },
  marine_layer: {
    id: "marine_layer",
    label: "Coastal Marine Layer (June Gloom)",
    shortLabel: "Marine Layer",
    description:
      "Low coastal stratus deck (800–1,400 ft) with mist and drizzle along the beaches while inland valleys break sunny and Santiago Peak sits clear above the inversion.",
  },
  santa_ana_winds: {
    id: "santa_ana_winds",
    label: "Santa Ana Offshore Winds",
    shortLabel: "Santa Ana",
    description:
      "Strong NE canyon gusts (35–56 mph) pouring through Santa Ana Canyon, Yorba Linda, Saddleback, and south foothills with ultra-low humidity and dry clear skies.",
  },
};

export const OC_WEATHER_SOURCES: SourceRef[] = [
  {
    label: "Open-Meteo Forecast & Current API",
    org: "Open-Meteo",
    url: "https://open-meteo.com/en/docs",
    note: "Multi-coordinate hyperlocal temperature, precipitation, cloud cover, humidity, and wind observations.",
  },
  {
    label: "NWS San Diego Forecast Office (SGX)",
    org: "NOAA / National Weather Service",
    url: "https://www.weather.gov/sgx/",
    note: "Orange County marine layer, Santa Ana offshore wind advisories, and orographic rainfall climatology.",
  },
  {
    label: "Western Regional Climate Center",
    org: "WRCC / Desert Research Institute",
    url: "https://wrcc.dri.edu/",
    note: "Coastal-to-mountain lapse rates and Santa Ana Mountains precipitation gradients.",
  },
];

const COMPASS_POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

export function degreesToCompass(deg: number): string {
  if (!Number.isFinite(deg)) return "N";
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return COMPASS_POINTS[idx] ?? "N";
}

export function wmoCodeToCondition(code: number): string {
  const c = Math.round(code);
  switch (c) {
    case 0:
      return "Clear Sky";
    case 1:
      return "Mostly Clear";
    case 2:
      return "Partly Cloudy";
    case 3:
      return "Overcast";
    case 45:
      return "Marine Fog";
    case 48:
      return "Dense Fog";
    case 51:
      return "Light Drizzle";
    case 53:
      return "Coastal Drizzle";
    case 55:
      return "Heavy Drizzle";
    case 56:
    case 57:
      return "Freezing Drizzle";
    case 61:
      return "Light Rain";
    case 63:
      return "Moderate Rain";
    case 65:
      return "Heavy Rain";
    case 66:
    case 67:
      return "Freezing Rain";
    case 71:
      return "Light Snow";
    case 73:
      return "Moderate Snow";
    case 75:
      return "Heavy Snow";
    case 77:
      return "Snow Grains";
    case 80:
      return "Light Showers";
    case 81:
      return "Moderate Showers";
    case 82:
      return "Heavy Rain Showers";
    case 85:
    case 86:
      return "Snow Showers";
    case 95:
      return "Thunderstorm";
    case 96:
    case 99:
      return "Severe Thunderstorm";
    default:
      if (c >= 95) return "Thunderstorm";
      if (c >= 80) return "Rain Showers";
      if (c >= 61) return "Rain";
      if (c >= 51) return "Coastal Drizzle";
      if (c >= 45) return "Fog";
      if (c >= 3) return "Overcast";
      return "Partly Cloudy";
  }
}

export function classifyRainIntensity(
  rainInPerHr: number,
): LocalWeatherSample["rainIntensity"] {
  if (!Number.isFinite(rainInPerHr) || rainInPerHr < 0.01) return "none";
  if (rainInPerHr < 0.06) return "drizzle";
  if (rainInPerHr < 0.16) return "light";
  if (rainInPerHr < 0.35) return "moderate";
  return "heavy";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isStationRaining(rainInPerHr: number, rainProbPct: number): boolean {
  return rainInPerHr >= 0.015 || (rainProbPct >= 65 && rainInPerHr > 0.005);
}

interface StationPresetValues {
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
  condition: string;
  weatherCode: number;
}

const SCENARIO_PRESETS: Record<
  WeatherScenarioId,
  Record<string, StationPresetValues>
> = {
  live: {
    "seal-beach": {
      tempF: 65.2,
      feelsLikeF: 64.5,
      rainInPerHr: 0,
      rainProbPct: 10,
      cloudCoverPct: 58,
      cloudBaseFt: 1650,
      humidityPct: 78,
      windMph: 10,
      windGustMph: 15,
      windDirDeg: 265,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "huntington-beach": {
      tempF: 66.0,
      feelsLikeF: 65.1,
      rainInPerHr: 0,
      rainProbPct: 8,
      cloudCoverPct: 52,
      cloudBaseFt: 1800,
      humidityPct: 75,
      windMph: 11,
      windGustMph: 16,
      windDirDeg: 260,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "newport-beach": {
      tempF: 66.8,
      feelsLikeF: 66.0,
      rainInPerHr: 0,
      rainProbPct: 8,
      cloudCoverPct: 48,
      cloudBaseFt: 1950,
      humidityPct: 72,
      windMph: 9,
      windGustMph: 14,
      windDirDeg: 255,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "laguna-beach": {
      tempF: 67.4,
      feelsLikeF: 66.8,
      rainInPerHr: 0,
      rainProbPct: 10,
      cloudCoverPct: 50,
      cloudBaseFt: 1900,
      humidityPct: 71,
      windMph: 8,
      windGustMph: 13,
      windDirDeg: 250,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "san-clemente": {
      tempF: 68.1,
      feelsLikeF: 67.4,
      rainInPerHr: 0,
      rainProbPct: 8,
      cloudCoverPct: 42,
      cloudBaseFt: 2200,
      humidityPct: 68,
      windMph: 9,
      windGustMph: 14,
      windDirDeg: 245,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    anaheim: {
      tempF: 74.6,
      feelsLikeF: 74.1,
      rainInPerHr: 0,
      rainProbPct: 5,
      cloudCoverPct: 24,
      cloudBaseFt: 3600,
      humidityPct: 51,
      windMph: 7,
      windGustMph: 11,
      windDirDeg: 255,
      condition: "Mostly Clear",
      weatherCode: 1,
    },
    "santa-ana": {
      tempF: 73.2,
      feelsLikeF: 72.8,
      rainInPerHr: 0,
      rainProbPct: 5,
      cloudCoverPct: 28,
      cloudBaseFt: 3300,
      humidityPct: 54,
      windMph: 8,
      windGustMph: 12,
      windDirDeg: 250,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    irvine: {
      tempF: 72.4,
      feelsLikeF: 72.0,
      rainInPerHr: 0,
      rainProbPct: 5,
      cloudCoverPct: 30,
      cloudBaseFt: 3150,
      humidityPct: 56,
      windMph: 7,
      windGustMph: 12,
      windDirDeg: 248,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "fullerton-brea": {
      tempF: 75.5,
      feelsLikeF: 74.9,
      rainInPerHr: 0,
      rainProbPct: 5,
      cloudCoverPct: 20,
      cloudBaseFt: 3900,
      humidityPct: 48,
      windMph: 7,
      windGustMph: 12,
      windDirDeg: 260,
      condition: "Mostly Clear",
      weatherCode: 1,
    },
    "yorba-linda": {
      tempF: 76.8,
      feelsLikeF: 76.1,
      rainInPerHr: 0,
      rainProbPct: 4,
      cloudCoverPct: 16,
      cloudBaseFt: 4300,
      humidityPct: 43,
      windMph: 8,
      windGustMph: 14,
      windDirDeg: 245,
      condition: "Mostly Clear",
      weatherCode: 1,
    },
    "mission-viejo-rsm": {
      tempF: 74.2,
      feelsLikeF: 73.4,
      rainInPerHr: 0,
      rainProbPct: 6,
      cloudCoverPct: 22,
      cloudBaseFt: 3800,
      humidityPct: 47,
      windMph: 8,
      windGustMph: 14,
      windDirDeg: 240,
      condition: "Mostly Clear",
      weatherCode: 1,
    },
    "santiago-peak": {
      tempF: 54.6,
      feelsLikeF: 51.8,
      rainInPerHr: 0,
      rainProbPct: 12,
      cloudCoverPct: 18,
      cloudBaseFt: 6200,
      humidityPct: 39,
      windMph: 13,
      windGustMph: 22,
      windDirDeg: 255,
      condition: "Mostly Clear",
      weatherCode: 1,
    },
  },
  pacific_rainstorm: {
    "seal-beach": {
      tempF: 57.2,
      feelsLikeF: 54.4,
      rainInPerHr: 0.12,
      rainProbPct: 86,
      cloudCoverPct: 95,
      cloudBaseFt: 1650,
      humidityPct: 89,
      windMph: 17,
      windGustMph: 28,
      windDirDeg: 225,
      condition: "Light Rain",
      weatherCode: 61,
    },
    "huntington-beach": {
      tempF: 57.6,
      feelsLikeF: 54.8,
      rainInPerHr: 0.11,
      rainProbPct: 85,
      cloudCoverPct: 96,
      cloudBaseFt: 1600,
      humidityPct: 90,
      windMph: 18,
      windGustMph: 29,
      windDirDeg: 222,
      condition: "Light Rain",
      weatherCode: 61,
    },
    "newport-beach": {
      tempF: 57.9,
      feelsLikeF: 55.2,
      rainInPerHr: 0.14,
      rainProbPct: 88,
      cloudCoverPct: 97,
      cloudBaseFt: 1550,
      humidityPct: 91,
      windMph: 17,
      windGustMph: 28,
      windDirDeg: 220,
      condition: "Light Rain",
      weatherCode: 61,
    },
    "laguna-beach": {
      tempF: 57.4,
      feelsLikeF: 54.9,
      rainInPerHr: 0.18,
      rainProbPct: 92,
      cloudCoverPct: 98,
      cloudBaseFt: 1450,
      humidityPct: 93,
      windMph: 16,
      windGustMph: 27,
      windDirDeg: 215,
      condition: "Moderate Rain",
      weatherCode: 63,
    },
    "san-clemente": {
      tempF: 56.8,
      feelsLikeF: 54.2,
      rainInPerHr: 0.16,
      rainProbPct: 90,
      cloudCoverPct: 96,
      cloudBaseFt: 1500,
      humidityPct: 91,
      windMph: 15,
      windGustMph: 26,
      windDirDeg: 218,
      condition: "Moderate Rain",
      weatherCode: 63,
    },
    anaheim: {
      tempF: 56.4,
      feelsLikeF: 53.7,
      rainInPerHr: 0.24,
      rainProbPct: 94,
      cloudCoverPct: 98,
      cloudBaseFt: 1500,
      humidityPct: 92,
      windMph: 13,
      windGustMph: 23,
      windDirDeg: 228,
      condition: "Moderate Rain",
      weatherCode: 63,
    },
    "santa-ana": {
      tempF: 56.9,
      feelsLikeF: 54.1,
      rainInPerHr: 0.26,
      rainProbPct: 95,
      cloudCoverPct: 99,
      cloudBaseFt: 1450,
      humidityPct: 93,
      windMph: 14,
      windGustMph: 24,
      windDirDeg: 225,
      condition: "Moderate Rain",
      weatherCode: 63,
    },
    irvine: {
      tempF: 56.5,
      feelsLikeF: 53.8,
      rainInPerHr: 0.29,
      rainProbPct: 96,
      cloudCoverPct: 99,
      cloudBaseFt: 1400,
      humidityPct: 94,
      windMph: 14,
      windGustMph: 25,
      windDirDeg: 222,
      condition: "Moderate Rain",
      weatherCode: 63,
    },
    "fullerton-brea": {
      tempF: 55.1,
      feelsLikeF: 52.3,
      rainInPerHr: 0.34,
      rainProbPct: 97,
      cloudCoverPct: 100,
      cloudBaseFt: 1350,
      humidityPct: 94,
      windMph: 14,
      windGustMph: 25,
      windDirDeg: 230,
      condition: "Moderate Rain",
      weatherCode: 63,
    },
    "yorba-linda": {
      tempF: 54.8,
      feelsLikeF: 51.9,
      rainInPerHr: 0.38,
      rainProbPct: 98,
      cloudCoverPct: 100,
      cloudBaseFt: 1300,
      humidityPct: 95,
      windMph: 15,
      windGustMph: 27,
      windDirDeg: 228,
      condition: "Heavy Rain",
      weatherCode: 65,
    },
    "mission-viejo-rsm": {
      tempF: 53.6,
      feelsLikeF: 50.2,
      rainInPerHr: 0.49,
      rainProbPct: 99,
      cloudCoverPct: 100,
      cloudBaseFt: 1200,
      humidityPct: 96,
      windMph: 17,
      windGustMph: 31,
      windDirDeg: 220,
      condition: "Heavy Rain",
      weatherCode: 65,
    },
    "santiago-peak": {
      tempF: 41.8,
      feelsLikeF: 32.5,
      rainInPerHr: 0.78,
      rainProbPct: 100,
      cloudCoverPct: 100,
      cloudBaseFt: 1050,
      humidityPct: 98,
      windMph: 28,
      windGustMph: 48,
      windDirDeg: 225,
      condition: "Heavy Rain",
      weatherCode: 65,
    },
  },
  marine_layer: {
    "seal-beach": {
      tempF: 61.5,
      feelsLikeF: 60.4,
      rainInPerHr: 0.03,
      rainProbPct: 68,
      cloudCoverPct: 96,
      cloudBaseFt: 900,
      humidityPct: 91,
      windMph: 9,
      windGustMph: 14,
      windDirDeg: 275,
      condition: "Coastal Drizzle",
      weatherCode: 53,
    },
    "huntington-beach": {
      tempF: 61.8,
      feelsLikeF: 60.6,
      rainInPerHr: 0.04,
      rainProbPct: 72,
      cloudCoverPct: 98,
      cloudBaseFt: 850,
      humidityPct: 92,
      windMph: 10,
      windGustMph: 15,
      windDirDeg: 270,
      condition: "Coastal Drizzle",
      weatherCode: 53,
    },
    "newport-beach": {
      tempF: 62.2,
      feelsLikeF: 61.2,
      rainInPerHr: 0.03,
      rainProbPct: 66,
      cloudCoverPct: 95,
      cloudBaseFt: 950,
      humidityPct: 90,
      windMph: 9,
      windGustMph: 13,
      windDirDeg: 268,
      condition: "Coastal Drizzle",
      weatherCode: 53,
    },
    "laguna-beach": {
      tempF: 62.6,
      feelsLikeF: 61.8,
      rainInPerHr: 0.05,
      rainProbPct: 74,
      cloudCoverPct: 97,
      cloudBaseFt: 880,
      humidityPct: 93,
      windMph: 8,
      windGustMph: 12,
      windDirDeg: 260,
      condition: "Coastal Drizzle",
      weatherCode: 53,
    },
    "san-clemente": {
      tempF: 63.1,
      feelsLikeF: 62.3,
      rainInPerHr: 0.02,
      rainProbPct: 65,
      cloudCoverPct: 92,
      cloudBaseFt: 1100,
      humidityPct: 88,
      windMph: 8,
      windGustMph: 13,
      windDirDeg: 255,
      condition: "Light Drizzle",
      weatherCode: 51,
    },
    anaheim: {
      tempF: 69.2,
      feelsLikeF: 68.8,
      rainInPerHr: 0,
      rainProbPct: 12,
      cloudCoverPct: 45,
      cloudBaseFt: 1350,
      humidityPct: 68,
      windMph: 6,
      windGustMph: 10,
      windDirDeg: 265,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "santa-ana": {
      tempF: 67.4,
      feelsLikeF: 67.0,
      rainInPerHr: 0,
      rainProbPct: 18,
      cloudCoverPct: 62,
      cloudBaseFt: 1200,
      humidityPct: 74,
      windMph: 7,
      windGustMph: 11,
      windDirDeg: 260,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    irvine: {
      tempF: 66.8,
      feelsLikeF: 66.3,
      rainInPerHr: 0,
      rainProbPct: 22,
      cloudCoverPct: 66,
      cloudBaseFt: 1180,
      humidityPct: 76,
      windMph: 7,
      windGustMph: 12,
      windDirDeg: 258,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "fullerton-brea": {
      tempF: 71.8,
      feelsLikeF: 71.4,
      rainInPerHr: 0,
      rainProbPct: 8,
      cloudCoverPct: 30,
      cloudBaseFt: 1500,
      humidityPct: 60,
      windMph: 6,
      windGustMph: 10,
      windDirDeg: 265,
      condition: "Partly Cloudy",
      weatherCode: 2,
    },
    "yorba-linda": {
      tempF: 74.6,
      feelsLikeF: 74.1,
      rainInPerHr: 0,
      rainProbPct: 4,
      cloudCoverPct: 18,
      cloudBaseFt: 1600,
      humidityPct: 50,
      windMph: 6,
      windGustMph: 11,
      windDirDeg: 255,
      condition: "Mostly Clear",
      weatherCode: 1,
    },
    "mission-viejo-rsm": {
      tempF: 75.4,
      feelsLikeF: 74.8,
      rainInPerHr: 0,
      rainProbPct: 3,
      cloudCoverPct: 14,
      cloudBaseFt: 1550,
      humidityPct: 46,
      windMph: 7,
      windGustMph: 12,
      windDirDeg: 250,
      condition: "Mostly Clear",
      weatherCode: 1,
    },
    "santiago-peak": {
      tempF: 73.8,
      feelsLikeF: 71.9,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 6,
      cloudBaseFt: 8500,
      humidityPct: 22,
      windMph: 9,
      windGustMph: 15,
      windDirDeg: 320,
      condition: "Clear Sky",
      weatherCode: 0,
    },
  },
  santa_ana_winds: {
    "seal-beach": {
      tempF: 79.4,
      feelsLikeF: 77.5,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 4,
      cloudBaseFt: 12000,
      humidityPct: 16,
      windMph: 16,
      windGustMph: 26,
      windDirDeg: 45,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "huntington-beach": {
      tempF: 80.2,
      feelsLikeF: 78.2,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 3,
      cloudBaseFt: 12000,
      humidityPct: 15,
      windMph: 17,
      windGustMph: 28,
      windDirDeg: 48,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "newport-beach": {
      tempF: 80.8,
      feelsLikeF: 78.8,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 2,
      cloudBaseFt: 12000,
      humidityPct: 14,
      windMph: 18,
      windGustMph: 30,
      windDirDeg: 50,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "laguna-beach": {
      tempF: 81.5,
      feelsLikeF: 79.4,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 2,
      cloudBaseFt: 12000,
      humidityPct: 14,
      windMph: 16,
      windGustMph: 29,
      windDirDeg: 52,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "san-clemente": {
      tempF: 79.8,
      feelsLikeF: 77.9,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 4,
      cloudBaseFt: 12000,
      humidityPct: 16,
      windMph: 15,
      windGustMph: 26,
      windDirDeg: 55,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    anaheim: {
      tempF: 84.2,
      feelsLikeF: 81.8,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 1,
      cloudBaseFt: 12000,
      humidityPct: 11,
      windMph: 21,
      windGustMph: 36,
      windDirDeg: 45,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "santa-ana": {
      tempF: 83.6,
      feelsLikeF: 81.2,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 2,
      cloudBaseFt: 12000,
      humidityPct: 12,
      windMph: 22,
      windGustMph: 38,
      windDirDeg: 42,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    irvine: {
      tempF: 82.9,
      feelsLikeF: 80.5,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 2,
      cloudBaseFt: 12000,
      humidityPct: 12,
      windMph: 23,
      windGustMph: 39,
      windDirDeg: 46,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "fullerton-brea": {
      tempF: 84.8,
      feelsLikeF: 82.2,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 1,
      cloudBaseFt: 12000,
      humidityPct: 10,
      windMph: 24,
      windGustMph: 41,
      windDirDeg: 40,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "yorba-linda": {
      tempF: 85.4,
      feelsLikeF: 82.6,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 0,
      cloudBaseFt: 12000,
      humidityPct: 9,
      windMph: 31,
      windGustMph: 54,
      windDirDeg: 38,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "mission-viejo-rsm": {
      tempF: 82.1,
      feelsLikeF: 79.4,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 0,
      cloudBaseFt: 12000,
      humidityPct: 10,
      windMph: 28,
      windGustMph: 49,
      windDirDeg: 44,
      condition: "Clear Sky",
      weatherCode: 0,
    },
    "santiago-peak": {
      tempF: 61.2,
      feelsLikeF: 55.4,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 0,
      cloudBaseFt: 14000,
      humidityPct: 9,
      windMph: 34,
      windGustMph: 55,
      windDirDeg: 36,
      condition: "Clear Sky",
      weatherCode: 0,
    },
  },
};

function buildReadings(scenarioId: WeatherScenarioId): WeatherStationReading[] {
  const presets = SCENARIO_PRESETS[scenarioId];
  return OC_WEATHER_STATIONS.map((station) => {
    const p = presets[station.id] ?? {
      tempF: 68,
      feelsLikeF: 68,
      rainInPerHr: 0,
      rainProbPct: 10,
      cloudCoverPct: 30,
      cloudBaseFt: 2800,
      humidityPct: 55,
      windMph: 8,
      windGustMph: 14,
      windDirDeg: 250,
      condition: "Partly Cloudy",
      weatherCode: 2,
    };
    return {
      ...station,
      tempF: p.tempF,
      feelsLikeF: p.feelsLikeF,
      rainInPerHr: p.rainInPerHr,
      rainProbPct: p.rainProbPct,
      cloudCoverPct: p.cloudCoverPct,
      cloudBaseFt: p.cloudBaseFt,
      humidityPct: p.humidityPct,
      windMph: p.windMph,
      windGustMph: p.windGustMph,
      windDirDeg: p.windDirDeg,
      windDirLabel: degreesToCompass(p.windDirDeg),
      condition: p.condition,
      isRaining: isStationRaining(p.rainInPerHr, p.rainProbPct),
      weatherCode: p.weatherCode,
    };
  });
}

export function getScenarioWeatherSnapshot(
  scenarioId: WeatherScenarioId,
): WeatherSnapshot {
  const meta = WEATHER_SCENARIO_META[scenarioId];
  const stations = buildReadings(scenarioId);
  const updatedAt = new Date().toISOString();

  if (scenarioId === "pacific_rainstorm") {
    return {
      scenarioId,
      source: "scenario",
      label: meta.label,
      summary:
        "Atmospheric river pushing SW moisture across OC: 0.11–0.18 in/hr along the coast, 0.24–0.38 in/hr inland basin, and heavy 0.49–0.78 in/hr orographic rain over RSM foothills and Santiago Peak.",
      updatedAt,
      stations,
      highElevationAlert:
        "Heavy orographic rain (0.78 in/hr) and 48 mph gusts on Santiago Peak · Saddleback High. Low visibility and runoff risk in Silverado & Trabuco canyons.",
    };
  }

  if (scenarioId === "marine_layer") {
    return {
      scenarioId,
      source: "scenario",
      label: meta.label,
      summary:
        "Deep coastal stratus (850–1,350 ft) with patchy drizzle from Seal Beach to San Clemente, brightening inland, while Santiago Peak (5,689 ft) sits crystal clear & 74°F above the marine inversion.",
      updatedAt,
      stations,
      highElevationAlert:
        "Strong temperature inversion: Santiago Peak is warm, dry (22% RH), and clear above the ~1,300 ft coastal cloud deck.",
    };
  }

  if (scenarioId === "santa_ana_winds") {
    return {
      scenarioId,
      source: "scenario",
      label: meta.label,
      summary:
        "Dry offshore NE flow driving 49–55 mph canyon gusts across Yorba Linda, Santa Ana Canyon, RSM Foothills, and Saddleback with 9–16% relative humidity and clear skies countywide.",
      updatedAt,
      stations,
      highElevationAlert:
        "Critical offshore wind gusts (up to 55 mph) and 9% humidity across Santiago Peak, Santa Ana Canyon, and foothill corridors.",
    };
  }

  return {
    scenarioId: "live",
    source: "fallback-climatology",
    label: "Orange County Climatology Baseline",
    summary:
      "Using offline OC climatology fallback (mild 65–68°F coastal breeze, 72–77°F inland valleys, crisp 55°F at Santiago Peak) until live Open-Meteo telemetry responds.",
    updatedAt,
    stations,
  };
}

function approxDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const midLatRad = (((lat1 + lat2) * 0.5) * Math.PI) / 180;
  const dy = (lat1 - lat2) * 111.32;
  const dx = (lng1 - lng2) * 111.32 * Math.cos(midLatRad);
  return Math.hypot(dx, dy);
}

/** Less cover than this, with no rain, is no cloud deck: the map draws no clouds and the page names no base. */
export const CLOUD_DECK_MIN_PCT = 28;

/**
 * Where the clouds are for someone standing at `groundFt`. A base height is worked out from warmth and damp alone, so there is
 * one even under a clear sky: only trust it when there are clouds.
 */
export function cloudDeckAt(
  sky: { cloudCoverPct: number; cloudBaseFt: number; isRaining: boolean },
  groundFt: number,
): "none" | "above" | "inside" {
  if (sky.cloudCoverPct < CLOUD_DECK_MIN_PCT && !sky.isRaining) return "none";
  return sky.cloudBaseFt <= groundFt ? "inside" : "above";
}

/** The page's one short line about the cloud deck. */
export function cloudDeckText(sky: Parameters<typeof cloudDeckAt>[0], groundFt: number): string {
  const deck = cloudDeckAt(sky, groundFt);
  if (deck === "none") return "No cloud deck";
  return deck === "inside" ? "In cloud deck" : `Base ${Math.round(sky.cloudBaseFt).toLocaleString("en-US")} ft`;
}

function deriveConditionFromSample(
  rainInPerHr: number,
  rainProbPct: number,
  cloudCoverPct: number,
  fallback: string,
): string {
  const intensity = classifyRainIntensity(rainInPerHr);
  if (intensity === "heavy") return "Heavy Rain";
  if (intensity === "moderate") return "Moderate Rain";
  if (intensity === "light") return "Light Rain";
  if (intensity === "drizzle") return "Coastal Drizzle";
  if (rainProbPct >= 65 && rainInPerHr > 0.005) return "Light Drizzle";
  if (cloudCoverPct >= 88) return "Overcast";
  if (cloudCoverPct >= 62) return "Mostly Cloudy";
  if (cloudCoverPct >= CLOUD_DECK_MIN_PCT) return "Partly Cloudy";
  if (cloudCoverPct >= 10) return "Mostly Clear";
  if (cloudCoverPct < 10) return "Clear Sky";
  return fallback;
}

export function interpolateWeatherAt(
  lat: number,
  lng: number,
  elevFt: number,
  snapshot: WeatherSnapshot,
): LocalWeatherSample {
  const stations = snapshot.stations;
  if (stations.length === 0) {
    return {
      tempF: 70,
      feelsLikeF: 70,
      rainInPerHr: 0,
      rainProbPct: 0,
      cloudCoverPct: 20,
      cloudBaseFt: 3500,
      humidityPct: 55,
      windMph: 8,
      windGustMph: 12,
      windDirDeg: 250,
      windDirLabel: "W",
      condition: "Partly Cloudy",
      isRaining: false,
      rainIntensity: "none",
      nearestStationName: "Orange County",
    };
  }

  const isMarine = snapshot.scenarioId === "marine_layer";
  const isStorm = snapshot.scenarioId === "pacific_rainstorm";
  const elevScaleFt = isMarine ? 900 : 1650;

  let weightSum = 0;
  let weightedElevFt = 0;
  let weightedTempF = 0;
  let weightedFeelsDelta = 0;
  let weightedRain = 0;
  let weightedRainProb = 0;
  let weightedCloud = 0;
  let weightedCloudBase = 0;
  let weightedHumidity = 0;
  let weightedWind = 0;
  let weightedGust = 0;
  let windSin = 0;
  let windCos = 0;

  let nearestStation = stations[0]!;
  let nearestDistKm = Number.POSITIVE_INFINITY;

  for (const s of stations) {
    const distKm = approxDistanceKm(lat, lng, s.lat, s.lng);
    if (distKm < nearestDistKm) {
      nearestDistKm = distKm;
      nearestStation = s;
    }

    const elevDiffFt = Math.abs(elevFt - s.elevationFt);
    const spatialW = 1 / (distKm * distKm + 2.2);
    const elevW = 1 / (1 + (elevDiffFt / elevScaleFt) ** 2);
    const w = distKm < 0.05 && elevDiffFt < 50 ? 1000 : spatialW * elevW;

    weightSum += w;
    weightedElevFt += w * s.elevationFt;
    weightedTempF += w * s.tempF;
    weightedFeelsDelta += w * (s.feelsLikeF - s.tempF);
    weightedRain += w * s.rainInPerHr;
    weightedRainProb += w * s.rainProbPct;
    weightedCloud += w * s.cloudCoverPct;
    weightedCloudBase += w * s.cloudBaseFt;
    weightedHumidity += w * s.humidityPct;
    weightedWind += w * s.windMph;
    weightedGust += w * s.windGustMph;

    const rad = (s.windDirDeg * Math.PI) / 180;
    windSin += w * Math.sin(rad);
    windCos += w * Math.cos(rad);
  }

  const invW = weightSum > 0 ? 1 / weightSum : 1;
  const baseElevFt = weightedElevFt * invW;
  let tempF = weightedTempF * invW;
  const feelsDelta = weightedFeelsDelta * invW;
  let rainInPerHr = Math.max(0, weightedRain * invW);
  let rainProbPct = clamp(weightedRainProb * invW, 0, 100);
  let cloudCoverPct = clamp(weightedCloud * invW, 0, 100);
  const cloudBaseFt = Math.max(400, Math.round(weightedCloudBase * invW));
  let humidityPct = clamp(weightedHumidity * invW, 5, 100);
  const windMph = Math.max(0, weightedWind * invW);
  const windGustMph = Math.max(windMph, weightedGust * invW);
  const rawDeg = (Math.atan2(windSin, windCos) * 180) / Math.PI;
  const windDirDeg = Math.round(((rawDeg % 360) + 360) % 360);

  // Elevation lapse-rate temperature adjustment (-3.5°F per 1,000 ft normally).
  const elevDeltaKft = (elevFt - baseElevFt) / 1000;
  if (isMarine && elevFt < 1800) {
    // Coastal marine inversion: minimal cooling below 900 ft, warming above stratus top.
    if (baseElevFt < 1800) {
      if (elevFt <= 900) {
        tempF += clamp(elevDeltaKft * -1.0, -2.5, 2.5);
      } else {
        const inversionRise = clamp((elevFt - 900) / 900, 0, 1);
        tempF += clamp(inversionRise * 3.5 + elevDeltaKft * 0.4, -2, 8);
      }
    }
    if (elevFt > 1400) {
      const clearFactor = clamp((elevFt - 1400) / 900, 0, 1);
      cloudCoverPct *= 1 - clearFactor * 0.72;
      humidityPct = Math.max(20, humidityPct - clearFactor * 36);
      rainInPerHr *= 1 - clearFactor * 0.9;
      rainProbPct *= 1 - clearFactor * 0.85;
    }
  } else {
    tempF += clamp(elevDeltaKft * -3.5, -22, 22);
  }

  // Orographic rainfall enhancement above 1,200 ft during active rain regimes.
  if ((isStorm || snapshot.scenarioId === "live") && rainInPerHr > 0.04) {
    const upliftBaseFt = Math.max(1200, baseElevFt);
    if (elevFt > upliftBaseFt) {
      const boostFactor = clamp((elevFt - upliftBaseFt) / 4500, 0, 1) * 0.42;
      rainInPerHr *= 1 + boostFactor;
      rainProbPct = clamp(rainProbPct + boostFactor * 18, 0, 100);
      humidityPct = clamp(humidityPct + boostFactor * 12, 5, 100);
    }
  }

  tempF = round1(tempF);
  let feelsLikeF = tempF + feelsDelta;
  if (tempF <= 50 && windMph >= 3) {
    const windChill =
      35.74 +
      0.6215 * tempF -
      35.75 * windMph ** 0.16 +
      0.4275 * tempF * windMph ** 0.16;
    feelsLikeF = Math.min(feelsLikeF, windChill);
  }

  const roundedRain = round2(rainInPerHr);
  const roundedRainProb = Math.round(rainProbPct);
  const roundedCloud = Math.round(cloudCoverPct);
  const rainIntensity = classifyRainIntensity(roundedRain);
  const isRaining = isStationRaining(roundedRain, roundedRainProb);
  const condition = deriveConditionFromSample(
    roundedRain,
    roundedRainProb,
    roundedCloud,
    nearestStation.condition,
  );

  return {
    tempF,
    feelsLikeF: round1(feelsLikeF),
    rainInPerHr: roundedRain,
    rainProbPct: roundedRainProb,
    cloudCoverPct: roundedCloud,
    cloudBaseFt,
    humidityPct: Math.round(humidityPct),
    windMph: round1(windMph),
    windGustMph: round1(windGustMph),
    windDirDeg,
    windDirLabel: degreesToCompass(windDirDeg),
    condition,
    isRaining,
    rainIntensity,
    nearestStationName: nearestStation.name,
  };
}

export function getRainingStations(
  snapshot: WeatherSnapshot,
): WeatherStationReading[] {
  return snapshot.stations
    .filter((s) => s.isRaining)
    .sort((a, b) => b.rainInPerHr - a.rainInPerHr);
}
