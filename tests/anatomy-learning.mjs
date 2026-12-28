#!/usr/bin/env node
/**
 * Standalone unit & dataset integrity test suite for Human Anatomy 3D (`/anatomy`).
 *
 * Run with:
 *   node tests/anatomy-learning.mjs
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import * as THREE from "three";

import {
  ALL_ANATOMY_STRUCTURES,
  ALL_SYSTEMS,
  ADULT_BODY_SEGMENTS,
  ANATOMY_BY_ID,
  ANATOMY_LAYERS,
  ANATOMY_PRESETS,
  ANATOMY_RESEARCH_REPORT_ID,
  CAMERA_PRESETS,
  ROADMAP_RESEARCH_REPORT_ID,
  SYSTEM_META,
  closestAnatomyNames,
  getAnatomyPresetById,
  getConnectedStructures,
  getDefaultLayerDepth,
  getInjuryCascade,
  getLayerStructures,
  getStructureBounds,
  getStructureById,
  getStructureLayerDepth,
  getStructuresBySystem,
  getSystemCounts,
  getSystemSoloCamera,
  searchAnatomyStructures,
} from "../src/features/anatomy/catalog.ts";
import { EVERYDAY_WORDS, isOneSlip } from "../src/features/anatomy/searchRank.ts";
import { drawerShift, fitBoxDistance, freeWidth } from "../src/features/anatomy/cameraFit.ts";
import { outsideSkin } from "../src/features/anatomy/bodyOutline.ts";
import { BELLY_CREASES, read } from "../src/features/anatomy/trunkMuscles.ts";
import { FEMUR_HEAD, HIP_SOCKET } from "../src/features/anatomy/pelvisBones.ts";
import { ARM_HEAD } from "../src/features/anatomy/shoulderBones.ts";
import { SEAMS, buildSkullBone } from "../src/features/anatomy/skullBones.ts";
import { growFoot, growHand } from "../src/features/anatomy/limbSize.ts";
import { MUSCULAR_STRUCTURES } from "../src/features/anatomy/data/muscular.ts";
import { ARTERIAL_STRUCTURES } from "../src/features/anatomy/data/arteries.ts";
import { VENOUS_STRUCTURES } from "../src/features/anatomy/data/veins.ts";
import { PERIPHERAL_NERVOUS_STRUCTURES } from "../src/features/anatomy/data/nervousPeripheral.ts";
import { SKELETAL_STRUCTURES } from "../src/features/anatomy/data/skeletal.ts";
import { INTEGUMENTARY_STRUCTURES } from "../src/features/anatomy/data/integumentary.ts";
import { EYE_RING, HEAD_FRONT, HEAD_WIDTH } from "../src/features/anatomy/wrapMuscles.ts";
import { anatomyKeyAction } from "../src/features/anatomy/keys.ts";
import { activeFilterCount, bringRowIntoView, drawerCover, drawersForWidth, movedRow, revealPart } from "../src/features/anatomy/headerState.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const INDEX_PATH = join(ROOT, "src", "features", "anatomy", "index.ts");
const PAGE_PATH = join(ROOT, "src", "features", "anatomy", "AnatomyPage.tsx");

const EXPECTED_SYSTEMS = [
  "integumentary",
  "muscular",
  "skeletal",
  "arterial",
  "venous",
  "pulmonary",
  "cns",
  "peripheral",
  "autonomic",
  "organ",
  "lymphatic",
];

const SYSTEM_MINIMUMS = {
  integumentary: 12,
  muscular: 50,
  skeletal: 60,
  arterial: 20,
  venous: 18,
  pulmonary: 15,
  cns: 15,
  peripheral: 15,
  autonomic: 4,
  organ: 25,
  lymphatic: 12,
};

const EXPECTED_PRESETS = [
  "full_body",
  "head_brain",
  "heart_thorax",
  "abdomen_pelvis",
  "arm_plexus",
  "leg_sciatic",
];

const EXPECTED_ANATOMY_PRESETS = [
  "full_xray",
  "skeleton_only",
  "musculoskeletal",
  "vascular_cardio",
  "nervous_full",
  "visceral_organs",
  "lymphatic_immune",
];

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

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

function isFiniteVec3(v) {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    Number.isFinite(v[0]) &&
    Number.isFinite(v[1]) &&
    Number.isFinite(v[2])
  );
}

function inBodyBounds(v, label) {
  assert.ok(isFiniteVec3(v), `${label}: point must be finite [x,y,z], got ${JSON.stringify(v)}`);
  const [x, y, z] = v;
  assert.ok(y >= 0.0 && y <= 1.76, `${label}: y=${y} out of [0.00, 1.76]`);
  assert.ok(Math.abs(x) <= 0.42, `${label}: |x|=${Math.abs(x)} exceeds 0.42`);
  assert.ok(Math.abs(z) <= 0.18, `${label}: |z|=${Math.abs(z)} exceeds 0.18`);
}

console.log("\nHuman Anatomy 3D — Deep Multi-Layer X-Ray Suite Check");
console.log("──────────────────────────────────────────────────────");

// 1. Route-split & UI wiring source checks
check("index.ts lazy-loads AnatomyPage with next/dynamic ({ ssr: false })", () => {
  const src = readFileSync(INDEX_PATH, "utf8");
  assert.match(src, /from\s+["']next\/dynamic["']/, "must import next/dynamic");
  assert.match(src, /dynamic\s*<[^>]*>\s*\(\s*\(\)\s*=>\s*import\(["']\.\/AnatomyPage["']\)/, "must dynamically import ./AnatomyPage");
  assert.match(src, /ssr\s*:\s*false/, "must disable SSR for Three.js page");
  assert.match(src, /export\s+const\s+anatomy\s*=\s*defineFeature/, "must export anatomy feature");
  assert.match(src, /path\s*:\s*["']\/anatomy["']/, "must register /anatomy route");
  assert.match(src, /workspace\s*:\s*true/, "must enable workspace: true");
});

check("AnatomyPage.tsx wires X-Ray/CT/Layers/Physiology/Injury UI & Builder floating tabs", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  const wheelMatches = src.match(/onWheel=\{\(e\)\s*=>\s*e\.stopPropagation\(\)\}/g) ?? [];
  assert.ok(wheelMatches.length >= 3, `expected >= 3 onWheel stopPropagation handlers, found ${wheelMatches.length}`);
  assert.match(src, /data-anatomy-explorer/, "must include left explorer drawer");
  assert.match(src, /data-anatomy-explainer/, "must include right explainer drawer");
  assert.match(src, /ANATOMY_RESEARCH_REPORT_ID/, "must wire ANATOMY_RESEARCH_REPORT_ID");
  assert.match(src, /ROADMAP_RESEARCH_REPORT_ID/, "must wire ROADMAP_RESEARCH_REPORT_ID");
  assert.match(src, /openFloatPaper|useFloat/, "must integrate with Builder floating research papers");
  assert.match(src, /ANATOMY_PRESETS/, "must wire ANATOMY_PRESETS quick clinical presets");
  assert.match(src, /getInjuryCascade/, "must wire getInjuryCascade for injury impact panel");
  assert.match(src, /useInWorkspace|useWorkspaceOwner/, "must integrate with Builder floating workspace tabs");
  assert.equal(ANATOMY_RESEARCH_REPORT_ID, "anatomy-vascular-nervous");
  assert.equal(ROADMAP_RESEARCH_REPORT_ID, "learning-models-roadmap");
});

check("Preset changes clear stale selection and hidden injury targets", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.match(src, /const focus = preset.focusId \?\? null;\s*setSelectedId\(focus\);\s*setInjuryTargetId\(injuryMode \? focus : null\)/);
  assert.match(src, /!visibleSystems\[selectedItem.system\][\s\S]*?getStructureLayerDepth\(selectedItem\) < layerPeelDepth[\s\S]*?setSelectedId\(null\);\s*setInjuryTargetId\(null\)/);
  assert.doesNotMatch(src, /setActivePresetId\("full_xray"\)/);
  assert.match(src, /else if \(viewMode === "ct_slice"\) handleViewModeChange\("xray"\)/);
});

check("Narrow drawer layout, unobstructed viewport and virtualized All search", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.match(src, /left && singleDrawer \? false/);
  assert.match(src, /right && singleDrawer \? false/);
  assert.ok(src.indexOf("data-anatomy-explorer") < src.indexOf("data-anatomy-canvas"));
  assert.match(src, /rect.left - root.left \+ hoverInfo.x/);
  assert.match(src, /rect.top - root.top \+ hoverInfo.y/);
  assert.match(src, /<VirtualList\s+items=\{filteredStructures\}/);
  assert.match(src, /peelDepth: filterByVisibleSystems \? layerPeelDepth : undefined/);
});

check("A page that opens narrow starts with both drawers closed; one that shrinks keeps the left", () => {
  const both = { left: true, right: true };
  assert.deepEqual(drawersForWidth(939, null, both), { left: false, right: false });
  assert.deepEqual(drawersForWidth(940, null, both), both);
  assert.deepEqual(drawersForWidth(800, 1200, both), { left: true, right: false });
  const opened = { left: false, right: true };
  assert.deepEqual(drawersForWidth(780, 800, opened), opened, "a drawer opened by hand stays open on resize");
});

check("The Filters button counts systems, sub-part and region", () => {
  const none = { visibleSystems: 11, totalSystems: 11, subsystem: "all", region: "all" };
  assert.equal(activeFilterCount(none), 0);
  assert.equal(activeFilterCount({ ...none, visibleSystems: 1 }), 1);
  assert.equal(activeFilterCount({ visibleSystems: 1, totalSystems: 11, subsystem: "Coronary", region: "thorax" }), 3);
});

check("Nervous preset includes the brain without other organ meshes", () => {
  const preset = getAnatomyPresetById("nervous_full");
  const shown = searchAnatomyStructures({ systems: preset.systems, peelDepth: preset.layerPeelDepth });
  assert.deepEqual(shown.filter(s => s.system === "organ").map(s => s.id), ["organ-brain"]);
});

check("Exact names precede region and description matches", () => {
  for (const name of ["heart", "brain"]) {
    assert.equal(searchAnatomyStructures({ query: name })[0].id, "organ-" + name);
  }
});

const firstFor = (query) => searchAnatomyStructures({ query })[0];

check("Search puts the thing you typed first", () => {
  for (const word of ["kidney", "femur", "aorta", "lung", "stomach", "vagus", "collarbone", "kneecap", "acl", "tailbone"]) {
    assert.match(firstFor(word).name, new RegExp(`\\b${word}\\b`, "i"), word);
  }
  assert.equal(firstFor("left kidney").id, "organ-kidney-left");
  assert.equal(firstFor("right kidney").id, "organ-kidney-right");
  assert.equal(firstFor("kidneys").id, "organ-kidney-left", "a plural finds the part");
  assert.equal(firstFor("cor").id, "organ-heart", "Latin names count as exact");
  assert.deepEqual(searchAnatomyStructures({ query: "femur" }).slice(0, 2).map((s) => s.id), ["bone-femur-left", "bone-femur-right"]);
  assert.deepEqual(searchAnatomyStructures({ query: "###" }), [], "marks alone are not a match for everything");
});

check("Search matches word starts, never the middle of a word", () => {
  const text = (s) => [s.id, s.name, s.latinName, s.subsystem, s.whatItDoes, s.pathwaySummary, s.clinicalRelevance, s.clinicalImpact ?? ""].join(" ");
  const pushingOnly = ALL_ANATOMY_STRUCTURES.filter((s) => s.region !== "lower_limb" && /pushing/i.test(text(s)) && !/\bshin/i.test(text(s)));
  assert.ok(pushingOnly.length > 0, "the catalog must still hold the trap");
  const hits = new Set(searchAnatomyStructures({ query: "shin" }));
  assert.deepEqual(pushingOnly.filter((s) => hits.has(s)).map((s) => s.id), []);
});

check("Every everyday word points at real parts and puts one first", () => {
  for (const [word, ids] of Object.entries(EVERYDAY_WORDS)) {
    for (const id of ids) assert.ok(ANATOMY_BY_ID.has(id), `${word} -> ${id}`);
    assert.ok(ids.length && ids.includes(firstFor(word).id) || firstFor(word).name.toLowerCase() === word, word);
  }
  assert.equal(firstFor("right shin").id, "bone-tibia-right", "a side is respected");
  assert.equal(firstFor("adam's apple").id, "resp-thyroid-cartilage");
});

check("A one-letter slip offers the closest names, and only names", () => {
  assert.equal(searchAnatomyStructures({ query: "hert" }).length, 0);
  assert.ok(closestAnatomyNames("hert").some((s) => s.id === "organ-heart"));
  assert.equal(closestAnatomyNames("left kidny")[0].id, "organ-kidney-left");
  assert.equal(closestAnatomyNames("knecap")[0].id, "bone-patella-left");
  assert.deepEqual(closestAnatomyNames("zzzz"), []);
  for (const [a, b, yes] of [["hert", "heart", true], ["haert", "heart", true], ["heart", "heart", false], ["hrt", "heart", false]]) {
    assert.equal(isOneSlip(a, b), yes, a);
  }
});

check("One search over every part stays under 10 ms", () => {
  const words = ["kidney", "left kidney", "shin", "nerve", "arteries", "a"];
  for (const query of words) searchAnatomyStructures({ query });
  for (const query of words) {
    const times = [1, 2, 3, 4, 5].map(() => {
      const from = performance.now();
      searchAnatomyStructures({ query });
      return performance.now() - from;
    }).sort((a, b) => a - b);
    assert.ok(times[2] < 10, `${query}: ${times[2].toFixed(1)} ms`);
  }
});

check("Search results sit under the search box, above Layers, and go back when it is cleared", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  const [input, results, layers, resting] = ["ref={searchRef}", "{hasSearchQuery && structureList}", "data-anatomy-layers", "{!hasSearchQuery && structureList}"].map((s) => src.indexOf(s));
  assert.ok(input > 0 && input < results && results < layers && layers < resting, `${input} ${results} ${layers} ${resting}`);
  assert.equal(src.match(/<VirtualList\b/g).length, 1, "one list, not two");
  assert.match(src, /search\.closest && search\.items\.length \? "Closest names"/);
  assert.match(src, /onKeyDown=\{handleSearchKeyDown\}/);
});

check("Arrow keys move through the results and stop at both ends", () => {
  assert.equal(movedRow("ArrowDown", 0, 3), 1);
  assert.equal(movedRow("ArrowDown", 2, 3), 2);
  assert.equal(movedRow("ArrowUp", 0, 3), 0);
  assert.equal(movedRow("a", 1, 3), null);
});

check("Picking a hidden part turns its system on and brings its layer back", () => {
  const systems = Object.fromEntries(ALL_SYSTEMS.map((s) => [s, s === "arterial"]));
  const skin = firstFor("cranial scalp");
  const part = { system: skin.system, depth: getStructureLayerDepth(skin) };
  const shown = revealPart(part, { systems, peel: 3 });
  assert.equal(shown.systems.integumentary, true);
  assert.equal(shown.systems.arterial, true, "what was on stays on");
  assert.ok(searchAnatomyStructures({ systems: ALL_SYSTEMS.filter((s) => shown.systems[s]), peelDepth: shown.peel }).includes(skin));
  assert.equal(systems.integumentary, false, "the old state is left alone");
  assert.equal(revealPart(part, shown).changed, false);
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.match(src, /setVisibleSystems\(shown\.systems\);\s*setLayerPeelDepth\(shown\.peel\)/);
  assert.match(src, /const found = searchAnatomyStructures\(\{ query: searchQuery \}\)/, "a search looks through hidden parts too");
});

check("The soloed system's name shows beside the closed Filters button", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.ok(src.indexOf("data-anatomy-solo-name") > 0 && src.indexOf("data-anatomy-solo-name") < src.indexOf('id="anatomy-filters"'));
});

check("Undirected links are not reported as downstream failures", () => {
  const result = getInjuryCascade("organ-heart");
  assert.match(result.summary, /two links away/);
  assert.doesNotMatch(result.summary, /directly affects|downstream secondary/);
  assert.doesNotMatch(readFileSync(PAGE_PATH, "utf8"), /downstream failure|Downstream Cascade/);
});

check("Quiz tooltip hides name, system and system colour until the answer is right", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.match(src, /const quizUnanswered = quizMode && quizFeedback\?\.kind !== "correct";/);
  const start = src.indexOf("{hoverInfo && (");
  const tip = src.slice(start, src.indexOf("Responsive Non-Overlapping HUD Shell", start));
  const parts = tip.match(/\{quizUnanswered \? \(([\s\S]*?)\) : \(([\s\S]*)/);
  assert.ok(parts, "tooltip must branch on quizUnanswered");
  assert.doesNotMatch(tip.slice(0, parts.index), /hoverInfo\.(name|system)/, "nothing about the part before the branch");
  assert.doesNotMatch(parts[1], /hoverInfo\./, "the unanswered branch must say nothing about the part");
  assert.match(parts[2], /hoverInfo\.name/);
});

check("A lost 3D view restarts only the stage, with the page's current state", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.doesNotMatch(src, /location\.reload/);
  assert.match(src, /Restart 3D view/);
  assert.match(src, /setHoverInfo\(null\);\s*setStageEpoch\(\(n\) => n \+ 1\)/);
  const mountEffect = src.slice(src.indexOf("new AnatomyStage("), src.indexOf("}, [stageEpoch]);"));
  assert.ok(mountEffect.length > 0 && mountEffect.length < 2500, "the mount effect must depend on stageEpoch alone");
  for (const call of ["setSystemVisibility(visibleSystems)", "setViewMode(viewMode)", "setLayerPeelDepth(layerPeelDepth)", "setSliceState(sliceState)", "setPhysiology(physiology)", "setSelected(selectedId", "goToPreset(activeCameraPreset)"]) {
    assert.ok(mountEffect.includes(call), "new stage must be given " + call);
  }
});

check("Page keys: actions, ignored while typing or with a modifier, bound to the page root", () => {
  const press = (key, over = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, target: { tagName: "DIV" }, ...over });
  const idle = { quizMode: false, hasSelection: false };
  const picked = { quizMode: false, hasSelection: true };
  assert.equal(anatomyKeyAction(press("Escape"), idle), null);
  assert.equal(anatomyKeyAction(press("Escape"), picked), "clear-selection");
  assert.equal(anatomyKeyAction(press("Escape"), { quizMode: true, hasSelection: true }), "leave-quiz");
  for (const [key, action] of [["/", "search"], ["[", "peel-out"], ["]", "peel-in"], ["r", "reset-view"], ["R", "reset-view"]]) {
    assert.equal(anatomyKeyAction(press(key), idle), action);
    for (const mod of ["ctrlKey", "metaKey", "altKey"]) {
      assert.equal(anatomyKeyAction(press(key, { [mod]: true }), idle), null, mod + " " + key);
    }
    for (const target of [{ tagName: "INPUT" }, { tagName: "TEXTAREA" }, { tagName: "SELECT" }, { tagName: "DIV", isContentEditable: true }]) {
      assert.equal(anatomyKeyAction(press(key, { target }), picked), null);
    }
  }
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.match(src, /tabIndex=\{0\}\s*onKeyDown=\{handleKeyDown\}/);
  assert.doesNotMatch(src, /addEventListener\("keydown"/, "several pages can be mounted: no window key listener");
});

check("Header links to Heart 3D", () => {
  assert.match(readFileSync(PAGE_PATH, "utf8"), /openPage\("\/heart", "Heart Hemodynamics 3D"\)/);
});

// 2. Dataset size & all 11 standard human systems representation
check("Total structure count >= 330 and all 11 standard human systems meet coverage", () => {
  assert.ok(
    ALL_ANATOMY_STRUCTURES.length >= 330,
    `expected >= 330 structures, got ${ALL_ANATOMY_STRUCTURES.length}`
  );
  assert.equal(ALL_SYSTEMS.length, EXPECTED_SYSTEMS.length, "ALL_SYSTEMS must contain all 11 standard systems");
  const counts = getSystemCounts();
  for (const sys of EXPECTED_SYSTEMS) {
    assert.ok(SYSTEM_META[sys], `SYSTEM_META missing ${sys}`);
    const actual = counts[sys] ?? 0;
    const min = SYSTEM_MINIMUMS[sys];
    assert.ok(actual >= min, `system "${sys}" has ${actual} structures, expected >= ${min}`);
    assert.equal(
      getStructuresBySystem(sys).length,
      actual,
      `getStructuresBySystem("${sys}") mismatch with getSystemCounts()`
    );
  }
});

// 3. Unique IDs & ANATOMY_BY_ID sync
check("Zero duplicate structure IDs and ANATOMY_BY_ID matches array", () => {
  const seen = new Set();
  for (const s of ALL_ANATOMY_STRUCTURES) {
    assert.ok(typeof s.id === "string" && s.id.trim().length > 0, "empty structure id");
    assert.ok(!seen.has(s.id), `duplicate structure id: ${s.id}`);
    seen.add(s.id);
    assert.equal(ANATOMY_BY_ID.get(s.id), s, `ANATOMY_BY_ID mismatch for ${s.id}`);
    assert.equal(getStructureById(s.id), s, `getStructureById mismatch for ${s.id}`);
  }
  assert.equal(ANATOMY_BY_ID.size, ALL_ANATOMY_STRUCTURES.length);
});

// 4. Text completeness, physiological metadata, layer depth & styling
check("Every structure has complete descriptions, valid hex color, positive radiusMm, and valid layerDepth", () => {
  for (const s of ALL_ANATOMY_STRUCTURES) {
    assert.ok(typeof s.name === "string" && s.name.trim().length > 0, `${s.id}: empty name`);
    assert.ok(typeof s.latinName === "string" && s.latinName.trim().length > 0, `${s.id}: empty latinName`);
    assert.ok(
      typeof s.whatItDoes === "string" && s.whatItDoes.trim().length >= 40,
      `${s.id}: whatItDoes too short (${s.whatItDoes?.length ?? 0} chars)`
    );
    assert.ok(
      typeof s.pathwaySummary === "string" && s.pathwaySummary.trim().length >= 25,
      `${s.id}: pathwaySummary too short (${s.pathwaySummary?.length ?? 0} chars)`
    );
    assert.ok(
      typeof s.clinicalRelevance === "string" && s.clinicalRelevance.trim().length >= 20,
      `${s.id}: clinicalRelevance too short (${s.clinicalRelevance?.length ?? 0} chars)`
    );
    assert.ok(
      typeof s.researchSectionId === "string" && s.researchSectionId.trim().length > 0,
      `${s.id}: empty researchSectionId`
    );
    assert.ok(
      Number.isFinite(s.radiusMm) && s.radiusMm > 0,
      `${s.id}: radiusMm must be positive finite number, got ${s.radiusMm}`
    );
    assert.match(s.color, HEX_COLOR_RE, `${s.id}: invalid hex color "${s.color}"`);
    assert.ok(
      s.flowDirection === 1 || s.flowDirection === -1 || s.flowDirection === 0,
      `${s.id}: flowDirection must be 1, -1, or 0, got ${s.flowDirection}`
    );
    const depth = getStructureLayerDepth(s);
    assert.ok(
      Number.isInteger(depth) && depth >= 0 && depth <= 5,
      `${s.id}: invalid resolved layerDepth ${depth}`
    );
  }
});

// 5. Coordinate bounds & bounding radius
check("Every structure has >= 2 finite points inside 1.76m adult bounds with non-zero radius", () => {
  for (const s of ALL_ANATOMY_STRUCTURES) {
    assert.ok(
      Array.isArray(s.points) && s.points.length >= 2,
      `${s.id}: expected >= 2 points, got ${s.points?.length ?? 0}`
    );
    for (let i = 0; i < s.points.length; i++) {
      inBodyBounds(s.points[i], `${s.id}.points[${i}]`);
    }
    const bounds = getStructureBounds(s);
    assert.ok(bounds, `${s.id}: getStructureBounds returned nullish`);
    assert.ok(isFiniteVec3(bounds.center), `${s.id}: bounds.center must be finite`);
    assert.ok(
      Number.isFinite(bounds.radius) && bounds.radius > 0,
      `${s.id}: bounds.radius must be > 0, got ${bounds.radius}`
    );
  }
});

// 6. Verified HTTPS sources
check("Every structure has >= 2 verified sources with valid https:// URLs", () => {
  for (const s of ALL_ANATOMY_STRUCTURES) {
    assert.ok(
      Array.isArray(s.sources) && s.sources.length >= 2,
      `${s.id}: expected >= 2 sources, got ${s.sources?.length ?? 0}`
    );
    for (let i = 0; i < s.sources.length; i++) {
      const src = s.sources[i];
      assert.ok(typeof src.title === "string" && src.title.trim().length > 0, `${s.id}.sources[${i}]: empty title`);
      assert.ok(typeof src.publisher === "string" && src.publisher.trim().length > 0, `${s.id}.sources[${i}]: empty publisher`);
      assert.ok(typeof src.url === "string" && src.url.startsWith("https://"), `${s.id}.sources[${i}]: URL must start with https:// (${src.url})`);
      const parsed = new URL(src.url);
      assert.equal(parsed.protocol, "https:", `${s.id}.sources[${i}]: invalid protocol`);
      assert.ok(parsed.hostname.includes("."), `${s.id}.sources[${i}]: invalid hostname`);
    }
  }
});

// 7. Connected circuit link integrity
check("All connectedTo references resolve cleanly in ANATOMY_BY_ID (zero dangling links)", () => {
  for (const s of ALL_ANATOMY_STRUCTURES) {
    assert.ok(Array.isArray(s.connectedTo), `${s.id}: connectedTo must be an array`);
    for (const targetId of s.connectedTo) {
      assert.ok(
        ANATOMY_BY_ID.has(targetId),
        `${s.id}.connectedTo references missing id "${targetId}"`
      );
    }
  }
});

// 8. Layer peel depth helpers
check("Layer peel helpers order systems outside-in and peel monotonically from depth 0 to 5", () => {
  assert.equal(ANATOMY_LAYERS.length, 6, "ANATOMY_LAYERS must define depths 0..5");
  assert.equal(getDefaultLayerDepth("integumentary"), 0);
  assert.equal(getDefaultLayerDepth("muscular"), 1);
  assert.equal(getDefaultLayerDepth("skeletal"), 2);
  assert.equal(getDefaultLayerDepth("arterial"), 3);
  assert.equal(getDefaultLayerDepth("cns"), 4);

  const l0 = getLayerStructures(0);
  const l1 = getLayerStructures(1);
  const l2 = getLayerStructures(2);
  const l3 = getLayerStructures(3);
  const l4 = getLayerStructures(4);
  const l5 = getLayerStructures(5);

  assert.equal(l0.length, ALL_ANATOMY_STRUCTURES.length, "peel depth 0 must include all structures");
  assert.ok(l0.length > l1.length, `expected peel 0 (${l0.length}) > peel 1 (${l1.length})`);
  assert.ok(l1.length > l2.length, `expected peel 1 (${l1.length}) > peel 2 (${l2.length})`);
  assert.ok(l2.length > l3.length, `expected peel 2 (${l2.length}) > peel 3 (${l3.length})`);
  assert.ok(l3.length > l4.length, `expected peel 3 (${l3.length}) > peel 4 (${l4.length})`);
  assert.ok(l4.length >= l5.length && l5.length > 0, `expected peel 4 (${l4.length}) >= peel 5 (${l5.length}) > 0`);

  assert.ok(!l1.some((s) => s.system === "integumentary"), "peel depth 1 must peel away integumentary skin");
  assert.ok(l2.some((s) => s.system === "skeletal"), "peel depth 2 must retain skeletal bones");
  assert.ok(!l3.some((s) => s.system === "skeletal"), "peel depth 3 must peel away skeleton");
  assert.ok(
    l4.every(
      (s) =>
        s.system === "cns" ||
        s.system === "peripheral" ||
        s.system === "autonomic" ||
        s.organShape?.kind === "brain"
    ),
    "peel depth 4 must isolate nervous systems & brain core"
  );
});

// 9. Injury cascade graph analysis
check("getInjuryCascade computes target, direct, secondary, impactedSystems, and summary cleanly", () => {
  assert.equal(getInjuryCascade("does-not-exist"), null, "unknown id must return null");

  const sampleIds = [
    "art-aorta-arch",
    "bone-femur-left",
    "musc-diaphragm",
    "lymph-thoracic-duct",
    "cns-cn10-vagus",
    "organ-heart",
  ];
  for (const id of sampleIds) {
    const cascade = getInjuryCascade(id);
    assert.ok(cascade, `getInjuryCascade("${id}") returned null`);
    assert.equal(cascade.target.id, id);
    assert.ok(cascade.directConnections.length >= 1, `${id}: expected >= 1 direct connection`);
    assert.ok(cascade.impactedSystems.includes(cascade.target.system), `${id}: impactedSystems missing target system`);
    assert.ok(cascade.summary.length >= 60, `${id}: summary too short`);

    const directSet = new Set(cascade.directConnections.map((x) => x.id));
    assert.ok(!directSet.has(id), `${id}: target must not appear in directConnections`);
    for (const sec of cascade.secondaryConnections) {
      assert.notEqual(sec.id, id, `${id}: target must not appear in secondaryConnections`);
      assert.ok(!directSet.has(sec.id), `${id}: direct connection ${sec.id} duplicated in secondaryConnections`);
    }
  }
});

// 10. ANATOMY_PRESETS validation
check("ANATOMY_PRESETS defines all 7 clinical/layer presets with valid targets", () => {
  const presetIds = new Set(ANATOMY_PRESETS.map((p) => p.id));
  const cameraIds = new Set(CAMERA_PRESETS.map((c) => c.id));
  const systemSet = new Set(ALL_SYSTEMS);

  for (const expectedId of EXPECTED_ANATOMY_PRESETS) {
    assert.ok(presetIds.has(expectedId), `ANATOMY_PRESETS missing "${expectedId}"`);
    const found = getAnatomyPresetById(expectedId);
    assert.ok(found, `getAnatomyPresetById("${expectedId}") returned undefined`);
  }

  for (const p of ANATOMY_PRESETS) {
    assert.ok(p.label.trim().length > 0, `${p.id}: empty label`);
    assert.ok(p.description.trim().length >= 20, `${p.id}: description too short`);
    assert.ok(p.systems.length >= 1, `${p.id}: must enable at least 1 system`);
    for (const sys of p.systems) {
      assert.ok(systemSet.has(sys), `${p.id}: unknown system "${sys}"`);
    }
    assert.ok(cameraIds.has(p.cameraPreset), `${p.id}: invalid cameraPreset "${p.cameraPreset}"`);
    if (p.focusId) {
      assert.ok(ANATOMY_BY_ID.has(p.focusId), `${p.id}: focusId "${p.focusId}" not found in catalog`);
    }
  }
});

// 11. Search & connectivity across all 11 systems
check("Search and connectivity helpers find structures across vascular, neural, skeletal, muscular, respiratory, digestive, and lymphatic systems", () => {
  const vagus = searchAnatomyStructures({ query: "vagus" });
  assert.ok(
    vagus.some((s) => s.id === "cns-cn10-vagus"),
    `searching "vagus" should include cns-cn10-vagus (found: ${vagus.map((x) => x.id).join(", ")})`
  );

  const sciatic = searchAnatomyStructures({ query: "sciatic" });
  assert.ok(
    sciatic.length >= 2,
    `searching "sciatic" should find bilateral sciatic nerves (found ${sciatic.length})`
  );

  const aorta = searchAnatomyStructures({ query: "aorta" });
  assert.ok(aorta.some((s) => s.system === "arterial"), 'searching "aorta" should return arterial structures');

  const femur = searchAnatomyStructures({ query: "femur", systems: ["skeletal"] });
  assert.ok(femur.length >= 2, `searching "femur" in skeletal should find bilateral femurs (found ${femur.length})`);

  const diaphragm = searchAnatomyStructures({ query: "diaphragm", systems: ["muscular"] });
  assert.ok(diaphragm.some((s) => s.id === "musc-diaphragm"), 'searching "diaphragm" in muscular should find musc-diaphragm');

  const trachea = searchAnatomyStructures({ query: "trachea", systems: ["pulmonary"] });
  assert.ok(trachea.length >= 1, 'searching "trachea" in pulmonary should find respiratory airway');

  const digestive = searchAnatomyStructures({ query: "pancreas", systems: ["organ"] });
  assert.ok(digestive.length >= 1, 'searching "pancreas" in organ should find pancreas');

  const thoracicDuct = searchAnatomyStructures({ query: "thoracic duct", systems: ["lymphatic"] });
  assert.ok(
    thoracicDuct.some((s) => s.id === "lymph-thoracic-duct"),
    'searching "thoracic duct" in lymphatic should find lymph-thoracic-duct'
  );

  const scalp = searchAnatomyStructures({ query: "scalp", systems: ["integumentary"] });
  assert.ok(scalp.length >= 1, 'searching "scalp" in integumentary should find cranial scalp');

  const peeledScalp = searchAnatomyStructures({ query: "scalp", systems: ["integumentary"], peelDepth: 1 });
  assert.equal(peeledScalp.length, 0, "peelDepth 1 must filter out depth-0 integumentary scalp structures");
  const peeledAll = searchAnatomyStructures({ query: "scalp", peelDepth: 1 });
  assert.ok(
    peeledAll.every((s) => getStructureLayerDepth(s) >= 1),
    "peelDepth 1 must only return structures at layerDepth >= 1"
  );

  const heartPartners = getConnectedStructures("organ-heart");
  assert.ok(
    heartPartners.length >= 2,
    `getConnectedStructures("organ-heart") should return cardiac vessels/nerves (found ${heartPartners.length})`
  );
});

// 12. Adult body shell segments
check("ADULT_BODY_SEGMENTS has >= 14 valid finite segments inside 1.76m bounds", () => {
  assert.ok(
    Array.isArray(ADULT_BODY_SEGMENTS) && ADULT_BODY_SEGMENTS.length >= 14,
    `expected >= 14 body segments, got ${ADULT_BODY_SEGMENTS?.length ?? 0}`
  );
  for (const seg of ADULT_BODY_SEGMENTS) {
    assert.ok(typeof seg.id === "string" && seg.id.trim().length > 0, "empty segment id");
    inBodyBounds(seg.from, `segment ${seg.id}.from`);
    inBodyBounds(seg.to, `segment ${seg.id}.to`);
    assert.ok(
      Number.isFinite(seg.radiusTop) && seg.radiusTop > 0,
      `segment ${seg.id}: invalid radiusTop ${seg.radiusTop}`
    );
    assert.ok(
      Number.isFinite(seg.radiusBottom) && seg.radiusBottom > 0,
      `segment ${seg.id}: invalid radiusBottom ${seg.radiusBottom}`
    );
  }
});

// Keep Three geometry, raycasting and stage updates real. Replace only browser bindings.
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith("/anatomy/scene.ts")) return next(url, context);
    const source = readFileSync(fileURLToPath(url), "utf8")
      .replace("new THREE.WebGLRenderer(", "new FakeRenderer(")
      .replace("new OrbitControls(", "new FakeControls(");
    return { format: "module-typescript", shortCircuit: true, source: source + `
      class FakeRenderer {
        domElement = Object.assign(new EventTarget(), {style:{}, getBoundingClientRect: () => ({left: 0, top: 0, width: 600, height: 720})});
        calls = [];
        setPixelRatio() {}
        setSize(w, h) { this.calls.push("size " + w + "x" + h); }
        dispose() { this.calls.push("dispose"); }
        forceContextLoss() { this.calls.push("lose"); }
        render(scene, camera) { this.calls.push("render"); scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
      }
      class FakeControls extends EventTarget {
        target = new THREE.Vector3();
        constructor(camera) { super(); this.camera = camera; }
        update() { this.camera.lookAt(this.target); }
        dispose() {}
      }
    ` };
  }
});
const { AnatomyStage, buildOrganShapeGeometry } = await import("../src/features/anatomy/scene.ts");
hooks.deregister();
globalThis.window = {devicePixelRatio: 1};
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
const frames = new Set();
globalThis.requestAnimationFrame = callback => frames.add(callback) && callback;
globalThis.cancelAnimationFrame = callback => frames.delete(callback);
function mount() {
  return new AnatomyStage({
    clientWidth: 600, clientHeight: 720,
    appendChild(el) { el.parentElement = this; },
    removeChild(el) { el.parentElement = null; },
  }, {onSelect() {}, onHover() {}});
}
const stage = mount();
check("Full body fits a tall viewport after resize", () => {
  stage.container.clientWidth = 240;
  stage.handleResize();
  stage.tick(stage.lastFrameMs + 16);
  for (const s of ALL_ANATOMY_STRUCTURES) {
    for (const p of s.points) {
      const projected = new THREE.Vector3(...p).project(stage.camera);
      assert.ok(Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1, s.id);
    }
  }
});
check("All 330 scene geometries and normals are finite", () => {
  assert.equal(stage.visuals.length, ALL_ANATOMY_STRUCTURES.length);
  for (const v of stage.visuals) {
    assert.ok(v.mainMeshes.length, v.structure.id);
    for (const mesh of v.mainMeshes) {
      for (const key of ["position", "normal"]) {
        assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite), v.structure.id);
      }
    }
  }
});
check("Zero shell opacity hides all shell styles and recovers", () => {
  for (const mode of ["matte", "xray", "wireframe"]) {
    stage.setShellMode(mode);
    stage.setShellOpacity(0);
    assert.equal(stage.shellGroup.visible, false);
    stage.setShellOpacity(0.25);
    assert.equal(stage.shellGroup.visible, true);
  }
});
check("Malformed stage updates cannot poison the next frame", () => {
  for (const bad of [null, undefined, NaN, Infinity, -Infinity]) {
    stage.setHeartBpm(bad);
    stage.setPulseSpeed(bad);
    stage.setShellOpacity(bad);
    stage.setViewMode(bad);
    assert.equal(stage.physiology.bpm, 72);
    assert.equal(stage.physiology.flowSpeed, 1);
    assert.equal(stage.shellOpacity, 0.25);
  }
  stage.setSliceState(null);
  stage.setPhysiology(null);
  stage.setSelected("missing");
  assert.equal(stage.selectedId, null);
  stage.tick(stage.lastFrameMs + 16);
  assert.ok(Number.isFinite(stage.heartPhase));
});
check("Pause freezes pulse positions and sizes", () => {
  stage.setPhysiology({...stage.physiology, paused: true});
  stage.tick(stage.lastFrameMs + 16);
  const before = stage.pulseMesh.instanceMatrix.array.slice();
  assert.ok(stage.pulseMesh.count > 0);
  stage.tick(stage.lastFrameMs + 40);
  assert.ok(before.every((v,i) => v === stage.pulseMesh.instanceMatrix.array[i]));
});
check("CT can pick a vessel's exposed far wall without rendering its pick tube", () => {
  const v = stage.visualById.get("art-aorta-arch");
  const mesh = v.hitObjects[0];
  assert.equal(mesh.visible, false);
  const origin = v.curve.getPointAt(0.5);
  const ray = new THREE.Raycaster(origin, new THREE.Vector3(0,0,-1));
  stage.setSliceState({enabled:true, axialY:1.8, sagittalX:0.44, coronalZ:origin.z});
  assert.ok(ray.intersectObject(mesh).some(hit => !stage.isPointClipped(hit.point)));
  for (const mat of [stage.xrayMaterial, v.xrayMaterial]) {
    assert.doesNotMatch(mat.fragmentShader, /smoothstep\(0\.0\d+, 0\.0,/);
  }
  stage.setSliceState({...stage.sliceState, enabled:false});
  assert.equal(mesh.material.side, THREE.FrontSide);
});
check("A resize draws at once, a same-size resize does nothing, a lost context is not drawn", () => {
  const view = mount();
  const { calls } = view.renderer;
  calls.length = 0;
  view.handleResize();
  assert.deepEqual(calls, [], "the size it was built at is not a resize");
  view.container.clientWidth = 500;
  view.handleResize();
  assert.deepEqual(calls, ["size 500x720", "render"]);
  view.handleResize();
  assert.equal(calls.length, 2);
  view.contextLost = true;
  view.container.clientWidth = 400;
  view.handleResize();
  assert.deepEqual(calls.slice(2), ["size 400x720"]);
  calls.length = 0;
  view.dispose();
  assert.deepEqual(calls, ["dispose", "lose"], "the graphics context is given back after dispose");
});
check("Hover picks once a frame at the last position; clicks pick at once; leave and dispose cancel", () => {
  const view = mount();
  const picks = [];
  view.pickStructure = (x, y) => { picks.push([x, y]); return null; };
  const idle = frames.size;
  const runHover = () => { const f = view.hoverRafId; frames.delete(f); f(); };
  for (let x = 1; x <= 5; x++) view.handlePointerMove({ clientX: x, clientY: 9 });
  assert.equal(picks.length, 0, "no pick inside the event");
  assert.equal(frames.size, idle + 1, "one frame asked for, however many moves");
  runHover();
  assert.deepEqual(picks, [[5, 9]]);
  view.handlePointerMove({ clientX: 6, clientY: 9 });
  view.handlePointerDown({ button: 0, clientX: 7, clientY: 9 });
  view.handlePointerUp({ button: 0, clientX: 7, clientY: 9 });
  assert.deepEqual(picks.at(-1), [7, 9], "a click does not wait for the frame");
  view.handlePointerLeave();
  assert.equal(frames.size, idle, "leaving cancels the waiting pick");
  view.handlePointerMove({ clientX: 8, clientY: 9 });
  view.dispose();
  assert.equal(frames.size, idle - 1, "dispose cancels the waiting pick and the tick");
  assert.equal(picks.length, 2);
});
/** How much light the front of a part gives in X-Ray, worked out as the shader does from the values it is given. */
function bodyBrightness(v) {
  const u = (name) => v.xrayMaterial.uniforms[name]?.value ?? 0;
  const density = u("uDensity");
  const lift = u("uBodyLift");
  const colour = u("uColorCore").clone().lerp(u("uColorRim"), Math.min(1, density * 0.22)).lerp(u("uHighlightColor"), u("uHighlightMix"));
  const gain = 0.78 + Math.min(density, 1.35) * 0.42 + v.targetEmissive * 0.65 + lift * 0.6;
  const alpha = Math.min(0.98, (density * 0.52 + lift) * v.targetOpacity);
  return (colour.r * 0.2126 + colour.g * 0.7152 + colour.b * 0.0722) * gain * alpha;
}
const only = (system) => Object.fromEntries(ALL_SYSTEMS.map((s) => [s, s === system]));

