#!/usr/bin/env node
/**
 * Orange County 3D Terrain, Weather & Population Learning Studio verification.
 *
 * Run:
 *   node --import ./tests/lib/ts-resolve.mjs tests/ocmap-learning.mjs
 *
 * Covers:
 *   src/features/ocmap/data/terrain.ts
 *   src/features/ocmap/data/cities.ts
 *   src/features/ocmap/data/zips.ts
 *   src/features/ocmap/data/weather.ts
 *   src/features/ocmap/index.ts
 *   src/features/ocmap/scene.ts, with a stand-in for the graphics card, and its helpers (wind, palette, relief, framing, weatherFx)
 */
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import * as THREE from "three";

import {
  EXTENDED_COASTLINE,
  OC_BOUNDS,
  OC_COASTLINE_POINTS,
  OC_COUNTY_POLYGON,
  OC_FREEWAYS,
  OC_LANDMARKS,
  OC_RIVERS,
  OC_SHORE_SOURCE_POINTS,
  buildTerrainGrid,
  elevationFtToWorldY,
  isInsideOrangeCounty,
  isOcean,
  latLngToWorld,
  sampleElevationFt,
  shapedLandElevationFt,
  signedCoastDistanceKm,
  worldToLatLng,
} from "../src/features/ocmap/data/terrain.ts";
import {
  OC_CITIES,
  OC_COUNTY_TOTAL_POPULATION,
  OC_INCORPORATED_CITIES,
  getCityById,
} from "../src/features/ocmap/data/cities.ts";
import {
  OC_ZIPS,
  OC_ZIP_TOTAL_POPULATION,
  getZipByCode,
  nearPlaceText,
} from "../src/features/ocmap/data/zips.ts";
import {
  OC_WEATHER_STATIONS,
  getRainingStations,
  getScenarioWeatherSnapshot,
  cloudDeckAt,
  cloudDeckText,
  interpolateWeatherAt,
} from "../src/features/ocmap/data/weather.ts";

import { parseOpenMeteoStation, rainRateInPerHr } from "../src/features/ocmap/data/liveWeather.ts";
import { windToward } from "../src/features/ocmap/wind.ts";
import {
  ELEVATION_STOPS,
  depthColor,
  elevationColor,
  elevationT,
  legendFor,
  linearToSrgb,
  srgbToLinear,
} from "../src/features/ocmap/palette.ts";
import { CONTOUR_GLSL, ROAD_MAX_FILL_FT, contourStrength, gradeRoadFt, gridElevationFt, rayToGround } from "../src/features/ocmap/relief.ts";
import { patchLandShader } from "../src/features/ocmap/contours.ts";
import {
  COUNTY_LAND_LINE,
  LINE_REACH_KM,
  SHORE_GLSL,
  SURF_AT_KM,
  countyDim,
  countyLineStrength,
  sandStrength,
  shallowStrength,
  shoreDistances,
  surfStrength,
} from "../src/features/ocmap/shore.ts";
import { SEA_GLSL, patchSeaShader, secondWaveUv, waveFade } from "../src/features/ocmap/seaPattern.ts";
import { createWaterNormalTexture } from "../src/features/ocmap/surfaceTextures.ts";
import { clearOfCards, declutterLabels, placeRovingLabels } from "../src/features/ocmap/declutter.ts";
import { coastCamera, fitCamera } from "../src/features/ocmap/framing.ts";
import { pierLines, pierMesh, placePiers } from "../src/features/ocmap/piers.ts";
import { roundedLine, steppedLine, routeSign } from "../src/features/ocmap/lines.ts";
import { OC_CITY_BOUNDARIES, findCityBoundaryAt, getCityBoundaryById } from "../src/features/ocmap/data/cityBoundaries.ts";
import { OC_MAJOR_STREETS, OC_OSM_FREEWAYS } from "../src/features/ocmap/data/streets.ts";
import { CLOSE_WIDTH, standsBetween, towerWidth } from "../src/features/ocmap/towers.ts";
import { OC_LAKES, lakeAt, lakeShapes } from "../src/features/ocmap/lakes.ts";
import { DETAIL_GLSL, DETAIL_LIMIT, landDetail } from "../src/features/ocmap/landDetail.ts";
import { CASING_SHARE, CLOSE_LINE_WIDTH, LINE_LIFT, ROAD_RADIUS, clearBedFt, patchLineShader } from "../src/features/ocmap/lineTubes.ts";
import { fogDensityAt } from "../src/features/ocmap/weatherFx.ts";
import { kmToHarbor, kmToListedShape, OC_HARBORS, harborAt, harborKm, harborShapes, placeById } from "../src/features/ocmap/harbors.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const results = [];
function check(name, condition, detail = "") {
  const ok = Boolean(condition);
  results.push(ok);
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
}

function inBounds(lat, lng) {
  return (
    lat >= OC_BOUNDS.minLat &&
    lat <= OC_BOUNDS.maxLat &&
    lng >= OC_BOUNDS.minLng &&
    lng <= OC_BOUNDS.maxLng
  );
}

// ---------------------------------------------------------------------------
// 1. All 34 incorporated Orange County cities + unincorporated communities
// ---------------------------------------------------------------------------
check(
  "all 34 incorporated OC cities present",
  OC_INCORPORATED_CITIES.length === 34,
  `found ${OC_INCORPORATED_CITIES.length}`,
);

const cityIds = OC_CITIES.map((c) => c.id);
check(
  "unique city IDs across cities & unincorporated areas",
  new Set(cityIds).size === cityIds.length,
  `${new Set(cityIds).size}/${cityIds.length} unique`,
);

check(
  "includes unincorporated communities (total >= 40)",
  OC_CITIES.length >= 40,
  `total ${OC_CITIES.length}`,
);

const outOfBoundsCities = OC_CITIES.filter((c) => !inBounds(c.lat, c.lng));
check(
  "every city & community falls within OC_BOUNDS",
  outOfBoundsCities.length === 0,
  outOfBoundsCities.length
    ? outOfBoundsCities.map((c) => `${c.name}(${c.lat},${c.lng})`).join(", ")
    : "all inside bounds",
);

// ---------------------------------------------------------------------------
// 2. County population sanity
// ---------------------------------------------------------------------------
check(
  "county total population in 3.00M–3.35M range",
  OC_COUNTY_TOTAL_POPULATION >= 3_000_000 && OC_COUNTY_TOTAL_POPULATION <= 3_350_000,
  OC_COUNTY_TOTAL_POPULATION.toLocaleString("en-US"),
);

const anaheim = getCityById("anaheim");
const irvine = getCityById("irvine");
const santaAna = getCityById("santa-ana");
const villaPark = getCityById("villa-park");

check("Anaheim population > 330k", (anaheim?.population ?? 0) > 330_000, `${anaheim?.population ?? "missing"}`);
check("Irvine population > 300k", (irvine?.population ?? 0) > 300_000, `${irvine?.population ?? "missing"}`);
check("Santa Ana population > 300k", (santaAna?.population ?? 0) > 300_000, `${santaAna?.population ?? "missing"}`);
check("Villa Park population < 10k", villaPark !== undefined && villaPark.population < 10_000, `${villaPark?.population ?? "missing"}`);

// ---------------------------------------------------------------------------
// 3. ZIP Code (ZCTA) completeness
// ---------------------------------------------------------------------------
check("OC_ZIPS has at least 75 ZIP codes", OC_ZIPS.length >= 75, `found ${OC_ZIPS.length}`);

const zipCodes = OC_ZIPS.map((z) => z.zip);
const allFiveDigit = zipCodes.every((z) => /^\d{5}$/.test(z));
check("every ZIP code is a unique 5-digit string", allFiveDigit && new Set(zipCodes).size === zipCodes.length, `${new Set(zipCodes).size}/${zipCodes.length}`);

const badZips = OC_ZIPS.filter(
  (z) => !inBounds(z.lat, z.lng) || !(z.population > 0) || !(z.densityPerSqMi > 0),
);
check(
  "every ZIP is within OC_BOUNDS with positive population & density",
  badZips.length === 0,
  badZips.length ? badZips.map((z) => z.zip).join(", ") : `ZIP pop sum ${OC_ZIP_TOTAL_POPULATION.toLocaleString("en-US")}`,
);

const requiredZips = ["92618", "92704", "92805", "92651", "92676", "92672", "90740"];
const missingZips = requiredZips.filter((code) => !getZipByCode(code));
check(
  "includes key OC ZIP codes",
  missingZips.length === 0,
  missingZips.length ? `missing ${missingZips.join(", ")}` : requiredZips.join(", "),
);

// ---------------------------------------------------------------------------
// 4. Terrain & Elevation accuracy
// ---------------------------------------------------------------------------
const santiagoFt = sampleElevationFt(33.7106, -117.5342);
check(
  "Santiago Peak elevation in 5,450–5,900 ft",
  santiagoFt >= 5450 && santiagoFt <= 5900,
  `${Math.round(santiagoFt)} ft`,
);

const modjeskaFt = sampleElevationFt(33.7267, -117.5478);
check(
  "Modjeska Peak elevation in 5,200–5,700 ft",
  modjeskaFt >= 5200 && modjeskaFt <= 5700,
  `${Math.round(modjeskaFt)} ft`,
);

const signalFt = sampleElevationFt(33.6064, -117.8075);
check(
  "Signal Peak elevation in 950–1,350 ft",
  signalFt >= 950 && signalFt <= 1350,
  `${Math.round(signalFt)} ft`,
);

const santaAnaFt = sampleElevationFt(33.7455, -117.8677);
check(
  "Santa Ana Basin elevation in 30–350 ft",
  santaAnaFt >= 30 && santaAnaFt <= 350,
  `${Math.round(santaAnaFt)} ft`,
);

const oceanIsOcean = isOcean(33.55, -118.02);
const oceanFt = sampleElevationFt(33.55, -118.02);
check(
  "Pacific Ocean point (33.55, -118.02) is ocean at <= 0 ft",
  oceanIsOcean && oceanFt <= 0,
  `isOcean=${oceanIsOcean}, elev=${oceanFt.toFixed(1)} ft`,
);

const grid = buildTerrainGrid(32, 32);
let allFinite = true;
let hasOcean = false;
let hasOcLand = false;
for (let i = 0; i < grid.elevationsFt.length; i++) {
  const e = grid.elevationsFt[i];
  const land = grid.landMask[i];
  const oc = grid.ocMask[i];
  if (!Number.isFinite(e) || !Number.isFinite(land) || !Number.isFinite(oc)) {
    allFinite = false;
  }
  if (land === 0) hasOcean = true;
  if (oc === 1 && land === 1) hasOcLand = true;
}
check(
  "buildTerrainGrid(32, 32) returns finite Float32Array with ocean, OC land & max > 5,000 ft",
  grid.elevationsFt instanceof Float32Array &&
    allFinite &&
    grid.maxElevationFt > 5000 &&
    hasOcean &&
    hasOcLand,
  `cells=${grid.elevationsFt.length}, max=${Math.round(grid.maxElevationFt)} ft, ocean=${hasOcean}, ocLand=${hasOcLand}`,
);

// The ground against the page's own numbers
const listed = [
  ...OC_CITIES.map((c) => ({ name: c.name, lat: c.lat, lng: c.lng, ft: c.elevationFt })),
  ...OC_ZIPS.map((z) => ({ name: z.zip, lat: z.lat, lng: z.lng, ft: z.elevationFt })),
];
const misses = listed
  .map((p) => ({ name: p.name, off: Math.abs(sampleElevationFt(p.lat, p.lng) - p.ft) }))
  .sort((a, b) => a.off - b.off);
const typical = (misses[misses.length / 2 - 1].off + misses[misses.length / 2].off) / 2;
const near60 = misses.filter((m) => m.off <= 60).length;
const over100 = misses.filter((m) => m.off > 100);
check("the ground misses the listed city and ZIP heights by 12 ft or less, typically", typical <= 12, `${typical.toFixed(1)} ft over ${misses.length} places`);
check("at least 90% of cities and ZIPs are within 60 ft of their listed height", near60 >= misses.length * 0.9, `${near60} of ${misses.length}`);
check("at most 6 cities and ZIPs are over 100 ft out", over100.length <= 6, over100.map((m) => `${m.name} ${Math.round(m.off)}`).join(", "));
for (const name of ["Coto de Caza", "Aliso Viejo", "Rancho Santa Margarita"]) {
  const { off } = misses.find((m) => m.name === name);
  check(`${name} is within 90 ft of its listed height`, off <= 90, `${Math.round(off)} ft out`);
}
const peakMiss = OC_LANDMARKS.filter((l) => l.kind === "peak").map((l) => Math.abs(sampleElevationFt(l.lat, l.lng) - l.elevationFt));
check("every named peak is within 15 ft of its listed height", peakMiss.length === 7 && Math.max(...peakMiss) <= 15, `worst ${Math.max(...peakMiss).toFixed(1)} ft`);

// Heights the plain lookup gave (every summit worked out again for every sample), before the land was fitted.
// Santa Ana (33.7455) reads 0.25 ft higher than it did: its distance to the shore changed a little when the shore was rounded.
const plainHeights = [
  [33.7106, -117.5342, 5691.99], [33.72, -117.55, 5211.626], [33.7, -117.52, 4919.551], [33.68, -117.505, 4593.035],
  [33.66, -117.47, 4348.484], [33.795, -117.61, 3765.262], [33.85, -117.65, 2916.964], [33.61, -117.8, 1051.624],
  [33.465, -117.705, 190.468], [33.7455, -117.8677, 130.514],
];
const lookupOff = Math.max(...plainHeights.map(([lat, lng, ft]) => Math.abs(shapedLandElevationFt(lat, lng, signedCoastDistanceKm(lat, lng)) - ft)));
check("the faster summit lookup gives the plain one's heights", lookupOff <= 0.01, `worst ${lookupOff.toFixed(4)} ft`);

const gridTimes = [];
let full = null;
for (let i = 0; i < 4; i++) {
  const t0 = performance.now();
  full = buildTerrainGrid(256, 256);
  gridTimes.push(performance.now() - t0);
}
check("a 256x256 height grid is quick to build", Math.min(...gridTimes) < 600, `${gridTimes.map((t) => t.toFixed(0)).join(", ")} ms`);

let lowestLand = Infinity;
let highestSea = -Infinity;
full.elevationsFt.forEach((ft, i) => {
  if (full.landMask[i]) lowestLand = Math.min(lowestLand, ft);
  else highestSea = Math.max(highestSea, ft);
});
check("no land dips under 2 ft and the sea stays below zero", lowestLand >= 2 && highestSea < 0, `land from ${lowestLand.toFixed(1)}, sea up to ${highestSea.toFixed(1)} ft`);

/** The drawn ground every 100 m along a line. */
function groundAlong(points) {
  const spots = [];
  points.slice(1).forEach((b, i) => {
    const a = points[i];
    const n = Math.ceil(Math.hypot((b.lng - a.lng) * 92.42, (b.lat - a.lat) * 110.916) / 0.1);
    for (let s = i ? 1 : 0; s <= n; s++) spots.push(latLngToWorld(a.lat + ((b.lat - a.lat) * s) / n, a.lng + ((b.lng - a.lng) * s) / n));
  });
  return spots.map((w) => gridElevationFt(full, w.x, w.z));
}
for (const river of OC_RIVERS) {
  let low = Infinity;
  let climb = 0;
  for (const ft of groundAlong(river.points)) {
    low = Math.min(low, ft);
    climb = Math.max(climb, ft - low);
  }
  check(`${river.name} runs downhill: no climb over 15 ft`, climb <= 15, `${climb.toFixed(1)} ft`);
}

const outsideCounty = listed.filter((p) => !isInsideOrangeCounty(p.lat, p.lng)).map((p) => p.name);
check("La Palma and every other listed city and ZIP is inside the county", outsideCounty.length === 0, outsideCounty.join(", "));
const neighbours = [["Long Beach", 33.7701, -118.1937], ["Cerritos", 33.8583, -118.0648], ["Whittier", 33.9792, -118.0328]];
check("Long Beach, Cerritos and Whittier are outside it", neighbours.every(([, lat, lng]) => !isInsideOrangeCounty(lat, lng)));

const dip = gradeRoadFt([500, 480, 200, 480, 500], [0, 0.25, 0.5, 0.75, 1]);
check("a road fills a dip by the most it is allowed, and never goes under the ground", dip[2] === 200 + ROAD_MAX_FILL_FT && dip[0] === 500 && dip[1] === 480, dip.map(Math.round).join(", "));

const roundTripPoints = [
  { lat: 33.7106, lng: -117.5342 },
  { lat: 33.6846, lng: -117.8265 },
  { lat: 33.5427, lng: -117.7854 },
  { lat: 33.8366, lng: -117.9143 },
];
let maxErr = 0;
for (const p of roundTripPoints) {
  const w = latLngToWorld(p.lat, p.lng);
  const back = worldToLatLng(w.x, w.z);
  maxErr = Math.max(maxErr, Math.abs(back.lat - p.lat), Math.abs(back.lng - p.lng));
}
check(
  "worldToLatLng(latLngToWorld(lat, lng)) round-trips within 1e-5 deg",
  maxErr < 1e-5,
  `maxErr=${maxErr.toExponential(2)} deg`,
);

// ---------------------------------------------------------------------------
// 5. Weather scenarios & spatial rain interpolation
// ---------------------------------------------------------------------------
const scenarioIds = ["live", "pacific_rainstorm", "marine_layer", "santa_ana_winds"];
for (const sid of scenarioIds) {
  const snap = getScenarioWeatherSnapshot(sid);
  const validReadings = snap.stations.every(
    (s) =>
      Number.isFinite(s.tempF) &&
      Number.isFinite(s.rainInPerHr) &&
      Number.isFinite(s.windGustMph) &&
      Number.isFinite(s.cloudBaseFt),
  );
  check(
    `weather scenario "${sid}" yields 12 valid station readings`,
    snap.stations.length === 12 && validReadings,
    `${snap.stations.length} stations (${snap.source})`,
  );
}

const storm = getScenarioWeatherSnapshot("pacific_rainstorm");
const raining = getRainingStations(storm);
const stormPeak = interpolateWeatherAt(33.7106, -117.5342, santiagoFt, storm);
const stormHb = interpolateWeatherAt(33.6595, -117.9988, 39, storm);
check(
  "pacific_rainstorm activates multiple raining zones",
  raining.length >= 4,
  `${raining.length} raining stations`,
);
check(
  "pacific_rainstorm hits Santiago Peak harder (> 0.4 in/hr) and colder than Huntington Beach",
  stormPeak.rainInPerHr > 0.4 &&
    stormPeak.rainInPerHr > stormHb.rainInPerHr &&
    stormPeak.tempF < stormHb.tempF,
  `peak=${stormPeak.rainInPerHr.toFixed(2)}"/hr ${stormPeak.tempF.toFixed(1)}F vs HB=${stormHb.rainInPerHr.toFixed(2)}"/hr ${stormHb.tempF.toFixed(1)}F`,
);

const marine = getScenarioWeatherSnapshot("marine_layer");
const marineCoast = marine.stations.filter((s) => s.microclimateZone === "coast");
const marinePeak = marine.stations.find((s) => s.id.includes("santiago") || s.elevationFt > 4000);
const avgCoastCloud = marineCoast.reduce((sum, s) => sum + s.cloudCoverPct, 0) / Math.max(1, marineCoast.length);
const avgCoastTemp = marineCoast.reduce((sum, s) => sum + s.tempF, 0) / Math.max(1, marineCoast.length);
check(
  "marine_layer shrouds coast below sunny Santiago Peak",
  Boolean(marinePeak) &&
    avgCoastCloud > (marinePeak?.cloudCoverPct ?? 100) &&
    avgCoastTemp < (marinePeak?.tempF ?? 0),
  `coast cloud=${avgCoastCloud.toFixed(0)}% ${avgCoastTemp.toFixed(1)}F vs peak cloud=${marinePeak?.cloudCoverPct}% ${marinePeak?.tempF.toFixed(1)}F`,
);

const santaAnaWinds = getScenarioWeatherSnapshot("santa_ana_winds");
const maxGust = Math.max(...santaAnaWinds.stations.map((s) => s.windGustMph));
const maxRain = Math.max(...santaAnaWinds.stations.map((s) => s.rainInPerHr));
check(
  "santa_ana_winds has gusts > 35 mph and 0 rain",
  maxGust > 35 && maxRain === 0,
  `maxGust=${maxGust.toFixed(1)} mph, maxRain=${maxRain.toFixed(2)} in/hr`,
);

