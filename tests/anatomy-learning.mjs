#!/usr/bin/env node
/**
 * Standalone unit & dataset integrity test suite for Human Anatomy 3D (`/anatomy`).
 *
 * Run with:
 *   node tests/anatomy-learning.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ALL_ANATOMY_STRUCTURES,
  ADULT_BODY_SEGMENTS,
  ANATOMY_BY_ID,
  ANATOMY_RESEARCH_REPORT_ID,
  CAMERA_PRESETS,
  ROADMAP_RESEARCH_REPORT_ID,
  SYSTEM_META,
  getConnectedStructures,
  getStructureBounds,
  getStructureById,
  getStructuresBySystem,
  getSystemCounts,
  searchAnatomyStructures,
} from "../src/features/anatomy/catalog.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const INDEX_PATH = join(ROOT, "src", "features", "anatomy", "index.ts");
const PAGE_PATH = join(ROOT, "src", "features", "anatomy", "AnatomyPage.tsx");

const EXPECTED_SYSTEMS = [
  "arterial",
  "venous",
  "pulmonary",
  "cns",
  "peripheral",
  "autonomic",
  "organ",
];

const SYSTEM_MINIMUMS = {
  arterial: 20,
  venous: 18,
  pulmonary: 4,
  cns: 15,
  peripheral: 15,
  autonomic: 4,
  organ: 8,
};

const EXPECTED_PRESETS = [
  "full_body",
  "head_brain",
  "heart_thorax",
  "abdomen_pelvis",
  "arm_plexus",
  "leg_sciatic",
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

console.log("\nHuman Anatomy 3D — Suite Check");
console.log("──────────────────────────────");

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

check("AnatomyPage.tsx stops wheel propagation and wires floating research tabs", () => {
  const src = readFileSync(PAGE_PATH, "utf8");
  const wheelMatches = src.match(/onWheel=\{\(e\)\s*=>\s*e\.stopPropagation\(\)\}/g) ?? [];
  assert.ok(wheelMatches.length >= 3, `expected >= 3 onWheel stopPropagation handlers, found ${wheelMatches.length}`);
  assert.match(src, /data-anatomy-explorer/, "must include left explorer drawer");
  assert.match(src, /data-anatomy-explainer/, "must include right explainer drawer");
  assert.match(src, /ANATOMY_RESEARCH_REPORT_ID/, "must wire ANATOMY_RESEARCH_REPORT_ID");
  assert.match(src, /ROADMAP_RESEARCH_REPORT_ID/, "must wire ROADMAP_RESEARCH_REPORT_ID");
  assert.match(src, /openFloatPaper|useFloat/, "must integrate with Builder floating research papers");
  assert.equal(ANATOMY_RESEARCH_REPORT_ID, "anatomy-vascular-nervous");
  assert.equal(ROADMAP_RESEARCH_REPORT_ID, "learning-models-roadmap");
});

// 2. Dataset size & system representation
check("Total structure count >= 70 and every system meets minimum coverage", () => {
  assert.ok(
    ALL_ANATOMY_STRUCTURES.length >= 70,
    `expected >= 70 structures, got ${ALL_ANATOMY_STRUCTURES.length}`
  );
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

// 4. Text completeness, physiological metadata & styling
check("Every structure has complete descriptions, valid hex color, and positive radiusMm", () => {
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
  }
});

// 5. Coordinate bounds & bounding radius
check("Every structure has >= 2 finite points inside 1.75m adult bounds with non-zero radius", () => {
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

// 8. Search & connectivity behavior
check("Search and connectivity helpers return expected key structures", () => {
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
  assert.ok(
    aorta.some((s) => s.system === "arterial"),
    'searching "aorta" should return arterial structures'
  );

  const heartPartners = getConnectedStructures("organ-heart");
  assert.ok(
    heartPartners.length >= 2,
    `getConnectedStructures("organ-heart") should return cardiac vessels/nerves (found ${heartPartners.length})`
  );
});

// 9. Adult body shell segments
check("ADULT_BODY_SEGMENTS has >= 14 valid finite segments inside 1.75m bounds", () => {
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

// 10. Camera presets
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

console.log("──────────────────────────────");
console.log(
  `Structures: ${ALL_ANATOMY_STRUCTURES.length} | Body segments: ${ADULT_BODY_SEGMENTS.length} | Presets: ${CAMERA_PRESETS.length}`
);
console.log(
  failed === 0
    ? `All ${passed} checks passed.`
    : `${failed} failed, ${passed} passed.`
);

process.exit(failed === 0 ? 0 : 1);