check("Solo: a system's body is at least twice as bright as before, its hue kept, all-systems unchanged", () => {
  const view = mount();
  const part = { arterial: "art-aorta-abdominal", venous: "vein-ivc", peripheral: "pns-sciatic-left" };
  const measured = {};
  const hues = {};
  for (const [system, id] of Object.entries(part)) {
    const v = view.visualById.get(id);
    hues[system] = v.xrayMaterial.uniforms;
    view.setSelected(null);
    view.setVisibleSystems(Object.fromEntries(ALL_SYSTEMS.map((s) => [s, true])));
    const together = bodyBrightness(v);
    view.setVisibleSystems(only(system));
    const alone = bodyBrightness(v);
    /* The page opens with the Aortic Arch picked, which dims the rest. */
    view.setSelected(system === "arterial" ? "art-carotid-common-left" : null);
    measured[system] = [together, alone, bodyBrightness(v)];
  }
  assert.ok(view.shellGroup.visible, "a faint body outline stays for orientation");
  assert.ok(view.shellMeshes.every((m) => !view.hitTargets.includes(m)), "the outline cannot be clicked");
  assert.match(view.visuals[0].xrayMaterial.fragmentShader, /uDensity \* 0\.52 \+ uBodyLift \+/);
  view.dispose();
  /* Values this same sum gave at commit c35f85bf0: all systems on, soloed, and soloed with another vessel picked. */
  const before = {
    arterial: [0.09321, 0.13311, 0.00989],
    venous: [0.06827, 0.10925],
    peripheral: [0.22403, 0.38879],
  };
  for (const [system, was] of Object.entries(before)) {
    const [together, alone, besidePicked] = measured[system];
    assert.ok(Math.abs(together - was[0]) < 1e-4, `${system}: all-systems look changed, ${together}`);
    assert.ok(alone >= was[1] * 2, `${system}: ${alone.toFixed(3)} soloed, was ${was[1]}`);
    if (was[2]) assert.ok(besidePicked >= was[2] * 2 && besidePicked >= was[1], `${system}: ${besidePicked.toFixed(3)} beside a picked part`);
  }
  console.log(`       soloed artery body: ${before.arterial[1]} -> ${measured.arterial[1].toFixed(3)}; beside a picked part ${before.arterial[2]} -> ${measured.arterial[2].toFixed(3)}`);
  const { uColorCore: red } = hues.arterial, { uColorCore: blue } = hues.venous;
  assert.ok(red.value.r > red.value.g * 2 && red.value.r > red.value.b * 2, "arteries stay red");
  assert.ok(blue.value.b > blue.value.r * 2, "veins stay blue");
});
const VIEWS = [[455, 320], [900, 500], [300, 720]];
check("The fit helper keeps a wide, a tall and a deep box inside every view shape", () => {
  for (const [w, h] of VIEWS) {
    for (const half of [[0.4, 0.05, 0.05], [0.1, 0.88, 0.1], [0.05, 0.05, 0.3]]) {
      const dir = new THREE.Vector3(0.3, 0.1, 0.95).normalize();
      const camera = new THREE.PerspectiveCamera(38, w / h, 0.01, 50);
      camera.zoom = Math.min(0.91, (1.9 * w) / h);
      const distance = fitBoxDistance({ half, dir: dir.toArray(), fovDeg: 38, aspect: w / h, zoom: camera.zoom });
      camera.position.copy(dir).multiplyScalar(distance);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      let widest = 0;
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
        const p = new THREE.Vector3(x * half[0], y * half[1], z * half[2]).project(camera);
        widest = Math.max(widest, Math.abs(p.x), Math.abs(p.y));
      }
      assert.ok(widest <= 1 && widest > 0.85, `${w}x${h} ${half}: reaches ${widest.toFixed(2)} of the edge`);
    }
  }
});
check("Focusing a part, a region or a soloed system keeps all of it in view", () => {
  for (const [w, h] of VIEWS) {
    const view = mount();
    Object.assign(view.container, { clientWidth: w, clientHeight: h });
    view.handleResize();
    const inView = (parts, label) => {
      view.camera.position.copy(view.cameraFlight.toPos);
      view.camera.lookAt(view.cameraFlight.toTarget);
      view.camera.updateMatrixWorld();
      for (const s of parts) for (const p of s.points) {
        const at = new THREE.Vector3(...p).project(view.camera);
        assert.ok(Math.abs(at.x) <= 1 && Math.abs(at.y) <= 1, `${w}x${h} ${label}: ${s.id} is cut off`);
      }
    };
    for (const id of ["bone-clavicle-left", "musc-diaphragm", "bone-femur-left"]) {
      view.focusStructure(id);
      inView([getStructureById(id)], id);
    }
    view.focusRegion("upper_limb");
    inView(ALL_ANATOMY_STRUCTURES.filter((s) => s.region === "upper_limb"), "upper_limb");
    for (const system of ["arterial", "cns"]) {
      view.focusSystem(system, getSystemSoloCamera(system));
      inView(getStructuresBySystem(system), system);
    }
    view.dispose();
  }
});
check("Dragging the view picks nothing; letting go picks once", () => {
  const view = mount();
  const picks = [];
  view.pickStructure = (x, y) => { picks.push([x, y]); return null; };
  const runHover = () => { const f = view.hoverRafId; if (f) { frames.delete(f); f(); } };
  view.handlePointerMove({ clientX: 1, clientY: 1, buttons: 0 });
  view.handlePointerDown({ button: 0, buttons: 1, clientX: 1, clientY: 1 });
  for (let x = 2; x <= 40; x++) {
    view.handlePointerMove({ clientX: x, clientY: 1, buttons: 1 });
    runHover();
  }
  assert.deepEqual(picks, []);
  view.handlePointerUp({ button: 0, buttons: 0, clientX: 40, clientY: 1 });
  runHover();
  assert.deepEqual(picks, [[40, 1]]);
  view.dispose();
});
check("Picking reuses its lists", () => {
  const view = mount();
  view.tick(view.lastFrameMs + 16);
  const { pickTargets, pickHits } = view;
  assert.ok(view.pickStructure(300, 360), "the middle of the view is on the body");
  const [targets, hits] = [pickTargets.length, pickHits.length];
  view.pickStructure(300, 360);
  assert.ok(targets > 0 && hits > 0);
  assert.deepEqual([view.pickTargets.length, view.pickHits.length], [targets, hits], "cleared before each pick");
  view.dispose();
});
/** Every point of a part, in body coordinates. */
const bodyPoints = (v) => {
  v.group.updateMatrixWorld(true);
  return v.mainMeshes.flatMap((mesh) => {
    const pos = mesh.geometry.attributes.position;
    return Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
  });
};
const triangles = (geo) => (geo.index ?? geo.attributes.position).count / 3;
const muscles = (view) => view.visuals.filter((v) => v.structure.system === "muscular");

