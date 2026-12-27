import { NextRequest, NextResponse } from "next/server";
import {
  OC_WEATHER_STATIONS,
  degreesToCompass,
  getScenarioWeatherSnapshot,
  wmoCodeToCondition,
} from "@/features/ocmap/data/weather";
import type {
  WeatherScenarioId,
  WeatherSnapshot,
  WeatherStationDef,
  WeatherStationReading,
} from "@/features/ocmap/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 10 * 60 * 1000;
const METERS_TO_FEET = 3.28084;

let cachedLive: { expiresAt: number; payload: WeatherSnapshot } | null = null;

interface OpenMeteoCurrent {
  time?: string;
  /** Seconds the rain below was counted over: a quarter hour (900), not an hour. */
  interval?: number;
  temperature_2m?: number;
  relative_humidity_2m?: number;
  apparent_temperature?: number;
  precipitation?: number;
  rain?: number;
  weather_code?: number;
  cloud_cover?: number;
  wind_speed_10m?: number;
  wind_direction_10m?: number;
  wind_gusts_10m?: number;
}

interface OpenMeteoHourly {
  time?: string[];
  precipitation_probability?: Array<number | null>;
}

interface OpenMeteoLocationPayload {
  elevation?: number;
  current?: OpenMeteoCurrent;
  hourly?: OpenMeteoHourly;
}

function asFinite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function estimateDewpointF(tempF: number, humidityPct: number): number {
  const tempC = ((tempF - 32) * 5) / 9;
  const rh = Math.min(100, Math.max(1, humidityPct));
  const a = 17.625;
  const b = 243.04;
  const alpha = Math.log(rh / 100) + (a * tempC) / (b + tempC);
  const dewC = (b * alpha) / (a - alpha);
  return (dewC * 9) / 5 + 32;
}

function estimateCloudBaseFt(tempF: number, humidityPct: number): number {
  const dewpointF = estimateDewpointF(tempF, humidityPct);
  const spreadF = Math.max(0, tempF - dewpointF);
  return Math.max(400, Math.round(spreadF * 222));
}

function extractCurrentRainProb(
  currentTime: string | undefined,
  hourly: OpenMeteoHourly | undefined,
): number {
  const probs = hourly?.precipitation_probability;
  if (!Array.isArray(probs) || probs.length === 0) return 0;

  const times = hourly?.time;
  if (currentTime && Array.isArray(times) && times.length === probs.length) {
    const hourPrefix = currentTime.slice(0, 13);
    const matchedIdx = times.findIndex((t) => t.slice(0, 13) === hourPrefix);
    if (matchedIdx >= 0) {
      return Math.min(100, Math.max(0, Math.round(asFinite(probs[matchedIdx], 0))));
    }
  }

  return Math.min(100, Math.max(0, Math.round(asFinite(probs[0], 0))));
}

function parseOpenMeteoStation(
  station: WeatherStationDef,
  payload: OpenMeteoLocationPayload,
): WeatherStationReading | null {
  const current = payload.current;
  if (!current || typeof current !== "object") return null;
  if (typeof current.temperature_2m !== "number" || !Number.isFinite(current.temperature_2m)) {
    return null;
  }

  const gridElevFt =
    typeof payload.elevation === "number" && Number.isFinite(payload.elevation)
      ? payload.elevation * METERS_TO_FEET
      : station.elevationFt;

  // Environmental lapse adjustment when the DEM cell elevation differs from the true peak/station elevation.
  const elevDiffKft = (station.elevationFt - gridElevFt) / 1000;
  const tempAdjustF = Math.max(-22, Math.min(12, elevDiffKft * -3.5));

  const tempF = round1(current.temperature_2m + tempAdjustF);
  const rawFeels = asFinite(current.apparent_temperature, current.temperature_2m);
  const feelsLikeF = round1(rawFeels + tempAdjustF);
  const humidityPct = Math.min(
    100,
    Math.max(5, Math.round(asFinite(current.relative_humidity_2m, 55))),
  );
  const rainVal = asFinite(current.rain, 0);
  const precipVal = asFinite(current.precipitation, 0);
  const countedS = asFinite(current.interval, 0) > 0 ? asFinite(current.interval, 0) : 900;
  const rainInPerHr = round2((Math.max(0, rainVal, precipVal) * 3600) / countedS);
  const rainProbPct = extractCurrentRainProb(current.time, payload.hourly);
  const cloudCoverPct = Math.min(
    100,
    Math.max(0, Math.round(asFinite(current.cloud_cover, 0))),
  );
  const windMph = round1(Math.max(0, asFinite(current.wind_speed_10m, 0)));
  const windGustMph = round1(
    Math.max(windMph, asFinite(current.wind_gusts_10m, windMph)),
  );
  const rawDir = asFinite(current.wind_direction_10m, 0);
  const windDirDeg = Math.round(((rawDir % 360) + 360) % 360);
  const weatherCode = Math.round(asFinite(current.weather_code, 0));
  const cloudBaseFt = estimateCloudBaseFt(tempF, humidityPct);
  const isRaining = rainInPerHr >= 0.015 || (rainProbPct >= 65 && rainInPerHr > 0.005);

  return {
    ...station,
    tempF,
    feelsLikeF,
    rainInPerHr,
    rainProbPct,
    cloudCoverPct,
    cloudBaseFt,
    humidityPct,
    windMph,
    windGustMph,
    windDirDeg,
    windDirLabel: degreesToCompass(windDirDeg),
    condition: wmoCodeToCondition(weatherCode),
    isRaining,
    weatherCode,
  };
}