// ---------------------------------------------------------------------------
// 5b. Live rain: Open-Meteo gives the amount of the last quarter of an hour, the map shows inches per hour
// ---------------------------------------------------------------------------
{
  const [first] = OC_WEATHER_STATIONS;
  const live = (current, probability = 0) =>
    parseOpenMeteoStation(first, { current: { temperature_2m: 60, ...current }, hourly: { precipitation_probability: [probability] } });
  const rate = (precipitation, interval) => live({ precipitation, interval }).rainInPerHr;
  check("0.05 inch in 900 seconds reads 0.20 inches an hour; 0.05 in 3600 seconds reads 0.05", rate(0.05, 900) === 0.2 && rate(0.05, 3600) === 0.05, `${rate(0.05, 900)}, ${rate(0.05, 3600)}`);
  const odd = [undefined, null, 0, -900, "900", "soon", NaN, Infinity].map((s) => rate(0.05, s));
  check("a missing, zero, negative or text interval counts as 900 seconds", odd.every((r) => r === 0.2), odd.join(", "));
  const amounts = [undefined, null, -0.4, "0.2", NaN, Infinity].map((a) => rainRateInPerHr(a, 900));
  check("a missing, negative or text amount is no rain, never NaN", amounts.every((r) => r === 0), amounts.join(", "));
  const wet = (precipitation, probability) => live({ precipitation, interval: 900 }, probability).isRaining;
  check("raining is judged on the hourly figure: 0.004 inch in 15 minutes counts, 0.002 only when rain is likely", wet(0.004) && !wet(0.002) && wet(0.002, 70) && !wet(0, 100));

  // Temperatures, feels-like, wind, gusts and direction the route gave for this sample before the parsing moved.
  const before =
    "Seal Beach Coast 50 48 3 6 N|Huntington Beach Pier 51.5 49.4 4.3 8.1 NE|Newport Beach / Back Bay 52.9 50.7 5.6 10.2 NE|Laguna Beach Cove 54.4 52.1 6.9 12.3 E|San Clemente Bluffs 55.9 53.5 8.2 14.4 SE|Anaheim Basin 57.4 54.9 9.5 16.5 SE|Santa Ana / SNA 58.8 56.2 10.8 18.6 S|Irvine Great Park 60.3 57.6 12.1 20.7 SW|Fullerton / Brea Hills 61.8 59 13.4 22.8 W|Yorba Linda / Santa Ana Canyon 63.2 60.3 14.7 24.9 W|Mission Viejo / RSM Foothills 64.7 61.7 16 27 NW|Santiago Peak · Saddleback High 66.2 63.1 17.3 29.1 N";
  const now = OC_WEATHER_STATIONS.map((s, i) => parseOpenMeteoStation(s, {
    elevation: s.elevationFt / 3.28084 - i * 20,
    current: {
      time: "2026-12-27T09:15", interval: 900, temperature_2m: 50 + i * 1.7, relative_humidity_2m: 40 + i * 4, apparent_temperature: 48 + i * 1.6,
      precipitation: 0.05, rain: 0.04, weather_code: 61, cloud_cover: i * 8, wind_speed_10m: 3 + i * 1.3, wind_direction_10m: i * 31, wind_gusts_10m: 6 + i * 2.1,
    },
    hourly: { time: ["2026-12-27T08:00", "2026-12-27T09:00"], precipitation_probability: [5, 70] },
  }));
  check(
    "a full 12-station answer gives the same names, temperatures and wind as before",
    now.map((r) => `${r.name} ${r.tempF} ${r.feelsLikeF} ${r.windMph} ${r.windGustMph} ${r.windDirLabel}`).join("|") === before && now.every((r) => r.rainInPerHr === 0.2 && r.rainProbPct === 70),
  );
  check("no answer for a station is no reading", parseOpenMeteoStation(first, {}) === null && live({ temperature_2m: "60" }) === null);
}

// ---------------------------------------------------------------------------
// 6. Feature export & lazy-loading contract (`tests/route-split.mjs` hygiene)
// ---------------------------------------------------------------------------
const indexPath = path.join(ROOT, "src", "features", "ocmap", "index.ts");
const indexSource = fs.readFileSync(indexPath, "utf8");
const usesDynamic = /import\s+dynamic\s+from\s+["']next\/dynamic["']/.test(indexSource);
const disablesSsr = /ssr\s*:\s*false/.test(indexSource);
const hasRoute = /path\s*:\s*["']\/oc-map["']/.test(indexSource);
const exportsOcmap = /export\s+const\s+ocmap\s*=\s*defineFeature/.test(indexSource);
const hasStaticPageImport = /^import\s+.*from\s+["']\.\/OcMapPage["']/m.test(indexSource);
const hasStaticThreeImport = /^import\s+.*from\s+["']three["']/m.test(indexSource);

check(
  "src/features/ocmap/index.ts lazy-loads OcMapPage with next/dynamic ({ ssr: false })",
  usesDynamic && disablesSsr && hasRoute && exportsOcmap && !hasStaticPageImport && !hasStaticThreeImport,
  `dynamic=${usesDynamic}, ssrFalse=${disablesSsr}, route=${hasRoute}, export=${exportsOcmap}, staticPage=${hasStaticPageImport}, staticThree=${hasStaticThreeImport}`,
);

// ---------------------------------------------------------------------------
// 7. Wind, colours and legends
// ---------------------------------------------------------------------------
const west = windToward(270);
const northEast = windToward(45);
check("a west wind (270) blows due east", Math.abs(west.dx - 1) < 1e-9 && Math.abs(west.dz) < 1e-9, `${west.dx}, ${west.dz}`);
check("a north-east wind (45) blows south-west, out to sea", northEast.dx < -1e-9 && northEast.dz > 1e-9, `${northEast.dx}, ${northEast.dz}`);

const three = new THREE.Color();
check(
  "screen colours survive the trip to linear light and back, and match Three.js",
  ELEVATION_STOPS.every((s) =>
    [s.r, s.g, s.b].every((v) => Math.abs(linearToSrgb(srgbToLinear(v)) - v) < 1e-9) &&
    Math.abs(three.setRGB(s.r, s.g, s.b, THREE.SRGBColorSpace).r - srgbToLinear(s.r)) < 1e-6),
);
const css = (c) => `rgb(${[c.r, c.g, c.b].map((v) => Math.round(v * 255)).join(", ")})`;
const heightLegend = legendFor("elevation");
check(
  "the height legend is the land's own ramp, height curve included",
  [500, 2000].every((ft) => heightLegend.ticks.some((t) => Math.abs(t.at - Math.pow(ft / 5689, 0.72)) < 1e-9)) &&
    ELEVATION_STOPS.every((s) => {
      const land = { r: 0, g: 0, b: 0 };
      elevationColor(5689 * Math.pow(s.t, 1 / 0.72), land);
      return heightLegend.gradient.includes(`${css(land)} ${(s.t * 100).toFixed(1)}%`);
    }) &&
    elevationT(5689) === 1,
);

{
  const rgb = (fill, v) => { const c = { r: 0, g: 0, b: 0 }; fill(v, c); return [c.r * 255, c.g * 255, c.b * 255]; };
  const seas = Array.from({ length: 451 }, (_, ft) => rgb(depthColor, ft));
  const lands = Array.from({ length: 349 }, (_, i) => rgb(elevationColor, i + 2));
  let nearest = Infinity;
  for (const l of lands) for (const s of seas) nearest = Math.min(nearest, Math.hypot(l[0] - s[0], l[1] - s[1], l[2] - s[2]));
  check("low land never looks like sea: 2 to 350 ft is at least 60 from the colour of every depth", nearest >= 60, `closest ${nearest.toFixed(0)} of 255`);
  // Past 350 ft too, as far as the old stops begin.
  const climb = Array.from({ length: 600 }, (_, i) => rgb(elevationColor, i + 2));
  const steps = climb.slice(1).map((c, i) => ({ light: c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 - (climb[i][0] * 0.3 + climb[i][1] * 0.59 + climb[i][2] * 0.11), jump: Math.hypot(c[0] - climb[i][0], c[1] - climb[i][1], c[2] - climb[i][2]) }));
  check("low land gets steadily lighter with height, with no sudden step", steps.every((s) => s.light > 0 && s.jump < 2), `largest step ${Math.max(...steps.map((s) => s.jump)).toFixed(2)} a foot`);
}

// ---------------------------------------------------------------------------
// 8. The 3D stage itself, without a graphics card
// ---------------------------------------------------------------------------
const FAKES = `
  class FakeRenderer {
    debug = {};
    domElement = Object.assign(new EventTarget(), {
      style: {}, getBoundingClientRect() { return { left: 0, top: 0, width: this.parentElement.clientWidth, height: this.parentElement.clientHeight }; },
    });
    setPixelRatio() {} setSize() {} dispose() {} forceContextLoss() {}
    render(scene, camera) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
  }
  class FakeControls extends EventTarget {
    target = new THREE.Vector3();
    constructor(camera) { super(); this.camera = camera; }
    update() { this.camera.lookAt(this.target); this.camera.updateMatrixWorld(); }
    dispose() {}
  }
  let elevationReads = 0;
  const countedElevationFt = (...at) => { elevationReads++; return sampleElevationFt(...at); };
  export const readCount = () => elevationReads;
`;
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith("/ocmap/scene.ts")) return next(url, context);
    const source = fs.readFileSync(fileURLToPath(url), "utf8")
      .replace("new THREE.WebGLRenderer(", "new FakeRenderer(")
      .replace("new OrbitControls(", "new FakeControls(")
      .replace(/(?<!import[^;]*)\bsampleElevationFt\(/g, "countedElevationFt(");
    return { format: "module-typescript", shortCircuit: true, source: source + FAKES };
  },
});
const { OcMapStage, readCount } = await import("../src/features/ocmap/scene.ts");
hooks.deregister();
globalThis.window = { devicePixelRatio: 1 };
let onResize = () => {};
globalThis.ResizeObserver = class {
  constructor(cb) { onResize = cb; }
  observe() {}
  disconnect() {}
};
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
globalThis.document = { createElement: () => ({ getContext: () => null }) };

const LAYERS = {
  shadingMode: "elevation", verticalExaggeration: 2.8, showContours: true, populationMode: "city",
  populationMetric: "population", showRainAndClouds: true, showWeatherBeacons: true, showFreeways: true, showStreets: true, showCityBoundaries: true,
  showRivers: true, showPeaks: true,
};
function makeStage({ w = 1050, h = 648, weather: id = "live", layers = {}, free = null } = {}) {
  const container = {
    clientWidth: w, clientHeight: h,
    appendChild(el) { el.parentElement = this; },
    removeChild(el) { el.parentElement = null; },
  };
  const stage = new OcMapStage({
    container, layers: { ...LAYERS, ...layers }, weather: getScenarioWeatherSnapshot(id),
    selected: { kind: "landmark", id: "santiago-peak" }, callbacks: { freeRect: () => free && free(container) },
  });
  // These checks are about the tilted county view; section 27 looks at the north-up map the page opens on.
  stage.setNorthUp(false);
  stage.heldPreset = "full_county";
  stage.placeCamera(stage.computePresetGoal("full_county"));
  let now = performance.now();
  return { stage, container, frame: (ms = 16) => stage.animate((now += ms)) };
}
const freeOf = (c) => ({ x: 0, y: c.clientWidth < 520 ? 84 : 150, w: c.clientWidth, h: c.clientHeight - (c.clientWidth < 520 ? 84 : 150) - 70 });

/** The county points that fall outside the free part of the view. */
function outside(stage, container) {
  const r = freeOf(container);
  const exag = stage.currentExag;
  const spots = [...OC_COUNTY_POLYGON, { lat: 33.7106, lng: -117.5342 }];
  stage.camera.updateMatrixWorld();
  return spots.filter((p) => {
    const at = latLngToWorld(p.lat, p.lng);
    const y = elevationFtToWorldY(Math.max(0, sampleElevationFt(p.lat, p.lng)), exag);
    const v = new THREE.Vector3(at.x, y, at.z).project(stage.camera);
    const x = ((v.x + 1) / 2) * container.clientWidth;
    const sy = ((1 - v.y) / 2) * container.clientHeight;
    return !(v.z < 1 && x >= r.x && x <= r.x + r.w && sy >= r.y && sy <= r.y + r.h);
  }).length;
}
for (const [w, h] of [[455, 648], [748, 570], [1050, 648]]) {
  const { stage, container } = makeStage({ w, h, free: freeOf });
  check(`full county view at ${w}x${h}: every border point, the coast and Santiago Peak are in the free part`, outside(stage, container) === 0, `${outside(stage, container)} outside`);
}
{
  const { stage, container } = makeStage({ free: freeOf });
  container.clientWidth = 455;
  onResize();
  check("a resize frames the county again", outside(stage, container) === 0);
  stage.controls.dispatchEvent(new Event("start"));
  const before = stage.camera.position.clone();
  container.clientWidth = 1050;
  onResize();
  stage.refit();
  check("a resize leaves the camera alone once the user has moved it", stage.camera.position.equals(before) && stage.cameraGoal === null);
}
{
  const { stage, frame } = makeStage();
  const { grid: g, terrainGeo } = stage;
  const pos = terrainGeo.getAttribute("position");
  const spots = [[0, 0], [g.resX - 1, 0], [0, g.resZ - 1], [g.resX - 1, g.resZ - 1], [71, 133]];
  const wrong = spots.filter(([ix, iz]) => {
    const i = iz * g.resX + ix;
    const at = worldToLatLng(pos.getX(i), pos.getZ(i));
    return Math.abs(sampleElevationFt(at.lat, at.lng) - g.elevationsFt[i]) > 0.5 ||
      Math.abs(pos.getY(i) - elevationFtToWorldY(g.elevationsFt[i], 2.8)) > 1e-4;
  });
  check("the height grid and the drawn mesh count their points in the same order", wrong.length === 0, `${g.resX} a side`);

  // Every road and river tube against the ground drawn under its middle.
  const ftPerUnit = 1 / elevationFtToWorldY(1, 2.8);
  for (const [what, records, most] of [["road", stage.freewayRecords, 170], ["river", stage.riverRecords, 60]]) {
    const worst = { buried: Infinity, floating: -Infinity, low: "", high: "" };
    for (const rec of records) {
      const p = rec.tube.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i += 7) {
        const mid = new THREE.Vector3();
        for (let k = 0; k < 6; k++) mid.add(new THREE.Vector3().fromBufferAttribute(p, i + k));
        mid.divideScalar(6);
        const ground = Math.max(-0.05, elevationFtToWorldY(gridElevationFt(g, mid.x, mid.z), 2.8));
        const above = (mid.y - ground) * ftPerUnit;
        if (above < worst.buried) Object.assign(worst, { buried: above, low: rec.feature.name });
        if (above > worst.floating) Object.assign(worst, { floating: above, high: rec.feature.name });
      }
    }
    check(`no ${what} is buried in the drawn ground or floating off it`, worst.buried > 0 && worst.floating < most, `middle of the line ${worst.buried.toFixed(0)} ft (${worst.low}) to ${worst.floating.toFixed(0)} ft (${worst.high}) above`);
  }
  const buriedPins = stage.landmarkRecords.filter((l) => l.group.position.y < elevationFtToWorldY(gridElevationFt(g, l.worldX, l.worldZ), 2.8) - 0.12);
  const floatingPins = stage.landmarkRecords.filter((l) => l.group.position.y > Math.max(0, elevationFtToWorldY(gridElevationFt(g, l.worldX, l.worldZ), 2.8)) + 0.9);
  check("no place pin is buried or floating", buriedPins.length + floatingPins.length === 0, [...buriedPins, ...floatingPins].map((l) => l.landmark.name).join(", "));

  frame();
  stage.setLayers({ ...LAYERS, verticalExaggeration: 4 });
  const reads = readCount();
  frame();
  frame();
  check("moving the height slider does not work every height out again", readCount() - reads < 100, `${readCount() - reads} reads in 2 frames`);

  const ray = new THREE.Raycaster();
  const worst = { off: 0, key: "" };
  for (const populationMode of ["city", "zip"]) {
    stage.setLayers({ ...LAYERS, verticalExaggeration: 4, populationMode });
    for (let i = 0; i < 200; i++) frame(50);
    stage.scene.updateMatrixWorld();
    for (const p of stage.pillarRecords) {
      ray.set(new THREE.Vector3(p.worldX, 90, p.worldZ), new THREE.Vector3(0, -1, 0));
      const ground = Math.max(0.02, ray.intersectObject(stage.terrainMesh)[0].point.y);
      const off = Math.abs(p.mesh.position.y - p.currentHeight / 2 - ground);
      if (off > worst.off) Object.assign(worst, { off, key: p.key });
    }
  }
  check("every city and ZIP tower stands on the drawn ground", worst.off < 0.05, `worst ${worst.off.toFixed(4)} ${worst.key}`);

  const sprites = [...stage.landmarkRecords.map((l) => l.labelSprite), ...stage.beaconRecords.map((b) => b.sprite), ...stage.cityLabels.map((l) => l.sprite)];
  // Each label knows its smallest type at its intended size; its scale is a share of the view at distance 1.
  const small = sprites.map((s) => {
    const pxTall = (s.scale.y * 648) / (2 * Math.tan((stage.camera.fov * Math.PI) / 360));
    return (pxTall * s.userData.typePx) / s.userData.px.h;
  });
  check("the smallest label type is at least 11 px on screen", sprites.length > 20 && sprites.every((s) => s.material.sizeAttenuation === false) && Math.min(...small) >= 11, `${Math.min(...small).toFixed(1)} px`);
}
{
  const { stage, frame } = makeStage({ weather: "pacific_rainstorm" });
  let under = 0;
  for (let i = 0; i < 120; i++) {
    frame(40);
    const pos = stage.rainPositions;
    stage.rainDrops.forEach((d, n) => {
      const ground = elevationFtToWorldY(stage.groundFtAt(d.landX, d.landZ), stage.currentExag);
      if (pos[n * 6 + 4] < Math.max(-0.05, ground) - 1e-3) under++;
    });
  }
  check("no rain drop ends below the ground under it", under === 0 && stage.rainDrops.length > 2000, `${stage.rainDrops.length} drops`);
  const d = stage.rainDrops[0];
  const st = stage.rainStations[d.stationIdx];
  const wind = windToward(st.windDirDeg);
  check("rain leans with the wind", d.slantX * wind.dx > 0 && d.slantZ * wind.dz > 0);
  const heavy = stage.rainDrops.length;
  check("no fog in a rainstorm", stage.fogGroup.children.length === 0);

  stage.setWeather(getScenarioWeatherSnapshot("marine_layer"));
  const [sheet] = stage.fogGroup.children;
  check("the marine layer brings a fog sheet and only a faint drizzle", Boolean(sheet) && stage.fogGroup.visible && stage.rainDrops.length < heavy / 5, `${stage.rainDrops.length} drops`);
  const at = (lat, lng) => { const w = latLngToWorld(lat, lng); return fogDensityAt(stage.grid, w.x, w.z); };
  check("fog lies on the sea and beaches, and is gone inland and on Signal Peak", at(33.6, -118.0) > 0.6 && at(33.66, -118.0) > 0.6 && at(33.85, -117.8) === 0 && at(33.6064, -117.8075) === 0);
  stage.setLayers({ ...LAYERS, showRainAndClouds: false });
  check("Rain & clouds off hides the fog", !stage.fogGroup.visible && !stage.windGroup.visible && !stage.rainGroup.visible);
  stage.setLayers(LAYERS);

  let freed = 0;
  const watch = (group) => group.traverse((o) => {
    for (const part of [o.geometry, o.material, o.material?.map]) part?.addEventListener("dispose", () => freed++);
  });
  watch(stage.fogGroup);
  stage.setWeather(getScenarioWeatherSnapshot("santa_ana_winds"));
  check("changing the weather frees the fog", freed >= 3 && stage.fogGroup.children.length === 0, `${freed} freed`);
  const streaks = stage.windStreaks;
  frame();
  const line = streaks.lines.geometry.getAttribute("position");
  let seaward = 0;
  for (let i = 0; i < line.count; i += 2) if (line.getX(i + 1) <= line.getX(i) && line.getZ(i + 1) >= line.getZ(i)) seaward++;
  check("Santa Ana streaks run south-west to the sea", streaks.dx < 0 && streaks.dz > 0 && seaward === line.count / 2);
  freed = 0;
  watch(stage.windGroup);
  watch(stage.cityLabelGroup);
  watch(stage.freewayGroup);
  stage.dispose();
  const once = freed;
  stage.dispose();
  check("everything new is freed once, and a second dispose is harmless", once >= 2 + 9 * 3 && freed === once, `${once} freed`);
}

