#!/usr/bin/env node
/**
 * SoCal Faults 3D (`/faults`) pure-data, math, scene lifecycle & Research v2 test suite.
 *
 * Run with:
 *   node tests/faults-learning.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";

import {
  CRUST_LAYERS,
  FAULTS_MAX_DEPTH_KM,
  RUPTURE_SCENARIOS,
  SOCAL_CITIES,
  SOCAL_FAULTS,
  depthKmToWorldY,
  faultWorldToLatLng,
  getFaultById,
  getScenarioById,
  latLngToFaultWorld,
} from "../src/features/faults/data/faults.ts";
import {
  P_WAVE_VELOCITY_KM_S,
  S_WAVE_VELOCITY_KM_S,
  brittleStrengthFactor,
  classifyCrustLayer,
  computeWaveSnapshot,
  distanceToTraceKm,
  estimatePgaG,
  evaluateCityShaking,
  haversineDistanceKm,
  pWaveArrivalSec,
  pgaToMmi,
  sWaveArrivalSec,
  spWarningLagSec,
} from "../src/features/faults/data/seismic.ts";
import { readDoc } from "../src/features/research/format.ts";
import { SOCAL_FAULTS_REPORT } from "../src/features/research/reports/socalEarthquakeFaults.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FAULTS_DIR = join(ROOT, "src", "features", "faults");

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (err) {
    failed++;
    console.error(` FAIL  ${name}`);
    console.error(`       ${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log("\nSoCal Faults 3D — Data, Seismic Math, Scene & Research v2 Suite");
console.log("──────────────────────────────────────────────────────────────");

// 1. Pure-data hygiene
check("data/ modules have zero DOM, React, Three, or canvas references", () => {
  for (const file of ["data/faults.ts", "data/seismic.ts"]) {
    const src = readFileSync(join(FAULTS_DIR, file), "utf8");
    assert.doesNotMatch(src, /from\s+["']react["']/, `${file}: must not import react`);
    assert.doesNotMatch(src, /from\s+["']three["']/, `${file}: must not import three`);
    assert.doesNotMatch(src, /\bdocument\./, `${file}: must not touch document`);
    assert.doesNotMatch(src, /\bwindow\./, `${file}: must not touch window`);
    assert.doesNotMatch(src, /createElement\s*\(\s*["']canvas["']/, `${file}: must not create canvas`);
  }
});

check("scene.ts contains zero document.createElement('canvas') calls", () => {
  const src = readFileSync(join(FAULTS_DIR, "scene.ts"), "utf8");
  assert.doesNotMatch(src, /createElement\s*\(\s*["']canvas["']/, "scene.ts must never use canvas textures");
  assert.match(src, /sampleElevationFt/, "scene.ts must reuse sampleElevationFt from ocmap terrain");
  assert.match(src, /DataTexture/, "scene.ts should use pure DataTexture");
});

// 2. Route-split contract
check("index.ts lazy-loads FaultsPage via next/dynamic ({ ssr: false })", () => {
  const src = readFileSync(join(FAULTS_DIR, "index.ts"), "utf8");
  assert.match(src, /from\s+["']next\/dynamic["']/, "must import next/dynamic");
  assert.match(src, /import\(["']\.\/FaultsPage["']\)/, "must dynamically import ./FaultsPage");
  assert.match(src, /ssr\s*:\s*false/, "must disable SSR");
  assert.match(src, /path\s*:\s*["']\/faults["']/, "must register /faults");
  assert.match(src, /group\s*:\s*["']Studio["']/, "must use Studio nav group");
  assert.match(src, /fullBleed\s*:\s*true/, "must set fullBleed: true");
  assert.match(src, /workspace\s*:\s*true/, "must set workspace: true");
  assert.doesNotMatch(src, /^import\s+.*from\s+["']\.\/FaultsPage["']/m, "no static FaultsPage import");
  assert.doesNotMatch(src, /^import\s+.*from\s+["']three["']/m, "no static three import");
});

// 3. Faults & scenarios completeness
check("Defines all 7 major SoCal/OC faults with valid USGS/SCEC params", () => {
  assert.equal(SOCAL_FAULTS.length, 7);
  const expectedIds = [
    "san-andreas",
    "newport-inglewood",
    "elsinore",
    "whittier",
    "san-jacinto",
    "palos-verdes",
    "puente-hills",
  ];
  for (const id of expectedIds) {
    const f = getFaultById(id);
    assert.ok(f, `missing fault ${id}`);
    assert.ok(f.slipRateMmYr > 0, `${id}: slipRateMmYr must be positive`);
    assert.ok(f.dipDeg >= 15 && f.dipDeg <= 90, `${id}: dipDeg out of range`);
    assert.ok(f.maxMw >= 6.4 && f.maxMw <= 8.2, `${id}: maxMw out of range`);
    assert.ok(f.segments.length >= 1, `${id}: needs >= 1 segment`);
    assert.ok(f.sources.every((s) => s.url.startsWith("https://")), `${id}: sources must be https://`);
  }
  const ph = getFaultById("puente-hills");
  assert.ok(ph.kind === "blind_thrust" && ph.topDepthKm >= 2 && ph.dipDeg < 40, "Puente Hills must be shallow-dipping blind thrust");
});

check("Defines all 5 historic/scenario ruptures", () => {
  assert.equal(RUPTURE_SCENARIOS.length, 5);
  for (const id of [
    "long-beach-1933",
    "northridge-1994",
    "ridgecrest-2019",
    "shakeout-78",
    "puente-hills-75",
  ]) {
    const sc = getScenarioById(id);
    assert.ok(sc, `missing scenario ${id}`);
    assert.ok(sc.magnitudeMw >= 6.0 && sc.magnitudeMw <= 8.2);
    assert.ok(sc.hypocenter.depthKm >= 1 && sc.hypocenter.depthKm <= 20);
    assert.ok(sc.sourceUrl.startsWith("https://"));
  }
});

check("Coordinate projection round-trips accurately", () => {
  for (const city of SOCAL_CITIES) {
    const w = latLngToFaultWorld(city.lat, city.lng);
    const back = faultWorldToLatLng(w.x, w.z);
    assert.ok(Math.abs(back.lat - city.lat) < 1e-5, `${city.id} lat round-trip`);
    assert.ok(Math.abs(back.lng - city.lng) < 1e-5, `${city.id} lng round-trip`);
  }
  assert.equal(depthKmToWorldY(0), 0);
  assert.ok(depthKmToWorldY(FAULTS_MAX_DEPTH_KM) < depthKmToWorldY(5));
});

// 4. P/S wave & MMI math
check("P-wave 6.0 km/s & S-wave 3.5 km/s arrival and S-P lag math", () => {
  assert.equal(P_WAVE_VELOCITY_KM_S, 6.0);
  assert.equal(S_WAVE_VELOCITY_KM_S, 3.5);
  assert.equal(pWaveArrivalSec(60), 10);
  assert.ok(Math.abs(sWaveArrivalSec(70) - 20) < 1e-9);
  const lag = spWarningLagSec(84);
  assert.ok(Math.abs(lag - (84 / 3.5 - 84 / 6.0)) < 1e-9);
  assert.ok(lag > 9.9 && lag < 10.1);

  const snap = computeWaveSnapshot(10, 10);
  assert.equal(snap.pRadiusKm, 60);
  assert.equal(snap.sRadiusKm, 35);
  assert.ok(snap.surfacePRadiusKm < snap.pRadiusKm && snap.surfacePRadiusKm > 55);
  assert.ok(snap.surfaceSRadiusKm < snap.sRadiusKm && snap.surfaceSRadiusKm > 30);
});

check("Alluvial basin amplifies PGA & MMI relative to bedrock", () => {
  const rockPga = estimatePgaG(7.5, 25, 0.88);
  const basinPga = estimatePgaG(7.5, 25, 1.54);
  assert.ok(basinPga > rockPga * 1.6, "basin PGA should exceed bedrock PGA");
  assert.ok(pgaToMmi(basinPga) > pgaToMmi(rockPga), "basin MMI should exceed bedrock MMI");
  assert.ok(estimatePgaG(7.8, 10, 1.0) > estimatePgaG(6.4, 10, 1.0), "larger Mw yields larger PGA");
  assert.ok(estimatePgaG(7.0, 10, 1.0) > estimatePgaG(7.0, 80, 1.0), "closer distance yields larger PGA");
});

check("MMI never falls as PGA rises", () => {
  let last = 0;
  for (let g = 0.0005; g <= 1.8; g += 0.0001) {
    const mmi = pgaToMmi(g);
    assert.ok(mmi >= last, `MMI fell from ${last} to ${mmi} at ${g} g`);
    assert.ok(mmi - last < 0.2 || last === 0, `MMI jumped at ${g} g`);
    last = mmi;
  }
});

check("rock PGA at M7.8 stays under 1 g and falls with distance", () => {
  let last = Infinity;
  for (let km = 0; km <= 400; km += 1) {
    const g = estimatePgaG(7.8, km, 1);
    assert.ok(g < 1 && g < last, `${g} g at ${km} km`);
    last = g;
  }
  // Worked by hand from the published equation: ln(g) = 0.4473 - 0.1662*2.3 - 0.50139*ln(R) - 0.008088*(R-1), R = hypot(20, 4.5)
  assert.ok(Math.abs(estimatePgaG(7.8, 20, 1) - 0.2005) < 0.0002, `${estimatePgaG(7.8, 20, 1)}`);
});

check("closest distance is measured to the trace's lines, not only its points", () => {
  const trace = [{ lat: 34, lng: -118 }, { lat: 34, lng: -117 }];
  assert.ok(distanceToTraceKm(34, -117.5, trace) < 1e-6, "on the line");
  assert.ok(Math.abs(distanceToTraceKm(34.1, -117.5, trace) - 11.12) < 0.02, "beside the middle");
  const past = distanceToTraceKm(34, -116.5, trace);
  assert.ok(Math.abs(past - haversineDistanceKm(34, -116.5, 34, -117)) < 0.1, "past the end");
  assert.ok(Math.abs(distanceToTraceKm(34.1, -118, [trace[0]]) - 11.12) < 0.02, "a single point");
});

const shakingOf = (id) =>
  Object.fromEntries(evaluateCityShaking(getScenarioById(id), 0).map((r) => [r.city.id, r]));

check("ShakeOut shakes the cities beside the rupture hardest", () => {
  const r = shakingOf("shakeout-78");
  for (const id of ["san-bernardino", "palm-springs"]) {
    assert.ok(Math.round(r[id].mmi) >= 8, `${id}: MMI ${r[id].mmi}`);
  }
  assert.ok(r["downtown-la"].mmi >= 6 && r["downtown-la"].mmi <= 8, `Downtown LA: MMI ${r["downtown-la"].mmi}`);
  assert.ok(r["san-bernardino"].ruptureDistanceKm < 10);
  assert.ok(r["san-bernardino"].epicentralDistanceKm > 160);
});

check("every rupture says how deep its top is and where that comes from", () => {
  for (const sc of RUPTURE_SCENARIOS) {
    assert.ok(sc.ruptureTopDepthKm >= 0 && sc.ruptureTopDepthKm < sc.hypocenter.depthKm, sc.id);
    assert.ok(sc.ruptureTopSource.length > 20, sc.id);
    for (const r of evaluateCityShaking(sc, 0)) assert.ok(r.ruptureDistanceKm >= sc.ruptureTopDepthKm, sc.id);
  }
  assert.equal(getScenarioById("shakeout-78").ruptureTopDepthKm, 0);
  assert.ok(getScenarioById("northridge-1994").ruptureTopDepthKm > 0);
});

check("arrival times are still measured from the hypocentre", () => {
  for (const sc of RUPTURE_SCENARIOS) {
    for (const r of evaluateCityShaking(sc, 0)) {
      const h = sc.hypocenter;
      const slant = Math.hypot(haversineDistanceKm(h.lat, h.lng, r.city.lat, r.city.lng), h.depthKm);
      assert.ok(Math.abs(r.pArrivalSec - slant / 6) < 1e-9 && Math.abs(r.sArrivalSec - slant / 3.5) < 1e-9);
    }
  }
});

check("Northridge and Ridgecrest name no drawn fault, and the page shows their own card", () => {
  for (const sc of RUPTURE_SCENARIOS) {
    const none = sc.id === "northridge-1994" || sc.id === "ridgecrest-2019";
    assert.equal(sc.faultId === null, none, sc.id);
    if (!none) assert.ok(getFaultById(sc.faultId), sc.id);
  }
  const page = readFileSync(join(FAULTS_DIR, "FaultsPage.tsx"), "utf8");
  assert.doesNotMatch(page, /\?\? SOCAL_FAULTS\[0\]/, "must not fall back to a fault that did not cause it");
  const card = page.slice(page.indexOf("data-faults-event"));
  for (const field of ["faultLabel", "summary", "sourceUrl"]) assert.ok(card.includes(`activeScenario.${field}`), field);
});

check("the first fault card is the first rupture's own fault", () => {
  const page = readFileSync(join(FAULTS_DIR, "FaultsPage.tsx"), "utf8");
  assert.match(page, /setSelectedFaultId\] = React\.useState<string \| null>\(\s*\(\) => getScenarioById\(FIRST_SCENARIO_ID\)\?\.faultId/);
  assert.match(page, /setActiveScenarioId\] = React\.useState<string>\(FIRST_SCENARIO_ID\)/);
});

check("0-20 km brittle/ductile crust layer classification & strength curve", () => {
  assert.equal(CRUST_LAYERS.length, 4);
  assert.equal(classifyCrustLayer(1).regime, "sediments");
  assert.equal(classifyCrustLayer(8).regime, "brittle");
  assert.equal(classifyCrustLayer(14).regime, "transition");
  assert.equal(classifyCrustLayer(19).regime, "ductile");
  assert.ok(brittleStrengthFactor(12) > brittleStrengthFactor(2));
  assert.ok(brittleStrengthFactor(12) > brittleStrengthFactor(19));
});

check("NaN and malformed numeric inputs are safely guarded", () => {
  assert.equal(haversineDistanceKm(NaN, 0, 33, -117), 0);
  assert.equal(pWaveArrivalSec(NaN), 0);
  assert.equal(sWaveArrivalSec(-50), 0);
  assert.equal(spWarningLagSec(Infinity), 0);
  assert.ok(Number.isFinite(estimatePgaG(NaN, NaN, NaN)));
  assert.ok(Number.isFinite(pgaToMmi(-10)));
  assert.ok(Number.isFinite(computeWaveSnapshot(NaN, -5).pRadiusKm));
  assert.ok(Number.isFinite(brittleStrengthFactor(NaN)));
  const res = evaluateCityShaking(RUPTURE_SCENARIOS[0], NaN, SOCAL_CITIES);
  assert.equal(res.length, SOCAL_CITIES.length);
  assert.ok(res.every((r) => Number.isFinite(r.mmi) && Number.isFinite(r.pgaG) && Number.isFinite(r.pArrivalSec)));
});

// 5. Research v2 report schema validation
check("readDoc(SOCAL_FAULTS_REPORT) validates cleanly with https:// sources", () => {
  const doc = readDoc(SOCAL_FAULTS_REPORT);
  assert.ok(doc, "readDoc returned null");
  assert.equal(doc.id, "socal-earthquake-faults");
  assert.equal(doc.status, "done");
  assert.ok(doc.sections.length >= 6);
  assert.ok(doc.sources.length >= 10);
  assert.ok(doc.sources.every((s) => s.url.startsWith("https://")), "all sources must keep valid https:// URLs");
  assert.ok(doc.premises.length >= 3);
  assert.ok(doc.glossary.length >= 10);
  assert.ok(doc.thinking.length >= 6);
  assert.ok(doc.closing.summary.length > 40);
});

// 6. Three.js FaultsStage mount, tick, and clean single dispose in Node
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith("/faults/scene.ts")) return next(url, context);
    const source = readFileSync(fileURLToPath(url), "utf8")
      .replace("new THREE.WebGLRenderer(", "new FakeRenderer(")
      .replace("new OrbitControls(", "new FakeControls(");
    return {
      format: "module-typescript",
      shortCircuit: true,
      source:
        source +
        `
      class FakeRenderer {
        domElement = Object.assign(new EventTarget(), { style: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) });
        setPixelRatio() {}
        setSize() {}
        dispose() {}
        forceContextLoss() {}
        render(scene, camera) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
      }
      class FakeControls extends EventTarget {
        target = new THREE.Vector3();
        constructor(camera) { super(); this.camera = camera; }
        update() { this.camera.lookAt(this.target); }
        dispose() {}
      }
    `,
    };
  },
});
const { FaultsStage, sampleSoCalElevationFt } = await import("../src/features/faults/scene.ts");
hooks.deregister();

globalThis.window = { devicePixelRatio: 1 };
globalThis.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
const frames = new Set();
globalThis.requestAnimationFrame = (cb) => {
  frames.add(cb);
  return cb;
};
globalThis.cancelAnimationFrame = (cb) => frames.delete(cb);

check("sampleSoCalElevationFt reuses exact OC peak elevation inside OC_BOUNDS", () => {
  const santiago = sampleSoCalElevationFt(33.7106, -117.5342);
  assert.ok(santiago > 5400 && santiago < 5900, `expected Santiago Peak ~5689 ft, got ${santiago}`);
});

check("FaultsStage constructs, animates, switches scenarios, and disposes cleanly once", () => {
  const container = {
    clientWidth: 800,
    clientHeight: 600,
    appendChild(el) {
      el.parentElement = this;
    },
    removeChild(el) {
      el.parentElement = null;
    },
  };
  const stage = new FaultsStage({
    container,
    state: {
      selectedFaultId: "puente-hills",
      activeScenarioId: "shakeout-78",
      elapsedSec: 12,
      playing: true,
      depthSliceKm: 10,
      surfaceOpacity: 0.45,
      showPWaves: true,
      showSWaves: true,
      showFaultRibbons: true,
      showCityBeacons: true,
    },
  });

  stage.tick(100);
  stage.setCameraPreset("oc_cutaway");
  stage.setState({
    selectedFaultId: "newport-inglewood",
    activeScenarioId: "long-beach-1933",
    elapsedSec: 5,
    playing: false,
    depthSliceKm: 8,
    surfaceOpacity: 0.6,
    showPWaves: true,
    showSWaves: true,
    showFaultRibbons: true,
    showCityBeacons: true,
  });
  stage.handleResize();
  stage.tick(150);

  const lit = (id) => {
    const sc = getScenarioById(id);
    stage.setState({ ...stage.state, selectedFaultId: sc.faultId, activeScenarioId: id });
    return stage.faultVisuals
      .filter((fv) => fv.ribbons.some((rib) => rib.material.emissiveIntensity > 0.35))
      .map((fv) => fv.fault.id);
  };
  assert.deepEqual(lit("northridge-1994"), []);
  assert.deepEqual(lit("ridgecrest-2019"), []);
  assert.deepEqual(lit("long-beach-1933"), ["newport-inglewood"]);

  const resourceCounts = new Map();
  stage.scene.traverse((obj) => {
    for (const res of [obj.geometry, obj.material]) {
      if (!res || Array.isArray(res) || resourceCounts.has(res)) continue;
      resourceCounts.set(res, 0);
      res.addEventListener("dispose", () =>
        resourceCounts.set(res, resourceCounts.get(res) + 1),
      );
    }
  });

  stage.dispose();
  stage.dispose();
  assert.ok(resourceCounts.size > 10, "expected disposed Three.js resources");
  assert.ok(
    [...resourceCounts.values()].every((c) => c === 1),
    "each resource must dispose exactly once",
  );
  assert.equal(frames.size, 0, "RAF loop must cancel cleanly on dispose");
});

console.log("──────────────────────────────────────────────────────────────");
console.log(
  failed === 0
    ? `All ${passed} checks passed.`
    : `${failed} failed, ${passed} passed.`,
);
process.exit(failed === 0 ? 0 : 1);