function buildLiveSummary(stations: WeatherStationReading[]): {
  summary: string;
  highElevationAlert?: string;
} {
  const temps = stations.map((s) => s.tempF);
  const minTemp = Math.round(Math.min(...temps));
  const maxTemp = Math.round(Math.max(...temps));
  const raining = stations.filter((s) => s.isRaining);
  const maxGust = Math.round(Math.max(...stations.map((s) => s.windGustMph)));
  const peak = stations.find((s) => s.id === "santiago-peak");

  const rainNote =
    raining.length === 0
      ? "dry countywide"
      : `${raining.length} of ${stations.length} stations reporting active rain`;

  const summary = `Live Open-Meteo telemetry across 12 Orange County stations: ${minTemp}°F–${maxTemp}°F, ${rainNote}, peak gusts ${maxGust} mph.`;

  if (peak && (peak.rainInPerHr >= 0.25 || peak.windGustMph >= 35)) {
    const parts: string[] = [];
    if (peak.rainInPerHr >= 0.25) {
      parts.push(`${peak.rainInPerHr.toFixed(2)} in/hr rain`);
    }
    if (peak.windGustMph >= 35) {
      parts.push(`${Math.round(peak.windGustMph)} mph gusts`);
    }
    return {
      summary,
      highElevationAlert: `Santiago Peak (${peak.tempF.toFixed(0)}°F): ${parts.join(" and ")} observed at elevation.`,
    };
  }

  return { summary };
}

function buildOpenMeteoUrl(): string {
  const lats = OC_WEATHER_STATIONS.map((s) => s.lat.toFixed(4)).join(",");
  const lngs = OC_WEATHER_STATIONS.map((s) => s.lng.toFixed(4)).join(",");
  const params = new URLSearchParams({
    latitude: lats,
    longitude: lngs,
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m",
    hourly: "precipitation_probability",
    forecast_days: "1",
    temperature_unit: "fahrenheit",
    wind_speed_unit: "mph",
    precipitation_unit: "inch",
    timezone: "America/Los_Angeles",
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

function parseScenarioParam(value: string | null): WeatherScenarioId | null {
  if (
    value === "pacific_rainstorm" ||
    value === "marine_layer" ||
    value === "santa_ana_winds"
  ) {
    return value;
  }
  return null;
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const requestedScenario = parseScenarioParam(url.searchParams.get("scenario"));
  if (requestedScenario) {
    return NextResponse.json(getScenarioWeatherSnapshot(requestedScenario), {
      headers: { "cache-control": "no-store" },
    });
  }

  const forceRefresh = url.searchParams.get("refresh") === "1";
  const now = Date.now();
  if (!forceRefresh && cachedLive && cachedLive.expiresAt > now) {
    return NextResponse.json(cachedLive.payload, {
      headers: { "cache-control": "public, max-age=120" },
    });
  }

  try {
    const response = await fetch(buildOpenMeteoUrl(), {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
      headers: { accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const rawData: unknown = await response.json();
    const list: OpenMeteoLocationPayload[] = Array.isArray(rawData)
      ? (rawData as OpenMeteoLocationPayload[])
      : rawData && typeof rawData === "object"
        ? [rawData as OpenMeteoLocationPayload]
        : [];

    if (list.length < OC_WEATHER_STATIONS.length) {
      throw new Error(
        `Unexpected Open-Meteo station count: ${list.length}/${OC_WEATHER_STATIONS.length}`,
      );
    }

    const stations: WeatherStationReading[] = [];
    for (let i = 0; i < OC_WEATHER_STATIONS.length; i++) {
      const def = OC_WEATHER_STATIONS[i];
      const item = list[i];
      if (!def || !item) {
        throw new Error(`Missing station payload at index ${i}`);
      }
      const parsed = parseOpenMeteoStation(def, item);
      if (!parsed) {
        throw new Error(`Malformed Open-Meteo payload for ${def.id}`);
      }
      stations.push(parsed);
    }

    const { summary, highElevationAlert } = buildLiveSummary(stations);
    const snapshot: WeatherSnapshot = {
      scenarioId: "live",
      source: "live-open-meteo",
      label: "Live Hyperlocal Telemetry",
      summary,
      updatedAt: new Date().toISOString(),
      stations,
      highElevationAlert,
    };

    cachedLive = {
      expiresAt: now + CACHE_TTL_MS,
      payload: snapshot,
    };

    return NextResponse.json(snapshot, {
      headers: { "cache-control": "public, max-age=120" },
    });
  } catch {
    const fallback = getScenarioWeatherSnapshot("live");
    const responsePayload: WeatherSnapshot = {
      ...fallback,
      source: "fallback-climatology",
      summary:
        "Live Open-Meteo telemetry is temporarily unavailable; showing realistic OC coastal-to-mountain climatology fallback.",
    };
    return NextResponse.json(responsePayload, {
      headers: { "cache-control": "no-store" },
    });
  }
}