check("Brain: a 1 to 3 mm cleft, neither half over the middle, the size that fits the skull", () => {
  const { organShape } = ALL_ANATOMY_STRUCTURES.find((s) => s.organShape?.kind === "brain");
  const geo = buildOrganShapeGeometry(organShape);
  const pos = geo.attributes.position;
  const [, sy] = organShape.scale;
  const inner = { left: Infinity, right: Infinity };
  /* Above the cerebellum and brainstem only the two halves are there. */
  for (let i = 0; i < pos.count; i++) {
    const [x, y] = [pos.getX(i), pos.getY(i)];
    if (y < sy * 0.04 || y > sy * 0.4) continue;
    if (x >= 0) inner.left = Math.min(inner.left, x);
    else inner.right = Math.min(inner.right, -x);
  }
  const gap = (inner.left + inner.right) * 1000;
  assert.ok(gap >= 1 && gap <= 3, `gap ${gap.toFixed(2)} mm`);
  /* Most of the inner face is that close, not one bulge. */
  for (const level of [-0.1, 0.14, 0.4, 0.6]) {
    let near = Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getX(i) > 0 && Math.abs(pos.getY(i) - sy * level) < sy * 0.09 && pos.getZ(i) > 0.012) near = Math.min(near, pos.getX(i));
    }
    assert.ok(near < 0.0025, `inner face at ${level}: ${(near * 1000).toFixed(2)} mm from the middle`);
  }
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3()).toArray();
  /* Measured on commit 9ee5c3a7f, then made 0.795, 0.835 and 0.795 of that so the brain fits inside the skull. */
  [0.152998 * 0.795, 0.138876 * 0.835, 0.183896 * 0.795].forEach((was, k) => assert.ok(Math.abs(size[k] / was - 1) < 0.03, `size ${k}: ${size[k]} was ${was}`));
  console.log(`       gap ${gap.toFixed(2)} mm`);
});
check("Chest narrows to the arm; the belly has a middle line and three creases", () => {
  const view = mount();
  const pec = bodyPoints(view.visualById.get("musc-pec-major-left"));
  const xs = pec.map((p) => p.x);
  const [from, to] = [Math.min(...xs), Math.max(...xs)];
  const tall = (points) => Math.max(...points.map((p) => p.y)) - Math.min(...points.map((p) => p.y));
  const ratio = tall(pec.filter((p) => p.x < from + 0.02)) / tall(pec.filter((p) => p.x > to - 0.004));
  assert.ok(ratio >= 1.6, `chest: ${ratio.toFixed(2)} times as tall at the breastbone`);
  const belly = bodyPoints(view.visualById.get("musc-rectus-abdominis"));
  assert.ok(belly.every((p) => Math.abs(p.x) > 0.0005), "nothing crosses the middle line");
  assert.ok(belly.some((p) => p.x > 0 && p.x < 0.003) && belly.some((p) => p.x < 0 && p.x > -0.003), "a thin line, not a gap");
  /* The surface in the middle of one strap, from the top down. */
  const front = (y) => Math.max(...belly.filter((p) => Math.abs(p.y - y) < 0.004 && p.x > 0.02 && p.x < 0.04).map((p) => p.z));
  for (const y of BELLY_CREASES) {
    assert.ok(front(y) < front(y + 0.022) - 0.001 && front(y) < front(y - 0.022) - 0.001, `no crease at ${y}`);
  }
  assert.equal(BELLY_CREASES.length, 3);
  view.dispose();
});
check("Muscles: mirrored, finite, under the skin, facing out, and not many more triangles", () => {
  const view = mount();
  let total = 0;
  let worst = -Infinity;
  for (const v of muscles(view)) {
    for (const { geometry } of v.mainMeshes) {
      total += triangles(geometry);
      for (const key of ["position", "normal"]) assert.ok(geometry.attributes[key].array.every(Number.isFinite), v.structure.id);
    }
    const points = bodyPoints(v);
    for (const p of points) {
      const outside = outsideSkin(p);
      if (outside === null) continue;
      worst = Math.max(worst, outside);
      assert.ok(outside <= 0.004, `${v.structure.id} is ${(outside * 1000).toFixed(1)} mm outside the skin`);
    }
    if (!v.structure.id.endsWith("-left")) continue;
    const other = bodyPoints(view.visualById.get(v.structure.id.replace(/-left$/, "-right")));
    assert.equal(points.length, other.length);
    for (const p of points) {
      const near = Math.min(...other.map((q) => Math.hypot(p.x + q.x, p.y - q.y, p.z - q.z)));
      assert.ok(near < 0.0006, `${v.structure.id}: ${(near * 1000).toFixed(2)} mm from its mirror image`);
    }
  }
  for (const kind of ["pec-major-left", "pec-major-right", "trapezius-left", "trapezius-right", "latissimus-left", "latissimus-right", "rectus-abdominis"]) {
    const v = view.visualById.get(`musc-${kind}`);
    const { index, attributes } = v.mainMeshes[0].geometry;
    let volume = 0;
    const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < (index ?? attributes.position).count; i += 3) {
      [a, b, c].forEach((p, k) => p.fromBufferAttribute(attributes.position, index ? index.getX(i + k) : i + k));
      volume += a.dot(b.cross(c)) / 6;
    }
    assert.ok(volume > 0, `${kind} is inside out`);
  }
  /* 88276 triangles on commit 9ee5c3a7f. */
  assert.ok(total <= 88276 * 1.4, `${total} triangles`);
  console.log(`       ${total} triangles, was 88276; nearest to the skin ${(worst * 1000).toFixed(1)} mm`);
  view.dispose();
});
check("Face: each eye ring is closed round the eye, the forehead and temple are broad and follow the skull", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const hits = (v, x, y) => {
    ray.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1));
    return ray.intersectObjects(v.mainMeshes, false).length > 0;
  };
  for (const [side, sign] of [["left", 1], ["right", -1]]) {
    const get = (part) => view.visualById.get(`musc-${part}-${side}`);
    const ring = get("orbicularis-oculi");
    const eye = view.visualById.get(`cns-eye-sclera-choroid-${side}`).structure.organShape.center;
    assert.ok(!hits(ring, eye[0], eye[1]), "the eye looks out through the hole");
    for (let a = 0; a < 360; a += 5) {
      const [c, s] = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)];
      assert.ok(Array.from({ length: 30 }, (_, i) => 0.008 + i * 0.0006).some((r) => hits(ring, eye[0] + c * r, eye[1] + s * r)), `${side} ring open at ${a} degrees`);
    }
    /* A closed skin: every edge is shared by exactly two faces. */
    for (const part of ["orbicularis-oculi", "frontalis", "temporalis", "deltoid"]) {
      const { index } = get(part).mainMeshes[0].geometry;
      const edges = new Map();
      for (let i = 0; i < index.count; i += 3) {
        for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) {
          const key = [index.getX(i + p), index.getX(i + q)].sort((m, n) => m - n).join();
          edges.set(key, (edges.get(key) ?? 0) + 1);
        }
      }
      assert.ok([...edges.values()].every((n) => n === 2), `${part} has a hole`);
      for (const p of bodyPoints(get(part))) assert.ok((outsideSkin(p) ?? -1) <= 0, `${part} is over the skin`);
    }
    const brow = bodyPoints(get("frontalis"));
    const across = brow.map((p) => p.x * sign);
    assert.ok(Math.min(...across) < 0.003 && Math.max(...across) > 0.05, "the forehead runs from the middle to the temple");
    const middle = Math.max(...brow.filter((p) => p.x * sign < 0.01).map((p) => p.z));
    const outer = Math.max(...brow.filter((p) => p.x * sign > 0.05).map((p) => p.z));
    assert.ok(middle - outer > 0.012, "and bends back with the skull");
    const temple = bodyPoints(get("temporalis")).map((p) => p.z);
    assert.ok(Math.max(...temple) - Math.min(...temple) > 0.06, "the temple is a broad fan");
  }
  view.dispose();
});
check("No gap from the chest to the belly straps, and no bone through the top of the shoulder", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const front = (x, y, z, dir, parts) => {
    ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(...dir));
    return ray.intersectObjects(parts.flatMap((v) => v.mainMeshes), false)[0]?.distance ?? Infinity;
  };
  const flesh = muscles(view);
  const bones = view.visuals.filter((v) => v.structure.system === "skeletal");
  for (const sign of [1, -1]) {
    for (let y = 1.2; y <= 1.3; y += 0.004) {
      for (const x of [0.025, 0.035, 0.045, 0.055]) {
        const broad = ["musc-rectus-abdominis", `musc-pec-major-${sign === 1 ? "left" : "right"}`].map((id) => view.visualById.get(id));
        assert.ok(front(x * sign, y, 1, [0, 0, -1], broad) < front(x * sign, y, 1, [0, 0, -1], bones), `bone or a gap at x ${x * sign}, y ${y.toFixed(3)}`);
      }
    }
    for (let x = 0.216; x <= 0.25; x += 0.004) {
      for (const z of [-0.018, -0.008, 0.002, 0.01]) {
        assert.ok(front(x * sign, 2, z, [0, -1, 0], flesh) < front(x * sign, 2, z, [0, -1, 0], bones), `bone on top of the shoulder at x ${(x * sign).toFixed(3)}, z ${z}`);
      }
    }
  }
  view.dispose();
});
check("Neighbours in the thigh, calf, upper arm and buttock touch or nearly touch", () => {
  const view = mount();
  const pairs = [
    ["rectus-femoris", "vastus-lateralis", 0.7], ["rectus-femoris", "vastus-medialis", 0.65], ["adductor-magnus", "hamstrings", 0.68],
    ["vastus-lateralis", "hamstrings", 0.7], ["gastrocnemius", "soleus", 0.32], ["biceps-brachii", "triceps-brachii", 1.25],
    ["gluteus-maximus", "gluteus-medius", 0.94],
  ];
  for (const [one, two, y] of pairs) {
    const [a, b] = [one, two].map((id) => bodyPoints(view.visualById.get(`musc-${id}-left`)).filter((p) => Math.abs(p.y - y) < 0.02));
    /* Along the line between their middles: the gap left over once each one's own reach is taken off. */
    const middle = (ps) => ps.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(ps.length).setY(0);
    const [ma, mb] = [middle(a), middle(b)];
    const along = mb.clone().sub(ma).normalize();
    const reach = Math.max(...a.map((p) => p.dot(along))) - Math.min(...b.map((p) => p.dot(along)));
    assert.ok(reach > -0.002, `${one} and ${two}: ${(-reach * 1000).toFixed(1)} mm apart`);
  }
  view.dispose();
});
check("Solid stays solid beside a picked part; X-Ray, wireframe, Solo and injuries dim as before", () => {
  const view = mount();
  const muscle = view.visualById.get("musc-gastrocnemius-left");
  const skin = view.visualById.get("skin-thorax-anterior");
  const normal = (v) => { view.setSelected(null); const o = v.targetOpacity; view.setSelected("art-aorta-arch"); return o; };
  view.setViewMode("solid");
  assert.ok(muscle.targetOpacity >= 0 && normal(muscle) * 0.6 <= muscle.targetOpacity, `muscle ${muscle.targetOpacity}`);
  assert.ok(muscle.mainMaterial.color.r < muscle.baseColor.r, "a little darker");
  assert.ok(skin.targetOpacity < normal(skin) * 0.3, "skin over a buried part thins");
  assert.ok(view.visualById.get("art-aorta-arch").targetEmissive > muscle.targetEmissive * 5, "the picked part glows");
  view.setSelected("skin-thorax-anterior");
  assert.ok(view.visualById.get("skin-abdominal-wall").targetOpacity > 0.15, "skin stays when skin is picked");
  view.setSelected("art-aorta-arch");
  view.setInjuryTarget("art-aorta-arch");
  const far = view.visuals.find((v) => v.currentTier === "dimmed" && v.structure.system === "muscular");
  assert.equal(far.targetOpacity, 0.1, "an injury study keeps its look");
  view.setInjuryTarget(null);
  for (const mode of ["xray", "wireframe"]) {
    view.setViewMode(mode);
    assert.deepEqual([muscle.targetOpacity, muscle.targetEmissive, skin.targetOpacity], [0.1, 0.04, 0.04], mode);
  }
  view.setViewMode("solid");
  view.setVisibleSystems(only("muscular"));
  assert.ok(Math.abs(muscle.targetOpacity / normal(muscle) - 0.62) < 1e-9, "Solo keeps its own dimming");
  view.dispose();
  view.dispose();
});
/** The simple second rib cage and spine. They have their own check, as the Skeleton system now stands in for them. */
const DOUBLES = ["organ-ribcage", "organ-spine"];
/* Every other part's look boiled down to one short code, so any change at all shows. */
const looks = (view, parts = view.visuals) => createHash("sha256").update(parts.filter((v) => !DOUBLES.includes(v.structure.id) && !/^bone-(hand|foot)-(left|right)$/.test(v.structure.id)).map((v) => v.group.visible ? [
  v.structure.id, v.targetOpacity.toFixed(4), v.targetEmissive.toFixed(4), v.targetHaloOpacity.toFixed(4),
  v.mainMaterial.depthWrite, v.xrayMaterial.depthWrite, v.mainMeshes.map((m) => m.renderOrder).join("+"),
].join(" ") : v.structure.id + " hidden").join("\n")).digest("hex").slice(0, 12);
/* First recorded on commit a268b074e, before Solid view was made solid. Recorded again without the doubles on e407d424d,
   where the codes with them in were still the same. Recorded again on 1048d97f without the whole hands and feet, which are
   doubles now too; their own check is below. */
