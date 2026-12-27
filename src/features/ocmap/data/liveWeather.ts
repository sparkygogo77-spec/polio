/** Reading Open-Meteo's answer into the map's station readings. No network and no server, so Node can test it. */
import type { WeatherStationDef, WeatherStationReading } from "../types.ts";
import { degreesToCompass, wmoCodeToCondition } from "./weather.ts";

const METERS_TO_FEET = 3.28084;

interface OpenMeteoCurrent {
  time?: string;
  /** Seconds the rain amounts below cover: 900, a quarter of an hour. */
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

export interface OpenMeteoLocationPayload {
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

const DEFAULT_INTERVAL_S = 900;

/** Open-Meteo gives the rain that fell in the last `intervalS` seconds; the map shows inches per hour. */
export function rainRateInPerHr(amountIn: unknown, intervalS: unknown): number {
  const interval = asFinite(intervalS, DEFAULT_INTERVAL_S);
  const seconds = interval >= 60 && interval <= 86400 ? interval : DEFAULT_INTERVAL_S;
  return (Math.max(0, asFinite(amountIn, 0)) * 3600) / seconds;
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

export function parseOpenMeteoStation(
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
  const rainInPerHr = round2(rainRateInPerHr(Math.max(rainVal, precipVal), current.interval));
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
