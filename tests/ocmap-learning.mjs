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
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  OC_BOUNDS,
  buildTerrainGrid,
  isOcean,
  latLngToWorld,
  sampleElevationFt,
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
} from "../src/features/ocmap/data/zips.ts";
import {
  getRainingStations,
  getScenarioWeatherSnapshot,
  interpolateWeatherAt,
} from "../src/features/ocmap/data/weather.ts";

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