const OLD_LOOKS = {
  "xray null": "c317a8ef17fb",
  "xray art-aorta-arch": "7e3775369fae",
  "xray skin-thorax-anterior": "9bd3d985310a",
  "xray peeled": "4de0cd084dfe",
  "peel null": "3b4717d40e54",
  "peel art-aorta-arch": "89cb0103035e",
  "peel skin-thorax-anterior": "e8d51bb95a22",
  "peel peeled": "7ce80329b512",
  "ct_slice null": "b98b5e8b0ee5",
  "ct_slice art-aorta-arch": "89cb0103035e",
  "ct_slice skin-thorax-anterior": "e8d51bb95a22",
  "ct_slice peeled": "a8bd118be938",
  "wireframe null": "b0b233b8e518",
  "wireframe art-aorta-arch": "89cb0103035e",
  "wireframe skin-thorax-anterior": "e8d51bb95a22",
  "wireframe peeled": "59d4413f5099",
  "solid, muscles fading": "c6cd465e8383",
  "solid, hovered chest": "0.84 0.5 0.36 false",
  "solid injury": "8eacc9052cb7",
  "solo muscular null": "23ea1aacd506",
  "solo muscular musc-pec-major-left": "d7a1cc1b1ea2",
  "solo organ null": "e4fa736cde2f",
  "solo organ dig-spleen": "f9e6c32915ee",
};
check("X-Ray, Peel, CT, Wire, Solo, injury, hover and peel depth look exactly as they did", () => {
  const view = mount();
  const now = {};
  const chest = view.visualById.get("musc-pec-major-left");
  for (const mode of ["xray", "peel", "ct_slice", "wireframe"]) {
    view.setViewMode(mode);
    for (const id of [null, "art-aorta-arch", "skin-thorax-anterior"]) {
      view.setSelected(id);
      now[`${mode} ${id}`] = looks(view);
    }
    view.setSelected(null);
    view.setLayerPeelDepth(1.3);
    now[`${mode} peeled`] = looks(view);
    view.setLayerPeelDepth(0);
  }
  view.setViewMode("solid");
  view.setLayerPeelDepth(1.3);
  now["solid, muscles fading"] = looks(view, muscles(view).filter((v) => v.peelAlpha < 1));
  view.setLayerPeelDepth(0);
  view.hoveredId = chest.structure.id;
  view.applyHighlightTargets(false);
  now["solid, hovered chest"] = [chest.targetOpacity, chest.targetEmissive, chest.targetHaloOpacity, chest.mainMaterial.depthWrite].join(" ");
  view.hoveredId = null;
  view.setInjuryTarget("art-aorta-arch");
  now["solid injury"] = looks(view);
  view.setInjuryTarget(null);
  for (const system of ["muscular", "organ"]) {
    view.setVisibleSystems(only(system));
    for (const id of [null, system === "organ" ? "dig-spleen" : chest.structure.id]) {
      view.setSelected(id);
      now[`solo ${system} ${id}`] = looks(view);
    }
  }
  assert.deepEqual(now, OLD_LOOKS);
  view.dispose();
});
check("One rib cage and one spine: the simple doubles show only without the Skeleton, or when picked", () => {
  const view = mount();
  const all = Object.fromEntries(ALL_SYSTEMS.map((s) => [s, true]));
  const shown = () => DOUBLES.filter((id) => view.visualById.get(id).group.visible);
  const canPick = () => {
    view.pickStructure(300, 360);
    return DOUBLES.filter((id) => view.visualById.get(id).hitObjects.some((o) => view.pickTargets.includes(o)));
  };
  for (const mode of ["solid", "xray", "peel", "ct_slice", "wireframe"]) {
    view.setViewMode(mode);
    view.setVisibleSystems(all);
    view.setSelected(null);
    assert.deepEqual([shown(), canPick()], [[], []], `${mode}: drawn or picked twice`);
    for (const id of DOUBLES) {
      view.setSelected(id);
      assert.deepEqual([shown(), canPick()], [[id], [id]], `${mode}: ${id} picked from search`);
    }
    view.setSelected(null);
    for (const systems of [{ ...all, skeletal: false }, only("organ")]) {
      view.setVisibleSystems(systems);
      assert.deepEqual([shown(), canPick()], [DOUBLES, DOUBLES], `${mode}: Skeleton off`);
    }
  }
  for (const id of DOUBLES) assert.ok(searchAnatomyStructures(getStructureById(id).name).some((s) => s.id === id), `${id} is in search`);
  view.dispose();
});
/** How far a point is from a part's surface. */
const toSurface = (p, v) => {
  const tri = new THREE.Triangle();
  const at = new THREE.Vector3();
  let near = Infinity;
  v.group.updateMatrixWorld(true);
  for (const mesh of v.mainMeshes) {
    const { index, attributes: { position } } = mesh.geometry;
    for (let i = 0; i < (index ?? position).count; i += 3) {
      [tri.a, tri.b, tri.c].forEach((c, k) => c.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
      /* A flat triangle gives no distance; its neighbours cover the same edge. */
      const d = tri.closestPointToPoint(p, at).distanceTo(p);
      if (d < near) near = d;
    }
  }
  return near;
};
const apart = (a, b) => Math.min(...bodyPoints(a).map((p) => toSurface(p, b)));
const volumeOf = ({ index, attributes: { position } }) => {
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  let sum = 0;
  for (let i = 0; i < index.count; i += 3) {
    [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index.getX(i + k)));
    sum += a.dot(b.cross(c)) / 6;
  }
  return sum;
};
const mirrored = (view, id) => {
  const own = bodyPoints(view.visualById.get(id));
  const other = bodyPoints(view.visualById.get(id.replace(/-left$/, "-right")));
  for (const p of own) {
    const near = Math.min(...other.map((q) => Math.hypot(p.x + q.x, p.y - q.y, p.z - q.z)));
    assert.ok(near < 0.0005, `${id}: ${(near * 1000).toFixed(2)} mm from its mirror image`);
  }
};
const SKULL = ["frontal", "parietal-left", "parietal-right", "temporal-left", "temporal-right", "occipital", "sphenoid", "zygomatic-left", "zygomatic-right", "maxilla", "maxilla-left", "maxilla-right", "mandible"].map((n) => `bone-${n}`);
const PELVIS = ["ilium-left", "ilium-right", "ischium-left", "ischium-right", "pubis-left", "pubis-right", "pubis-symphysis", "sacrum"].map((n) => `bone-${n}`).filter((id) => ANATOMY_BY_ID.has?.(id) ?? ANATOMY_BY_ID[id]);

