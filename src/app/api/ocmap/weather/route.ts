import { NextRequest, NextResponse } from "next/server";
import {
  OC_WEATHER_STATIONS,
  getScenarioWeatherSnapshot,
} from "@/features/ocmap/data/weather";
import {
  parseOpenMeteoStation,
  type OpenMeteoLocationPayload,
} from "@/features/ocmap/data/liveWeather";
import type {
  WeatherScenarioId,
  WeatherSnapshot,
  WeatherStationReading,
} from "@/features/ocmap/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 10 * 60 * 1000;

let cachedLive: { expiresAt: number; payload: WeatherSnapshot } | null = null;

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
