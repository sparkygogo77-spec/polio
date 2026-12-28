#!/usr/bin/env node
/**
 * Standalone unit & integration check for Heart Hemodynamics 3D (`/heart`).
 *
 * Run with:
 *   node tests/heart-learning.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  HEART_PHASES,
  HEART_PRESETS,
  HEART_RESEARCH_REPORT_ID,
  HEART_SOUND_MARKERS,
  buildWiggersSeries,
  clampBpm,
  computeHemodynamics,
  getHeartPresetById,
  getPhaseAt,
  normalizePhase,
  sampleCardiacCycle,
} from "../src/features/heart/data/physiology.ts";
import {
  HEART_CAMERA_PRESETS,
  HEART_STRUCTURES,
  getHeartStructureById,
} from "../src/features/heart/data/structures.ts";
import {
  CHART_H,
  CHART_PAD_R,
  CHART_PLOT_W,
  CHART_W,
  chartPhaseAt,
  chartPolyline,
  chartX,
} from "../src/features/heart/data/wiggersChart.ts";
import { createHeartSceneRig } from "../src/features/heart/scene.ts";
import { HEART_HEMODYNAMICS_REPORT } from "../src/features/research/reports/humanHeartHemodynamics.ts";
import { readDoc } from "../src/features/research/format.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const INDEX_PATH = join(ROOT, "src", "features", "heart", "index.ts");
const PAGE_PATH = join(ROOT, "src", "features", "heart", "HeartPage.tsx");
const SCENE_PATH = join(ROOT, "src", "features", "heart", "scene.ts");
const PHYS_PATH = join(ROOT, "src", "features", "heart", "data", "physiology.ts");
const STRUCT_PATH = join(ROOT, "src", "features", "heart", "data", "structures.ts");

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

console.log("\nHeart Hemodynamics 3D — Physiology, Scene & Report Suite Check");
console.log("──────────────────────────────────────────────────────────────");

// 1. Pure-data hygiene & zero canvas creation
check("data/ modules have zero DOM, React, Three.js, or canvas imports", () => {
  for (const file of [PHYS_PATH, STRUCT_PATH]) {
    const src = readFileSync(file, "utf8");
    assert.doesNotMatch(src, /from\s+["']react["']/, `${file} must not import react`);
    assert.doesNotMatch(src, /from\s+["']three["']/, `${file} must not import three`);
    assert.doesNotMatch(src, /document\.|window\./, `${file} must not reference document/window`);
    assert.doesNotMatch(src, /createElement\s*\(/, `${file} must not create DOM elements`);
  }
});

check("scene.ts contains zero document.createElement('canvas')", () => {
  const src = readFileSync(SCENE_PATH, "utf8");
  assert.doesNotMatch(src, /createElement\s*\(\s*["']canvas["']\s*\)/);
});

// 2. Route splitting & UI wiring
check("index.ts lazy-loads HeartPage with next/dynamic ({ ssr: false })", () => {
  const src = readFileSync(INDEX_PATH, "utf8");
  assert.match(src, /from\s+["']next\/dynamic["']/);
  assert.match(src, /dynamic\s*<[^>]*>\s*\(\s*\(\)\s*=>\s*import\(["']\.\/HeartPage["']\)/);
  assert.match(src, /ssr\s*:\s*false/);
  assert.match(src, /export\s+const\s+heart\s*=\s*defineFeature/);
  assert.match(src, /path\s*:\s*["']\/heart["']/);
  assert.match(src, /group\s*:\s*["']Studio["']/);
  assert.match(src, /fullBleed\s*:\s*true/);
  assert.match(src, /workspace\s*:\s*true/);
});

check("HeartPage.tsx wires Wiggers chart, ResearchFloat, /anatomy & /learn links", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.match(src, /ResearchFloat\.openFloatPaper/);
  assert.match(src, /HEART_RESEARCH_REPORT_ID/);
  assert.match(src, /openPage\(["']\/anatomy["']/);
  assert.match(src, /openPage\(["']\/learn["']/);
  assert.match(src, /data-heart-wiggers/);
  assert.match(src, /data-heart-presets/);
  assert.match(src, /data-heart-layers/);
  assert.match(src, /cutawayWall/);
  assert.match(src, /bloodFlow/);
  assert.match(src, /conduction/);
  assert.match(src, /valves/);
  assert.equal(HEART_RESEARCH_REPORT_ID, "human-heart-hemodynamics");
});

// 3. 7-phase Wiggers / ECG / valve invariants across all 6 clinical presets
check("HEART_PHASES defines 7 contiguous phases covering [0, 1]", () => {
  assert.equal(HEART_PHASES.length, 7);
  assert.equal(HEART_PHASES[0].start, 0);
  assert.equal(HEART_PHASES[6].end, 1);
  for (let i = 0; i < HEART_PHASES.length - 1; i++) {
    assert.equal(HEART_PHASES[i].end, HEART_PHASES[i + 1].start, `gap at phase ${i}`);
  }
  assert.equal(HEART_SOUND_MARKERS.length, 2);
});

check("All 6 clinical presets produce finite, bounded samples across all 7 phases", () => {
  assert.equal(HEART_PRESETS.length, 6);
  const expectedIds = [
    "normal_sinus",
    "athletic_resting",
    "exercise",
    "aortic_stenosis",
    "mitral_regurgitation",
    "atrial_fibrillation",
  ];
  assert.deepEqual(
    HEART_PRESETS.map((p) => p.id),
    expectedIds
  );

  for (const preset of HEART_PRESETS) {
    const seenPhases = new Set();
    const series = buildWiggersSeries(preset.id, 180);
    assert.equal(series.length, 181);
    for (const pt of series) {
      seenPhases.add(pt.phaseId);
      assert.ok(Number.isFinite(pt.lvPressureMmHg) && pt.lvPressureMmHg >= 0 && pt.lvPressureMmHg <= 220);
      assert.ok(Number.isFinite(pt.laPressureMmHg) && pt.laPressureMmHg >= 0 && pt.laPressureMmHg <= 50);
      assert.ok(Number.isFinite(pt.aorticPressureMmHg) && pt.aorticPressureMmHg >= 40 && pt.aorticPressureMmHg <= 220);
      assert.ok(Number.isFinite(pt.rvPressureMmHg) && pt.rvPressureMmHg >= 0 && pt.rvPressureMmHg <= 60);
      assert.ok(Number.isFinite(pt.lvVolumeMl) && pt.lvVolumeMl >= 20 && pt.lvVolumeMl <= 200);
      assert.ok(Number.isFinite(pt.ecgMv) && pt.ecgMv >= -1 && pt.ecgMv <= 2);
      for (const v of Object.values(pt.valves)) {
        assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
      }
    }
    assert.equal(seenPhases.size, 7, `${preset.id} must cover all 7 phases`);

    const hemo = computeHemodynamics(preset.id);
    assert.ok(hemo.strokeVolumeMl > 20 && hemo.strokeVolumeMl < 150);
    assert.ok(hemo.cardiacOutputLpm > 2 && hemo.cardiacOutputLpm < 25);
    assert.ok(hemo.ejectionFractionPct > 30 && hemo.ejectionFractionPct < 90);
  }
});

check("Hemodynamic signatures match clinical physiology", () => {
  // Normal sinus valve timing: AV open in filling, semilunar open in ejection, all closed in isovolumetric
  const isoC = sampleCardiacCycle(0.145, "normal_sinus");
  assert.ok(isoC.valves.mitral < 0.05 && isoC.valves.aortic < 0.05, "isoC valves must be closed");
  const eject = sampleCardiacCycle(0.26, "normal_sinus");
  assert.ok(eject.valves.aortic > 0.8 && eject.valves.mitral < 0.05, "ejection opens aortic, closes mitral");
  const fill = sampleCardiacCycle(0.6, "normal_sinus");
  assert.ok(fill.valves.mitral > 0.7 && fill.valves.aortic < 0.05, "rapid inflow opens mitral, closes aortic");

  // S1 / S2 peaks align properly
  assert.ok(sampleCardiacCycle(0.115, "normal_sinus").s1Intensity > 0.9);
  assert.ok(sampleCardiacCycle(0.455, "normal_sinus").s2Intensity > 0.9);

  // Aortic stenosis: large LV->Ao gradient + restricted aortic valve opening
  const asHemo = computeHemodynamics("aortic_stenosis");
  assert.ok(asHemo.lvAorticGradientMmHg >= 50, `expected gradient >= 50, got ${asHemo.lvAorticGradientMmHg}`);
  const asEject = sampleCardiacCycle(0.28, "aortic_stenosis");
  assert.ok(asEject.valves.aortic < 0.45, "stenotic aortic valve must restrict opening");

  // Mitral regurgitation: elevated LA v-wave + systolic mitral leak
  const mrHemo = computeHemodynamics("mitral_regurgitation");
  assert.ok(mrHemo.peakLaMmHg >= 30, `expected high LA v-wave >= 30, got ${mrHemo.peakLaMmHg}`);
  const mrEject = sampleCardiacCycle(0.28, "mitral_regurgitation");
  assert.ok(mrEject.valves.mitral > 0.15, "MR mitral valve must leak during systole");

  // Atrial fibrillation: lower P-wave peak than sinus
  const sinusP = sampleCardiacCycle(0.042, "normal_sinus").ecgMv;
  const afibP = sampleCardiacCycle(0.042, "atrial_fibrillation").ecgMv;
  assert.ok(sinusP > 0.14 && afibP < sinusP * 0.65, "AFib should replace organized P wave");
});

check("NaN, Infinity, and out-of-range inputs stay strictly guarded", () => {
  assert.equal(normalizePhase(NaN), 0);
  assert.equal(normalizePhase(Infinity), 0);
  assert.equal(normalizePhase(-0.25), 0.75);
  assert.equal(clampBpm(NaN), 72);
  assert.equal(clampBpm(9999), 220);
  assert.equal(clampBpm(-20), 30);

  const badSample = sampleCardiacCycle(NaN, "nonexistent", Infinity);
  assert.ok(Number.isFinite(badSample.lvPressureMmHg));
  assert.ok(Number.isFinite(badSample.lvVolumeMl));
  assert.ok(Number.isFinite(badSample.ecgMv));
  assert.equal(getPhaseAt(NaN).id, "atrial_systole");
  assert.equal(getHeartPresetById("missing").id, "normal_sinus");
});

// The chart under the heart
check("Every chart curve runs left to right and ends at the right edge", () => {
  const right = CHART_W - CHART_PAD_R;
  const curves = ["lvPressureMmHg", "aorticPressureMmHg", "laPressureMmHg", "rvPressureMmHg", "lvVolumeMl", "ecgMv"];
  for (const preset of HEART_PRESETS) {
    const series = buildWiggersSeries(preset.id, 160);
    for (const key of curves) {
      const xs = chartPolyline(series, (pt) => pt[key]).split(" ").map((p) => Number(p.split(",")[0]));
      assert.equal(xs.length, 161);
      for (let i = 1; i < xs.length; i++) assert.ok(xs[i] >= xs[i - 1], `${preset.id} ${key} runs back at point ${i}`);
      assert.equal(xs.at(-1), right, `${preset.id} ${key} stops short`);
    }
  }
  // The page must draw with this helper and nothing else.
  const page = readFileSync(PAGE_PATH, "utf8");
  assert.equal((page.match(/chartPolyline\(series,/g) ?? []).length, curves.length);
  assert.doesNotMatch(page, /xOf|normalizePhase\(ph\)/);
});

check("P7 takes up its 30% of the chart", () => {
  const p7 = HEART_PHASES[6];
  const share = (chartX(p7.end) - chartX(p7.start)) / CHART_PLOT_W;
  assert.ok(Math.abs(share - 0.3) < 0.005, `P7 is ${share} of the width`);
});

check("A click on the drawn S2 line means S2, whatever shape the chart is given", () => {
  const s2 = HEART_SOUND_MARKERS.find((m) => m.shortLabel === "S2");
  for (const [width, height] of [[966, 172], [560, 150], [1600, 172], [920, 204]]) {
    // Where a browser puts the line: the drawing keeps its shape and sits in the middle.
    const scale = Math.min(width / CHART_W, height / CHART_H);
    const drawnAt = 25 + (width - CHART_W * scale) / 2 + chartX(s2.phase) * scale;
    const got = chartPhaseAt(drawnAt, { left: 25, width, height });
    assert.ok(Math.abs(got - s2.phase) < 0.005, `${width}x${height}: got ${got}, S2 is ${s2.phase}`);
  }
  assert.equal(chartPhaseAt(-500, { left: 0, width: 966, height: 172 }), 0);
  assert.equal(chartPhaseAt(5000, { left: 0, width: 966, height: 172 }), 0.999);
  assert.equal(chartPhaseAt(10, { left: 0, width: 0, height: 0 }), null, "a hidden chart has no moment");
  assert.match(readFileSync(PAGE_PATH, "utf8"), /chartPhaseAt\(clientX, svg\.getBoundingClientRect\(\)\)/);
});

// 4. Structures catalog & verified https citations
check("HEART_STRUCTURES covers 4 chambers, 4 valves, vessels, septum, coronaries & conduction with https URLs", () => {
  const ids = new Set(HEART_STRUCTURES.map((s) => s.id));
  for (const required of [
    "right_atrium",
    "right_ventricle",
    "left_atrium",
    "left_ventricle",
    "tricuspid_valve",
    "pulmonary_valve",
    "mitral_valve",
    "aortic_valve",
    "aorta",
    "pulmonary_trunk",
    "svc",
    "ivc",
    "pulmonary_veins",
    "interventricular_septum",
    "lad_coronary",
    "rca_coronary",
    "sa_node",
    "av_node",
    "bundle_of_his",
    "purkinje_fibers",
  ]) {
    assert.ok(ids.has(required), `missing structure ${required}`);
  }
  assert.ok(HEART_CAMERA_PRESETS.length >= 5);

  const reportSections = new Set(HEART_HEMODYNAMICS_REPORT.sections.map((s) => s.id));
  for (const st of HEART_STRUCTURES) {
    assert.ok(st.sources.length >= 1, `${st.id} needs citation`);
    assert.ok(reportSections.has(st.researchSectionId), `${st.id} bad section ${st.researchSectionId}`);
    for (const src of st.sources) {
      assert.match(src.url, /^https:\/\//, `${st.id} citation must use https://`);
    }
    for (const rel of st.relatedIds) {
      assert.ok(getHeartStructureById(rel), `${st.id} missing relatedId ${rel}`);
    }
  }
});

// 5. Headless Three.js scene rig construction, animation & disposal
check("createHeartSceneRig builds, animates valve angles & layers, and disposes cleanly", () => {
  const rig = createHeartSceneRig();
  assert.ok(rig.pickables.length >= 16);
  assert.equal(Object.keys(rig.valveRigs).length, 4);
  assert.ok(rig.particleTracks.length >= 4);

  const fillSample = sampleCardiacCycle(0.6, "normal_sinus");
  rig.applySample(
    fillSample,
    { cutawayWall: false, bloodFlow: true, conduction: false, valves: true },
    "mitral_valve",
    0.016,
    "normal_sinus"
  );
  assert.equal(rig.cutawayGroup.visible, false);
  assert.equal(rig.conductionGroup.visible, false);
  assert.equal(rig.flowGroup.visible, true);
  assert.ok(rig.valveRigs.mitral.currentOpen > 0.7);
  assert.ok(rig.valveRigs.aortic.currentOpen < 0.05);

  const mrSample = sampleCardiacCycle(0.28, "mitral_regurgitation");
  rig.applySample(
    mrSample,
    { cutawayWall: true, bloodFlow: true, conduction: true, valves: true },
    null,
    0.016,
    "mitral_regurgitation"
  );
  const regurgTrack = rig.particleTracks.find((t) => t.kind === "regurg");
  assert.ok(regurgTrack && regurgTrack.group.visible, "MR regurg particle track should be visible during systole");

  rig.dispose();
});

// 6. Research v2 report schema validation via readDoc()
check("HEART_HEMODYNAMICS_REPORT validates cleanly with readDoc()", () => {
  const doc = readDoc(HEART_HEMODYNAMICS_REPORT);
  assert.ok(doc, "readDoc must succeed");
  assert.equal(doc.id, "human-heart-hemodynamics");
  assert.equal(doc.kind, "report");
  assert.equal(doc.status, "done");
  assert.ok(doc.sections.length >= 5);
  assert.ok(doc.sources.length >= 10);
  assert.ok(doc.glossary.length >= 18);
  assert.ok(doc.premises.length >= 3);
  assert.ok(doc.thinking.length >= 6);
  assert.ok(doc.closing.summary.length > 0 && doc.closing.consensus.length > 0 && doc.closing.thesis.length > 0);
  for (const src of doc.sources) {
    assert.match(src.url, /^https:\/\//, `source ${src.id} must use https://`);
  }
});

console.log("──────────────────────────────────────────────────────────────");
console.log(`Result: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