check("Skull: bones meet at their seams, lie under the face muscles, and the sockets, nose and jaw are real", () => {
  const view = mount();
  const get = (id) => view.visualById.get(id);
  const parts = SKULL.map(get).filter(Boolean);
  let widest = 0;
  for (const [a, b, seam] of SEAMS) {
    for (let t = 0.05; t < 1; t += 0.1) {
      const gap = toSurface(seam(t), get(a)) + toSurface(seam(t), get(b));
      widest = Math.max(widest, gap);
      assert.ok(gap <= 0.003, `${a} and ${b}: ${(gap * 1000).toFixed(1)} mm apart`);
    }
  }
  for (const [a, b] of [["zygomatic-left", "temporal-left"], ["zygomatic-left", "frontal"], ["zygomatic-left", "maxilla-left"], ["maxilla", "maxilla-left"], ["maxilla-left", "frontal"]]) {
    assert.ok(apart(get(`bone-${a}`), get(`bone-${b}`)) <= 0.003, `${a} and ${b}`);
  }
  for (const v of parts) {
    assert.ok(volumeOf(v.mainMeshes[0].geometry) > 0, `${v.structure.id} is inside out`);
    for (const p of bodyPoints(v)) {
      assert.ok((outsideSkin(p) ?? -1) <= 0, `${v.structure.id} is over the skin`);
      if (p.y < 1.585 || p.y > 1.725 || p.z < 0) continue;
      const out = Math.hypot(p.x / read(HEAD_WIDTH, p.y), p.z / read(HEAD_FRONT, p.y));
      assert.ok(out <= 1, `${v.structure.id} is outside the muscles at ${p.toArray().map((n) => n.toFixed(3))}`);
    }
  }
  view.scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const deep = (x, y) => {
    ray.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1));
    return ray.intersectObjects(parts.flatMap((v) => v.mainMeshes), false)[0]?.distance ?? Infinity;
  };
  for (const s of [1, -1]) assert.ok(deep(s * EYE_RING.x, EYE_RING.y) - deep(s * EYE_RING.x, 1.65) >= 0.015, "an eye socket is not open");
  assert.ok(deep(0, 1.606) - deep(0, 1.65) >= 0.015, "the nose is not open");
  for (const [s, side] of [[1, "left"], [-1, "right"]]) {
    const top = bodyPoints(get("bone-mandible")).filter((p) => p.x * s > 0.04 && p.z < 0.01).reduce((a, b) => (b.y > a.y ? b : a));
    assert.ok(toSurface(top, get(`bone-temporal-${side}`)) <= 0.008, `${side} jaw hinge`);
  }
  for (const id of SKULL) if (id.endsWith("-left")) mirrored(view, id);
  /* From the middle of the head, the bone lies beyond every point of the brain, and no socket wall cuts the eyeball. */
  const from = new THREE.Vector3(0, 1.665, -0.005);
  const dome = SKULL.slice(0, 6).flatMap((id) => get(id).mainMeshes);
  for (const p of bodyPoints(get("organ-brain")).filter((q) => q.y > 1.655)) {
    const reach = p.distanceTo(from);
    ray.set(from, p.clone().sub(from).normalize());
    const bone = ray.intersectObjects(dome, false).find((h) => h.distance > 0.02)?.distance;
    assert.ok(bone === undefined || bone > reach - 0.0005, `brain through the skull by ${((reach - bone) * 1000).toFixed(1)} mm`);
  }
  const walls = parts.flatMap((v) => v.mainMeshes);
  for (const side of ["left", "right"]) {
    const eye = get(`cns-eye-sclera-choroid-${side}`);
    const middle = new THREE.Vector3(...eye.structure.organShape.center);
    for (const p of bodyPoints(eye)) {
      /* The nerve's stalk runs out through the back. */
      if (p.z < 0.053) continue;
      ray.set(middle, p.clone().sub(middle).normalize());
      const wall = ray.intersectObjects(walls, false)[0]?.distance ?? Infinity;
      assert.ok(wall >= p.distanceTo(middle) - 0.0005, `${side} eyeball cut by its socket at ${p.toArray().map((n) => n.toFixed(3))}`);
    }
  }
  console.log(`       widest seam ${(widest * 1000).toFixed(1)} mm`);
  view.dispose();
});
check("Pelvis: the wings touch the sacrum, the ring is closed, and each thighbone's head sits in its socket", () => {
  const view = mount();
  const get = (id) => view.visualById.get(id);
  for (const side of ["left", "right"]) {
    const wing = get(`bone-ilium-${side}`);
    assert.ok(apart(wing, get("bone-sacrum")) <= 0.003, `${side} wing and sacrum`);
    const bar = get(`bone-pubis-${side}`) ?? get("bone-pubis-symphysis");
    for (const [a, b] of [[bar, wing], [bar, get("bone-pubis-symphysis")], [get(`bone-ischium-${side}`), wing], [get(`bone-ischium-${side}`), bar]]) {
      assert.ok(a === b || apart(a, b) <= 0.003, `${a.structure.id} and ${b.structure.id}`);
    }
    /* The head's middle is as far from the socket all round as the head is wide. */
    const s = side === "left" ? 1 : -1;
    const head = new THREE.Vector3(FEMUR_HEAD.at[0] * s, FEMUR_HEAD.at[1], FEMUR_HEAD.at[2]);
    const near = toSurface(head, wing);
    assert.ok(near >= FEMUR_HEAD.radius - 0.001 && near <= FEMUR_HEAD.radius + 0.003, `${side} socket ${near}`);
    const ball = bodyPoints(get(`bone-femur-${side}`)).filter((p) => Math.abs(p.distanceTo(head) - FEMUR_HEAD.radius) < 1e-4);
    assert.ok(ball.length > 60, "the thighbone's head is where the socket expects it");
    const points = bodyPoints(wing);
    const size = new THREE.Box3().setFromPoints(points).getSize(new THREE.Vector3());
    assert.ok(size.x > 0.06 && size.z > 0.09, "a broad wing");
  }
  for (const id of PELVIS) {
    if (!get(id)) continue;
    assert.ok(volumeOf(get(id).mainMeshes[0].geometry) > 0, `${id} is inside out`);
    for (const p of bodyPoints(get(id))) assert.ok((outsideSkin(p) ?? -1) <= 0, `${id} is over the skin`);
    if (id.endsWith("-left")) mirrored(view, id);
  }
  view.dispose();
});
/** The bones that are apart from each other in one shape: points at the same place are one. */
const looseBones = (v) => {
  const { index, attributes: { position } } = v.mainMeshes[0].geometry;
  const at = new Map();
  const up = [];
  const root = (i) => { while (up[i] !== i) i = up[i]; return i; };
  const ids = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((n) => n.toFixed(6)).join();
    if (!at.has(key)) { at.set(key, up.length); up.push(up.length); }
    return at.get(key);
  });
  for (let i = 0; i < (index ?? position).count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => root(ids[index ? index.getX(i + k) : i + k]));
    up[b] = a;
    up[root(c)] = root(a);
  }
  const bones = new Map();
  for (let i = 0; i < position.count; i++) {
    const r = root(ids[i]);
    if (!bones.has(r)) bones.set(r, Object.assign(new THREE.Box3(), { points: [] }));
    const p = new THREE.Vector3().fromBufferAttribute(position, i);
    bones.get(r).expandByPoint(p);
    bones.get(r).points.push(p);
  }
  return [...bones.values()];
};
const setBreath = (view, share) => {
  view.setPhysiology({ ...view.physiology, paused: true });
  view.breathPhase = 0.42 * share;
  view.tick(view.lastFrameMs + 16);
  view.scene.updateMatrixWorld(true);
};
check("Shoulder blade: thin, on the back of the ribs, its socket at the arm bone and its tip at the collarbone", () => {
  const view = mount();
  const get = (id) => view.visualById.get(id);
  const blade = get("bone-scapula-left");
  view.scene.updateMatrixWorld(true);
  const ribs = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => get(`bone-rib-${n}-left`));
  const ray = new THREE.Raycaster();
  const both = blade.mainMeshes[0].material;
  both.side = THREE.DoubleSide;
  let [thick, near, far, seen] = [0, Infinity, 0, 0];
  /* Under the ridge, from the inner edge to where the bone leaves the ribs for the arm. */
  for (let y = 1.355; y > 1.268; y -= 0.012) {
    for (let x = 0.072; x < 0.118; x += 0.008) {
      ray.set(new THREE.Vector3(x, y, -1), new THREE.Vector3(0, 0, 1));
      const hits = ray.intersectObjects(blade.mainMeshes, false);
      if (hits.length < 2) continue;
      seen++;
      const face = hits.at(-1).point;
      const slant = Math.abs(hits.at(-1).face.normal.z);
      thick = Math.max(thick, (face.z - hits[0].point.z) * slant);
      const off = Math.min(...ribs.map((r) => toSurface(face, r)));
      near = Math.min(near, off);
      far = Math.max(far, off);
    }
  }
  console.log(`       ${seen} points: up to ${(thick * 1000).toFixed(1)} mm thick, ${(near * 1000).toFixed(1)} to ${(far * 1000).toFixed(1)} mm off the ribs`);
  assert.ok(seen >= 25 && thick < 0.009 && near >= 0.002 && far <= 0.012);
  for (const p of bodyPoints(blade)) assert.ok(Math.min(...ribs.map((r) => toSurface(p, r))) >= 0.002, "a rib touches the blade");
  const head = new THREE.Vector3(...ARM_HEAD.at);
  const ball = bodyPoints(get("bone-humerus-left")).filter((p) => Math.abs(p.distanceTo(head) - ARM_HEAD.radius) < 1e-4);
  assert.ok(ball.length > 40, "the arm bone's head is where the socket expects it");
  const socket = toSurface(head, blade) - ARM_HEAD.radius;
  assert.ok(socket >= 0 && socket <= 0.006, `socket ${(socket * 1000).toFixed(1)} mm from the head`);
  assert.ok(apart(get("bone-clavicle-left"), blade) <= 0.006, "shoulder tip and collarbone");
  for (const id of ["bone-scapula-left", "cart-shoulder-glenoid-labrum-left", "musc-rotator-cuff-left", "musc-rhomboids-left"]) mirrored(view, id);
  view.dispose();
  view.dispose();
});
check("From behind: muscle covers the shoulder blade and the lung beside it", () => {
  const view = mount();
  view.setViewMode("solid");
  view.setSelected(null);
  view.scene.updateMatrixWorld(true);
  const shown = view.visuals.filter((v) => v.group.visible && v.structure.system !== "integumentary");
  const owner = new Map(shown.flatMap((v) => v.mainMeshes.map((m) => [m, v.structure])));
  const meshes = [...owner.keys()].filter((m) => {
    const box = new THREE.Box3().setFromObject(m);
    return box.max.y > 1.25 && box.min.y < 1.42 && box.max.x > 0.06 && box.min.x < 0.18;
  });
  const ray = new THREE.Raycaster();
  const count = (inside) => {
    let [good, all] = [0, 0];
    for (let y = 1.402; y >= 1.255; y -= 0.006) for (let x = 0.0553; x <= 0.18; x += 0.006) {
      if (!inside(x, (1.405 - y) / 0.145)) continue;
      ray.set(new THREE.Vector3(x, y, -1), new THREE.Vector3(0, 0, 1));
      all++;
      if (owner.get(ray.intersectObjects(meshes, false)[0]?.object)?.system === "muscular") good++;
    }
    return [(100 * good) / all, all];
  };
  const [blade, n] = count((x, t) => x >= 0.066 + 0.016 * t && x <= 0.176 - 0.084 * t);
  const [beside, m] = count((x, t) => t > 0.5 && x > 0.176 - 0.084 * t && x < 0.13);
  console.log(`       ${blade.toFixed(1)}% of ${n} points over the blade, was 50.2%; ${beside.toFixed(1)}% of ${m} beside its lower point`);
  assert.ok(blade >= 90 && beside >= 90);
  /* The same back through a real camera, both sides, through a whole breath: no lung comes through. */
  const systems = ["skeletal", "muscular", "organ", "pulmonary"];
  view.setVisibleSystems(Object.fromEntries(ALL_SYSTEMS.map((s) => [s, systems.includes(s)])));
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.04, 24);
  camera.position.set(0, 1.35, -1.1);
  camera.lookAt(0, 1.3, 0);
  camera.updateMatrixWorld(true);
  const parts = new Map(view.visuals.filter((v) => v.group.visible).flatMap((v) => v.mainMeshes.map((mesh) => [mesh, v.structure])));
  assert.deepEqual([...new Set([...parts.values()].map((s) => s.system))].sort(), [...systems].sort());
  const showing = [0, 0.5, 1].map((share) => {
    setBreath(view, share);
    let [lung, body] = [0, 0];
    for (let col = 0; col <= 48; col++) for (let row = 0; row <= 32; row++) {
      ray.setFromCamera(new THREE.Vector2(-0.36 + col * 0.015, -0.4 + row * 0.022), camera);
      const hit = ray.intersectObjects([...parts.keys()], false)[0];
      if (!hit || Math.abs(hit.point.x) > 0.19) continue;
      body++;
      if (/lung|pleura/.test(parts.get(hit.object).id)) lung++;
    }
    assert.ok(body > 800, `only ${body} points land on the body`);
    return lung;
  });
  console.log(`       lung showing through the back at rest, half and full breath: ${showing.join(", ")} points`);
  assert.deepEqual(showing, [0, 0, 0]);
  view.dispose();
});
check("Ribs 1 to 7 reach the breastbone and 8 to 10 the rib above, at rest and at full breath", () => {
  const view = mount();
  const get = (id) => view.visualById.get(id);
  const chest = ["manubrium", "body"].map((n) => get(`bone-sternum-${n}`));
  const reach = (box) => box.getCenter(new THREE.Vector3());
  let widest = 0;
  for (const share of [0, 1]) {
    setBreath(view, share);
    for (const side of ["left", "right"]) {
      const near = (points, ...parts) => Math.min(...points.flatMap((p) => parts.map((v) => toSurface(p, v))));
      for (const [id, first, count] of [[`bone-costal-cartilage-true-${side}`, 1, 7], [`bone-costal-margin-false-${side}`, 8, 3]]) {
        const v = get(id);
        const boxes = looseBones(v);
        assert.equal(boxes.length, count, `${id} is ${count} bars`);
        boxes.sort((a, b) => reach(b).y - reach(a).y).forEach((box, i) => {
          const rib = first + i;
          const points = box.points.map((p) => p.applyMatrix4(v.mainMeshes[0].matrixWorld));
          const gaps = [near(points, get(`bone-rib-${rib}-${side}`)), rib < 8 ? near(points, ...chest) : near(points, get(`bone-rib-${rib - 1}-${side}`))];
          widest = Math.max(widest, ...gaps);
          assert.ok(Math.max(...gaps) <= 0.002, `${side} rib ${rib}, breath ${share}: gaps ${gaps.map((g) => (g * 1000).toFixed(1))} mm`);
        });
        for (const p of bodyPoints(v)) assert.ok((outsideSkin(p) ?? -1) <= 0, `${id} is over the skin`);
      }
    }
  }
  for (const v of chest) for (const p of bodyPoints(v)) assert.ok((outsideSkin(p) ?? -1) <= 0, `${v.structure.id} is over the skin at full breath`);
  console.log(`       widest gap ${(widest * 1000).toFixed(2)} mm`);
  view.dispose();
});
const HANDS = { carpals: 7, scaphoid: 1, metacarpals: 5, "hand-phalanges": 14 };
const FEET = { calcaneus: 1, talus: 1, "tarsals-midfoot": 4, metatarsals: 5, "foot-phalanges": 14 };
check("Hands and feet: every bone is separate and drawn once; the whole hand or foot shows only when picked", () => {
  const view = mount();
  const get = (id) => view.visualById.get(id);
  for (const side of ["left", "right"]) {
    for (const [whole, parts] of [["hand", HANDS], ["foot", FEET]]) {
      const bones = Object.entries(parts).flatMap(([part, count]) => {
        const v = get(`bone-${part}-${side}`);
        const boxes = looseBones(v);
        assert.equal(boxes.length, count, `${part} ${side}`);
        assert.ok(volumeOf(v.mainMeshes[0].geometry) > 0, `${part} is inside out`);
        return boxes;
      });
      for (const a of bones) {
        const middle = a.getCenter(new THREE.Vector3());
        for (const b of bones) assert.ok(a === b || !(b.containsBox(a) || middle.distanceTo(b.getCenter(new THREE.Vector3())) < 0.002), `${whole} ${side}: a bone inside another`);
      }
      assert.equal(looseBones(get(`bone-${whole}-${side}`)).length, bones.length, `the whole ${whole} is the same bones`);
    }
  }
  const all = Object.fromEntries(ALL_SYSTEMS.map((s) => [s, true]));
  const wholes = ["hand-left", "hand-right", "foot-left", "foot-right"].map((n) => `bone-${n}`);
  const named = [...Object.keys(HANDS), ...Object.keys(FEET)].flatMap((n) => [`bone-${n}-left`, `bone-${n}-right`]);
  const shown = (ids) => ids.filter((id) => get(id).group.visible);
  const canPick = () => { view.pickStructure(300, 360); return wholes.filter((id) => get(id).hitObjects.some((o) => view.pickTargets.includes(o))); };
  for (const mode of ["solid", "xray", "peel", "ct_slice", "wireframe"]) {
    view.setViewMode(mode);
    for (const systems of [all, only("skeletal")]) for (const peel of [0, 1.3, 2]) {
      view.setVisibleSystems(systems);
      view.setLayerPeelDepth(peel);
      view.setSelected(null);
      assert.deepEqual([shown(wholes), canPick()], [[], []], `${mode}, peel ${peel}: drawn or picked twice`);
      assert.deepEqual(shown(named), named, `${mode}, peel ${peel}: a bone is missing`);
    }
    view.setLayerPeelDepth(0);
    for (const id of wholes) {
      view.setSelected(id);
      assert.deepEqual([shown(wholes), canPick()], [[id], [id]], `${mode}: ${id} picked from search`);
      assert.ok(get(id).mainMeshes[0].renderOrder > get(named[0]).mainMeshes[0].renderOrder, "drawn over its own bones");
    }
    view.setSelected(null);
  }
  view.dispose();
});
check("Hip: a low outer corner, a visible head, and thin rings round the hip and shoulder sockets", () => {
  const view = mount();
  const get = (id) => view.visualById.get(id);
  view.scene.updateMatrixWorld(true);
  const [hx, hy, hz] = HIP_SOCKET.at;
  const corner = bodyPoints(get("bone-femur-left")).filter((p) => p.x > hx + HIP_SOCKET.radius + 0.006 && p.y > 0.8);
  const top = Math.max(...corner.map((p) => p.y));
  assert.ok(top <= hy + HIP_SOCKET.radius, `outer corner at ${top}`);
  const wide = Math.max(...corner.map((p) => p.x)) - 0.112;
  assert.ok(wide < 0.036, `outer corner reaches ${(wide * 1000).toFixed(0)} mm out, was 45`);
  const ray = new THREE.Raycaster();
  for (const [ring, bone, at, radius] of [["cart-hip-acetabular-labrum", "bone-femur", [hx, hy, hz], HIP_SOCKET.radius], ["cart-shoulder-glenoid-labrum", "bone-humerus", ARM_HEAD.at, ARM_HEAD.radius]]) {
    for (const [side, s] of [["left", 1], ["right", -1]]) {
      const v = get(`${ring}-${side}`);
      const middle = new THREE.Vector3(at[0] * s, at[1], at[2]);
      for (const p of bodyPoints(v)) assert.ok(p.distanceTo(middle) >= radius - 0.0005 && p.distanceTo(middle) <= radius + 0.007, `${ring} cuts or leaves the head`);
      let [head, hidden] = [0, 0];
      const targets = [...v.mainMeshes, ...get(`${bone}-${side}`).mainMeshes];
      for (let x = -0.9; x <= 0.9; x += 0.15) for (let y = -0.9; y <= 0.9; y += 0.15) {
        if (Math.hypot(x, y) > 0.9) continue;
        ray.set(new THREE.Vector3(middle.x + x * radius, middle.y + y * radius, 1), new THREE.Vector3(0, 0, -1));
        const first = ray.intersectObjects(targets, false)[0]?.object;
        head++;
        if (v.mainMeshes.includes(first)) hidden++;
      }
      assert.ok(hidden / head < 0.25, `${ring}: hides ${hidden} of ${head}`);
    }
    mirrored(view, `${ring}-left`);
  }
  view.dispose();
});
check("Elbow: both forearm bones meet the upper-arm bone, and the ulna hooks up behind it", () => {
  const view = mount();
  const get = (id) => view.visualById.get(id);
  view.scene.updateMatrixWorld(true);
  for (const side of ["left", "right"]) {
    const arm = get(`bone-humerus-${side}`);
    const gaps = ["radius", "ulna"].map((n) => apart(get(`bone-${n}-${side}`), arm));
    assert.ok(Math.max(...gaps) <= 0.002, `${side}: ${gaps.map((g) => (g * 1000).toFixed(1))} mm`);
    const hook = bodyPoints(get(`bone-ulna-${side}`)).filter((p) => p.y > 1.118);
    assert.ok(hook.length > 20 && hook.every((p) => p.z < -0.0145), `${side}: the hook is behind the joint`);
    for (const n of ["radius", "ulna"]) for (const p of bodyPoints(get(`bone-${n}-${side}`))) assert.ok((outsideSkin(p) ?? -1) <= 0, `${n} is over the skin`);
  }
  view.dispose();
});
/** Each loose piece of a part, as a part of its own that toSurface can read. */
const pieces = (v) => looseBones(v).map((box) => {
  const { geometry } = v.mainMeshes[0];
  const own = new Set(box.points.map((p) => p.toArray().map((n) => n.toFixed(6)).join()));
  const key = (i) => [geometry.attributes.position.getX(i), geometry.attributes.position.getY(i), geometry.attributes.position.getZ(i)].map((n) => n.toFixed(6)).join();
  const index = [];
  for (let i = 0; i < geometry.index.count; i += 3) if (own.has(key(geometry.index.getX(i)))) index.push(...[0, 1, 2].map((k) => geometry.index.getX(i + k)));
  const geo = new THREE.BufferGeometry().setAttribute("position", geometry.attributes.position).setIndex(index);
  return { points: box.points, middle: box.getCenter(new THREE.Vector3()), group: new THREE.Group(), mainMeshes: [new THREE.Mesh(geo)] };
});
const holds = (v, p) => v.mainMeshes.some((m) => {
  const mesh = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.matrixWorld.copy(m.matrixWorld);
  const at = new Set(new THREE.Raycaster(p, new THREE.Vector3(0.0123, 0.0217, 1).normalize()).intersectObject(mesh, false).map((h) => h.distance.toFixed(7)));
  return at.size % 2 === 1;
});
const gapOf = (a, b) => Math.min(...a.points.map((p) => toSurface(p, b)), ...b.points.map((p) => toSurface(p, a)));
const spread = (points, axis) => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
const mm = (n) => (n * 1000).toFixed(1);