// ---------------------------------------------------------------------------
// 9. Contour lines, drawn per pixel
// ---------------------------------------------------------------------------
{
  const at = contourStrength;
  check("a contour line is full on 400 and 1,200 ft, stronger at 1,200, and gone halfway between", at(400, 4) === 0.32 && at(800, 4) === 0.32 && at(1200, 4) === 0.4 && at(3600, 4) === 0.4 && at(600, 4) === 0 && at(1000, 4) === 0);
  check("no line under 100 ft or on the sea", [-800, -400, -1, 0, 5, 99].every((ft) => at(ft, 0.5) === 0 && at(ft, 200) === 0));
  // Pixels inked across one line, however fast the ground climbs.
  const widths = [0.5, 3, 12].map((perPx) => {
    let px = 0;
    for (let d = -5; d <= 5; d += 0.01) px += (at(800 + d * perPx, perPx) / 0.32) * 0.01;
    return px;
  });
  check("a line is about 1.2 px wide at any zoom", widths.every((w) => w > 1 && w < 1.4), widths.map((w) => w.toFixed(2)).join(", "));
  check("lines fade where they crowd: whole at 10 px apart, gone at 5", at(800, 40) === 0.32 && at(800, 60) > 0 && at(800, 60) < 0.32 && at(800, 80) === 0 && at(1200, 240) === 0);

  // The graphics card's own text, read as JavaScript, against the function.
  const asJs = CONTOUR_GLSL.replace(/float contourStrength\(float ft, float ftPerPx\)/, "")
    .replace(/\b(float|bool) (?=\w+ =)/g, "const ").replace(/\b(floor|max|min|abs)\(/g, "Math.$1(");
  const card = new Function("ft", "ftPerPx", "mod", asJs);
  let apart = 0;
  for (let ft = -500; ft < 5700; ft += 3.7) for (const perPx of [0, 0.3, 5, 45, 70, 200]) apart = Math.max(apart, Math.abs(card(ft, perPx, (a, b) => a - b * Math.floor(a / b)) - at(ft, perPx)));
  check("the shader's line sum is the tested one", apart < 1e-12, `worst ${apart}`);

  const { stage, frame } = makeStage();
  frame();
  const color = stage.terrainGeo.getAttribute("color");
  const lined = color.array.slice();
  const version = color.version;
  stage.setLayers({ ...LAYERS, showContours: false });
  const off = stage.contoursOn.value;
  frame();
  check("the contour switch flips one number and recolours nothing", off === 0 && color.version === version && !stage.needsTerrainColorsUpdate);
  const { stage: plain } = makeStage({ layers: { showContours: false } });
  check("the land's colours are the same with contours on and off", plain.contoursOn.value === 0 && plain.terrainGeo.getAttribute("color").array.every((v, i) => v === lined[i]));

  const height = stage.terrainGeo.getAttribute("heightFt");
  const same = () => height?.count === stage.grid.elevationsFt.length && height.array.every((v, i) => v === Math.fround(stage.grid.elevationsFt[i]));
  const before = same();
  stage.setLayers({ ...LAYERS, verticalExaggeration: 6 });
  for (let i = 0; i < 200; i++) frame(50);
  check("the lines' heights are the grid's, and stretching the land leaves them alone", before && same() && stage.currentExag === 6);

  const std = THREE.ShaderLib.standard;
  const shader = { uniforms: {}, vertexShader: std.vertexShader, fragmentShader: std.fragmentShader };
  stage.terrainMat.onBeforeCompile(shader);
  check("the lines go into this Three.js version's land shader", shader.uniforms.contoursOn === stage.contoursOn && /vHeightFt = heightFt/.test(shader.vertexShader) && /fwidth\(vHeightFt\)/.test(shader.fragmentShader));
  const odd = { uniforms: {}, vertexShader: "void main(){}", fragmentShader: "void main(){}" };
  check("a shader without the expected places is left alone", !patchLandShader(odd, { contours: { value: 1 }, county: { value: 1 } }) && odd.vertexShader === "void main(){}" && odd.fragmentShader === "void main(){}");

  const said = console.error;
  console.error = () => {};
  const broken = (text) => stage.renderer.debug.onShaderError({ getProgramInfoLog: () => "", getShaderInfoLog: () => "", getShaderSource: () => text }, {}, {}, {});
  const asked = stage.terrainMat.version;
  broken("some other material");
  frame();
  const calm = stage.terrainMat.version === asked;
  broken(shader.fragmentShader);
  console.error = said;
  frame();
  const bare = { uniforms: {}, vertexShader: std.vertexShader, fragmentShader: std.fragmentShader };
  stage.terrainMat.onBeforeCompile(bare);
  check("if the line shader cannot be built, the next frame draws the land without it", calm && stage.terrainMat.version === asked + 1 && bare.fragmentShader === std.fragmentShader && stage.terrainMat.customProgramCacheKey() !== plain.terrainMat.customProgramCacheKey());

  let freed = 0;
  stage.terrainGeo.addEventListener("dispose", () => freed++);
  stage.terrainMat.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("the land and its line heights are freed once", freed === 2, `${freed}`);
}

// ---------------------------------------------------------------------------
// 10. Place names keep clear of the cards; city and ZIP agree
// ---------------------------------------------------------------------------
{
  const label = (x, y, more) => ({ x, y, w: 100, h: 30, rank: 1, distance: 1, shown: false, ...more });
  const card = { x: 600, y: 12, w: 380, h: 120 };
  const show = (l, cards = [card]) => declutterLabels([l], 1000, 16, 600, cards)[0];
  check("a name under a card, or cut by the top or bottom edge, waits", !show(label(700, 60)) && !show(label(580, 60)) && !show(label(300, 10)) && !show(label(300, 592)) && show(label(300, 60)) && show(label(700, 200)));
  const near = label(700, card.y + card.h + 15 + 5);
  check("a name close to a card stays if it was drawn and waits if it was not: no blinking", show({ ...near, shown: true }) && !show(near));
  let shown = true;
  let changes = 0;
  for (let i = 0; i < 40; i++) {
    const next = show({ ...near, shown }, [{ ...card, h: card.h + (i % 2 ? 4 : 0) }]);
    if (next !== shown) changes++;
    shown = next;
  }
  check("a card that keeps changing size does not make a name blink", changes <= 1, `${changes} changes in 40`);

  const view = { w: 1000, h: 600 };
  const overlaps = (l, c) => Math.abs(l.x - c.x - c.w / 2) < (l.w + c.w) / 2 && Math.abs(l.y - c.y - c.h / 2) < (l.h + c.h) / 2;
  let bad = 0;
  for (let x = 0; x <= 1000; x += 20) {
    for (let y = -15; y <= 585; y += 15) {
      const l = label(x, y);
      const { dx, dy } = clearOfCards(l, view, [card]);
      const at = { ...l, x: x + dx, y: y + dy };
      if (overlaps(at, card) || at.y < 15 || at.y > 585) bad++;
    }
  }
  const still = clearOfCards(label(300, 300), view, [card]);
  check("the selected name is moved just clear of the card, wherever it is, and not at all when it is clear", bad === 0 && still.dx === 0 && still.dy === 0, `${bad} still covered`);

  const { stage, container, frame } = makeStage({ w: 1050, h: 648 });
  frame();
  const place = () => {
    const s = stage.selectionSprite;
    const { w, h } = s.userData.px;
    const v = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld).project(stage.camera);
    return { x: ((v.x + 1) / 2) * 1050 + (0.5 - s.center.x) * w, y: ((1 - v.y) / 2) * 648 + s.center.y * h - h / 2, w, h };
  };
  const free = place();
  let size = { left: free.x - 150, top: free.y - 60, width: 300, height: 120 };
  let measured = 0;
  const onStageResize = onResize;
  stage.setCards([{ getBoundingClientRect: () => (measured++, size) }]);
  const onCardResize = onResize;
  onResize = onStageResize;
  const once = measured;
  for (let i = 0; i < 12; i++) frame();
  const toRect = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  const others = [...stage.landmarkRecords.map((l) => l.labelSprite), ...stage.beaconRecords.map((b) => b.sprite), ...stage.cityLabels.map((l) => l.sprite)];
  const coveredNames = () => others.filter((s) => {
    if (!s.visible) return false;
    const { w, h } = s.userData.px;
    const v = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld).project(stage.camera);
    return overlaps({ x: ((v.x + 1) / 2) * 1050, y: ((1 - v.y) / 2) * 648 - h / 2, w, h }, toRect(size));
  }).length;
  check("on the map: the selected name is drawn clear of the card and no other name is under it", stage.selectionSprite.visible && !overlaps(place(), toRect(size)) && overlaps(free, toRect(size)) && coveredNames() === 0);
  check("the cards are measured when they change, not every frame", once === 1 && measured === 1, `${measured} in 12 frames`);
  size = { ...size, left: 0, width: 40, height: 40, top: 0 };
  onCardResize();
  for (let i = 0; i < 8; i++) frame();
  check("when the card goes away the selected name goes back to its place", measured === 2 && stage.selectionSprite.center.x === 0.5 && stage.selectionSprite.center.y === 0);

  const tall = clearOfCards(label(300, -60), view, [card], { x: 300, y: 90 });
  const gone = clearOfCards(label(300, -60), view, [card], { x: 300, y: -20 });
  check("close up, a selected place on screen keeps its name in view; one off screen does not drag it in", -60 + tall.dy >= 15 && gone.dy === 0);

  // The hover line itself, over a grid of county spots.
  let probed = null;
  stage.callbacks.onProbe = (p) => (probed = p);
  let spots = 0;
  let apart = 0;
  for (let px = 25; px < 1050; px += 50) {
    for (let py = 150; py < 648; py += 50) {
      stage.lastProbeMs = -1e9;
      probed = null;
      stage.handlePointerMove({ clientX: px, clientY: py });
      if (!probed?.isInsideOc) continue;
      spots++;
      if (getZipByCode(probed.nearestZip).city !== probed.nearestCityName) apart++;
    }
  }
  check("the hover line's city is always the shown ZIP's own city", spots > 40 && apart === 0, `${apart} of ${spots} spots disagree`);
  check("the hover line says it is a guess", nearPlaceText({ nearestCityName: "Irvine", nearestZip: "92620" }) === "Near Irvine · ZIP 92620");
  let off = 0;
  stage.cardObserver.disconnect = () => off++;
  stage.dispose();
  stage.dispose();
  check("the card watcher is let go once", off === 1 && stage.cardObserver === null);
}

// ---------------------------------------------------------------------------
// 11. Rounded corners, and the hover ray
// ---------------------------------------------------------------------------
{
  const KM = ((OC_BOUNDS.maxLat - OC_BOUNDS.minLat) * 110.916) / 114;
  const corner = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }];
  const rules = { step: 0.5, reach: 1, maxShift: 1 };
  const kept = (line) => line.some((p) => p.x === 10 && p.z === 0);
  check("a corner whose curve would climb the bank stays sharp", !kept(roundedLine(corner, rules)) && kept(roundedLine(corner, { ...rules, allow: () => false })));
  const { stage, frame } = makeStage();
  frame();
  const toLine = (p, line) => Math.min(...line.slice(1).map((b, i) => {
    const a = line[i];
    const u = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2)));
    return Math.hypot(p.x - a.x - (b.x - a.x) * u, p.z - a.z - (b.z - a.z) * u);
  }));
  const turn = (a, b, c) => {
    const d = Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x);
    return (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180) / Math.PI;
  };
  let moved = 0;
  let farBend = 0;
  let corners = 0;
  let mappedTurn = 0;
  const sharp = { road: [], river: [] };
  let worstClimb = 0;
  for (const [kind, records] of [["road", stage.freewayRecords], ["river", stage.riverRecords]]) {
    for (const rec of records) {
      const old = rec.feature.points.map((p) => latLngToWorld(p.lat, p.lng));
      const now = rec.samples;
      // The drawn tube's middle, not only the points it is strung on.
      const p = rec.tube.geometry.getAttribute("position");
      const drawn = [];
      for (let i = 0; i + 6 < p.count; i += 7) {
        let x = 0, z = 0;
        for (let k = 0; k < 6; k++) { x += p.getX(i + k) / 6; z += p.getZ(i + k) / 6; }
        drawn.push({ x, z });
      }
      for (const q of drawn) {
        const off = toLine(q, old) * KM;
        moved = Math.max(moved, off);
        if (off > 0.02) farBend = Math.max(farBend, Math.min(...old.map((o) => Math.hypot(o.x - q.x, o.z - q.z))) * KM);
      }
      for (const o of old) moved = Math.max(moved, toLine(o, drawn) * KM);
      // Roads come from mapped points, whose bends are real and close together: they have their own limit below.
      if (kind === "road") for (let n = 1; n < now.length - 1; n++) mappedTurn = Math.max(mappedTurn, turn(now[n - 1], now[n], now[n + 1]));
      else old.slice(1, -1).forEach((b, i) => {
        const was = turn(old[i], b, old[i + 2]);
        if (was < 2) return;
        corners++;
        const nearby = now.map((q, n) => [q, n]).filter(([q, n]) => n > 0 && n < now.length - 1 && Math.hypot(q.x - b.x, q.z - b.z) * KM < 0.42);
        const is = Math.max(...nearby.map(([, n]) => turn(now[n - 1], now[n], now[n + 1])));
        // The real lines are nearly smooth already: a bend this small needs no more rounding.
        if (is > Math.max(was * 0.5, 12)) sharp[kind].push(`${rec.feature.name} ${was.toFixed(0)} deg`);
      });
      if (kind === "river") {
        let low = Infinity;
        for (const s of now) {
          low = Math.min(low, s.elevFt);
          worstClimb = Math.max(worstClimb, s.elevFt - low);
        }
      }
    }
  }
  check("no rounded line is more than 150 m from the old one, and only near its bends", moved <= 0.15 && farBend <= 0.42, `${(moved * 1000).toFixed(0)} m at most, within ${farBend.toFixed(2)} km of a bend`);
  check("every road turns a little at a time, hairpins included", mappedTurn > 0 && mappedTurn < 25, `${mappedTurn.toFixed(0)} deg at most between two points`);
  check("river bends are too, but for the few that would climb the bank", sharp.river.length <= 6, `left sharp: ${sharp.river.join(", ") || "none"}`);
  check("rounded rivers still run downhill: no climb over 15 ft", worstClimb <= 15, `${worstClimb.toFixed(1)} ft`);

  const ray = new THREE.Raycaster();
  const drawnY = stage.terrainGeo.getAttribute("position");
  let worst = 0;
  let split = 0;
  let hits = 0;
  let slow = 0;
  let quick = 0;
  const views = [stage.camera.position.clone(), new THREE.Vector3(20, 12, 30), new THREE.Vector3(-50, 6, 40), new THREE.Vector3(0, 90, 0.01)];
  for (const from of views) {
    stage.camera.position.copy(from);
    stage.camera.lookAt(from.x === 20 ? 40 : 0, 2, 0);
    stage.camera.updateMatrixWorld();
    for (let x = -0.95; x < 1; x += 0.27) for (let y = -0.95; y < 1; y += 0.31) {
      ray.setFromCamera(new THREE.Vector2(x, y), stage.camera);
      let t0 = performance.now();
      const was = ray.intersectObject(stage.terrainMesh, false)[0]?.point;
      slow += performance.now() - t0;
      t0 = performance.now();
      const is = rayToGround(stage.grid, (i) => drawnY.getY(i), ray.ray.origin, ray.ray.direction);
      quick += performance.now() - t0;
      if (!was !== !is) split++;
      else if (is) {
        hits++;
        worst = Math.max(worst, Math.hypot(was.x - is.x, was.z - is.z) * KM * 1000);
      }
    }
  }
  const down = rayToGround(stage.grid, (i) => drawnY.getY(i), { x: 3, y: 90, z: 4 }, { x: 0, y: -1, z: 0 });
  check("the quick hover ray lands where the slow one did, to within 20 m", hits > 80 && split === 0 && worst < 20 && down?.x === 3 && down?.z === 4, `${hits} hits, worst ${worst.toFixed(3)} m, ${split} disagree`);
  const tries = views.length * 8 * 7;
  check("and takes a fraction of the time", quick * 5 < slow, `${(slow / tries).toFixed(2)} ms before, ${(quick / tries).toFixed(3)} ms now`);
  stage.dispose();
}