check("Hand: 18 to 20 cm long, 8 to 11 cm across, both sides match, wrist bones nearly touch, clear of the thigh", () => {
  const view = mount();
  for (const side of ["left", "right"]) {
    const hand = bodyPoints(view.visualById.get(`bone-hand-${side}`));
    const [long, wide] = [spread(hand, "y"), spread(hand, "x")];
    assert.ok(long >= 0.18 && long <= 0.2, `${side}: ${mm(long)} mm long`);
    assert.ok(wide >= 0.08 && wide <= 0.11, `${side}: ${mm(wide)} mm across`);
    const wrist = [...pieces(view.visualById.get(`bone-carpals-${side}`)), ...pieces(view.visualById.get(`bone-scaphoid-${side}`))]
      .sort((a, b) => b.middle.y - a.middle.y);
    const rows = [wrist.slice(0, 4), wrist.slice(4)].map((r) => r.sort((a, b) => Math.abs(a.middle.x) - Math.abs(b.middle.x)));
    for (const row of rows) for (let i = 0; i < 3; i++) assert.ok(gapOf(row[i], row[i + 1]) <= 0.0015, `${side}: ${mm(gapOf(row[i], row[i + 1]))} mm between two wrist bones`);
    for (const [row, next] of [rows, [rows[1], rows[0]]]) for (const bone of row.slice(0, 3)) assert.ok(Math.min(...next.map((w) => gapOf(w, bone))) <= 0.0015, `${side}: the two rows are apart`);
    const palm = pieces(view.visualById.get(`bone-metacarpals-${side}`));
    for (const bone of palm) assert.ok(Math.min(...rows[1].map((w) => gapOf(w, bone))) <= 0.0015, `${side}: a palm bone is loose`);
    const thigh = view.shellGroup.getObjectByName(`shell_seg-thigh-${side[0]}`);
    const palmShell = view.shellGroup.getObjectByName(`shell_seg-hand-${side[0]}`);
    assert.ok(!new THREE.Box3().setFromObject(thigh, true).intersectsBox(new THREE.Box3().setFromObject(palmShell, true)), "the hand runs into the thigh");
    if (side === "left") console.log(`       ${mm(long)} mm long, ${mm(wide)} mm across`);
  }
  for (const n of ["hand", "carpals", "tibia", "patella"]) mirrored(view, `bone-${n}-left`);
  /* The corners of the two heel bones are not opposite each other, so the feet are compared by surface. */
  bodyPoints(view.visualById.get("bone-foot-left")).forEach((p, i) => {
    if (i % 9) return;
    const off = toSurface(new THREE.Vector3(-p.x, p.y, p.z), view.visualById.get("bone-foot-right"));
    assert.ok(off < 0.001, `foot: ${mm(off)} mm from its mirror image`);
  });
  view.dispose();
});
check("Hand and foot growth: nothing above the wrist or ankle moves, no line breaks, and what runs in the hand stays in it", () => {
  const raw = [...MUSCULAR_STRUCTURES, ...ARTERIAL_STRUCTURES, ...VENOUS_STRUCTURES, ...PERIPHERAL_NERVOUS_STRUCTURES, ...SKELETAL_STRUCTURES, ...INTEGUMENTARY_STRUCTURES];
  const far = (a, b) => Math.hypot(...a.map((n, k) => n - b[k]));
  let grown = 0;
  for (const part of raw) {
    const now = getStructureById(part.id).points;
    part.points.forEach((p, i) => {
      const arm = Math.abs(p[0]) > 0.25;
      if (p[1] >= (arm ? 0.86 : 0.1)) assert.deepEqual(now[i], p, `${part.id}: point ${i} moved`);
      else if (arm) { grown++; assert.deepEqual(now[i], growHand(p), `${part.id}: grown once`); }
      if (i) assert.ok(far(now[i], now[i - 1]) <= 2.1 * far(p, part.points[i - 1]) + 1e-9, `${part.id}: broken at ${i}`);
    });
  }
  assert.ok(grown > 60, `${grown} points grown`);
  /* No jump where the growth starts. */
  for (const s of [1, -1]) for (const [grow, x, y] of [[growHand, 0.35, 0.86], [growHand, 0.35, 0.855], [growFoot, 0.12, 0.1]]) {
    assert.ok(far(grow([x * s, y - 1e-6, 0.03]), grow([x * s, y + 1e-6, 0.03])) < 1e-5);
  }
  const view = mount();
  view.scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const side of ["left", "right"]) {
    const outline = ["hand", "forearm"].map((n) => view.shellGroup.getObjectByName(`shell_seg-${n}-${side[0]}`));
    const front = new THREE.Box3().setFromObject(outline[0], true);
    for (const v of view.visuals.filter((q) => q.structure.id.endsWith(side) && ["muscular", "arterial", "venous", "peripheral"].includes(q.structure.system))) {
      for (const p of bodyPoints(v)) {
        if (Math.abs(p.x) < 0.27 || p.y > 0.85) continue;
        ray.set(new THREE.Vector3(p.x, p.y, 2), new THREE.Vector3(0, 0, -1));
        assert.ok(ray.intersectObjects(outline, true).length > 0 && p.z > front.min.z && p.z < front.max.z, `${v.structure.id} leaves the hand at ${p.toArray().map(mm)}`);
      }
    }
  }
  view.dispose();
});
check("Foot: 25 to 27 cm long on the same floor; shin and sole keep their place", () => {
  const view = mount();
  for (const side of ["left", "right"]) {
    const foot = bodyPoints(view.visualById.get(`bone-foot-${side}`));
    const long = spread(foot, "z");
    assert.ok(long >= 0.25 && long <= 0.27, `${side}: ${mm(long)} mm long`);
    const low = (points) => Math.min(...points.map((p) => p.y));
    /* Both measured on 528ee283. */
    assert.ok(Math.abs(low(foot) - 0.01548) < 0.001, `lowest bone ${mm(low(foot))}`);
    const sole = bodyPoints(view.visualById.get(`skin-plantar-${side}`));
    assert.ok(Math.abs(low(sole) - 0.0084) < 0.001, `sole ${mm(low(sole))}`);
    assert.ok(spread(sole, "x") <= spread(foot, "x") && spread(sole, "z") <= spread(foot, "z") + 0.002, "the sole is wider than the foot");
    if (side === "left") console.log(`       ${mm(long)} mm long`);
  }
  view.dispose();
});
check("Knee: thigh tendon to kneecap to shin bone without gaps, a kneecap with its point down, no bone inside another", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  for (const side of ["left", "right"]) {
    const part = (id) => { const v = view.visualById.get(`${id}-${side}`); return { points: bodyPoints(v), group: v.group, mainMeshes: v.mainMeshes }; };
    const [cap, tendon, shin, thigh, calf, rectus] = ["bone-patella", "tendon-patellar", "bone-tibia", "bone-femur", "bone-fibula", "musc-rectus-femoris"].map(part);
    const gaps = [[rectus, cap], [cap, tendon], [tendon, shin]].map(([a, b]) => gapOf(a, b));
    assert.ok(Math.max(...gaps) <= 0.002, `${side}: gaps ${gaps.map(mm)} mm`);
    for (const n of ["lateralis", "medialis"]) assert.ok(gapOf(part(`musc-vastus-${n}`), rectus) <= 0.002, `vastus ${n} misses the tendon`);
    assert.ok(Math.abs(spread(cap.points, "x") - 0.045) < 0.003 && Math.abs(spread(cap.points, "y") - 0.045) < 0.003, "4.5 cm each way");
    const widthAt = (y) => spread(cap.points.filter((p) => Math.abs(p.y - y) < 0.004), "x");
    assert.ok(widthAt(0.499) > 1.6 * widthAt(0.473), "the point is at the bottom");
    assert.ok(gapOf(cap, thigh) < 0.005 && gapOf(shin, thigh) < 0.002, "the joint is loose");
    const shinWide = (y) => spread(shin.points.filter((p) => Math.abs(p.y - y) < 0.004), "x");
    assert.ok(shinWide(0.463) > shinWide(0.437) * 1.5 && shinWide(0.437) > shinWide(0.37) * 1.2, "the shin bone flares to the joint");
    const bones = [cap, shin, thigh, calf];
    for (const a of bones) for (const b of bones) if (a !== b) {
      for (const p of a.points) if (holds(b, p)) assert.ok(toSurface(p, b) <= 0.001, `${side}: a bone is ${mm(toSurface(p, b))} mm inside another`);
    }
  }
  view.dispose();
  view.dispose();
});
check("Neck and seat skin lie on the body, 1 mm under to 3 mm over, both sides the same", () => {
  const view = mount();
  for (const id of ["skin-cervical-platysma", "skin-pelvic-gluteal"]) {
    const points = bodyPoints(view.visualById.get(id));
    for (const p of points) {
      const off = outsideSkin(p);
      assert.ok(off !== null && off >= -0.001 && off <= 0.003, `${id} is ${mm(off)} mm off the skin`);
      assert.ok(Math.min(...points.map((q) => Math.hypot(p.x + q.x, p.y - q.y, p.z - q.z))) < 0.001, `${id}: the sides differ`);
    }
    assert.ok(volumeOf(view.visualById.get(id).mainMeshes[0].geometry) > 0, `${id} is inside out`);
  }
  for (const n of ["skin-plantar", "skin-palmar", "bone-tibia", "bone-patella", "tendon-patellar", "cart-knee-medial-meniscus"]) for (const side of ["left", "right"]) {
    const { geometry } = view.visualById.get(`${n}-${side}`).mainMeshes[0];
    for (const key of ["position", "normal"]) assert.ok(geometry.attributes[key].array.every(Number.isFinite), n);
    assert.ok(volumeOf(geometry) > 0, `${n} ${side} is inside out`);
    assert.ok(view.visualById.get(`${n}-${side}`).hitObjects.length > 0, `${n} cannot be picked`);
  }
  view.dispose();
});
check("Belly from straight in front: no liver comes before the muscle", () => {
  const view = mount();
  view.setViewMode("solid");
  view.scene.updateMatrixWorld(true);
  const owner = new Map(view.visuals.filter((v) => v.structure.system === "muscular" || v.structure.id.includes("liver")).flatMap((v) => v.mainMeshes.map((m) => [m, v.structure])));
  const meshes = [...owner.keys()].filter((m) => { const box = new THREE.Box3().setFromObject(m); return box.max.y > 1.02 && box.min.y < 1.24 && box.max.x > -0.17 && box.min.x < 0.17; });
  const ray = new THREE.Raycaster();
  let seen = 0;
  for (let y = 1.02; y <= 1.2401; y += 0.005) for (let x = -0.165; x <= 0.1651; x += 0.005) {
    /* The thin white line between the two belly straps has no muscle to look for. */
    if (Math.abs(x) < 0.002) continue;
    ray.set(new THREE.Vector3(x + 0.0003, y, 1), new THREE.Vector3(0, 0, -1));
    if (owner.get(ray.intersectObjects(meshes, false)[0]?.object)?.id.includes("liver")) seen++;
  }
  assert.equal(seen, 0, `liver first at ${seen} points`);
  view.dispose();
});
check("Focus on the arm or leg frames all of the longer hand and foot, in a tall and a wide view", () => {
  const view = mount();
  for (const [w, h] of [[360, 800], [1400, 700]]) {
    view.container.clientWidth = w;
    view.container.clientHeight = h;
    view.handleResize();
    for (const [region, bones] of [["upper_limb", "hand"], ["lower_limb", "foot"]]) {
      view.focusRegion(region);
      for (let t = 0; t < 90; t++) view.tick(view.lastFrameMs + 16);
      view.camera.updateMatrixWorld();
      for (const side of ["left", "right"]) for (const p of bodyPoints(view.visualById.get(`bone-${bones}-${side}`))) {
        p.project(view.camera);
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, `${bones} ${side} is cut off at ${w} x ${h}`);
      }
    }
  }
  view.dispose();
});
const SHINS = { left: ["8574dad4f7a9", "a19f30d684df"], right: ["9cf5bc94c549", "7d4f47c10b03"] };
/** Counts how many triangles share each edge: two everywhere on a closed shape. */
const closed = ({ index, attributes: { position } }) => {
  const key = (i) => [position.getX(i), position.getY(i), position.getZ(i)].map((n) => n.toFixed(6)).join();
  const edges = new Map();
  for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) {
    const edge = [key(index.getX(i + k)), key(index.getX(i + ((k + 1) % 3)))].sort().join("|");
    edges.set(edge, (edges.get(edge) ?? 0) + 1);
  }
  return [...edges.values()].every((n) => n === 2);
};
const asPart = (view, id) => { const v = view.visualById.get(id); return { points: bodyPoints(v), group: v.group, mainMeshes: v.mainMeshes }; };
const deepest = (a, b) => Math.max(0, ...[[a, b], [b, a]].flatMap(([one, two]) => one.points.filter((p) => holds(two, p)).map((p) => toSurface(p, two))));
const sound = (view, id) => {
  const v = view.visualById.get(id);
  const { geometry } = v.mainMeshes[0];
  for (const key of ["position", "normal"]) assert.ok(geometry.attributes[key].array.every(Number.isFinite), id);
  const index = geometry.index ?? new THREE.BufferAttribute(Uint32Array.from({ length: geometry.attributes.position.count }, (_, i) => i), 1);
  assert.ok(volumeOf({ index, attributes: geometry.attributes }) > 0, `${id} is inside out`);
  assert.ok(v.hitObjects.length > 0, `${id} cannot be picked`);
};
check("Heel: a short deep block on the floor, 7 to 8 cm long and 4 to 5 cm tall, narrower in front, in one closed piece", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  for (const side of ["left", "right"]) {
    const heel = bodyPoints(view.visualById.get(`bone-calcaneus-${side}`));
    const [long, back] = [spread(heel, "z"), Math.min(...heel.map((p) => p.z))];
    const tall = spread(heel.filter((p) => p.z < back + 0.035), "y");
    assert.ok(long >= 0.07 && long <= 0.08, `${mm(long)} mm long`);
    assert.ok(tall >= 0.04 && tall <= 0.05, `${mm(tall)} mm tall`);
    /* Both measured before the new heel: the lowest bone of the foot, and its back end. */
    assert.ok(Math.abs(Math.min(...heel.map((p) => p.y)) - 0.01548) < 0.001, "it stands on the floor");
    assert.ok(Math.abs(back + 0.0718) < 0.001, `back end at ${mm(back)}`);
    const front = heel.filter((p) => p.z > back + long - 0.012);
    assert.ok(spread(front, "y") < tall * 0.75 && spread(front, "x") < spread(heel, "x") * 0.85, "narrower in front");
    assert.ok(closed(view.visualById.get(`bone-calcaneus-${side}`).mainMeshes[0].geometry), "the heel has a hole");
    sound(view, `bone-calcaneus-${side}`);
    if (side === "left") console.log(`       ${mm(long)} mm long, ${mm(tall)} mm tall`);
  }
  view.dispose();
});
check("Ankle: heel, ankle bone, both shin bones and midfoot meet; the outer knob is lower; nothing above 12 cm moved", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  for (const side of ["left", "right"]) {
    const [heel, ankle, shin, outer, mid] = ["calcaneus", "talus", "tibia", "fibula", "tarsals-midfoot"].map((n) => asPart(view, `bone-${n}-${side}`));
    for (const [name, a, b, most] of [["heel and ankle bone", heel, ankle, 0.002], ["ankle and shin bone", ankle, shin, 0.002], ["ankle and outer bone", ankle, outer, 0.002], ["ankle bone and midfoot", ankle, mid, 0.002], ["heel and midfoot", heel, mid, 0.003]]) {
      assert.ok(gapOf(a, b) <= most, `${side} ${name}: ${mm(gapOf(a, b))} mm apart`);
      assert.ok(deepest(a, b) <= 0.0015, `${side} ${name}: ${mm(deepest(a, b))} mm inside`);
    }
    const low = (part) => Math.min(...part.points.map((p) => p.y));
    const dome = Math.max(...ankle.points.map((p) => p.y));
    assert.ok(low(shin) < dome - 0.006 && low(outer) < low(shin) - 0.003, "each shin bone reaches down its own side, the outer one lower");
    /* The arch: on the inner side the midfoot is well off the floor. */
    assert.ok(low(mid) > low(heel) + 0.012, "no arch");
    assert.ok(closed(view.visualById.get(`bone-talus-${side}`).mainMeshes[0].geometry), "the ankle bone has a hole");
    /* Points above 12 cm, as they were on a05ca357. */
    const code = (part) => createHash("sha256").update(part.points.filter((p) => p.y > 0.1201).map((p) => p.toArray().map((n) => (n + 0).toFixed(5)).join()).join()).digest("hex").slice(0, 12);
    assert.deepEqual([code(shin), code(outer)], SHINS[side]);
    for (const n of ["talus", "tibia", "fibula"]) sound(view, `bone-${n}-${side}`);
  }
  for (const n of ["calcaneus", "talus", "tibia"]) mirrored(view, `bone-${n}-left`);
  view.dispose();
});
check("Thighbone: one closed piece, a head of 4.5 to 5.1 cm inside the socket, hip muscles and front band meet it", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  const socket = new THREE.Vector3(...HIP_SOCKET.at);
  for (const side of ["left", "right"]) {
    const v = view.visualById.get(`bone-femur-${side}`);
    const { geometry } = v.mainMeshes[0];
    assert.equal(looseBones(v).length, 1, "one joined shape");
    assert.ok(closed(geometry), "the thighbone has a hole");
    const s = side === "left" ? 1 : -1;
    /* The head measured from the shape: across, front to back, over the part inside the socket. */
    const head = bodyPoints(v).filter((p) => p.y > 0.9 && p.x * s < 0.095);
    const across = spread(head, "z");
    assert.ok(across >= 0.045 && across <= 0.051, `head ${mm(across)} mm across`);
    for (const p of head) assert.ok(Math.hypot(p.x * s - socket.x, p.y - socket.y, p.z - socket.z) <= HIP_SOCKET.radius + 0.0012, "the head leaves the socket");
    const thigh = asPart(view, `bone-femur-${side}`);
    for (const [n, most] of [["gluteus-medius", 0.002], ["gluteus-minimus", 0.002], ["gluteus-maximus", 0.002], ["iliopsoas", 0.002]]) {
      const gap = gapOf(asPart(view, `musc-${n}-${side}`), thigh);
      assert.ok(gap <= most, `${n}: ${mm(gap)} mm from the thighbone`);
    }
    const band = asPart(view, `lig-hip-iliofemoral-${side}`);
    const [top, low] = [Math.max(...band.points.map((p) => p.y)), Math.min(...band.points.map((p) => p.y))];
    const end = (from, bone) => Math.min(...band.points.filter((p) => Math.abs(p.y - from) < 0.012).map((p) => toSurface(p, view.visualById.get(bone))));
    assert.ok(end(top, `bone-ilium-${side}`) <= 0.003 && end(low, `bone-femur-${side}`) <= 0.003, "the band is loose");
    const middle = band.points.filter((p) => Math.abs(p.y - 0.896) < 0.002);
    assert.ok(spread(middle, "x") > 4 * spread(middle, "z"), "the band is flat");
    assert.ok(deepest(band, asPart(view, `bone-femur-${side}`)) <= 0.003, "the band runs through the bone");
    sound(view, `bone-femur-${side}`);
    sound(view, `lig-hip-iliofemoral-${side}`);
  }
  mirrored(view, "bone-femur-left");
  mirrored(view, "lig-hip-iliofemoral-left");
  view.dispose();
});
check("Breastbone: a flat plate 3.4 to 4.2 cm wide that ribs 2 to 7 and the chest muscles meet, and a tip joined to its end", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  const [plate, tip] = ["body", "xiphoid"].map((n) => asPart(view, `bone-sternum-${n}`));
  const [top, low] = [Math.max(...plate.points.map((p) => p.y)), Math.min(...plate.points.map((p) => p.y))];
  /* The slice at one height: where every edge of the shape crosses it. */
  const slice = (y) => {
    const { geometry, matrixWorld } = view.visualById.get("bone-sternum-body").mainMeshes[0];
    const at = (i) => new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, geometry.index.getX(i)).applyMatrix4(matrixWorld);
    const cut = [];
    for (let i = 0; i < geometry.index.count; i += 3) for (let k = 0; k < 3; k++) {
      const [a, b] = [at(i + k), at(i + ((k + 1) % 3))];
      if (a.y < y !== b.y < y) cut.push(a.lerp(b, (y - a.y) / (b.y - a.y)));
    }
    return cut;
  };
  /* At mid height, and still a plate two thirds of the way down. */
  for (const share of [0.5, 0.33]) {
    const middle = slice(low + (top - low) * share);
    assert.ok(spread(middle, "x") >= 0.034 && spread(middle, "x") <= 0.042, `${mm(spread(middle, "x"))} mm wide`);
    assert.ok(spread(middle, "z") < 0.015, "flat");
  }
  for (const side of ["left", "right"]) {
    const bars = pieces(view.visualById.get(`bone-costal-cartilage-true-${side}`)).sort((a, b) => b.middle.y - a.middle.y);
    bars.slice(1).forEach((bar, i) => assert.ok(gapOf(bar, plate) <= 0.003, `${side} rib ${i + 2}: ${mm(gapOf(bar, plate))} mm`));
    assert.ok(gapOf(asPart(view, `musc-pec-major-${side}`), plate) <= 0.005, `${side} chest muscle`);
  }
  assert.ok(gapOf(tip, plate) <= 0.001 || deepest(tip, plate) > 0, "the tip is loose");
  assert.ok(spread(tip.points, "y") <= 0.036 && Math.max(...tip.points.map((p) => p.z)) <= Math.max(...plate.points.map((p) => p.z)), "a short tip that does not stand out");
  assert.ok(plate.points.concat(tip.points).every((p) => (outsideSkin(p) ?? -1) <= 0));
  for (const n of ["body", "xiphoid"]) { sound(view, `bone-sternum-${n}`); assert.ok(closed(view.visualById.get(`bone-sternum-${n}`).mainMeshes[0].geometry)); }
  view.dispose();
});
check("Apron: from straight in front no bowel comes before it, and the belly muscles come before the apron", () => {
  const view = mount();
  view.scene.updateMatrixWorld(true);
  const apron = view.visualById.get("dig-greater-omentum").mainMeshes;
  const bowel = view.visuals.filter((v) => /^dig-(colon|jejunum|ileum|duodenum|cecum|rectum|mesentery)/.test(v.structure.id)).flatMap((v) => v.mainMeshes);
  const belly = muscles(view).flatMap((v) => v.mainMeshes);
  const ray = new THREE.Raycaster();
  const front = (x, y, meshes) => { ray.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)); return ray.intersectObjects(meshes, false)[0]?.point.z; };
  let [seen, torn, bare] = [0, 0, 0];
  for (let y = 0.93; y <= 1.13; y += 0.005) for (let x = -0.11; x <= 0.1101; x += 0.005) {
    const at = x + 0.0003;
    const own = front(at, y, apron);
    if (own === undefined || [[8, 0], [-8, 0], [0, 8], [0, -8], [5.7, 5.7], [-5.7, 5.7], [5.7, -5.7], [-5.7, -5.7]].some(([a, b]) => front(at + a / 1000, y + b / 1000, apron) === undefined)) continue;
    seen++;
    if ((front(at, y, bowel) ?? -1) > own) torn++;
    /* The thin white line between the two belly straps has no muscle to look for. */
    if (Math.abs(at) > 0.002 && !(front(at, y, belly) > own)) bare++;
  }
  console.log(`       ${seen} points, bowel first at ${torn}, apron before the muscle at ${bare}`);
  assert.ok(seen > 300);
  assert.deepEqual([torn, bare], [0, 0]);
  sound(view, "dig-greater-omentum");
  view.dispose();
  view.dispose();
});
/* A code for each skull bone's points to the hundredth of a millimetre, recorded on 1048d97f before its curves were kept. */
const SKULL_SHAPES = {
  "bone-frontal": "25eca3979735", "bone-parietal-left": "00f4c3f193c9", "bone-parietal-right": "7bc5d0147b8e",
  "bone-temporal-left": "2848075c9344", "bone-temporal-right": "ea52fb56aecc", "bone-occipital": "66c7d29674e3",
  "bone-sphenoid": "62154f3bef6e", "bone-zygomatic-left": "7bf0d6d819b6", "bone-zygomatic-right": "6a6b9edff7a3",
  "bone-maxilla": "a6a3c8275c5b", "bone-maxilla-left": "31663b5fa273", "bone-maxilla-right": "29991249b4ae", "bone-mandible": "a4c055b3dfe4",
};
check("Skull: exactly the same shapes, built quicker", () => {
  const from = performance.now();
  const built = Object.keys(SKULL_SHAPES).map((id) => [id, buildSkullBone(id)]);
  console.log(`       ${(performance.now() - from).toFixed(0)} ms for all skull bones, was 533`);
  assert.deepEqual(Object.fromEntries(built.map(([id, geo]) => [
    id, createHash("sha256").update([...geo.attributes.position.array].map((n) => n.toFixed(5)).join()).digest("hex").slice(0, 12),
  ])), SKULL_SHAPES);
});
check("New shapes are finite, face out and stay under the skin; the scene is no heavier", () => {
  const view = mount();
  for (const name of ["bone-scapula", "cart-shoulder-glenoid-labrum", "cart-hip-acetabular-labrum", "musc-rotator-cuff", "musc-rhomboids", "musc-serratus-anterior", "bone-costal-cartilage-true", "bone-costal-margin-false", ...Object.keys(HANDS).map((n) => `bone-${n}`), ...Object.keys(FEET).map((n) => `bone-${n}`)]) {
    for (const side of ["left", "right"]) {
      const v = view.visualById.get(`${name}-${side}`);
      const { geometry } = v.mainMeshes[0];
      assert.ok(geometry.attributes.position.array.every(Number.isFinite) && geometry.attributes.normal.array.every(Number.isFinite), `${name} ${side}`);
      assert.ok(volumeOf(geometry) > 0, `${name} ${side} is inside out`);
      for (const p of bodyPoints(v)) assert.ok((outsideSkin(p) ?? -1) <= 0.0001, `${name} ${side} is over the skin`);
    }
  }
  const weigh = (systems) => {
    view.setVisibleSystems(systems);
    let [draws, count] = [0, 0];
    view.scene.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh) { draws++; count += triangles(o.geometry); } });
    return [draws, count];
  };
  const bones = weigh(only("skeletal"));
  const whole = weigh(Object.fromEntries(ALL_SYSTEMS.map((s) => [s, true])));
  console.log(`       Skeleton: ${bones.join(" draws, ")} triangles (was 191, 191340); everything: ${whole.join(" draws, ")} (was 857, 590512)`);
  assert.ok(bones[0] <= 191 * 1.05 && bones[1] <= 191340 * 1.05 && whole[0] <= 857 * 1.05 && whole[1] <= 590512 * 1.05);
  /* 853 draws and 575000 triangles on 528ee283. */
  assert.ok(whole[0] <= 853 * 1.03 && whole[1] <= 575000 * 1.03);
  view.dispose();
  view.dispose();
});
check("Trunk from the front: muscle or breastbone comes first at 97% of points, and no organ moved more than 12 mm", () => {
  const view = mount();
  view.setViewMode("solid");
  view.setSelected(null);
  view.scene.updateMatrixWorld(true);
  const shown = view.visuals.filter((v) => v.group.visible && v.structure.system !== "integumentary");
  const owner = new Map(shown.flatMap((v) => v.mainMeshes.map((m) => [m, v.structure])));
  const meshes = [...owner.keys()].filter((m) => {
    const box = new THREE.Box3().setFromObject(m);
    return box.max.y > 1.02 && box.min.y < 1.34 && box.min.x < 0.14 && box.max.x > -0.14;
  });
  const ray = new THREE.Raycaster();
  let [good, all] = [0, 0];
  for (let y = 1.02; y <= 1.341; y += 0.008) {
    for (let x = -0.14; x <= 0.141; x += 0.007) {
      ray.set(new THREE.Vector3(x + 0.0004, y, 1), new THREE.Vector3(0, 0, -1));
      const first = owner.get(ray.intersectObjects(meshes, false)[0]?.object);
      all++;
      if (first?.system === "muscular" || first?.id.startsWith("bone-sternum")) good++;
    }
  }
  const share = (100 * good) / all;
  console.log(`       ${share.toFixed(1)}% of ${all} points, was 68.7%`);
  assert.ok(share >= 97, `${share.toFixed(1)}%`);
  const { organShape } = getStructureById("organ-liver");
  const raw = buildOrganShapeGeometry(organShape).attributes.position;
  const now = view.visualById.get("organ-liver").mainMeshes[0].geometry.attributes.position;
  const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < raw.count; i++) assert.ok(p.fromBufferAttribute(raw, i).distanceTo(q.fromBufferAttribute(now, i)) <= 0.01201);
  /* The same sum on commit e407d424d without the two doubles. */
  const total = shown.concat(view.visuals.filter((v) => v.structure.system === "integumentary")).reduce((sum, v) => sum + v.mainMeshes.reduce((n, m) => n + triangles(m.geometry), 0), 0);
  console.log(`       ${total} triangles in all visible parts, was 559276`);
  assert.ok(total <= 559276 * 1.05);
  view.dispose();
  view.dispose();
});
check("Solid: muscles hide what is behind them, and only thin over the picked part", () => {
  const view = mount();
  view.setViewMode("solid");
  view.setSelected(null);
  const get = (id) => view.visualById.get(id);
  const solid = (v) => v.targetOpacity === 1 && v.mainMaterial.depthWrite && v.mainMeshes.every((m) => m.renderOrder === 3);
  const allSolid = (why) => assert.deepEqual(muscles(view).filter((v) => !solid(v)).map((v) => v.structure.id), [], why);
  allSolid("nothing picked");
  assert.ok(get("dig-spleen").targetOpacity === 1 && get("dig-spleen").mainMaterial.depthWrite, "organs are solid too");
  assert.ok(get("skin-thorax-anterior").targetOpacity < 0.4 && !get("skin-thorax-anterior").mainMaterial.depthWrite, "skin stays see-through");
  /* Drawn first and writing depth, so a rib behind the chest fails the depth test: a ray from the front meets the chest first. */
  const chest = get("musc-pec-major-left");
  view.scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(0.09, 1.34, 1), new THREE.Vector3(0, 0, -1));
  const first = (v) => ray.intersectObjects(v.mainMeshes, false)[0]?.distance ?? Infinity;
  const ribs = view.visuals.filter((v) => v.isBreathingRib && first(v) < Infinity);
  assert.ok(ribs.length > 0, "a rib is behind the chest");
  for (const rib of ribs) {
    assert.ok(first(chest) < first(rib), rib.structure.id);
    assert.ok(chest.mainMeshes[0].renderOrder < rib.mainMeshes[0].renderOrder && rib.mainMaterial.depthTest, rib.structure.id);
  }

  let built = 0;
  const find = view.findCover;
  view.findCover = function (...args) { built++; return find.apply(this, args); };
  view.setSelected("art-aorta-arch");
  const thin = muscles(view).filter((v) => v.targetOpacity === 0.18);
  for (const side of ["left", "right"]) {
    const v = get(`musc-pec-major-${side}`);
    assert.ok(thin.includes(v) && !v.mainMaterial.depthWrite && v.mainMeshes[0].renderOrder > 4, `chest ${side} thins, drawn after the solid parts`);
    for (const part of ["gastrocnemius", "soleus", "forearm-flexors", "forearm-extensors", "hamstrings", "deltoid", "biceps-brachii", "gluteus-maximus", "rectus-femoris"]) {
      assert.ok(solid(get(`musc-${part}-${side}`)), `${part} ${side} stays solid`);
    }
  }
  console.log(`       thinned over the Aortic Arch: ${thin.map((v) => v.structure.id.slice(5)).filter((id) => !id.endsWith("-right")).join(", ")}`);
  for (let i = 0; i < 5; i++) view.tick(view.lastFrameMs + 16);
  view.setSelected("art-aorta-arch");
  view.setViewMode("peel");
  view.setViewMode("solid");
  assert.equal(built, 1, "the list is worked out once a pick");
  assert.equal(chest.targetOpacity, 0.18, "and kept through another view");
  view.setSelected("skin-thorax-anterior");
  allSolid("skin picked");
  view.setSelected("art-aorta-arch");
  view.setSelected(null);
  allSolid("cleared");
  assert.equal(built, 4);
  view.setSelected("musc-pec-major-left");
  allSolid("a surface muscle picked: nothing lies over it");
  view.setSelected("musc-pec-minor-left");
  assert.ok(chest.targetOpacity === 0.18 && solid(get("musc-pec-minor-left")), "a deep muscle picked: the one over it thins");
  view.dispose();
  view.dispose();
});
check("Solid: a click on the chest picks the chest, not a rib it hides", () => {
  const view = mount();
  view.setViewMode("solid");
  view.setSelected(null);
  view.camera.position.set(0.09, 1.34, 1);
  view.camera.lookAt(0.09, 1.34, 0);
  view.camera.updateMatrixWorld(true);
  view.scene.updateMatrixWorld(true);
  assert.equal(view.pickStructure(300, 360)?.structure.id, "musc-pec-major-left");
  view.dispose();
});
check("Side of the chest: from straight outside no rib comes before a muscle; the thigh muscles end narrow at the tendon", () => {
  const view = mount();
  try {
    view.scene.updateMatrixWorld(true);
    const near = (m) => { const box = new THREE.Box3().setFromObject(m); return box.max.y > 1.13 && box.min.y < 1.29 && box.max.z > -0.04 && box.min.z < 0.09; };
    const owner = new Map(view.visuals.filter((v) => v.structure.system === "muscular" || v.structure.system === "skeletal").flatMap((v) => v.mainMeshes.filter(near).map((m) => [m, v.structure])));
    /* The arm hangs in front of the chest from here. */
    const meshes = [...owner.keys()].filter((m) => !/upper_limb/.test(owner.get(m).region));
    const ray = new THREE.Raycaster();
    let [ribs, all] = [0, 0];
    for (const s of [1, -1]) for (let y = 1.14; y <= 1.28; y += 0.004) for (let z = -0.03; z <= 0.08; z += 0.004) {
      ray.set(new THREE.Vector3(s, y + 0.0003, z), new THREE.Vector3(-s, 0, 0));
      const first = owner.get(ray.intersectObjects(meshes, false)[0]?.object);
      all++;
      if (first?.system === "skeletal") ribs++;
    }
    console.log(`       rib first at ${ribs} of ${all} points`);
    assert.equal(ribs, 0);
    for (const side of ["left", "right"]) for (const n of ["lateralis", "medialis"]) {
      const muscle = bodyPoints(view.visualById.get(`musc-vastus-${n}-${side}`));
      const low = Math.min(...muscle.map((p) => p.y));
      const end = muscle.filter((p) => p.y < low + 0.002);
      assert.ok(end.length > 3 && spread(end, "x") <= 0.01 && spread(end, "z") <= 0.01, `vastus ${n} ends ${mm(spread(end, "x"))} by ${mm(spread(end, "z"))} mm wide`);
      const tendon = view.visualById.get(`musc-rectus-femoris-${side}`);
      for (const p of end) assert.ok(toSurface(p, tendon) <= 0.002 || holds(asPart(view, `musc-rectus-femoris-${side}`), p), `vastus ${n} ends ${mm(toSurface(p, tendon))} mm from the tendon`);
    }
  } finally {
    view.dispose();
  }
});
/* Each thigh muscle, the bones its upper and lower end sit on, and how many ends it has below. The front three end in the knee tendon instead. */
const THIGH_ENDS = {
  "rectus-femoris": [["ilium"], []], "vastus-lateralis": [["femur"], []], "vastus-medialis": [["femur"], []],
  hamstrings: [["ischium"], ["fibula", "tibia"]], sartorius: [["ilium"], ["tibia"]], gracilis: [["pubis"], ["tibia"]],
  "adductor-longus": [["pubis"], ["femur"]], "adductor-magnus": [["ischium"], ["femur"]],
};
check("Thigh: every muscle's ends sit on their bones, and none runs through a bone or the skin", () => {
  const view = mount();
  try {
    for (const side of ["left", "right"]) {
      const bone = Object.fromEntries(["ilium", "ischium", "pubis", "femur", "tibia", "fibula"].map((n) => [n, asPart(view, `bone-${n}-${side}`)]));
      for (const [name, [above, below]] of Object.entries(THIGH_ENDS)) {
        const id = `musc-${name}-${side}`;
        const muscle = asPart(view, id);
        sound(view, id);
        if (side === "left") mirrored(view, id);
        const ys = muscle.points.map((p) => p.y);
        const [low, high] = [Math.min(...ys), Math.max(...ys)];
        const upper = muscle.points.filter((p) => p.y > high - 0.006);
        /* The two hamstring tendons end at different heights. */
        const lower = muscle.points.filter((p) => p.y < low + (below.length > 1 ? 0.016 : 0.006));
        for (const [end, bones, word] of [[upper, above, "upper"], [lower, below, "lower"]]) for (const n of bones) {
          const gap = Math.min(...end.map((p) => toSurface(p, bone[n])));
          assert.ok(gap <= 0.0015, `${id}: ${word} end is ${mm(gap)} mm from the ${n}`);
        }
        for (const p of upper) assert.ok(Math.hypot(...["x", "z"].map((k) => p[k] - upper[0][k])) <= 0.016, `${id} is cut off broad at the top`);
        for (const p of muscle.points) {
          assert.ok((outsideSkin(p) ?? -1) <= -0.001, `${id} is ${mm(outsideSkin(p))} mm from the skin`);
          for (const [n, most] of [["femur", 0.0005], ["tibia", 0.001], ["fibula", 0.001], ["ilium", 0.004], ["ischium", 0.004], ["pubis", 0.004]]) {
            if (holds(bone[n], p)) assert.ok(toSurface(p, bone[n]) <= most, `${id} is ${mm(toSurface(p, bone[n]))} mm inside the ${n} at ${p.toArray().map(mm)}`);
          }
        }
      }
    }
  } finally {
    view.dispose();
  }
});
check("Side of the chest and waist: no rib or organ shows between the muscle sheets, and their seam is one clean line", () => {
  const view = mount();
  try {
    view.scene.updateMatrixWorld(true);
    const near = (m) => { const box = new THREE.Box3().setFromObject(m); return box.max.y > 1.05 && box.min.y < 1.29; };
    /* All but the skin, and the arm, which hangs in front of the chest from here. */
    const parts = view.visuals.filter((v) => v.group.visible && v.structure.system !== "integumentary" && !/upper_limb/.test(v.structure.region));
    const owner = new Map(parts.flatMap((v) => v.mainMeshes.filter(near).map((m) => [m, v.structure])));
    const meshes = [...owner.keys()];
    const ray = new THREE.Raycaster();
    const shown = new Map();
    let all = 0;
    for (const s of [1, -1]) for (const degrees of [75, 90, 105]) {
      const a = degrees * Math.PI / 180;
      const from = new THREE.Vector3(s * Math.sin(a), 0, Math.cos(a));
      const across = new THREE.Vector3(s * Math.cos(a), 0, -Math.sin(a));
      for (let k = -0.06; k <= 0.06; k += 0.005) {
        let flank = false;
        for (let y = 1.28; y >= 1.06; y -= 0.005) {
          ray.set(from.clone().addScaledVector(across, k).setY(y + 0.0003), from.clone().negate());
          const first = owner.get(ray.intersectObjects(meshes, false)[0]?.object);
          all++;
          if (first?.system !== "muscular") shown.set(first?.id ?? "nothing", (shown.get(first?.id ?? "nothing") ?? 0) + 1);
          if (first?.id.startsWith("musc-external-oblique")) flank = true;
          else assert.ok(!flank || !first?.id.startsWith("musc-serratus"), `the rib muscle comes out through the side belly muscle at height ${mm(y)}, ${degrees} degrees`);
        }
      }
    }
    console.log(`       ${all} points; not muscle: ${[...shown].map(([id, n]) => `${id} ${n}`).join(", ") || "none"}`);
    assert.equal(shown.size, 0, [...shown.keys()].join(", "));
  } finally {
    view.dispose();
  }
});
check("Thigh and chest side: every shape and material is freed exactly once, and no frame is left waiting", () => {
  const waiting = frames.size;
  const view = mount();
  const freed = new Map();
  try {
    assert.equal(frames.size, waiting + 1);
    const names = [...Object.keys(THIGH_ENDS), "tensor-fasciae-latae", "serratus-anterior", "external-oblique"];
    for (const side of ["left", "right"]) for (const n of names) view.visualById.get(`musc-${n}-${side}`).group.traverse((o) => {
      for (const resource of [o.geometry, o.material].flat()) {
        if (!resource || freed.has(resource)) continue;
        freed.set(resource, 0);
        resource.addEventListener("dispose", () => freed.set(resource, freed.get(resource) + 1));
      }
    });
  } finally {
    view.dispose();
    view.dispose();
  }
  assert.ok(freed.size >= 44, `${freed.size} shapes and materials`);
  assert.ok([...freed.values()].every((n) => n === 1), `freed ${[...new Set(freed.values())].join(" and ")} times`);
  assert.equal(frames.size, waiting);
});
/* Every fixed point's distance from the skin outline, to a thousandth of a millimetre, recorded on 25d014cbb. */
const OUTLINE = "9925be639449";
const TRUNK_SKIN = ["cranial-scalp", "facial-epidermis", "cervical-platysma", "thorax-anterior", "abdominal-wall", "dorsal-thoracolumbar", "pelvic-gluteal"].map((n) => `skin-${n}`);
const LIMB_SKIN = ["shoulder", "upper-limb", "forearm", "thigh", "lower-limb", "leg-shin-calf"].map((n) => `skin-${n}`);
check("Skin: the body outline that the muscles are fitted under has not moved", () => {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const off = Array.from({ length: 500 }, () => outsideSkin(new THREE.Vector3(next() * 0.7 - 0.35, next() * 1.75, next() * 0.36 - 0.18))?.toFixed(6) ?? "none");
  assert.equal(createHash("sha256").update(off.join()).digest("hex").slice(0, 12), OUTLINE);
});
check("Skin alone covers the body: 97% from the front and from the back", () => {
  const view = mount();
  try {
    view.setVisibleSystems(only("integumentary"));
    view.scene.updateMatrixWorld(true);
    const meshes = view.visuals.filter((v) => v.group.visible).flatMap((v) => v.mainMeshes);
    const ray = new THREE.Raycaster();
    const p = new THREE.Vector3();
    /* From straight in front or behind: where the outline starts, or null beside the body. */
    const outline = (x, y, face) => {
      for (let z = 0.16; z > -0.16; z -= 0.004) if ((outsideSkin(p.set(x, y, z * face)) ?? 1) <= 0) return z * face;
      return null;
    };
    const shares = [1, -1].map((face) => {
      let [covered, all] = [0, 0];
      for (let y = 0.112; y < 1.745; y += 0.012) for (let x = -0.33; x <= 0.331; x += 0.012) {
        if (y < 0.88 && Math.abs(x) > 0.26) continue;
        const at = outline(x, y, face);
        if (at === null || [[0.008, 0], [-0.008, 0], [0, 0.008], [0, -0.008]].some(([a, b]) => outline(x + a, y + b, face) === null)) continue;
        all++;
        ray.set(new THREE.Vector3(x + 0.0003, y, face), new THREE.Vector3(0, 0, -face));
        const hit = ray.intersectObjects(meshes, false)[0];
        /* The skin on this side, not the far side seen through a hole. */
        if (hit && (hit.point.z - at) * face > -0.012) covered++;
      }
      return (100 * covered) / all;
    });
    console.log(`       front ${shares[0].toFixed(1)}%, back ${shares[1].toFixed(1)}%`);
    assert.ok(Math.min(...shares) >= 97);
  } finally {
    view.dispose();
  }
});
check("Skin: every sheet and sleeve lies on the outline, is closed, faces out and matches the other side", () => {
  const view = mount();
  try {
    for (const id of [...TRUNK_SKIN, ...LIMB_SKIN.flatMap((n) => [`${n}-left`, `${n}-right`])]) {
      const points = bodyPoints(view.visualById.get(id));
      for (const p of points) {
        const off = outsideSkin(p);
        assert.ok(off !== null && off >= -0.001 && off <= 0.003, `${id} is ${mm(off)} mm off the skin at ${p.toArray().map(mm)}`);
      }
      sound(view, id);
      const { index } = view.visualById.get(id).mainMeshes[0].geometry;
      const edges = new Map();
      for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) {
        const edge = [index.getX(i + k), index.getX(i + ((k + 1) % 3))].sort((a, b) => a - b).join();
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
      assert.ok([...edges.values()].every((n) => n === 2), `${id} has a hole`);
      if (id.endsWith("-left")) mirrored(view, id);
      else if (TRUNK_SKIN.includes(id)) for (const p of points) assert.ok(points.some((q) => Math.hypot(p.x + q.x, p.y - q.y, p.z - q.z) < 0.0005), `${id}: the sides differ`);
    }
  } finally {
    view.dispose();
  }
});
check("Skin: neighbours meet within 4 mm", () => {
  const view = mount();
  try {
    const get = (id) => view.visualById.get(`skin-${id}`);
    const meets = (a, picked, others) => {
      const edge = picked(bodyPoints(get(a)));
      assert.ok(edge.length > 4, `${a}: no edge to test`);
      for (const p of edge) {
        const gap = Math.min(...others.map((b) => toSurface(p, get(b))));
        assert.ok(gap <= 0.004, `${a} is ${mm(gap)} mm from ${others.join(" and ")} at ${p.toArray().map(mm)}`);
      }
    };
    const low = (points) => { const y = Math.min(...points.map((p) => p.y)); return points.filter((p) => p.y < y + 0.0025); };
    meets("cranial-scalp", (ps) => ps.filter((p) => p.z > 0.01 && p.y < 1.687), ["facial-epidermis"]);
    meets("facial-epidermis", (ps) => ps.filter((p) => p.z < -0.004), ["cranial-scalp", "dorsal-thoracolumbar"]);
    meets("facial-epidermis", low, ["cervical-platysma"]);
    meets("cranial-scalp", low, ["dorsal-thoracolumbar"]);
    meets("cervical-platysma", low, ["thorax-anterior"]);
    meets("cervical-platysma", (ps) => ps.filter((p) => p.z < 0), ["dorsal-thoracolumbar"]);
    meets("thorax-anterior", low, ["abdominal-wall"]);
    meets("dorsal-thoracolumbar", low, ["pelvic-gluteal"]);
    meets("abdominal-wall", (ps) => ps.filter((p) => p.z < 0 && p.y > 0.9), ["pelvic-gluteal", "dorsal-thoracolumbar"]);
    /* Right down the sides, head to seat, the front and the back sheet share one edge. */
    const rims = (names) => names.flatMap((n) => {
      const { position } = get(n).mainMeshes[0].geometry.attributes;
      const across = n === "facial-epidermis" ? 25 : 21;
      return Array.from({ length: position.count / 2 / across }, (_, j) => new THREE.Vector3().fromBufferAttribute(position, j * across));
    });
    const behind = ["dorsal-thoracolumbar", "pelvic-gluteal"];
    for (const p of rims(["thorax-anterior", "abdominal-wall"])) if (p.y > 0.9 && (p.y < 1.28 || p.y > 1.45)) {
      const gap = Math.min(...behind.map((n) => toSurface(p, get(n))));
      assert.ok(gap <= 0.004, `front and back are ${mm(gap)} mm apart at the side, at ${p.toArray().map(mm)}`);
    }
    /* The first row of a sleeve is its top edge, where the limb leaves the trunk. */
    const top = (columns) => (points) => points.slice(0, columns + 1);
    meets("upper-limb-left", top(22), ["thorax-anterior", "dorsal-thoracolumbar", "shoulder-left"]);
    meets("lower-limb-left", top(18), ["abdominal-wall", "pelvic-gluteal"]);
    meets("thigh-left", top(18), ["abdominal-wall", "pelvic-gluteal"]);
    meets("shoulder-left", low, ["upper-limb-left"]);
    meets("shoulder-left", (ps) => ps, ["upper-limb-left", "thorax-anterior", "dorsal-thoracolumbar"]);
  } finally {
    view.dispose();
  }
});
check("Face: flat muscles on the bone that meet at the mouth, a jaw muscle from arch to corner, a neck sheet from jaw to collarbone", () => {
  const view = mount();
  try {
    view.scene.updateMatrixWorld(true);
    const get = (id) => view.visualById.get(id);
    const bones = SKULL.map((id) => asPart(view, id));
    const ray = new THREE.Raycaster();
    for (const side of ["left", "right"]) {
      const s = side === "left" ? 1 : -1;
      const ids = ["orbicularis-oculi", "zygomaticus-major", "buccinator", "masseter", "platysma"].map((n) => `musc-${n}-${side}`).concat("musc-orbicularis-oris");
      for (const id of ids) {
        sound(view, id);
        assert.ok(closed(get(id).mainMeshes[0].geometry), `${id} has a hole`);
        if (side === "left" && id.endsWith("-left")) mirrored(view, id);
        for (const p of bodyPoints(get(id))) {
          assert.ok((outsideSkin(p) ?? -1) <= 0, `${id} is over the skin`);
          for (const [i, bone] of bones.entries()) if (holds(bone, p)) assert.ok(toSurface(p, bone) <= 0.002, `${id} is ${mm(toSurface(p, bone))} mm inside ${SKULL[i]} at ${p.toArray().map(mm)}`);
        }
      }
      const [eye, strap, cheek, jaw, neck, mouth] = ids.map((id) => asPart(view, id));
      /* Straight through the ring: no thicker than 5 mm anywhere, and wider towards the temple. */
      const through = (x, y) => { ray.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)); return ray.intersectObjects(eye.mainMeshes, false).map((h) => h.distance); };
      const across = { in: 0, out: 0 };
      for (let d = 0.008; d < 0.034; d += 0.0005) for (const [way, dx] of [["out", d], ["in", -d]]) {
        const hits = through(s * (EYE_RING.x + dx), EYE_RING.y);
        if (hits.length) across[way]++;
        if (hits.length > 1) assert.ok((hits.at(-1) - hits[0]) * 0.6 <= 0.005, "the eye muscle is a hoop");
      }
      assert.ok(across.out > across.in * 1.2 && across.in >= 8, `eye muscle ${across.in} and ${across.out} half millimetres wide`);
      for (const p of eye.points) assert.ok(toSurface(p, eye) < 1e-6 && Math.min(...eye.points.filter((q) => Math.abs(q.z - p.z) < 0.02).map((q) => (q === p ? 1 : q.distanceTo(p)))) <= 0.005);
      assert.ok(gapOf(strap, mouth) <= 0.002 && gapOf(cheek, mouth) <= 0.002 && gapOf(strap, cheek) <= 0.002, `strap, cheek and mouth: ${[gapOf(strap, mouth), gapOf(cheek, mouth), gapOf(strap, cheek)].map(mm)} mm`);
      assert.ok(gapOf(strap, bones[SKULL.indexOf(`bone-zygomatic-${side}`)]) <= 0.003, "the strap starts at the cheekbone");
      const mandible = bones[SKULL.indexOf("bone-mandible")];
      assert.ok(gapOf(jaw, mandible) <= 0.002 && Math.min(...["zygomatic", "temporal"].map((n) => gapOf(jaw, bones[SKULL.indexOf(`bone-${n}-${side}`)]))) <= 0.003, "the jaw muscle runs from arch to jaw");
      assert.ok(spread(jaw.points, "z") > 0.03 && spread(jaw.points, "y") > 0.045, "a block, not a cord");
      assert.ok(gapOf(neck, mandible) <= 0.003, `neck sheet is ${mm(gapOf(neck, mandible))} mm from the jaw`);
      const width = (y) => spread(neck.points.filter((p) => Math.abs(p.y - y) < 0.006), "x");
      assert.ok(width(1.43) > width(1.52) * 1.4 && Math.min(...neck.points.map((p) => p.y)) < 1.408, "wider at the collarbone, and past it");
      assert.ok(Math.min(...neck.points.filter((p) => p.y > 1.53).map((p) => Math.abs(p.x))) < 0.006, "the two sides nearly meet under the chin");
    }
  } finally {
    view.dispose();
  }
});
check("A drawer over the view: the body is centred beside it, picking still hits, closing clears it", () => {
  assert.equal(drawerShift(700, { left: 0, right: 0 }), 0);
  assert.equal(drawerShift(700, { left: 288, right: 0 }), -144);
  assert.equal(drawerShift(700, { left: 0, right: 320 }), 160);
  assert.equal(drawerShift(300, { left: 288, right: 0 }), 0, "no room beside it: leave the body where it is");
  assert.equal(freeWidth(700, { left: 288, right: 0 }), 412);
  assert.deepEqual(drawerCover(700, { left: true, right: false }), { left: 288, right: 0 });
  assert.deepEqual(drawerCover(1200, { left: true, right: true }), { left: 0, right: 0 }, "side by side, nothing is covered");
  assert.deepEqual(drawerCover(400, { left: true, right: false }), { left: 0, right: 0 });
  const view = mount();
  const chest = new THREE.Vector3(0, 1.3, 0.1);
  const pixel = () => {
    view.tick(view.lastFrameMs + 16);
    const p = chest.clone().project(view.camera);
    return [(p.x + 1) * 300, (1 - p.y) * 360];
  };
  assert.ok(Math.abs(pixel()[0] - 300) < 1);
  view.setDrawerCover({ left: 288, right: 0 });
  const [x, y] = pixel();
  assert.ok(Math.abs(x - 444) < 1, `body at ${x}, the free middle is 444`);
  /* The camera looks straight at the middle, so the point under the pointer is on the middle line. */
  view.pointerNdc.set(x / 300 - 1, 1 - y / 360);
  view.raycaster.setFromCamera(view.pointerNdc, view.camera);
  assert.ok(view.raycaster.ray.distanceToPoint(chest) < 1e-3, "the pointer's ray goes through what is drawn there");
  assert.ok(view.pickStructure(x, y), "and picks it");
  view.container.clientWidth = 1200;
  view.setDrawerCover({ left: 0, right: 0 });
  view.handleResize();
  assert.ok(!view.camera.view?.enabled, "no shift left behind");
  view.dispose();
});
check("An arrow key after a far scroll brings its row into view, though it is not drawn yet", () => {
  const waiting = [];
  const real = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame];
  globalThis.requestAnimationFrame = (f) => waiting.push(f);
  globalThis.cancelAnimationFrame = () => { waiting.length = 0; };
  /* A windowed list: rows are 60 px, only those near the scroll position exist, and they are drawn a frame late. */
  const ROW = 60, COUNT = 330, VIEW = 260;
  const makeList = (at) => {
    let first = 0;
    const list = {
      clientHeight: VIEW, scrollHeight: COUNT * 50, scrollTop: at,
      draw() { first = Math.max(0, Math.floor(list.scrollTop / ROW) - 8); },
      getBoundingClientRect: () => ({ top: 0 }),
      row: (i) => ({
        dataset: { index: String(i) },
        getBoundingClientRect: () => ({ top: i * ROW - list.scrollTop }),
        scrollIntoView() { list.scrollTop = Math.min(i * ROW, Math.max(list.scrollTop, (i + 1) * ROW - VIEW)); },
      }),
      querySelector(q) {
        const i = q.match(/"(\d+)"/)?.[1];
        if (i === undefined) return list.row(first);
        return +i >= first && +i < first + 21 ? list.row(+i) : null;
      },
    };
    list.draw();
    return list;
  };
  try {
    for (const [at, row] of [[15000, 4], [0, 200], [0, 2]]) {
      const list = makeList(at);
      bringRowIntoView(list, row, COUNT);
      while (waiting.length) { list.draw(); waiting.shift()(); }
      assert.ok(row * ROW >= list.scrollTop && (row + 1) * ROW <= list.scrollTop + VIEW, `row ${row} from ${at}: scrolled to ${list.scrollTop}`);
    }
    const cancel = bringRowIntoView(makeList(15000), 4, COUNT);
    cancel();
    assert.equal(waiting.length, 0, "a newer key press cancels the older search");
  } finally {
    [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = real;
  }
  assert.match(readFileSync(PAGE_PATH, "utf8"), /bringRowIntoView\(resultsScrollRef\.current, row, filteredStructures\.length\)/);
});
check("Independent views release each slice resource and frame exactly once", () => {
  const other = mount();
  stage.setLayerPeelDepth(5);
  assert.equal(other.layerPeelDepth, 0);
  assert.equal(other.physiology.paused, false);
  const counts = new Map();
  stage.sliceRig.root.traverse(obj => {
    for (const resource of [obj.geometry, obj.material]) {
      if (!resource || counts.has(resource)) continue;
      counts.set(resource, 0);
      resource.addEventListener("dispose", () => counts.set(resource, counts.get(resource)+1));
    }
  });
  stage.dispose();
  stage.dispose();
  assert.ok(counts.size && [...counts.values()].every(n => n === 1));
  assert.deepEqual([...frames], [other.tick]);
  other.dispose();
  assert.equal(frames.size, 0);
});

check("A 3D view that cannot start shows the restart banner, which stays until a stage exists", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  assert.match(
    src,
    /try \{\s*stage = new AnatomyStage\(container, \{[^}]*\}\);\s*\} catch \{[^}]*setContextLost\(true\);\s*return;\s*\}\s*stageRef\.current = stage;\s*setContextLost\(false\);/,
    "building the stage must be caught, raise the banner and stop; only a built stage clears it",
  );
  const restart = src.match(/const handleRestartStage = \(\) => \{([\s\S]*?)\n\s*\};/);
  assert.ok(restart, "handleRestartStage must exist");
  assert.match(restart[1], /setStageEpoch\(/);
  assert.doesNotMatch(restart[1], /setContextLost/, "restart must not clear the banner before a stage exists");
});

// 13. Camera presets
check("CAMERA_PRESETS has all 6 expected presets with valid finite coordinates", () => {
  assert.ok(Array.isArray(CAMERA_PRESETS), "CAMERA_PRESETS must be an array");
  const ids = new Set(CAMERA_PRESETS.map((p) => p.id));
  for (const presetId of EXPECTED_PRESETS) {
    assert.ok(ids.has(presetId), `CAMERA_PRESETS missing "${presetId}"`);
  }
  for (const p of CAMERA_PRESETS) {
    assert.ok(typeof p.label === "string" && p.label.trim().length > 0, `${p.id}: empty label`);
    assert.ok(isFiniteVec3(p.position), `${p.id}: invalid position`);
    assert.ok(isFiniteVec3(p.target), `${p.id}: invalid target`);
  }
});

console.log("──────────────────────────────────────────────────────");
const counts = getSystemCounts();
console.log(
  `Structures: ${ALL_ANATOMY_STRUCTURES.length} across ${ALL_SYSTEMS.length} systems | Body segments: ${ADULT_BODY_SEGMENTS.length} | Camera presets: ${CAMERA_PRESETS.length} | Clinical presets: ${ANATOMY_PRESETS.length}`
);
console.log(
  `Per-system: ${ALL_SYSTEMS.map((s) => `${s}=${counts[s]}`).join(", ")}`
);
console.log(
  failed === 0
    ? `All ${passed} checks passed.`
    : `${failed} failed, ${passed} passed.`
);

process.exit(failed === 0 ? 0 : 1);