// ---------------------------------------------------------------------------
// 12. The shore, the county line and the sea, drawn per pixel
// ---------------------------------------------------------------------------
{
  const times = [];
  let dist = null;
  for (let i = 0; i < 4; i++) {
    const t0 = performance.now();
    dist = shoreDistances(full);
    times.push(performance.now() - t0);
  }
  check("shore and county distances take under 150 ms", Math.min(...times) < 150, `${times.map((t) => t.toFixed(0)).join(", ")} ms`);
  const { coastKm, countyKm } = dist;

  /** The slow way: this point against every stretch of the line. */
  const slowKm = (at, line) => Math.min(...line.slice(1).map((b, i) => {
    const a = line[i];
    const [ax, ay, bx, by] = [(a.lng - at.lng) * 92.42, (a.lat - at.lat) * 110.916, (b.lng - at.lng) * 92.42, (b.lat - at.lat) * 110.916];
    const u = Math.min(1, Math.max(0, -(ax * (bx - ax) + ay * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    return Math.hypot(ax + (bx - ax) * u, ay + (by - ay) * u);
  }));
  const spotAt = (i) => worldToLatLng(((i % 256) / 255 - 0.5) * 120, (Math.floor(i / 256) / 255 - 0.5) * 114);
  for (const [what, got, line] of [["shore", coastKm, EXTENDED_COASTLINE], ["county line", countyKm, COUNTY_LAND_LINE]]) {
    // 200 spots spread evenly over the points within reach.
    const near = [...got.keys()].filter((i) => Math.abs(got[i]) < LINE_REACH_KM);
    const spots = Array.from({ length: 200 }, (_, k) => near[Math.floor((k * near.length) / 200)]);
    const off = Math.max(...spots.map((i) => Math.abs(Math.abs(got[i]) - slowKm(spotAt(i), line)) * 1000));
    const far = [...got.keys()].filter((i) => Math.abs(got[i]) >= LINE_REACH_KM).filter((_, k) => k % 300 === 0);
    check(`distance to the ${what} matches the slow sum at 200 spots to 20 m, and is only cut short out of reach`, off < 20 && far.length > 50 && far.every((i) => slowKm(spotAt(i), line) >= LINE_REACH_KM - 0.02), `worst ${off.toFixed(2)} m, ${far.length} far spots`);
  }
  let wrongSide = 0;
  coastKm.forEach((km, i) => {
    const land = full.landMask[i] > 0.5;
    if (km > 0 !== land || (land && km > 0 && countyKm[i] !== 0 && countyKm[i] > 0 !== full.ocMask[i] > 0.5)) wrongSide++;
  });
  check("every grid point is on the right side: land or sea, in or out of the county", wrongSide === 0, `${wrongSide} wrong`);

  check("the sand is full at the shore and gone by 250 m inland, and seaward of the surf", sandStrength(0) === 1 && sandStrength(0.15) > 0.3 && sandStrength(0.25) === 0 && sandStrength(3) === 0 && sandStrength(-0.45) === 0);
  check("just past the surf the water is one even shallow colour, never on the land", shallowStrength(-0.5) > 0.9 && shallowStrength(-0.8) === 0 && shallowStrength(-0.3) === 0 && shallowStrength(0.1) === 0);
  const across = (f, perPx) => { let px = 0; for (let d = -8; d <= 8; d += 0.01) px += f(d * perPx, perPx) * 0.01; return px; };
  const wide = [0.005, 0.05, 0.3].map((k) => across((km, perPx) => countyLineStrength(km, 5, perPx), k));
  check("the county line is 1.5 to 2.5 px wide at three zooms", wide.every((w) => w >= 1.5 && w <= 2.5), wide.map((w) => w.toFixed(2)).join(", "));
  check("the surf is never thinner than 2 px", [0.03, 0.05, 0.3].every((k) => across((km, perPx) => surfStrength(km + SURF_AT_KM, perPx), k) > 1.9));
  check("land outside the county is half as bright; the open sea is not dimmed", countyDim(-1, 1, 0.01) === 0.5 && countyDim(1, 1, 0.01) === 1 && countyDim(-1, -1, 0.01) === 1);

  // Three.js draws each cell as two triangles, and the card blends the corners' numbers across them.
  const blend = (values, w) => gridElevationFt({ ...full, elevationsFt: values }, w.x, w.z);
  const coast = OC_COASTLINE_POINTS.slice(1).flatMap((b, i) => Array.from({ length: 40 }, (_, k) => {
    const a = OC_COASTLINE_POINTS[i];
    const u = k / 40;
    const [from, to] = [latLngToWorld(a.lat, a.lng), latLngToWorld(b.lat, b.lng)];
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    return { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u, seaX: (from.z - to.z) / long, seaZ: (to.x - from.x) / long };
  }));
  // The two ends are where the county line comes ashore.
  const middle = coast.filter((_, n) => n > 12 && n < coast.length - 12);
  const lineAtSea = middle.filter((w) => [-0.3, -0.1, 0, 0.1].some((o) => countyLineStrength(blend(countyKm, w), blend(coastKm, w) + o, 0.1) > 0)).length;
  check("no county line along the sea", lineAtSea === 0, `${lineAtSea} of ${middle.length} spots`);

  // Walk straight out to sea from each spot until the surf.
  const surf = [];
  for (const w of coast) {
    let best = null;
    for (let k = 0; k <= 150; k++) {
      const at = { x: w.x + w.seaX * k * 0.01, z: w.z + w.seaZ * k * 0.01 };
      const off = Math.abs(blend(coastKm, at) - SURF_AT_KM);
      if (!best || off < best.off) best = { ...at, off };
    }
    surf.push(best);
  }
  const gaps = surf.map((s, i) => ({ i, off: s.off, county: blend(countyKm, s) })).filter((s) => surfStrength(SURF_AT_KM + s.off, 0.01) < 1 || s.county <= 0);
  check("one unbroken surf line from Seal Beach to San Clemente", gaps.length === 0, `${gaps.length} gaps in ${surf.length} spots ${gaps.slice(0, 3).map((g) => `#${g.i} ${g.off.toFixed(3)} ${g.county.toFixed(2)}`).join(", ")}`);
  const heights = surf.map((s) => gridElevationFt(full, s.x, s.z));
  check("the surf's inner edge is past the widest bluff face", SURF_AT_KM + 0.06 <= -Math.hypot((120 / 255) * 0.5468, (114 / 255) * 0.5546));
  check("the surf is on the sea side, on smooth sea bed clear of the bluffs", heights.every((ft) => ft < 0 && ft > -30), `${Math.min(...heights).toFixed(0)} to ${Math.max(...heights).toFixed(0)} ft`);
  const oldBuried = [1, 2.8, 6].map((exag) => coast.filter((w) => elevationFtToWorldY(gridElevationFt(full, w.x, w.z), exag) > 0.03 + 0.09).length);
  check("where the old fixed-height tube was under the land at every exaggeration, the new line cannot be", oldBuried.every((n) => n > 50), `tube buried at ${oldBuried.join(", ")} of ${coast.length} spots`);

  // The graphics card's own text, read as JavaScript, against the functions.
  const smoothstep = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  const asJs = (glsl) => glsl.replace(/^float (\w+)\(([^)]*)\) \{/gm, (_, name, args) => `function ${name}(${args.replace(/float /g, "")}) {`)
    .replace(/\bfloat (?=\w+ =)/g, "const ").replace(/\b(max|min|abs)\(/g, "Math.$1(");
  const card = new Function("smoothstep", `${asJs(SHORE_GLSL)} return { sandStrength, shallowStrength, surfStrength, countyLineStrength, countyDim };`)(smoothstep);
  let apart = 0;
  for (let a = -1.6; a <= 1.6; a += 0.013) for (const perPx of [0, 0.004, 0.05, 0.4]) {
    apart = Math.max(apart, Math.abs(card.sandStrength(a) - sandStrength(a)), Math.abs(card.shallowStrength(a) - shallowStrength(a)), Math.abs(card.surfStrength(a, perPx) - surfStrength(a, perPx)));
    for (const coastAt of [-1, -0.2, 0.3]) apart = Math.max(apart, Math.abs(card.countyLineStrength(a, coastAt, perPx) - countyLineStrength(a, coastAt, perPx)), Math.abs(card.countyDim(a, coastAt, perPx) - countyDim(a, coastAt, perPx)));
  }
  const seaCard = new Function("smoothstep", "vec2", `${asJs(SEA_GLSL.slice(SEA_GLSL.indexOf("float waveFade")))} return waveFade;`)(smoothstep);
  for (let d = 0; d < 400; d += 7) apart = Math.max(apart, Math.abs(seaCard(d) - waveFade(d)));
  check("the shader's shore, county and wave sums are the tested ones", apart < 1e-12, `worst ${apart}`);

  // Land colours: plain ramp times hill shade, with no sand or border mixed in anywhere.
  const { stage, frame } = makeStage();
  const color = stage.terrainGeo.getAttribute("color");
  let painted = 0;
  for (let i = 0; i < color.count; i++) {
    if (stage.grid.landMask[i] < 0.5) continue;
    const c = { r: 0, g: 0, b: 0 };
    elevationColor(stage.grid.elevationsFt[i], c);
    if (Math.abs(color.getX(i) - srgbToLinear(Math.min(1, c.r * stage.shade[i]))) > 1e-5 || Math.abs(color.getZ(i) - srgbToLinear(Math.min(1, c.b * stage.shade[i]))) > 1e-5) painted++;
  }
  check("the land's own colours hold no beach or border paint", painted === 0, `${painted} painted`);
  // Every triangle with a land corner: its colour is blended across it, so a sea-blue corner would show behind the beach.
  let blue = 0;
  const cells = stage.terrainGeo.index.array;
  for (let i = 0; i < cells.length; i += 3) {
    const three = [cells[i], cells[i + 1], cells[i + 2]];
    if (three.some((v) => stage.grid.landMask[v] > 0.5) && three.some((v) => color.getZ(v) > color.getX(v) && stage.grid.elevationsFt[v] < 350)) blue++;
  }
  check("no sea blue is blended into the land behind the beach", blue === 0, `${blue} triangles`);
  const on = stage.countyOn.value;
  stage.setLayers({ ...LAYERS, shadingMode: "weather_radar" });
  const inRadar = stage.countyOn.value;
  stage.setLayers(LAYERS);
  check("the county line is off in the rain radar view and back after it", on === 1 && inRadar === 0 && stage.countyOn.value === 1);

  // The sea
  const std = THREE.ShaderLib.standard;
  const sea = { uniforms: {}, vertexShader: std.vertexShader, fragmentShader: std.fragmentShader };
  stage.waterMat.onBeforeCompile(sea);
  check("the second wave size goes into this Three.js version's sea shader", (sea.fragmentShader.match(/secondWaveUv\(v[MN]/g) ?? []).length === 2 && /waveFade\(length\(vViewPosition\)\)/.test(sea.fragmentShader));
  const odd = { fragmentShader: "void main(){}" };
  check("a sea shader without the expected places is left alone", !patchSeaShader(odd, THREE.ShaderChunk) && odd.fragmentShader === "void main(){}");
  const tex = createWaterNormalTexture();
  const read = (u, v) => tex.image.data[((Math.floor((((v % 1) + 1) % 1) * 256)) * 256 + Math.floor((((u % 1) + 1) % 1) * 256)) * 4] - 128;
  /** How alike the sea is one whole picture further on: 1 is a perfect repeat. */
  const repeat = (at) => {
    let same = 0;
    let all = 0;
    for (let u = 0.011; u < 7; u += 0.083) for (let v = 0.017; v < 7; v += 0.091) { const h = at(u, v); same += h * at(u + 1, v); all += h * h; }
    return same / all;
  };
  const was = repeat(read);
  const now = repeat((u, v) => read(u, v) + read(...secondWaveUv(u, v)));
  check("the waves no longer repeat from one picture to the next, and are calmer far away", was > 0.99 && now < 0.8 && waveFade(10) === 1 && waveFade(200) < 0.21, `alike ${was.toFixed(2)} before, ${now.toFixed(2)} now`);

  const said = console.error;
  console.error = () => {};
  const broken = (text) => stage.renderer.debug.onShaderError({ getProgramInfoLog: () => "", getShaderInfoLog: () => "", getShaderSource: () => text }, {}, {}, {});
  broken(sea.fragmentShader);
  broken("contourStrength");
  console.error = said;
  frame();
  const bare = { uniforms: {}, vertexShader: std.vertexShader, fragmentShader: std.fragmentShader };
  stage.waterMat.onBeforeCompile(bare);
  const outsideAt = stage.grid.ocMask.findIndex((m, i) => m < 0.5 && stage.grid.landMask[i] > 0.5);
  const dimmed = { r: 0, g: 0, b: 0 };
  elevationColor(stage.grid.elevationsFt[outsideAt], dimmed);
  check(
    "if those shaders cannot be built, sea and land are still drawn, and the land outside is still dimmed",
    bare.fragmentShader === std.fragmentShader && stage.waterMat.customProgramCacheKey() === "oc-sea-plain" && Math.abs(color.getY(outsideAt) - srgbToLinear(dimmed.g * stage.shade[outsideAt] * 0.5)) < 1e-5,
  );
  let freed = 0;
  for (const part of [stage.waterMat, stage.terrainGeo, stage.terrainMat]) part.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("the sea and the land with its distances are freed once", freed === 3, `${freed}`);
}

// ---------------------------------------------------------------------------
// 13. One Santiago Peak label, and wind that lies along the ground
// ---------------------------------------------------------------------------
{
  const { stage, frame } = makeStage({ weather: "santa_ana_winds" });
  const peak = stage.landmarkRecords.find((l) => l.landmark.id === "santiago-peak");
  const station = () => stage.beaconRecords.find((b) => b.station.id === "santiago-peak");
  const run = () => { for (let i = 0; i < 8; i++) frame(); };
  const drawn = () => Number(peak.labelSprite.visible) + Number(station().sprite.visible) + Number(stage.selectionSprite?.visible ?? false);
  // Close up, where there is room on screen for the peak's label and its station's, one above the other.
  const { x, y, z } = peak.group.position;
  stage.cameraGoal = null;
  stage.controls.target.set(x, y + 4, z);
  stage.camera.position.set(x - 14, y + 8, z + 18);
  run();
  const chosen = drawn();
  stage.setSelected(null);
  run();
  const loose = drawn();
  check("Santiago Peak has one label, selected or not", chosen === 1 && loose === 1 && station().sprite.visible, `${chosen} selected, ${loose} not`);
  stage.setLayers({ ...LAYERS, showWeatherBeacons: false });
  run();
  check("with weather labels off the peak keeps its own", peak.labelSprite.visible);
  stage.setLayers(LAYERS);

  const pos = stage.windStreaks.lines.geometry.getAttribute("position");
  let low = Infinity;
  let high = -Infinity;
  let longest = 0;
  for (let i = 0; i < pos.count; i += 12) longest = Math.max(longest, Math.hypot(pos.getX(i + 11) - pos.getX(i), pos.getZ(i + 11) - pos.getZ(i)));
  for (let i = 0; i < pos.count; i++) {
    const ground = Math.max(0, elevationFtToWorldY(gridElevationFt(stage.grid, pos.getX(i), pos.getZ(i)), stage.currentExag));
    low = Math.min(low, pos.getY(i) - ground);
    if (ground < 1) high = Math.max(high, pos.getY(i) - ground);
  }
  check("wind streaks are long and lie close to the low ground", longest > 8 && high < 1.2, `${longest.toFixed(1)} long, ${low.toFixed(2)} to ${high.toFixed(2)} above`);
  stage.dispose();
}

// ---------------------------------------------------------------------------
// 14. Freeway names
// ---------------------------------------------------------------------------
{
  // Real type widths, near enough: without them every short name would be the same narrow size.
  const plainDocument = globalThis.document;
  const pen = new Proxy({}, {
    get: (own, key) => (key in own ? own[key] : key === "measureText" ? (text) => ({ width: text.length * 0.573 * parseFloat(/([\d.]+)px/.exec(own.font)[1]) }) : () => {}),
    set: (own, key, value) => { own[key] = value; return true; },
  });
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  const { stage, frame } = makeStage({ w: 1600, h: 900 });
  const names = stage.roadNames;
  const others = () => [stage.selectionSprite, ...stage.landmarkRecords.map((l) => l.labelSprite), ...stage.beaconRecords.map((b) => b.sprite), ...stage.cityLabels.map((l) => l.sprite)].filter((s) => s?.visible);
  const boxOf = (s) => {
    s.updateWorldMatrix(true, false);
    const { w, h } = s.userData.px;
    const v = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld).project(stage.camera);
    return { x: ((v.x + 1) / 2) * 1600 + (0.5 - s.center.x) * w, y: ((1 - v.y) / 2) * 900 + s.center.y * h - h / 2, w, h };
  };
  const meet = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  const clashes = () => {
    const mine = names.filter((n) => n.sprite.visible).map((n) => boxOf(n.sprite));
    const rest = others().map(boxOf);
    return mine.filter((b, i) => rest.some((o) => meet(b, o)) || mine.some((o, k) => k !== i && meet(b, o)) || stage.cardRects.some((c) => meet(b, { x: c.x + c.w / 2, y: c.y + c.h / 2, w: c.w, h: c.h }))).length;
  };
  const unnamed = () => OC_FREEWAYS.filter((f) => !names.some((n) => n.road.feature.id === f.id && n.sprite.visible)).map((f) => f.label);
  const run = (n = 8) => { for (let i = 0; i < n; i++) frame(); };
  run(100); // a sign with no room waits up to a second before it moves
  // Section 27 asks for all 13 on the map the page opens on.
  check("with every pin, tower and weather badge on, at most 2 of 11 freeways wait for room for their sign at 1600x900", unnamed().length <= 2, unnamed().join(", ") || `${names.filter((n) => n.sprite.visible).length} names on ${OC_FREEWAYS.length} roads`);
  check("no freeway name lies on another name", clashes() === 0);
  const px = Math.min(...names.map((n) => n.sprite.userData.typePx));
  check("freeway names are at least 11 px type", px >= 11, `${px.toFixed(1)} px`);
  const offRoad = () => Math.max(...names.filter((n) => n.sprite.visible).map((n) => {
    const p = n.road.tube.geometry.getAttribute("position");
    let best = Infinity;
    for (let i = 0; i < p.count; i++) best = Math.min(best, Math.hypot(p.getX(i) - n.sprite.position.x, p.getY(i) - n.sprite.position.y, p.getZ(i) - n.sprite.position.z));
    return best;
  }));
  const flat = offRoad();
  stage.setLayers({ ...LAYERS, verticalExaggeration: 6 });
  for (let i = 0; i < 200; i++) frame(50);
  check("they stand on the drawn road, stretched land or not", flat < 0.25 && offRoad() < 0.25, `${flat.toFixed(2)}, ${offRoad().toFixed(2)} units from the road's skin`);
  stage.setLayers(LAYERS);
  for (let i = 0; i < 200; i++) frame(50);

  const rect = { left: 1180, top: 12, width: 400, height: 860 };
  const onStageResize = onResize;
  stage.setCards([{ getBoundingClientRect: () => rect }]);
  onResize = onStageResize;
  run();
  check("with a card over the map no freeway name is under it", clashes() === 0 && names.some((n) => n.sprite.visible));
  stage.setCards([]);
  onResize = onStageResize;
  run();

  // A slow half turn: count names that go and come back, or leave a place and return to it, within half a second.
  const from = stage.camera.position.clone().sub(stage.controls.target);
  stage.cameraGoal = null;
  let blinks = 0;
  let clash = 0;
  const past = names.map(() => []);
  let hides = 0;
  let passes = 0;
  const named = new Map(OC_FREEWAYS.map((f) => [f.label, 0]));
  const shownAt = names.map((n) => ({ shown: n.shown, i: -1e9 }));
  for (let i = 0; i < 1800; i++) {
    stage.camera.position.copy(from).applyAxisAngle(new THREE.Vector3(0, 1, 0), (i / 1800) * Math.PI).add(stage.controls.target);
    frame();
    if (i % 4) continue;
    clash += clashes();
    passes++;
    const missing = unnamed();
    for (const label of named.keys()) if (!missing.includes(label)) named.set(label, named.get(label) + 1);
    names.forEach((n, k) => {
      const seen = shownAt[k];
      if (n.shown === seen.shown) return;
      if (!n.shown) hides++;
      if (i - seen.i < 30) blinks++;
      Object.assign(seen, { shown: n.shown, i });
    });
    names.forEach((n, k) => {
      const seen = past[k];
      if (seen.length && seen.at(-1).at === n.at) return;
      const back = seen.at(-2);
      if (back && back.at === n.at && i - seen.at(-1).i < 30) blinks++;
      seen.push({ at: n.at, i });
    });
  }
  check("a slow half turn of the map makes no freeway name blink or hop to and fro", blinks === 0, `${blinks} blinks`);
  const moves = past.reduce((n, p) => n + p.length - 1, 0);
  check("freeway names change place 20 times or fewer on the way round", moves <= 20, `${moves} moves and ${hides} short waits in 30 seconds`);
  const share = [...named].map(([label, n]) => ({ label, pct: (n / passes) * 100 })).sort((a, b) => a.pct - b.pct);
  check("and every freeway is named at least 90% of the time", share[0].pct >= 90, share.slice(0, 4).map((r) => `${r.label} ${r.pct.toFixed(0)}%`).join(", "));
  check("and none lies on another name on the way round", clash === 0, `${clash}`);

  // One name, four places; another label sits on the third, where the name is now.
  const size = { w: 60, h: 20 };
  const line = { spots: [100, 700, 400, 520].map((x) => ({ x, y: 300, ...size })), along: [0, 60, 30, 42], at: 2, shown: true, hiddenSec: 0, fading: false };
  const other = [{ x: 410, y: 300, ...size }];
  const pass = (name, drawn, dt) => placeRovingLabels([name], drawn, 1000, 600, [], dt)[0];
  const start = pass(line, other, 0.1);
  const waiting = { ...line, shown: false };
  check("a freeway name whose place is taken hides at once and keeps its place for a while", !start.shown && start.cut && start.at === 2 && !pass({ ...waiting, hiddenSec: 0.5 }, other, 0.1).shown && pass({ ...waiting, hiddenSec: 0.5 }, other, 0.1).at === 2);
  check("it comes back there when the place clears, but not so soon that it blinks", !pass({ ...waiting, hiddenSec: 0.1 }, [], 0.1).shown && pass({ ...waiting, hiddenSec: 0.5 }, [], 0.1).shown && pass({ ...waiting, hiddenSec: 0.5 }, [], 0.1).at === 2);
  check("after the wait it moves to the nearest free place, not the first in the list", pass({ ...waiting, hiddenSec: 2 }, other, 0.1).at === 3);

  stage.setLayers({ ...LAYERS, showFreeways: false });
  run();
  check("Freeways off takes the names away, and on brings them back", !stage.roadNameGroup.visible && (stage.setLayers(LAYERS), run(), stage.roadNameGroup.visible));
  let freed = 0;
  for (const n of names) for (const part of [n.sprite.material, n.sprite.material.map]) part.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("each freeway name is freed once", freed === names.length * 2, `${freed} of ${names.length * 2}`);
  globalThis.document = plainDocument;
}

// ---------------------------------------------------------------------------
// 15. Where roads meet, and how high they run
// ---------------------------------------------------------------------------
{
  const KM = ((OC_BOUNDS.maxLat - OC_BOUNDS.minLat) * 110.916) / 114;
  const { stage, frame } = makeStage();
  const drawnLine = (id) => stage.freewayRecords.find((r) => r.feature.id === id)?.samples ?? [];
  const metres = (p, line) => Math.min(...line.slice(1).map((b, i) => {
    const a = line[i];
    const u = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1)));
    return Math.hypot(p.x - a.x - (b.x - a.x) * u, p.z - a.z - (b.z - a.z) * u);
  })) * KM * 1000;
  // Every end that is a junction. The others leave the county or stop where the freeway does.
  const joins = [
    ["i-405", -1, "i-5"], ["sr-55", 0, "sr-91"], ["sr-22", 0, "i-405"], ["sr-22", -1, "sr-55"], ["sr-57", -1, "i-5"], ["sr-73", 0, "i-405"], ["sr-73", -1, "i-5"],
    ["sr-241", 0, "sr-91"], ["sr-133", 0, "pch-sr1"], ["sr-133", -1, "sr-241"], ["sr-261", -1, "sr-241"],
  ].map(([id, end, to]) => ({ id, to, off: drawnLine(id).length ? metres(drawnLine(id).at(end), drawnLine(to)) : Infinity }));
  check("every road that ends at another road reaches it, as drawn (within 10 m)", joins.every((j) => j.off <= 10), `worst ${Math.max(...joins.map((j) => j.off)).toFixed(0)} m; ${joins.filter((j) => j.off > 10).map((j) => `${j.id} to ${j.to} ${j.off.toFixed(0)} m`).join(", ")}`);
  // These two cross the I-5 and end just past it.
  const past = ["sr-261", "pch-sr1"].map((id) => Math.min(...drawnLine(id).map((p) => metres(p, drawnLine("i-5")))));
  check("SR-261 and PCH cross the I-5", Math.max(...past) < 100, past.map((m) => `${m.toFixed(0)} m`).join(", "));
  const meets = ["i-405", "i-5"].map((id) => Math.min(...drawnLine("sr-133").map((p) => metres(p, drawnLine(id)))));
  check("SR-133 crosses the 405 and the I-5 on its way", drawnLine("sr-133").length > 0 && Math.max(...meets) < 150);

  const turns = (ft) => {
    let last = 0;
    let n = 0;
    for (let i = 1; i < ft.length; i++) {
      const way = Math.sign(Math.round((ft[i] - ft[i - 1]) * 100));
      if (way && last && way !== last) n++;
      if (way) last = way;
    }
    return n;
  };
  const kmBetween = (line) => { const at = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z) * KM); return at; };
  const pch = drawnLine("pch-sr1");
  const ground = pch.map((s) => gridElevationFt(stage.grid, s.x, s.z));
  const old = gradeRoadFt(ground, kmBetween(pch));
  const laguna = pch.map((s, i) => [worldToLatLng(s.x, s.z).lat, i]).filter(([lat]) => lat > 33.5 && lat < 33.575).map(([, i]) => i);
  const [was, is] = [turns(laguna.map((i) => old[i])), turns(laguna.map((i) => pch[i].elevFt))];
  check("PCH ripples at most two thirds as often along Laguna Beach", was > 4 && is <= (was * 2) / 3, `height turns ${was} times before, ${is} now`);
  check("easing PCH never puts it under the ground", pch.every((s, i) => s.elevFt >= ground[i] - 1e-6), `lifted ${Math.max(...pch.map((s, i) => s.elevFt - ground[i])).toFixed(0)} ft at most`);

  for (const exag of [1, 2.8, 6]) {
    stage.setLayers({ ...LAYERS, verticalExaggeration: exag });
    for (let i = 0; i < 200; i++) frame(50);
    let low = Infinity;
    let where = "";
    for (const rec of stage.freewayRecords) {
      const p = rec.tube.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i += 7) {
        const mid = new THREE.Vector3();
        for (let k = 0; k < 6; k++) mid.add(new THREE.Vector3().fromBufferAttribute(p, i + k));
        mid.divideScalar(6);
        const above = mid.y - elevationFtToWorldY(gridElevationFt(stage.grid, mid.x, mid.z), exag);
        if (above < low) [low, where] = [above, rec.feature.label];
      }
    }
    check(`no freeway is under the drawn ground at ${exag}x height`, stage.currentExag === exag && low > 0, `closest ${low.toFixed(3)} units (${where})`);
  }
  stage.dispose();
}

// ---------------------------------------------------------------------------
// 16. The harbors
// ---------------------------------------------------------------------------
{
  const { stage, frame } = makeStage();
  const meshes = stage.harborGroup.children;
  check("three harbors are drawn, each from a small mesh", meshes.length === 3 && meshes.every((m) => { const n = m.geometry.getAttribute("position").count / 3; return n > 200 && n < 12000; }), meshes.map((m) => `${m.name} ${m.geometry.getAttribute("position").count / 3} triangles`).join(", "));

  /** Is this spot under a drawn water triangle of that harbor? */
  const wet = (mesh, lat, lng) => {
    const w = latLngToWorld(lat, lng);
    const p = mesh.geometry.getAttribute("position").array;
    for (let i = 0; i < p.length; i += 9) {
      const side = (a, b) => (p[i + b] - p[i + a]) * (w.z - p[i + a + 2]) - (p[i + b + 2] - p[i + a + 2]) * (w.x - p[i + a]);
      const [x, y, z] = [side(0, 3), side(3, 6), side(6, 0)];
      if ((x >= -1e-6 && y >= -1e-6 && z >= -1e-6) || (x <= 1e-6 && y <= 1e-6 && z <= 1e-6)) return true;
    }
    return false;
  };
  const any = (lat, lng) => meshes.some((m) => wet(m, lat, lng));
  const lido = (lat, lng) => Math.hypot((lat - 33.611) * 110.916, (lng + 117.916) * 92.42) < 0.5;
  const dry = [];
  let onLido = 0;
  for (const h of OC_HARBORS) h.line.slice(1).forEach((b, i) => {
    const a = h.line[i];
    for (let k = 0; k <= 20; k++) {
      const [lat, lng] = [a.lat + ((b.lat - a.lat) * k) / 20, a.lng + ((b.lng - a.lng) * k) / 20];
      if (any(lat, lng)) continue;
      if (lido(lat, lng)) onLido++;
      else dry.push(`${h.name} ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    }
  });
  check("water covers every centre line, but for where Newport's crosses Lido Isle", dry.length === 0 && onLido > 0 && onLido < 20, `${onLido} spots on the island; ${dry.slice(0, 3).join("; ")}`);
  const around = (lat, lng, km) => Array.from({ length: 12 }, (_, i) => [lat + (Math.sin(i) * km) / 110.916, lng + (Math.cos(i) * km) / 92.42]);
  check("Lido Isle and Balboa Island are dry land", [[33.611, -117.916], [33.606, -117.889]].every(([lat, lng]) => around(lat, lng, 0.08).every(([a, b]) => !any(a, b) && !harborAt(a, b) && sampleElevationFt(a, b) >= 2)));
  const beside = [[33.6135, -117.916], [33.6085, -117.916]];
  check("there is water on both sides of Lido Isle", beside.every(([lat, lng]) => any(lat, lng)));

  const [newport, backBay] = meshes;
  const touching = Array.from({ length: 60 }, (_, i) => 33.605 + i * 0.0002).filter((lat) => wet(newport, lat, -117.9048) || wet(backBay, lat, -117.9048)).length;
  check("Newport Harbor runs into the Back Bay with no dry gap", wet(newport, 33.608, -117.905) && wet(backBay, 33.6165, -117.904) && touching === 60, `${touching} of 60`);
  check("and out to the sea by the Wedge", wet(newport, 33.5935, -117.8795) && isOcean(33.59, -117.8783) && wet(newport, 33.59, -117.8783));

  let strays = 0;
  let coarse = 0;
  const gap = [];
  for (const exag of [1, 2.8, 6]) {
    stage.setLayers({ ...LAYERS, verticalExaggeration: exag });
    for (let i = 0; i < 200; i++) frame(50);
    stage.scene.updateMatrixWorld();
    let low = Infinity;
    for (const m of meshes) {
      const p = m.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i += 3) {
        for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]]) {
          const x = p.getX(i) * a + p.getX(i + 1) * b + p.getX(i + 2) * c;
          const z = p.getZ(i) * a + p.getZ(i + 1) * b + p.getZ(i + 2) * c;
          low = Math.min(low, m.matrixWorld.elements[13] - elevationFtToWorldY(gridElevationFt(stage.grid, x, z), exag));
          if (exag !== 1) continue;
          coarse++;
          const at = worldToLatLng(x, z);
          if (!isInsideOrangeCounty(at.lat, at.lng) && !isOcean(at.lat, at.lng)) strays++;
        }
      }
    }
    gap.push(low);
  }
  check("harbor water is above the drawn ground everywhere at 1x, 2.8x and 6x", gap.every((g) => g > 0.02), `closest ${gap.map((g) => g.toFixed(3)).join(", ")} units`);
  check("all three stay inside the county, or off its shore", strays === 0 && coarse > 1000, `${strays} of ${coarse} spots`);

  const pch = stage.freewayRecords.find((r) => r.feature.id === "pch-sr1").samples.map((s) => worldToLatLng(s.x, s.z));
  const fine = pch.slice(1).flatMap((b, i) => Array.from({ length: 10 }, (_, k) => [pch[i].lat + ((b.lat - pch[i].lat) * k) / 10, pch[i].lng + ((b.lng - pch[i].lng) * k) / 10]));
  const crossings = fine.filter(([lat, lng]) => harborKm(lat, lng) < 0);
  check("PCH is over water only at the Back Bay bridge", crossings.length > 0 && crossings.every(([lat, lng]) => Math.hypot((lat - 33.6165) * 110.916, (lng + 117.904) * 92.42) < 0.35), `${crossings.length} of ${fine.length} spots`);
  const creek = OC_RIVERS.find((r) => r.id === "san-diego-creek").points;
  check("San Diego Creek ends in the Back Bay and does not run on beside it", harborAt(creek.at(-1).lat, creek.at(-1).lng)?.id === "upper-newport-bay" && creek.slice(0, -1).every((p) => harborKm(p.lat, p.lng) > 0));

  // Straight down on the water, as a pointer would: no tower or pin in the way.
  stage.setLayers({ ...LAYERS, populationMode: "off", showPeaks: false });
  for (let i = 0; i < 200; i++) frame(50);
  let clicked;
  let hovered;
  stage.callbacks.onSelect = (e) => (clicked = e);
  stage.callbacks.onHoverEntity = (e) => (hovered = e);
  const point = (lat, lng) => {
    const w = latLngToWorld(lat, lng);
    stage.camera.position.set(w.x, 20, w.z + 0.01);
    stage.camera.lookAt(w.x, 0, w.z);
    stage.camera.updateMatrixWorld();
    const ev = { clientX: 525, clientY: 324 };
    stage.handlePointerMove(ev);
    stage.handlePointerDown(ev);
    stage.handlePointerUp(ev);
    return [hovered?.id, clicked?.id].join();
  };
  const named = [[33.604, -117.896], [33.638, -117.886], [33.7185, -118.0615]].map(([lat, lng]) => point(lat, lng));
  check("a click or hover on the water names it", named.join(" ") === "newport-harbor,newport-harbor upper-newport-bay,upper-newport-bay huntington-harbour,huntington-harbour" && OC_HARBORS.every((h) => placeById(h.id)), named.join(" "));
  check("and dry land next to it names nothing", point(33.7, -117.95) === ",");
  stage.setSelected({ kind: "landmark", id: "newport-harbor" });
  check("a chosen harbor gets the map's ring and label", stage.selectionRing.visible && stage.selectionSprite !== null);

  let freed = 0;
  const parts = meshes.flatMap((m) => [m.geometry, m.material]);
  for (const part of parts) part.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("each harbor is freed once", freed === parts.length && parts.length === 6, `${freed}`);
}

// ---------------------------------------------------------------------------
// 17. The rounded shore, and roads that end on the county line
// ---------------------------------------------------------------------------
{
  const km = (a, b) => [(b.lng - a.lng) * 92.42, (b.lat - a.lat) * 110.916];
  const kmTo = (p, line) => Math.min(...line.slice(1).map((b, i) => {
    const [dx, dy] = km(line[i], b);
    const [px, py] = km(line[i], p);
    const u = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - dx * u, py - dy * u);
  }));
  const dana = (p) => [[33.458, -117.714], [33.462, -117.686]].some(([lat, lng]) => Math.hypot(...km(p, { lat, lng })) < 1.3);
  const turnsOf = (line) => line.slice(1, -1).map((p, i) => {
    const [ax, ay] = km(line[i], p);
    const [bx, by] = km(p, line[i + 2]);
    return { p, deg: (Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) * 180) / Math.PI };
  });
  const sharpest = (line) => Math.max(...turnsOf(line).filter((t) => !dana(t.p)).map((t) => t.deg));
  check("the shore turns by 12 degrees or less at a time; the listed line does not", sharpest(EXTENDED_COASTLINE) <= 12 && sharpest(OC_SHORE_SOURCE_POINTS) > 12, `${sharpest(EXTENDED_COASTLINE).toFixed(1)} now, ${sharpest(OC_SHORE_SOURCE_POINTS).toFixed(1)} listed`);
  const moved = (from, line, at) => Math.max(...from.filter((p) => dana(p) === at).map((p) => kmTo(p, line)));
  const [plain, atDana] = [false, true].map((at) => Math.max(moved(OC_COASTLINE_POINTS, OC_SHORE_SOURCE_POINTS, at), moved(OC_SHORE_SOURCE_POINTS, OC_COASTLINE_POINTS, at)));
  check("no corner moved more than 60 m, or 150 m at Dana Point", plain <= 0.0601 && atDana <= 0.1501 && atDana > 0.1, `${(plain * 1000).toFixed(0)} m, ${(atDana * 1000).toFixed(0)} m`);
  check("Dana Point is still a headland: the shore turns by over 60 degrees there", turnsOf(OC_COASTLINE_POINTS).filter((t) => Math.hypot(...km(t.p, { lat: 33.458, lng: -117.714 })) < 0.8).reduce((sum, t) => sum + t.deg, 0) > 60);
  check("longitude always rises along the shore", EXTENDED_COASTLINE.every((p, i) => !i || p.lng > EXTENDED_COASTLINE[i - 1].lng));
  const same = (a, b) => a.lat === b.lat && a.lng === b.lng;
  check("both ends of the shore are where they were", same(OC_COASTLINE_POINTS[0], { lat: 33.742, lng: -118.113 }) && same(OC_COASTLINE_POINTS.at(-1), { lat: 33.386, lng: -117.594 }));
  const at = EXTENDED_COASTLINE.indexOf(OC_COASTLINE_POINTS[0]);
  check("land, sea, distances and county all use the one line", at > 0 && OC_COASTLINE_POINTS.length > 60 && OC_COASTLINE_POINTS.every((p, i) =>
    p === OC_COUNTY_POLYGON[i] && p === EXTENDED_COASTLINE[at + i] && Math.abs(signedCoastDistanceKm(p.lat, p.lng)) < 1e-6 && isOcean(p.lat - 0.0001, p.lng) && !isOcean(p.lat + 0.0001, p.lng)), `${OC_COASTLINE_POINTS.length} points`);
  let off = 0;
  for (let i = 0; i < 400; i++) {
    const p = { lat: 33.38 + ((i * 37) % 400) * 0.001425, lng: -118.12 + ((i * 91) % 400) * 0.001775 };
    off = Math.max(off, Math.abs(Math.abs(signedCoastDistanceKm(p.lat, p.lng)) - kmTo(p, EXTENDED_COASTLINE)));
  }
  check("skipping far stretches of shore gives the same distance as adding up all of them", off < 1e-9, `${off}`);
  const mouths = ["santa-ana-river", "aliso-creek", "san-juan-creek"].map((id) => OC_RIVERS.find((r) => r.id === id).points);
  check("the three creeks end at the water, and nowhere before it", mouths.every((m) => kmTo(m.at(-1), OC_COASTLINE_POINTS) < 0.001 && m.slice(0, -1).every((p) => signedCoastDistanceKm(p.lat, p.lng) > 0.2)));
  const pch = OC_FREEWAYS.find((f) => f.id === "pch-sr1").points;
  const wetRoad = pch.slice(1).flatMap((b, i) => Array.from({ length: 50 }, (_, k) => [pch[i].lat + ((b.lat - pch[i].lat) * k) / 50, pch[i].lng + ((b.lng - pch[i].lng) * k) / 50])).filter(([lat, lng]) => isOcean(lat, lng));
  check("PCH never runs into the sea", wetRoad.length === 0, `${wetRoad.length}`);

  const border = OC_COUNTY_POLYGON.slice(OC_COASTLINE_POINTS.length - 1);
  const road = (id) => OC_FREEWAYS.find((f) => f.id === id).points;
  const ends = [road("i-5")[0], road("sr-91")[0], road("sr-91").at(-1)].map((p) => kmTo(p, border) * 1000);
  check("I-5 and both ends of SR-91 stop within 100 m of the county line", ends.every((m) => m < 100), ends.map((m) => `${m.toFixed(0)} m`).join(", "));
}

// ---------------------------------------------------------------------------
// 18. Towers that do not hide the place
// ---------------------------------------------------------------------------
{
  const { stage, frame } = makeStage({ w: 1600, h: 900 });
  const settle = (n = 200) => { for (let i = 0; i < n; i++) frame(50); };
  const away = () => stage.camera.position.distanceTo(stage.controls.target);
  settle();
  const byKey = (key) => stage.pillarRecords.find((p) => p.key === key);
  const widths = () => stage.pillarRecords.map((p) => p.mesh.scale.x);
  const heights = () => stage.pillarRecords.map((p) => p.mesh.scale.y).join();
  const [fullWidths, fullHeights, full3d] = [widths(), heights(), away()];
  const shape = stage.pillarRecords[0].mesh.geometry;
  const look = (k) => { stage.camera.position.sub(stage.controls.target).setLength(k).add(stage.controls.target); stage.cameraGoal = null; frame(); };
  look(14);
  const near = [widths(), heights()];
  look((14 + full3d) / 2);
  const mid = [widths(), heights()];
  check("towers are full width in the county view, 45% at the closest zoom and between the two half way",
    fullWidths.every((w) => Math.abs(w - 1) < 0.001) && near[0].every((w) => Math.abs(w - CLOSE_WIDTH) < 0.001) && mid[0].every((w) => Math.abs(w - 0.725) < 0.001), [fullWidths[0], mid[0][0], near[0][0]].map((w) => w.toFixed(2)).join(", "));
  check("their heights are the same at every zoom, and nothing is rebuilt", near[1] === fullHeights && mid[1] === fullHeights && stage.pillarRecords[0].mesh.geometry === shape);
  check("a tower's cap is as slim as the tower", stage.pillarRecords.every((p) => p.capMesh.scale.x === p.mesh.scale.x && p.capMesh.scale.y === 1));
  check("width never jumps and never leaves 45% to 100%", Array.from({ length: 300 }, (_, i) => towerWidth(i, 14, 120)).every((w, i, all) => w >= 0.45 && w <= 1 && (!i || (w >= all[i - 1] && w - all[i - 1] < 0.01))));

  const eye = { x: 0, y: 10, z: 0 };
  const spot = { x: 20, y: 0, z: 0 };
  const post = { x: 10, z: 0, radius: 0.5, bottom: 0, top: 6 };
  check("a tower is in the way only between the eye and the place, and only if it is tall enough",
    standsBetween(eye, spot, post) && !standsBetween(eye, spot, { ...post, top: 4 }) && !standsBetween(eye, spot, { ...post, x: 25 }) && !standsBetween(eye, spot, { ...post, x: -5 }) && !standsBetween(eye, spot, { ...post, z: 0.7 }));

  // Newport Harbor, picked and flown to as the page does it. A ray to each spot of its centre line, against the towers as drawn.
  const harbor = OC_HARBORS.find((h) => h.id === "newport-harbor");
  const line = harbor.line.slice(1).flatMap((b, i) => Array.from({ length: 12 }, (_, k) => {
    const a = harbor.line[i];
    const w = latLngToWorld(a.lat + ((b.lat - a.lat) * k) / 12, a.lng + ((b.lng - a.lng) * k) / 12);
    return new THREE.Vector3(w.x, stage.harborGroup.position.y, w.z);
  }));
  const ray = new THREE.Raycaster();
  const inTheWay = () => {
    stage.scene.updateMatrixWorld();
    const hit = new Set();
    for (const at of line) {
      const to = at.clone().sub(stage.camera.position);
      ray.set(stage.camera.position, to.clone().normalize());
      ray.far = to.length();
      for (const p of stage.pillarRecords) if (ray.intersectObjects([p.mesh, p.capMesh], false).length) hit.add(p);
    }
    return [...hit];
  };
  stage.setSelected({ kind: "landmark", id: "newport-harbor" });
  stage.flyToLatLng(33.607, -117.905, 0);
  settle();
  const over = inTheWay();
  check("with Newport Harbor picked, no tower over its centre line is more than 30% there", over.every((p) => p.mesh.material.opacity <= 0.3 && p.capMesh.material.opacity <= 0.3) && stage.pillarRecords.some((p) => p.fade === 1), `${over.map((p) => `${p.label} ${(p.mesh.material.opacity * 100).toFixed(0)}%`).join(", ") || "none in the way"}`);

  const aim = (p) => {
    const v = new THREE.Vector3(p.worldX, p.capMesh.position.y, p.worldZ).project(stage.camera);
    stage.pointerNdc.set(v.x, v.y);
    return stage.pickInteractiveEntity();
  };
  const clicks = new Map();
  // A slow half turn round it: a tower may fade and come back, but not twice within a second.
  const from = stage.camera.position.clone().sub(stage.controls.target);
  const last = new Map();
  let flickers = 0;
  let changes = 0;
  let solid = 0;
  let step = 0;
  let before = stage.pillarRecords.map((p) => p.fade);
  let was = stage.pillarRecords.map((p) => p.covers);
  for (let i = 0; i < 1800; i++) {
    stage.camera.position.copy(from).applyAxisAngle(new THREE.Vector3(0, 1, 0), (i / 1800) * Math.PI).add(stage.controls.target);
    frame();
    stage.pillarRecords.forEach((p, k) => {
      step = Math.max(step, Math.abs(p.fade - before[k]));
      if (p.covers === was[k]) return;
      changes++;
      if (i - (last.get(k) ?? -1e9) < 60) flickers++;
      last.set(k, i);
    });
    before = stage.pillarRecords.map((p) => p.fade);
    was = stage.pillarRecords.map((p) => p.covers);
    for (const p of stage.pillarRecords) if (p.fade < 0.26 && !clicks.has(p)) clicks.set(p, aim(p)?.id === p.entity.id);
    if (i % 60 === 0) solid += inTheWay().filter((p) => p.fade > 0.9).length;
  }
  check("a slow half turn makes no tower flicker, and none hides the harbor on the way", flickers === 0 && changes >= 2 && step < 0.12 && solid === 0, `${changes} fades, ${flickers} flickers, largest step ${step.toFixed(2)}`);

  stage.setSelected({ kind: "landmark", id: "newport-harbor" });
  stage.flyToLatLng(33.607, -117.905, 0);
  settle();
  check("a click still finds the right city, faded or moved", aim(byKey("city:newport-beach"))?.id === "newport-beach" && aim(byKey("city:irvine"))?.id === "irvine" && clicks.size > 0 && [...clicks.values()].every(Boolean), `${[...clicks].map(([p, ok]) => `${p.label} faded, ${ok ? "found" : "missed"}`).join(", ")}`);
  stage.setSelected({ kind: "city", id: "anaheim" });
  settle();
  check("they all come back when another place is picked, and the picked city's own tower never fades", byKey("city:anaheim").fade === 1 && stage.pillarRecords.filter((p) => !p.covers).every((p) => p.fade === 1 && p.mesh.material.depthWrite));
  stage.flyToLatLng(33.607, -117.905, 0);
  check("a weather station's button counts as the place too", stage.flownTo !== null && (stage.setSelected({ kind: "city", id: "anaheim" }), stage.flownTo === null));

  const moved = [];
  const wet = [];
  for (const mode of ["city", "zip"]) {
    stage.setLayers({ ...LAYERS, populationMode: mode });
    for (const p of stage.pillarRecords) {
      const c = p.mesh.position;
      for (const share of [0, 0.5, 0.98]) for (let k = 0; k < 12; k++) {
        const at = worldToLatLng(c.x + Math.cos(k) * p.radius * share, c.z + Math.sin(k) * p.radius * share);
        if (harborKm(at.lat, at.lng) < 0 || isOcean(at.lat, at.lng)) { wet.push(p.label); break; }
      }
      const listedAt = latLngToWorld(p.lat, p.lng);
      const m = Math.hypot(listedAt.x - c.x, listedAt.z - c.z) * 555;
      if (m > 1) moved.push(`${p.label} ${m.toFixed(0)} m`);
    }
  }
  check("no tower's foot is in water, and only towers by the water were moved", wet.length === 0 && moved.length > 0 && moved.length <= 7, moved.join(", "));
  check("their data is untouched", getCityById("newport-beach").lat === 33.6189 && getCityById("newport-beach").lng === -117.9298);
  let freed = 0;
  const parts = new Set(stage.pillarRecords.flatMap((p) => [p.mesh.material, p.capMesh.material]));
  for (const part of parts) part.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("each tower is freed once", freed === parts.size, `${freed} of ${parts.size}`);
}

// ---------------------------------------------------------------------------
// 19. The two lakes
// ---------------------------------------------------------------------------
{
  const { stage, frame } = makeStage();
  const meshes = stage.lakeGroup.children;
  // Measured on the drawn water: the furthest two points of it, and the widest circle that fits.
  const sizes = OC_LAKES.map((lake, n) => {
    const p = meshes[n].geometry.getAttribute("position");
    const at = Array.from({ length: p.count }, (_, i) => worldToLatLng(p.getX(i), p.getZ(i)));
    let long = 0;
    for (const s of at.filter((_, i) => i % 5 === 0)) for (const e of at) long = Math.max(long, Math.hypot((s.lat - e.lat) * 110.916, (s.lng - e.lng) * 92.42));
    return { long, wide: 2 * Math.max(...at.map((s) => -kmToHarbor(lake, s.lat, s.lng))) };
  });
  check("Irvine Lake is about 2 km long and up to 0.6 km wide", sizes[0].long > 1.85 && sizes[0].long < 2.15 && sizes[0].wide > 0.45 && sizes[0].wide <= 0.6, `${sizes[0].long.toFixed(2)} by ${sizes[0].wide.toFixed(2)} km`);
  check("Lake Mission Viejo is about 1 km long and up to 0.45 km wide", sizes[1].long > 0.9 && sizes[1].long < 1.1 && sizes[1].wide > 0.35 && sizes[1].wide <= 0.45, `${sizes[1].long.toFixed(2)} by ${sizes[1].wide.toFixed(2)} km`);
  check("two lakes are drawn, each from a small mesh", meshes.length === 2 && meshes.every((m) => m.geometry.getAttribute("position").count / 3 < 3000), meshes.map((m) => m.geometry.getAttribute("position").count / 3).join(", "));
  // The drawn lines at their full width, and every tower's whole foot.
  const inWater = [];
  const kmToLake = (x, z) => { const { lat, lng } = worldToLatLng(x, z); return Math.min(...OC_LAKES.map((l) => kmToHarbor(l, lat, lng))); };
  for (const rec of [...stage.freewayRecords, ...stage.riverRecords]) {
    const p = (rec.casing ?? rec.tube).geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (kmToLake(p.getX(i), p.getZ(i)) < 0) { inWater.push(rec.feature.label); break; }
  }
  for (const populationMode of ["zip", "city"]) {
    stage.setLayers({ ...LAYERS, populationMode });
    for (const p of stage.pillarRecords) if (kmToLake(p.worldX, p.worldZ) < p.radius * 0.5546) inWater.push(p.key);
  }
  check("no drawn road, creek edge or tower foot is in a lake", inWater.length === 0, inWater.join(", "));
  const gaps = [];
  let uneven = 0;
  for (const exag of [1, 2.8, 6]) {
    stage.setLayers({ ...LAYERS, verticalExaggeration: exag });
    for (let i = 0; i < 200; i++) frame(50);
    stage.scene.updateMatrixWorld();
    for (const m of meshes) {
      const p = m.geometry.getAttribute("position");
      const heights = [];
      for (let i = 0; i < p.count; i++) heights.push(m.matrixWorld.elements[13] - elevationFtToWorldY(gridElevationFt(stage.grid, p.getX(i), p.getZ(i)), exag));
      gaps.push(Math.min(...heights));
      if (Math.max(...heights) - Math.min(...heights) > 0.002) uneven++;
    }
  }
  check("each lies on level ground at its own height, not at sea level, at 1x, 2.8x and 6x", gaps.every((g) => g > 0.02 && g < 0.05) && uneven === 0 && meshes.every((m) => m.position.y > 1), `${Math.min(...gaps).toFixed(3)} to ${Math.max(...gaps).toFixed(3)} units over the ground`);
  const steepest = Math.max(...OC_LAKES.flatMap((l) => l.line.flatMap((c) => Array.from({ length: 36 }, (_, i) => {
    const at = (km) => sampleElevationFt(c.lat + (Math.sin(i / 5.73) * km) / 110.916, c.lng + (Math.cos(i / 5.73) * km) / 92.42);
    return Math.max(...Array.from({ length: 40 }, (_, k) => Math.abs(at(k * 0.03 + 0.03) - at(k * 0.03)) / (0.03 * 3280.84)));
  }))));
  check("the banks ease up with no cliff: 45 degrees at the very most", steepest < 1, `${((Math.atan(steepest) * 180) / Math.PI).toFixed(0)} degrees at the steepest`);
  const near = [...OC_FREEWAYS, ...OC_RIVERS].filter((f) => groundPoints(f.points).some(([lat, lng]) => lakeAt(lat, lng))).map((f) => f.label);
  check("no road, creek or tower stands in a lake", near.length === 0 && [...OC_CITIES, ...OC_ZIPS].every((p) => !lakeAt(p.lat, p.lng)), near.join(", "));

  stage.setLayers({ ...LAYERS, populationMode: "off", showPeaks: false });
  for (let i = 0; i < 200; i++) frame(50);
  const named = OC_LAKES.map((l) => {
    const c = l.line[1];
    const w = latLngToWorld(c.lat, c.lng);
    stage.camera.position.set(w.x, 40, w.z + 0.01);
    stage.camera.lookAt(w.x, 0, w.z);
    stage.camera.updateMatrixWorld();
    stage.pointerNdc.set(0, 0);
    return stage.pickInteractiveEntity()?.id;
  });
  const cards = OC_LAKES.map((l) => placeById(l.id));
  check("a click names it, and its card says it is simplified and gives the height it is drawn at", named.join() === "irvine-lake,lake-mission-viejo" && cards.every((c) => /simplified/.test(c.description) && Math.abs(c.elevationFt - sampleElevationFt(c.lat, c.lng)) < 1), cards.map((c) => `${c.name} ${c.elevationFt} ft`).join(", "));
  let freed = 0;
  const parts = meshes.flatMap((m) => [m.geometry, m.material]);
  for (const part of parts) part.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("each lake is freed once", freed === 4 && parts.length === 4, `${freed}`);
}

// ---------------------------------------------------------------------------
// 20. Roads and rivers slim down close up and lie on the land; steep land shows its folds
// ---------------------------------------------------------------------------
{
  const { stage, frame } = makeStage({ layers: { populationMode: "off", showPeaks: false } });
  const lines = [...stage.freewayRecords, ...stage.riverRecords];
  const std = THREE.ShaderLib.standard;
  const patched = (mat, lib) => { const s = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }; mat.onBeforeCompile(s); return s; };
  const SLIM = "transformed -= acrossLine * (1.0 - lineWidth);";
  const once = (text, part) => text.split(part).length === 2;
  check("every road, dark edge and river is slimmed by one shared number", lines.every((r) => [[r.tube, std], ...(r.casing ? [[r.casing, THREE.ShaderLib.basic]] : [])].every(([m, lib]) => { const s = patched(m.material, lib); return s.uniforms.lineWidth === stage.lineWidth && once(s.vertexShader, SLIM); })));
  const odd = { uniforms: {}, vertexShader: "void main(){}" };
  check("a line shader without the expected places is left alone", !patchLineShader(odd, { value: 1 }) && odd.vertexShader === "void main(){}");

  /** The shader's own sum: half the width on the map of ring `r`, and its middle. */
  const ringOf = (mesh, r, w) => {
    const p = mesh.geometry.getAttribute("position");
    const a = mesh.geometry.getAttribute("acrossLine");
    const out = Array.from({ length: 6 }, (_, k) => new THREE.Vector3().fromBufferAttribute(a, r * 7 + k));
    const at = out.map((o, k) => new THREE.Vector3().fromBufferAttribute(p, r * 7 + k).addScaledVector(o, w - 1));
    // The spot all six points close in on.
    const mid = at[0].clone().addScaledVector(out[0], -w);
    return { mid, half: Math.max(...at.map((v) => Math.hypot(v.x - mid.x, v.z - mid.z))) };
  };
  const widest = (mesh, w) => { const n = mesh.geometry.getAttribute("position").count / 7; return Math.max(...Array.from({ length: Math.ceil(n / 9) }, (_, i) => ringOf(mesh, i * 9, w).half)); };
  const road = stage.freewayRecords[0];
  const creek = stage.riverRecords.find((r) => r.feature.id === "santiago-creek");
  const zoomTo = (away) => {
    const dir = stage.camera.position.clone().sub(stage.controls.target).normalize();
    stage.cameraGoal = null;
    stage.camera.position.copy(stage.controls.target).addScaledVector(dir, away);
    stage.updateTowers(0.016);
    return stage.lineWidth.value;
  };
  const [near, far] = [14, stage.fullCountyAway]; // where road and tower widths settle; closer in, streets take over
  const seen = [far, (near + far) / 2, near].map((away) => { const w = zoomTo(away); return { w, detail: stage.detailOn.value, road: widest(road.tube, w), edge: widest(road.casing, w), creek: widest(creek.tube, w) }; });
  const close = (a, b) => Math.abs(a - b) < 1e-5;
  /** Seen from above, every point is where the plain round tube these lines used to be has it. */
  const sameWidth = (mesh, radius) => {
    const p = mesh.geometry.getAttribute("position");
    const { path: middle, tubularSegments } = mesh.geometry.parameters;
    const was = new THREE.TubeGeometry(middle, tubularSegments, radius, 6, false).getAttribute("position");
    return was.count === p.count && Array.from({ length: p.count }, (_, i) => Math.hypot(was.getX(i) - p.getX(i), was.getZ(i) - p.getZ(i))).every((d) => d < 1e-5);
  };
  check("in the full-county view a road, its edge and a creek are as wide as they were", seen[0].w === 1 && sameWidth(road.tube, 0.105) && sameWidth(road.casing, 0.1995) && sameWidth(creek.tube, 0.11), [seen[0].road, seen[0].edge, seen[0].creek].map((v) => v.toFixed(3)).join(", "));
  check("they ease to 40% close up, the edge keeping its share", Math.abs(seen[2].w - 0.4) < 1e-9 && seen[1].w > 0.6 && seen[1].w < 0.8 && seen.every((s) => close(s.road, seen[0].road * s.w) && close(s.creek, seen[0].creek * s.w) && Math.abs(s.edge / s.road - CASING_SHARE) < 0.001), seen.map((s) => s.w.toFixed(2)).join(", "));
  check("a freeway with its edge is wider than a creek at every zoom", seen.every((s) => s.edge > s.creek * 1.5));
  let shifted = 0;
  let offMiddle = 0;
  for (const r of lines) for (const mesh of [r.tube, r.casing].filter(Boolean)) for (let i = 0; i < mesh.geometry.getAttribute("position").count / 7; i += 11) {
    const slim = ringOf(mesh, i, 0.4).mid;
    shifted = Math.max(shifted, ringOf(mesh, i, 1).mid.distanceTo(slim));
    const { path: middle, tubularSegments } = mesh.geometry.parameters;
    offMiddle = Math.max(offMiddle, middle.getPointAt(i / tubularSegments).distanceTo(slim));
  }
  check("slimming never moves a line's middle", shifted < 1e-5 && offMiddle < 2e-5, `${shifted.toExponential(1)} units, ${offMiddle.toExponential(1)} off the line it is strung on`);
  const madeOnce = lines.map((r) => r.tube.geometry);
  zoomTo(near);
  frame();
  check("zooming rebuilds no tube", lines.every((r, i) => r.tube.geometry === madeOnce[i]));

  // What a pointer ray can hit is the mesh, which keeps its full width: aim beside the slim line, inside the full one.
  stage.scene.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  // Two places on each line: either may be where it crosses another one. SR-22 starts on the 405's own pavement.
  const missed = lines.filter((r, i) => lines.findIndex((l) => l.feature.id === r.feature.id) === i && (r.feature.id === "sr-22" ? [120, 130] : [20, 30]).every((at) => {
    const { mid } = ringOf(r.tube, at, 1);
    const next = ringOf(r.tube, at + 1, 1).mid;
    const len = Math.hypot(next.x - mid.x, next.z - mid.z);
    ray.set(new THREE.Vector3(mid.x + ((next.z - mid.z) / len) * r.radius * 0.7, 90, mid.z - ((next.x - mid.x) / len) * r.radius * 0.7), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(lines.map((l) => l.tube), false)[0];
    return lines.find((l) => l.tube === hit?.object) !== r;
  })).map((r) => r.feature.label);
  check("at the closest zoom a ray beside the slim line still finds the right road or creek", stage.lineWidth.value < 0.41 && missed.length === 0, missed.join(", "));

  const hump = clearBedFt([{ x: 0, z: 0, elevFt: 0 }, { x: 1, z: 0, elevFt: 0 }, { x: 2, z: 0, elevFt: 0 }], (x) => (x < 1 ? 10 * Math.sin(Math.PI * x) : 0));
  check("a bed is lifted over a hump between two of its points, and nowhere else", Math.abs(hump[0] - 10) < 0.2 && Math.abs(hump[1] - 10) < 0.2 && hump[2] === 0, hump.map((v) => v.toFixed(1)).join(", "));
  // The bed is the ground, or the fill a road is carried on over a dip and the few feet that clear a hump: that fill is measured apart.
  const GAP = 0.06;
  for (const exag of [1, 2.8, 6]) {
    stage.setLayers({ ...stage.layers, verticalExaggeration: exag });
    for (let i = 0; i < 200; i++) frame(50);
    let low = Infinity, high = -Infinity, carriedHigh = 0, onLand = 0, all = 0;
    for (const r of lines) {
      const fill = r.samples.map((s) => Math.max(0, elevationFtToWorldY(s.elevFt - gridElevationFt(stage.grid, s.x, s.z), exag)));
      for (let i = 0; i < r.tube.geometry.getAttribute("position").count / 7; i++) {
        const { mid } = ringOf(r.tube, i, 1);
        const over = mid.y - Math.max(0.03, elevationFtToWorldY(gridElevationFt(stage.grid, mid.x, mid.z), exag));
        let best = 0, d = Infinity;
        r.samples.forEach((s, k) => { const q = Math.hypot(s.x - mid.x, s.z - mid.z); if (q < d) [d, best] = [q, k]; });
        const carried = Math.max(fill[best - 1] ?? 0, fill[best], fill[best + 1] ?? 0);
        low = Math.min(low, over);
        carriedHigh = Math.max(carriedHigh, over);
        all++;
        if (carried < 0.005) { onLand++; high = Math.max(high, over); }
      }
    }
    check(`at ${exag}x every line runs over the land, and where it has no fill by its slim half width and ${GAP} units at most`, stage.currentExag === exag && low > 0 && high <= ROAD_RADIUS * CLOSE_LINE_WIDTH + GAP, `${low.toFixed(3)} to ${high.toFixed(3)} units; ${((100 * onLand) / all).toFixed(0)}% of the way has no fill, and the highest fill stands ${carriedHigh.toFixed(2)}`);
  }
  check("the lines lie far lower than the 0.2 units roads stood at", LINE_LIFT < 0.07, LINE_LIFT.toFixed(3));

  // The land's close-up light and shade
  check("land detail is exactly 0 in the full-county view and whole at the closest zoom", seen[0].detail === 0 && seen[1].detail === 0 && seen[2].detail === 1, seen.map((s) => s.detail).join(", "));
  const land = patched(stage.terrainMat, std);
  check("the detail goes into the land shader once, beside the contour and shore sums", once(land.fragmentShader, "diffuseColor.rgb *= landDetail(") && once(land.fragmentShader, "float landDetail(") && /surfStrength\(vCoastKm/.test(land.fragmentShader) && /contoursOn \* contourStrength/.test(land.fragmentShader) && land.uniforms.detailOn === stage.detailOn && /vGrade = grade/.test(land.vertexShader));
  const spots = Array.from({ length: 6000 }, (_, i) => [((i * 7.317) % 120) - 60, ((i * 3.771) % 114) - 57]);
  const spread = (grade, perPx, strength) => { const v = spots.map(([x, z]) => landDetail(x, z, grade, perPx, strength) - 1); return { most: Math.max(...v.map(Math.abs)), rms: Math.sqrt(v.reduce((s, q) => s + q * q, 0) / v.length) }; };
  const [steep, flat, off, blurred] = [spread(0.6, 0.017, 1), spread(0.01, 0.017, 1), spread(0.6, 0.017, 0), spread(0.6, 0.45, 1)];
  check("it changes brightness by 12% at most, and is seen on steep ground but hardly on the plain", DETAIL_LIMIT === 0.12 && steep.most <= 0.12 + 1e-12 && steep.rms > 0.02 && flat.most <= 0.0061, `steep ${(steep.rms * 100).toFixed(1)}% typical, ${(steep.most * 100).toFixed(1)}% most; plain ${(flat.most * 100).toFixed(1)}% most`);
  check("it is nothing at strength 0, and nothing once a fold is under two pixels wide", off.most === 0 && blurred.most === 0);
  const strip = Array.from({ length: 400 }, (_, i) => landDetail(i * 0.05 - 10, 3.3, 0.6, 0.017, 1) - 1);
  const like = (lag) => { let s = 0, n = 0; for (let i = 0; i + lag < 400; i++) { s += strip[i] * strip[i + lag]; n += strip[i] ** 2; } return s / n; };
  const repeat = Math.max(...Array.from({ length: 180 }, (_, i) => like(i + 40)));
  check("the folds do not repeat across the land", repeat < 0.6, `most alike ${repeat.toFixed(2)}`);
  const js = DETAIL_GLSL.replace(/^float (\w+)\(([^)]*)\) \{/gm, (_, name, args) => `function ${name}(${args.replace(/float /g, "")}) {`).replace(/\bfloat (?=\w+ =)/g, "const ").replace(/\b(max|min|floor)\(/g, "Math.$1(");
  const smooth = (lo, hi, v) => { const q = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return q * q * (3 - 2 * q); };
  const card = new Function("smoothstep", "fract", `${js} return landDetail;`)(smooth, (v) => v - Math.floor(v));
  const apart = Math.max(...spots.map(([x, z], i) => Math.abs(card(x, z, (i % 50) / 50, (i % 7) * 0.03, 0.8) - landDetail(x, z, (i % 50) / 50, (i % 7) * 0.03, 0.8))));
  check("the shader's detail sum is the tested one", apart < 1e-12, `worst ${apart}`);

  let freed = 0;
  const parts = [stage.terrainGeo, stage.terrainMat, ...lines.flatMap((r) => [r.tube, r.casing].filter(Boolean).flatMap((m) => [m.geometry, m.material]))];
  for (const part of parts) part.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("the land and every line are freed once, dispose called twice", freed === parts.length, `${freed} of ${parts.length}`);
}
function groundPoints(points) {
  return points.slice(1).flatMap((b, i) => Array.from({ length: 60 }, (_, k) => [points[i].lat + ((b.lat - points[i].lat) * k) / 60, points[i].lng + ((b.lng - points[i].lng) * k) / 60]));
}

// ---------------------------------------------------------------------------
// 21. Honest cloud notes
// ---------------------------------------------------------------------------
{
  const sky = (cloudCoverPct, isRaining = false) => ({ cloudCoverPct, cloudBaseFt: 3281, isRaining });
  check("a clear sky never says inside a cloud deck and names no base", cloudDeckAt(sky(0), 5689) === "none" && cloudDeckText(sky(0), 5689) === "No cloud deck");
  check("90% cover with that same base puts the peak inside and the coast below", cloudDeckAt(sky(90), 5689) === "inside" && cloudDeckAt(sky(90), 40) === "above" && cloudDeckText(sky(90), 40) === "Base 3,281 ft");
  check("27% is no deck, 28% is one, and rain always is", cloudDeckAt(sky(27), 5689) === "none" && cloudDeckAt(sky(28), 5689) === "inside" && cloudDeckAt(sky(5, true), 40) === "above");
  const page = fs.readFileSync(path.join(ROOT, "src/features/ocmap/OcMapPage.tsx"), "utf8");
  const uses = page.split("\n").filter((l) => /cloudBaseFt/.test(l));
  check("the page's only two base heights are given with a deck there", uses.length === 2 && uses.some((l) => /deck === "none" \? "No cloud deck"/.test(l)) && /\{inClouds && \([\s\S]{0,400}Summit inside cloud deck \(base/.test(page) && /inClouds = highlightCloudBase && deck === "inside"/.test(page), `${uses.length} lines`);
  check("the scene draws clouds by the same rule", /cloudDeckAt\(st, st\.elevationFt\) === "none"\) continue/.test(fs.readFileSync(path.join(ROOT, "src/features/ocmap/scene.ts"), "utf8")));
  const says = scenarioIds.map((id) => {
    const snap = getScenarioWeatherSnapshot(id);
    return [id, ...[[33.7106, -117.5342, 5689], [33.6595, -117.9988, 39]].map(([lat, lng, ft]) => cloudDeckText(interpolateWeatherAt(lat, lng, ft, snap), ft))];
  });
  check("each weather scene says what it should for the peak and the coast", says.find((s) => s[0] === "pacific_rainstorm")[1] === "In cloud deck" && says.find((s) => s[0] === "marine_layer")[1] === "No cloud deck" && /^Base/.test(says.find((s) => s[0] === "marine_layer")[2]) && says.find((s) => s[0] === "santa_ana_winds").slice(1).every((t) => t === "No cloud deck"), says.map(([id, a, b]) => `${id}: peak "${a}", coast "${b}"`).join("; "));
}

// ---------------------------------------------------------------------------
// 22. Rivers that reach the sea. The shore as seen is the surf, drawn SURF_AT_KM out from the listed shore line.
// ---------------------------------------------------------------------------
{
  const { stage, frame } = makeStage();
  const kmAt = (x, z) => { const { lat, lng } = worldToLatLng(x, z); return signedCoastDistanceKm(lat, lng); };
  const ends = [];
  let lowest = Infinity;
  for (const exag of [1, 2.8, 6]) {
    stage.setLayers({ ...LAYERS, verticalExaggeration: exag });
    for (let i = 0; i < 200; i++) frame(50);
    const pos = stage.terrainGeo.getAttribute("position");
    const drawn = { ...stage.grid, elevationsFt: Float32Array.from({ length: pos.count }, (_, i) => pos.getY(i)) };
    for (const id of ["santa-ana-river", "aliso-creek", "san-juan-creek"]) {
      const p = stage.riverRecords.find((r) => r.feature.id === id).tube.geometry.getAttribute("position");
      let out = Infinity;
      for (let i = 0; i < p.count; i += 7) {
        const mid = new THREE.Vector3();
        for (let k = 0; k < 6; k++) mid.add(new THREE.Vector3().fromBufferAttribute(p, i + k));
        mid.divideScalar(6);
        lowest = Math.min(lowest, mid.y - gridElevationFt(drawn, mid.x, mid.z));
        out = Math.min(out, kmAt(mid.x, mid.z));
      }
      if (exag === 2.8) ends.push({ id, pastSurf: (SURF_AT_KM - out) * 1000 });
    }
  }
  check("the three rivers to the sea lie over the land and the beach all the way, at 1x, 2.8x and 6x", lowest > 0, `closest ${lowest.toFixed(3)} units`);
  check("each ends at the surf: within 60 m of its middle, and none over 40 m past it", ends.every((e) => e.pastSurf >= -62 && e.pastSurf <= 40), ends.map((e) => `${e.id} ${e.pastSurf.toFixed(0)} m`).join(", "));
  const last = (id) => { const s = stage.riverRecords.find((r) => r.feature.id === id).samples.at(-1); return worldToLatLng(s.x, s.z); };
  const bay = last("san-diego-creek");
  const join = last("santiago-creek");
  const santaAna = stage.riverRecords.find((r) => r.feature.id === "santa-ana-river").samples.map((s) => worldToLatLng(s.x, s.z));
  check("San Diego Creek still ends in the Back Bay and Santiago Creek in the Santa Ana River", harborAt(bay.lat, bay.lng)?.id === "upper-newport-bay" && Math.min(...santaAna.map((s) => Math.hypot((s.lat - join.lat) * 110.916, (s.lng - join.lng) * 92.42))) < 0.3);
  stage.dispose();
}

// ---------------------------------------------------------------------------
// 23. Rounded water edges, one shape for drawing, clicks and heights, and water all round the islands
// ---------------------------------------------------------------------------
{
  const M_LNG = 92420, M_LAT = 110916;
  const apart = (a, b) => Math.hypot((a.lat - b.lat) * M_LAT, (a.lng - b.lng) * M_LNG);
  /** The outline of a drawn water: triangle sides that only one triangle has, in order, as threes of neighbouring points. */
  const outline = (p) => {
    const spots = new Map();
    const sides = new Set();
    const key = (i) => { const k = `${p[i].toFixed(4)},${p[i + 2].toFixed(4)}`; if (!spots.has(k)) spots.set(k, worldToLatLng(p[i], p[i + 2])); return k; };
    for (let i = 0; i < p.length; i += 9) {
      const t = [key(i), key(i + 3), key(i + 6)];
      t.forEach((a, n) => { const b = t[(n + 1) % 3]; if (a !== b && !sides.delete(`${b}|${a}`)) sides.add(`${a}|${b}`); });
    }
    const next = new Map();
    for (const s of sides) { const [a, b] = s.split("|"); next.set(a, [...(next.get(a) ?? []), b]); }
    const threes = [];
    for (const [a, bs] of next) for (const b of bs) for (const c of next.get(b) ?? []) threes.push([a, b, c].map((k) => spots.get(k)));
    return threes;
  };
  const shapes = [...harborShapes().map((s) => ({ ...s, km: harborKm, at: harborAt })), ...lakeShapes().map((s) => ({ ...s, km: (lat, lng) => Math.min(...OC_LAKES.map((l) => kmToHarbor(l, lat, lng))), at: lakeAt }))];
  const worst = [];
  const edge = [];
  let moved = 0;
  for (const { harbor, positions, km, at } of shapes) {
    const joins = OC_HARBORS.find((h) => h.id === harbor.meets);
    // Where Newport Harbor and the Back Bay touch there is no shore, only the seam between two drawings.
    const shore = outline(positions).filter((t) => t.every((s) => Math.abs(km(s.lat, s.lng)) < 0.006 && !(joins && kmToHarbor(joins, s.lat, s.lng) < 0.008)));
    const turns = shore.map(([a, b, c]) => {
      const d = Math.atan2((c.lat - b.lat) * M_LAT, (c.lng - b.lng) * M_LNG) - Math.atan2((b.lat - a.lat) * M_LAT, (b.lng - a.lng) * M_LNG);
      return (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180) / Math.PI;
    });
    worst.push({ id: harbor.id, turn: Math.max(...turns), points: turns.length });
    for (const [a, b, c] of shore) {
      edge.push({ a, b, c, at });
      // The islands' own edges are not part of the listed outline.
      if (Math.abs(kmToHarbor(harbor, b.lat, b.lng)) < 0.006) moved = Math.max(moved, Math.abs(kmToListedShape(harbor, b.lat, b.lng)));
    }
  }
  check("no corner of any harbor's or lake's drawn edge turns more than 20 degrees", worst.every((w) => w.points > 100 && w.turn <= 20), worst.map((w) => `${w.id} ${w.turn.toFixed(1)}`).join(", ") + "; before: 53.8, 27.4, 10.7, 48.4, 16.7");
  check("rounding moves no outline by more than 60 m", moved <= 0.06, `${(moved * 1000).toFixed(0)} m`);
  // 30 m to either side of the drawn edge at 200 spots: on the water one way, off it the other, and a click says the same.
  const step = Math.floor(edge.length / 200);
  const bad = Array.from({ length: 200 }, (_, i) => edge[i * step]).filter(({ a, b, c, at }) => {
    const len = apart(a, c) || 1;
    const out = (m) => [b.lat - (((c.lng - a.lng) * M_LNG) / len) * (m / M_LAT), b.lng + (((c.lat - a.lat) * M_LAT) / len) * (m / M_LNG)];
    return at(...out(30)) !== null || at(...out(-30)) === null;
  });
  check("the drawn edge, the height test and a click agree within 30 m at 200 spots", edge.length > 1000 && bad.length === 0, `${bad.length} differ of 200`);

  const drawn = shapes.slice(0, 3).map((s) => s.positions);
  const wetAt = (lat, lng) => {
    const w = latLngToWorld(lat, lng);
    return drawn.some((p) => {
      for (let i = 0; i < p.length; i += 9) {
        const side = (a, b) => (p[i + b] - p[i + a]) * (w.z - p[i + a + 2]) - (p[i + b + 2] - p[i + a + 2]) * (w.x - p[i + a]);
        const s = [side(0, 3), side(3, 6), side(6, 0)];
        if (s.every((v) => v >= -1e-9) || s.every((v) => v <= 1e-9)) return true;
      }
      return false;
    });
  };
  for (const [name, lat, lng, half, round, turn] of [["Lido Isle", 33.611, -117.916, 0.45, 0.1, -23], ["Balboa Island", 33.606, -117.889, 0.45, 0.11, -20]]) {
    const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    /** Spots `km` outside the island's edge, all the way round. */
    const ring = (km) => Array.from({ length: 72 }, (_, i) => {
      const t = (i * Math.PI) / 36;
      const along = Math.cos(t) * (round + km) + Math.sign(Math.cos(t)) * (half - round) * Math.min(1, Math.abs(Math.cos(t)) * 3);
      const over = Math.sin(t) * (round + km);
      return [lat + (along * sin + over * cos) / 110.916, lng + (along * cos - over * sin) / 92.42];
    });
    const wet = [0.02, 0.04, 0.06].map((km) => ring(km).filter((s) => !wetAt(...s)).length);
    const dry = [-0.02, -0.05, -0.09].map((km) => ring(km).filter((s) => wetAt(...s) || harborAt(...s)).length);
    check(`${name} has at least 60 m of water on every side and is dry inside`, [...wet, ...dry].every((n) => n === 0), `${wet.join("/")} dry around it, ${dry.join("/")} wet on it`);
  }
  check("both harbor cards still say simplified", ["newport-harbor", "huntington-harbour"].every((id) => /simpl/.test(placeById(id).description)));
}

// ---------------------------------------------------------------------------
// 23b. The piers
// ---------------------------------------------------------------------------
{
  const { stage, frame } = makeStage();
  const piers = pierLines();
  const kmAt = (p) => signedCoastDistanceKm(p.lat, p.lng);
  check("four piers start on the sand and end over the sea, past the surf", piers.length === 4 && piers.every((p) => kmAt(p.from) > SURF_AT_KM + 0.06 && kmAt(p.from) < 0 && kmAt(p.to) < SURF_AT_KM - 0.06), piers.map((p) => `${p.name} ${(-kmAt(p.from) * 1000).toFixed(0)} to ${(-kmAt(p.to) * 1000).toFixed(0)} m out`).join(", "));
  const road = Math.min(...stage.freewayRecords.flatMap((r) => r.samples).map((s) => worldToLatLng(s.x, s.z)).flatMap((s) => piers.map((p) => Math.hypot((s.lat - p.from.lat) * 110.916, (s.lng - p.from.lng) * 92.42))));
  check("no pier touches a road", road > 0.15, `${(road * 1000).toFixed(0)} m at the nearest`);
  const over = [1, 2.8, 6].map((exag) => {
    stage.setLayers({ ...LAYERS, verticalExaggeration: exag });
    for (let i = 0; i < 200; i++) frame(50);
    const p = stage.piers.geometry.getAttribute("position");
    return Math.min(...Array.from({ length: p.count }, (_, i) => p.getY(i) - Math.max(-0.05, elevationFtToWorldY(gridElevationFt(stage.grid, p.getX(i), p.getZ(i)), exag))));
  });
  const n = new THREE.Vector3().fromBufferAttribute(stage.piers.geometry.toNonIndexed().getAttribute("position"), 0);
  const [q, r] = [1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(stage.piers.geometry.toNonIndexed().getAttribute("position"), i));
  check("each deck faces up and is clear of water and sand at 1x, 2.8x and 6x", over.every((v) => v > 0.03) && q.sub(n).cross(r.sub(n)).y > 0, over.map((v) => v.toFixed(3)).join(", "));
  let freed = 0;
  for (const part of [stage.piers.geometry, stage.piers.material]) part.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("the piers are one mesh, freed once", freed === 2, `${freed}`);
}
{
  const { stage, frame } = makeStage();
  const group = stage.pierGroup;
  check("the piers hang in their own group in the scene", group.parent === stage.scene && group.children.length === 1 && group.children[0] === stage.piers);
  // Whole decks, not just their corners: the underside against the drawn sand and the sea, all along and across.
  const under = [1, 2.8, 6].map((exag) => {
    stage.setLayers({ ...LAYERS, verticalExaggeration: exag });
    for (let i = 0; i < 200; i++) frame(50);
    const p = stage.piers.geometry.getAttribute("position");
    let low = Infinity;
    for (let base = 0; base < p.count; base += 8) for (let i = 0; i <= 60; i++) for (let k = 0; k <= 4; k++) {
      const [u, v] = [i / 60, k / 4];
      const mix = (get) => (get(base + 4) * (1 - u) + get(base + 5) * u) * (1 - v) + (get(base + 7) * (1 - u) + get(base + 6) * u) * v;
      const ground = elevationFtToWorldY(gridElevationFt(stage.grid, mix((n) => p.getX(n)), mix((n) => p.getZ(n))), exag);
      low = Math.min(low, mix((n) => p.getY(n)) - Math.max(-0.05, ground));
    }
    return low;
  });
  check("the whole underside of each deck is clear of sea and sand at 1x, 2.8x and 6x", under.every((v) => v > 0.05), under.map((v) => v.toFixed(3)).join(", "));

  const loose = pierMesh();
  placePiers(loose, () => -9, -0.05);
  const ys = Array.from(loose.geometry.getAttribute("position").array).filter((_, i) => i % 3 === 1);
  check("over deep ground a deck still stands on the water level, not on the sea bed", Math.min(...ys) > 0 && Math.max(...ys) < 0.1, `${Math.min(...ys).toFixed(3)} to ${Math.max(...ys).toFixed(3)}`);

  // The smallest height a 24-bit depth buffer can tell apart, against the thinnest gap at the shore (harbor water over its ground at 1x).
  const step = (away) => {
    stage.camera.position.copy(stage.controls.target).add(new THREE.Vector3(0, away * 0.6, away * 0.8));
    stage.cameraGoal = null;
    stage.heldPreset = null;
    frame(16);
    const d = stage.camera.position.distanceTo(stage.controls.target);
    return { d, near: stage.camera.near, size: (d * d) / (stage.camera.near * 2 ** 24), drawn: Math.abs(stage.camera.projectionMatrix.elements[14] + (2 * 900 * stage.camera.near) / (900 - stage.camera.near)) < 1e-6 };
  };
  const steps = [14, 60, 150, 420].map(step);
  check("water and ground at the shore are over five depth steps apart, close by and from furthest out", steps.every((s) => s.drawn && s.size * 5 < 0.0229), steps.map((s) => `${s.d.toFixed(0)}: near ${s.near.toFixed(2)}, ${s.size.toFixed(4)}`).join("; "));
  check("close by nothing more is cut off than before", steps[0].near === 0.5 && steps[1].near < 0.7);

  // Every last thing in the scene is freed, the piers among them.
  const parts = new Set();
  stage.scene.traverse((o) => [o.geometry, ...[o.material].flat()].forEach((part) => part && parts.add(part)));
  const freed = new Map();
  for (const part of parts) part.addEventListener("dispose", () => freed.set(part, (freed.get(part) ?? 0) + 1));
  stage.dispose();
  stage.dispose();
  const kept = [...parts].filter((part) => !freed.has(part)).map((part) => part.type);
  check("closing the map empties the pier group and frees its shape and paint once each", group.children.length === 0 && freed.get(stage.piers.geometry) === 1 && freed.get(stage.piers.material) === 1);
  check("and leaves nothing else in the scene behind", parts.size > 50 && kept.length === 0, `${kept.length} of ${parts.size} kept: ${kept.slice(0, 5).join(", ")}`);
}

// ---------------------------------------------------------------------------
// 24. Flights to the coast look at land, not at open sea
// ---------------------------------------------------------------------------
{
  const COAST = [["Huntington Beach Pier", 33.658, -118.002, 22], ["Seal Beach", 33.741, -118.105, 15], ["Newport Harbor", 33.607, -117.905, 0], ["Laguna Beach", 33.542, -117.785, 45], ["Dana Point", 33.467, -117.698, 150], ["San Clemente", 33.427, -117.612, 165]];
  const INLAND = [["Anaheim", 33.837, -117.914, 158], ["Irvine", 33.684, -117.826, 56], ["Santiago Peak", 33.7106, -117.5342, 5689]];
  const report = [];
  let off = 0;
  let inlandMoved = 0;
  // Panels closed, a card along the top and bottom, and wide panels on both sides.
  const sides = () => ({ x: 300, y: 60, w: 430, h: 520 });
  for (const [panels, free] of [["closed", null], ["cards", freeOf], ["sides", sides]]) {
    for (const exag of [1, 2.8, 6]) {
      const { stage, container } = makeStage({ free, layers: { verticalExaggeration: exag } });
      const r = free ? free(container) : { x: 0, y: 0, w: container.clientWidth, h: container.clientHeight };
      const pos = stage.terrainGeo.getAttribute("position");
      const drawn = { ...stage.grid, elevationsFt: Float32Array.from({ length: pos.count }, (_, i) => pos.getY(i)) };
      const cam = stage.camera.clone();
      const look = (goal) => { cam.position.copy(goal.position); cam.lookAt(goal.target); cam.updateMatrixWorld(); };
      for (const [name, lat, lng, ft] of COAST) {
        stage.flyToLatLng(lat, lng, ft);
        look(stage.cameraGoal);
        const w = latLngToWorld(lat, lng);
        const v = new THREE.Vector3(w.x, Math.max(0.25, elevationFtToWorldY(ft, exag)), w.z).project(cam);
        const [u, d] = [(((v.x + 1) / 2) * container.clientWidth - r.x) / r.w, (((1 - v.y) / 2) * container.clientHeight - r.y) / r.h];
        if (Math.min(u, d) < 0.25 || Math.max(u, d) > 0.75) off++;
        let sea = 0;
        for (let i = 0; i < 24; i++) for (let k = 0; k < 24; k++) {
          const dir = new THREE.Vector3(((r.x + (r.w * (i + 0.5)) / 24) / container.clientWidth) * 2 - 1, 1 - ((r.y + (r.h * (k + 0.5)) / 24) / container.clientHeight) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
          // March to the drawn ground; the sea is wherever it is met off the shore line.
          for (let t = 4; t < 160; t += 0.4) {
            const x = cam.position.x + dir.x * t, y = cam.position.y + dir.y * t, z = cam.position.z + dir.z * t;
            if (Math.abs(x) > 60 || Math.abs(z) > 57) continue; // the camera itself may stand off the map's edge
            if (y > Math.max(-0.05, gridElevationFt(drawn, x, z))) continue;
            const at = worldToLatLng(x, z);
            if (isOcean(at.lat, at.lng)) sea++;
            break;
          }
        }
        report.push({ name, panels, exag, share: sea / 576 });
      }
      for (const [, lat, lng, ft] of INLAND) {
        stage.flyToLatLng(lat, lng, ft);
        const w = latLngToWorld(lat, lng);
        const y = Math.max(0.25, elevationFtToWorldY(ft, exag)) + 0.6;
        const goal = stage.cameraGoal;
        inlandMoved = Math.max(inlandMoved, goal.target.distanceTo(new THREE.Vector3(w.x, y, w.z)), goal.position.distanceTo(new THREE.Vector3(w.x - 19, y + 18, w.z + 22)));
      }
      stage.dispose();
    }
  }
  const most = COAST.map(([name]) => `${name} ${(100 * Math.max(...report.filter((q) => q.name === name).map((q) => q.share))).toFixed(0)}%`);
  check("open sea fills 36% or less of the free view at six coast places, panels open or closed, at 1x, 2.8x and 6x", report.length === 54 && report.every((q) => q.share <= 0.36), `at most: ${most.join(", ")}`);
  check("and the chosen place stays in the middle half of it", off === 0, `${off} of 54 outside`);
  check("a flight inland is the same as before", inlandMoved < 1e-6, `${inlandMoved}`);
}

// ---------------------------------------------------------------------------
// 25. A view with no size yet never gives a camera spot that is not a number
// ---------------------------------------------------------------------------
{
  const place = { x: 3, y: 1, z: -4 };
  const from = { x: -19, y: 18, z: 22 };
  const free = { x: 300, y: 60, w: 430, h: 520 };
  const NONE = [[0, 0], [0, 648], [1050, 0], [NaN, NaN], [NaN, 648], [Infinity, 648], [1050, Infinity], [-5, -5]];
  const isFiniteSpot = (g) => [g.position, g.target].every((p) => [p.x, p.y, p.z].every(Number.isFinite));
  const bad = [];
  for (const [w, h] of NONE) for (const rect of [null, free, { x: NaN, y: NaN, w: NaN, h: NaN }]) for (const sea of [() => false, () => true, (x) => x < 0]) {
    const goal = coastCamera(place, from, 42, { w, h }, rect, sea);
    if (!isFiniteSpot(goal) || goal.position.y <= place.y || Math.abs(goal.target.y - place.y) > 1e-9) bad.push(`coast ${w}x${h}`);
    if (!isFiniteSpot(fitCamera([place, { x: 9, y: 0, z: 9 }], from, 42, { w, h }, rect))) bad.push(`fit ${w}x${h}`);
  }
  check("a view of 0x0, NaN or endless size still gives a real camera spot above the place", bad.length === 0, bad.slice(0, 4).join(", "));
  check("a broken free part counts as no panels", JSON.stringify(coastCamera(place, from, 42, { w: 1050, h: 648 }, { x: NaN, y: 0, w: NaN, h: 9 }, () => false)) === JSON.stringify(coastCamera(place, from, 42, { w: 1050, h: 648 }, null, () => false)));

  const { stage, frame } = makeStage({ w: 0, h: 0 });
  stage.flyToLatLng(33.658, -118.002, 22);
  for (let i = 0; i < 30; i++) frame(50);
  check("a flight to the pier in a hidden map keeps the camera real", isFiniteSpot({ position: stage.camera.position, target: stage.controls.target }));
  stage.dispose();
}

// ---------------------------------------------------------------------------
// Streets: lines in order, names along them, small streets by map square
// ---------------------------------------------------------------------------
{
  const { OC_OSM_FREEWAYS, OC_MAJOR_STREETS } = await import("../src/features/ocmap/data/streets.ts");
  const { placeStreetNames, readStreetTile, tilesAround, zoomFade } = await import("../src/features/ocmap/streetNames.ts");
  const back = (roads) => roads.reduce((n, r) => n + r.segments.reduce((m, s) => m + s.slice(1, -1).filter((b, i) => (b[0] - s[i][0]) * (s[i + 2][0] - b[0]) * 1.44 + (b[1] - s[i][1]) * (s[i + 2][1] - b[1]) < 0).length, 0), 0);
  check("no freeway line doubles back on itself", OC_OSM_FREEWAYS.length === 13 && back(OC_OSM_FREEWAYS) === 0, `${back(OC_OSM_FREEWAYS)}`);
  check("main street points are in order along the street", OC_MAJOR_STREETS.length > 250 && back(OC_MAJOR_STREETS) <= 5, `${back(OC_MAJOR_STREETS)} sharp turns on ${OC_MAJOR_STREETS.length} streets`);

  const dir = path.join(ROOT, "public/ocmap/streets");
  const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
  const small = index.tiles.flatMap((k) => readStreetTile(JSON.parse(fs.readFileSync(path.join(dir, `${k}.json`), "utf8"))));
  check("every small street has a name and lies in the map", small.length > 20000 && small.every((s) => s.name && s.points.length > 1 && s.points.every((p) => inBounds(p.lat, p.lng))), `${small.length} streets in ${index.tiles.length} squares`);
  check("only squares that exist are asked for, the nearest first", tilesAround(33.675, -117.875, 0.06, 0.05, new Set(["673_-2358", "674_-2357"])).join() === "673_-2358,674_-2357");
  check("small streets are hidden from far and whole close up", zoomFade(20, 13) === 0 && zoomFade(5, 13) === 1);

  const view = { w: 800, h: 600 };
  const street = (key, rank, ...pts) => ({ key, rank, lines: [pts.map(([x, y]) => ({ x, y }))], w: 100, h: 16 });
  const two = placeStreetNames([street("Small", 2, [0, 300], [800, 300]), street("Main", 0, [400, 0], [400, 600])], [], view, 9);
  check("a crossing street's name moves along to clear the main one's", two.length === 2 && two[0].key === "Main" && Math.abs(two[1].x - 400) > 50);
  check("names run along their street, never upside down", Math.abs(Math.abs(two[0].angle) - Math.PI / 2) < 1e-6 && placeStreetNames([street("West", 0, [700, 300], [100, 300])], [], view, 9)[0].angle === 0);
  check("a street too short or too bent for its name has none", placeStreetNames([street("Short", 0, [400, 300], [450, 300]), street("Bent", 0, [350, 300], [400, 350], [450, 300])], [], view, 9).length === 0);
  check("no street name goes under a card", placeStreetNames([street("Under", 0, [0, 300], [800, 300])], [{ x: 0, y: 200, w: 800, h: 200 }], view, 9).length === 0);
}

// ---------------------------------------------------------------------------
// 26. Major streets, city boundaries, I-605 and SR-74
// ---------------------------------------------------------------------------
{
  check("cutting a line into steps keeps its corners", steppedLine([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }], 0.3).some((p) => p.x === 1 && p.z === 0));

  const ids = OC_CITY_BOUNDARIES.map((b) => b.id).sort();
  check("42 boundaries, 34 of them cities, and each is one of the map's own places", ids.length === 42 && OC_CITY_BOUNDARIES.filter((b) => b.kind === "city").length === 34 && ids.join() === OC_CITIES.map((c) => c.id).sort().join());
  const lost = OC_CITIES.filter((c) => findCityBoundaryAt(c.lat, c.lng)?.id !== c.id).map((c) => `${c.name} is in ${findCityBoundaryAt(c.lat, c.lng)?.name}`);
  check("every place's own spot is inside its own boundary, also a town with a city all round it", lost.length === 0, lost.join(", "));
  check("the open sea and Riverside are in none", findCityBoundaryAt(33.5, -118.0) === null && findCityBoundaryAt(33.9, -117.45) === null);
  check("the probe text names the city inside a boundary and says near outside one", nearPlaceText({ nearestCityName: "Tustin", nearestZip: "92618", cityBoundary: { name: "Irvine" } }) === "Irvine · near ZIP 92618" && nearPlaceText({ nearestCityName: "Tustin", nearestZip: "92618", cityBoundary: null }) === "Near Tustin · ZIP 92618");

  const { stage, container, frame } = makeStage({ layers: { populationMode: "off", showPeaks: false } });
  const probes = [];
  stage.callbacks.onProbe = (p) => probes.push(p);
  const extra = ["i-605", "sr-74"].map((id) => stage.freewayRecords.find((r) => r.feature.id === id));
  const kmLong = (r) => r.samples.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - r.samples[i].x, p.z - r.samples[i].z), 0) * 0.5546;
  check("I-605 and SR-74 are drawn with the freeways, once each, and named", extra.every(Boolean) && kmLong(extra[0]) > 3 && kmLong(extra[0]) < 5 && kmLong(extra[1]) > 28 && kmLong(extra[1]) < 33 && ["I-605", "SR-74"].every((l) => stage.roadNames.some((n) => n.road.feature.label === l)), extra.map((r) => `${r?.feature.label} ${r && kmLong(r).toFixed(1)} km`).join(", "));
  check("the hand-drawn freeway list is as it was", OC_FREEWAYS.length === 11 && new Set(stage.freewayRecords.map((r) => r.feature.id)).size === 13);

  const { hoverOutline, selectedOutline, streets } = stage;
  const streetSets = streets.main.map((b) => b.mesh);
  check("all main streets are two batches and all borders two, plus two outlines", streetSets.length === 2 && stage.borderGroup.children.length === 4);
  check("every main street is drawn", OC_MAJOR_STREETS.every((s) => streets.main.some((b) => b.streets.some((d) => d.name === s.name))));

  const [cityLines, townLines] = stage.borderGroup.children;
  const spans = OC_CITY_BOUNDARIES.map((b) => ({ ...stage.borderSpans.get(b.id), kind: b.kind }));
  const inside = (s, r) => s.start >= r.start && s.start + s.count <= r.start + r.count && s.count > 20;
  check("cities are crisp, the 8 communities softer", spans.every((s) => inside(s, (s.kind === "city" ? cityLines : townLines).geometry.drawRange)) && cityLines.material.opacity >= 0.8 && townLines.material.opacity <= cityLines.material.opacity / 2);

  for (const exag of [1, 2.8, 6]) {
    stage.setLayers({ ...LAYERS, populationMode: "off", showPeaks: false, verticalExaggeration: exag });
    for (let i = 0; i < 200 && stage.currentExag !== exag; i++) frame(50);
    let low = Infinity;
    let high = -Infinity;
    for (const { position: p } of stage.draped) for (let i = 0; i < p.count; i += 2) for (const u of [0, 0.25, 0.5, 0.75]) {
      const [x, y, z] = ["getX", "getY", "getZ"].map((get) => p[get](i) + (p[get](i + 1) - p[get](i)) * u);
      const above = y - Math.max(-0.05, elevationFtToWorldY(gridElevationFt(stage.grid, x, z), exag));
      low = Math.min(low, above);
      high = Math.max(high, above / exag);
    }
    for (const b of streets.main) for (const s of b.streets) for (let i = 0; i < s.ft.length; i++) {
      const above = stage.lineY(s.ft[i]) - Math.max(-0.05, elevationFtToWorldY(gridElevationFt(stage.grid, s.xz[i * 2], s.xz[i * 2 + 1]), exag));
      low = Math.min(low, above);
      high = Math.max(high, above / exag);
    }
    check(`streets and borders lie on the drawn ground at ${exag}x height`, stage.currentExag === exag && low > 0 && high < 0.25, `${low.toFixed(3)} to ${(high * exag).toFixed(2)} units over it`);
  }

  const look = (away) => {
    const dir = stage.camera.position.clone().sub(stage.controls.target).normalize();
    stage.cameraGoal = null;
    stage.camera.position.copy(stage.controls.target).addScaledVector(dir, away);
    streets.update(stage.camera, stage.controls.target, { w: 1200, h: 800 }, () => [], 0.016);
    return streetSets.map((s) => s.material.opacity);
  };
  const [near, far] = [stage.controls.minDistance, stage.fullCountyAway];
  const seen = [far * 1.5, far, (near + far) / 2, near].map(look);
  check("main streets are faint from afar and firm close up, the smaller ones fainter", seen[1][0] > 0.2 && seen[1][0] < 0.6 && seen[1][1] < 0.2 && seen[2][1] > 0.3 && seen[3][0] > 0.8 && seen.every(([a, b], i) => a >= b && (i === 0 || a >= seen[i - 1][0])), seen.map((s) => s.map((v) => v.toFixed(2)).join("/")).join(", "));
  look(far);

  const point = (id) => {
    const city = getCityById(id);
    const w = latLngToWorld(city.lat, city.lng);
    const v = new THREE.Vector3(w.x, elevationFtToWorldY(stage.groundFtAt(w.x, w.z), stage.currentExag), w.z);
    stage.camera.updateMatrixWorld();
    v.project(stage.camera);
    stage.lastProbeMs = -1e9;
    stage.handlePointerMove({ clientX: ((v.x + 1) / 2) * container.clientWidth, clientY: ((1 - v.y) / 2) * container.clientHeight });
  };
  const outlined = (o) => (o.mesh.visible ? o.id : null);
  const points = (o) => o.mesh.geometry.getAttribute("instanceStart").count * 2;
  point("irvine");
  check("pointing at the ground in Irvine outlines Irvine and the probe says so", outlined(hoverOutline) === "irvine" && probes.at(-1)?.cityBoundary?.id === "irvine" && points(hoverOutline) === stage.borderSpans.get("irvine").count);
  point("villa-park");
  check("Villa Park, inside Orange, is outlined itself", outlined(hoverOutline) === "villa-park");
  stage.setSelected({ kind: "city", id: "anaheim" });
  point("anaheim");
  check("the chosen city has its own outline and no second one under the pointer", outlined(selectedOutline) === "anaheim" && outlined(hoverOutline) === null);
  stage.setLayers({ ...LAYERS, populationMode: "off", verticalExaggeration: 3 });
  for (let i = 0; i < 200 && stage.currentExag !== 3; i++) frame(50);
  const own = selectedOutline.mesh.geometry.getAttribute("instanceStart");
  const shared = cityLines.geometry.getAttribute("position");
  const { start } = stage.borderSpans.get("anaheim");
  check("the outline moves with the height slider", own.getX(3) === shared.getX(start + 6) && own.getY(3) === shared.getY(start + 6) && own.data.version > 0);
  point("irvine");
  stage.handlePointerLeave();
  stage.setSelected(null);
  check("leaving the map and choosing nothing clears both", outlined(hoverOutline) === null && outlined(selectedOutline) === null);

  stage.setLayers({ ...LAYERS, showStreets: false, showCityBoundaries: false });
  const off = !streets.group.visible && !stage.borderGroup.visible && stage.freewayGroup.visible;
  stage.setLayers(LAYERS);
  check("each switch hides its own lines and brings them back", off && streets.group.visible && stage.borderGroup.visible);

  const freed = new Map();
  const parts = [...streetSets, ...stage.borderGroup.children].flatMap((m) => [m.geometry, m.material]);
  for (const part of parts) part.addEventListener("dispose", () => freed.set(part, (freed.get(part) ?? 0) + 1));
  const before = selectedOutline.mesh.geometry;
  stage.setSelected({ kind: "city", id: "tustin" });
  check("choosing another city frees the last outline", freed.get(before) === 1);
  stage.dispose();
  stage.dispose();
  check("streets, borders and outlines are freed once each", parts.length === 12 && parts.every((p) => freed.get(p) === 1) && streets.group.children.length + stage.borderGroup.children.length === 0, `${freed.size} of ${parts.length}`);
}

// ---------------------------------------------------------------------------
// 27. The dark north-up map the page opens on
// ---------------------------------------------------------------------------
{
  const page = fs.readFileSync(path.join(ROOT, "src/features/ocmap/OcMapPage.tsx"), "utf8");
  const defaults = page.slice(page.indexOf("const DEFAULT_LAYERS"), page.indexOf("};", page.indexOf("const DEFAULT_LAYERS")));
  const wanted = ['shadingMode: "dark_map"', "verticalExaggeration: 1.0", 'populationMode: "off"', "showContours: false", "showRainAndClouds: false", "showWeatherBeacons: false", "showPeaks: false", "showFreeways: true", "showStreets: true", "showCityBoundaries: true"];
  check("the page opens as a dark map, flat, with the extras off", wanted.every((w) => defaults.includes(w)), wanted.filter((w) => !defaults.includes(w)).join(", "));
  const modes = page.slice(page.indexOf("const SHADING_MODES"), page.indexOf("const CAMERA_PRESETS"));
  check("Dark Map comes first in Terrain Shading, and the other four are still there", /\[\s*\{ id: "dark_map", label: "Dark Map" \}/.test(modes) && ["elevation", "weather_radar", "population_density", "topo_satellite"].every((id) => modes.includes(`"${id}"`)));
  check("the north-up preset is the one lit at the start, and full county is a click away", page.includes('useState<CameraPresetId>("top_down")') && page.includes('{ id: "full_county"'));

  check("road signs are read from the ids", JSON.stringify(routeSign("i-405")) === '{"kind":"interstate","number":"405"}' && routeSign("pch-sr1").number === "1" && routeSign("sr-241").kind === "state" && routeSign("ortega") === null);

  const plainDocument = globalThis.document;
  const pen = new Proxy({}, {
    get: (own, key) => (key in own ? own[key] : key === "measureText" ? (text) => ({ width: text.length * 0.573 * parseFloat(/([\d.]+)px/.exec(own.font)[1]) }) : () => {}),
    set: (own, key, value) => { own[key] = value; return true; },
  });
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  const DARK = { ...LAYERS, shadingMode: "dark_map", verticalExaggeration: 1, populationMode: "off", showContours: false, showRainAndClouds: false, showWeatherBeacons: false, showPeaks: false };
  const { w, h } = { w: 1475, h: 976 };
  const container = { clientWidth: w, clientHeight: h, appendChild(el) { el.parentElement = this; }, removeChild(el) { el.parentElement = null; } };
  const stage = new OcMapStage({ container, layers: DARK, weather: getScenarioWeatherSnapshot("live"), selected: null, callbacks: {} });
  let now = performance.now();
  const run = (n = 8, ms = 16) => { for (let i = 0; i < n; i++) stage.animate((now += ms)); };
  run();

  /** How far north is from straight up on screen, in degrees, and how far a place's own upright leans. */
  const twist = () => {
    stage.camera.updateMatrixWorld();
    const [a, b] = [[33.6, -117.8], [33.8, -117.8]].map(([lat, lng]) => { const p = latLngToWorld(lat, lng); return new THREE.Vector3(p.x, 0, p.z).project(stage.camera); });
    return Math.abs(Math.atan2((b.x - a.x) * w, (b.y - a.y) * h) * 180) / Math.PI;
  };
  const tilt = () => (stage.camera.position.clone().sub(stage.controls.target).angleTo(new THREE.Vector3(0, 1, 0)) * 180) / Math.PI;
  check("it opens looking straight down with north straight up", twist() < 0.05 && tilt() < 0.05, `${twist().toFixed(3)} deg of twist, ${tilt().toFixed(3)} of tilt`);
  const onScreen = (lat, lng) => { const p = latLngToWorld(lat, lng); const v = new THREE.Vector3(p.x, 0, p.z).project(stage.camera); return { x: (v.x * w) / 2, y: (v.y * h) / 2 }; };
  const [mid, north, east] = [onScreen(33.7, -117.8), onScreen(33.8, -117.8), onScreen(33.7, -117.7)];
  const shape = ((north.y - mid.y) / 11.0916) / ((east.x - mid.x) / 9.242);
  check("a kilometre north is as long on screen as a kilometre east, to 2%", Math.abs(shape - 1) < 0.02, `${((shape - 1) * 100).toFixed(1)}% apart`);
  const lost = OC_COUNTY_POLYGON.filter((p) => { const at = onScreen(p.lat, p.lng); return Math.abs(at.x) > w / 2 || Math.abs(at.y) > h / 2; });
  check("and with the whole county in view", lost.length === 0);

  const signed = new Set(stage.roadNames.filter((n) => n.sprite.visible).map((n) => n.road.feature.label));
  check("all 13 freeways carry their sign on it", signed.size === 13, [...signed].join(", "));
  const names = () => stage.cityLabels.filter((l) => l.sprite.visible).map((l) => l.city.name);
  const wide = names();
  check("at least 20 places are named in the wide view", stage.cityLabels.length === OC_CITIES.length && wide.length >= 20, `${wide.length}`);
  const seen = new Set(wide);
  for (const city of OC_CITIES) {
    if (seen.has(city.name)) continue;
    stage.flyToLatLng(city.lat, city.lng, city.elevationFt);
    run(60, 50);
    if (twist() > 0.1 || tilt() > 0.1) seen.add(`askew at ${city.name}`);
    names().forEach((n) => seen.add(n));
  }
  check("every place's name comes in as you move closer, and flights keep north up", seen.size === OC_CITIES.length, [...OC_CITIES.filter((c) => !seen.has(c.name)).map((c) => c.name), ...[...seen].filter((n) => n.startsWith("askew"))].join(", ") || `${seen.size} of ${OC_CITIES.length}`);

  // The land, sea and lines wear exactly the dark colours.
  const color = stage.terrainGeo.getAttribute("color");
  const at = (lat, lng) => {
    const p = latLngToWorld(lat, lng);
    const i = Math.round((p.z / 114 + 0.5) * 255) * 256 + Math.round((p.x / 120 + 0.5) * 255);
    return [color.getX(i), color.getY(i), color.getZ(i)].map((v) => Math.round(linearToSrgb(v) * 255));
  };
  const near = (rgb, hex, by) => rgb.every((v, i) => Math.abs(v - parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) <= by);
  check("Santa Ana is navy, the sea darker, and the Santa Ana Mountains teal-green", near(at(33.745, -117.87), "#132033", 2) && near(at(33.5, -118.0), "#081322", 1) && at(33.75, -117.6)[1] > at(33.75, -117.6)[0] * 1.8, [at(33.745, -117.87), at(33.5, -118.0), at(33.75, -117.6)].join(" / "));
  const road = stage.freewayRecords[0];
  const lit = stage.dressed.find((d) => d.mesh === road.tube).lit;
  check("freeways are steel blue with a dark edge, unlit", road.tube.material.color.getHexString() === "4c78a8" && road.casing.material.color.getHexString() === "0a1322" && road.tube.material.toneMapped === false);
  stage.setLayers({ ...DARK, shadingMode: "elevation" });
  run();
  const back = road.tube.material === lit && stage.terrainMesh.material === stage.terrainMat && stage.scene.fog !== null && stage.litOnly.every((o) => o.visible) && names().length <= 9;
  stage.setLayers(DARK);
  run();
  check("Elevation Relief brings the lit map back, and Dark Map the dark one", back && road.tube.material !== lit && stage.scene.fog === null);

  stage.focusCamera("full_county");
  run(200, 50);
  const tilted = tilt();
  const orbits = stage.controls.mouseButtons.LEFT === THREE.MOUSE.ROTATE;
  stage.focusCamera("top_down");
  let worst = 0;
  let before = twist();
  for (let i = 0; i < 200; i++) { run(1, 50); const t = twist(); worst = Math.max(worst, Math.abs(t - before)); before = t; }
  check("one click tilts to 3D and one click brings north back up, turning evenly with no snap", tilted > 30 && orbits && stage.controls.mouseButtons.LEFT === THREE.MOUSE.PAN && twist() < 0.05 && tilt() < 0.05 && worst < 20, `tilted ${tilted.toFixed(0)} deg; at most ${worst.toFixed(1)} deg in a frame`);

  const mats = Object.values(stage.darkMats);
  let freed = 0;
  for (const m of [...mats, lit]) m.addEventListener("dispose", () => freed++);
  stage.dispose();
  stage.dispose();
  check("the dark materials and the lit ones they stand in for are freed once each", freed === mats.length + 1, `${freed} of ${mats.length + 1}`);

  // The drawn roads against every mapped OpenStreetMap point.
  const { stage: plain } = makeStage();
  // On any drawn road: where two share a stretch it is drawn once.
  const line = plain.freewayRecords.flatMap((f) => f.samples);
  const off = OC_OSM_FREEWAYS.map((r) => {
    const far = r.segments.flat().map(([lat, lng]) => { const p = latLngToWorld(lat, lng); return Math.min(...line.map((s) => Math.hypot(s.x - p.x, s.z - p.z))) * 0.5546; }).sort((a, b) => a - b);
    return { id: r.id, km: far[Math.floor(far.length * 0.8)] };
  });
  plain.dispose();
  const most = off.reduce((a, b) => (b.km > a.km ? b : a));
  check("four in five mapped points of every freeway are within 250 m of the drawn road (the rest are stubs past a junction)", most.km < 0.25, `worst ${most.id} ${(most.km * 1000).toFixed(0)} m`);
  globalThis.document = plainDocument;
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
const passed = results.filter(Boolean).length;
const failed = results.length - passed;
console.log(
  failed === 0
    ? `\nall ${passed} checks passed`
    : `\n${failed} of ${results.length} checks failed`,
);
process.exit(failed === 0 ? 0 : 1);
