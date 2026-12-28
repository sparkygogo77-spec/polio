#!/usr/bin/env node
/**
 * Unit & verification test suite for the Learning Studio & GLB Foundry.
 *
 * Pure Node ESM (no Playwright required). Transpiles `src/features/learning/catalog.ts`
 * in-memory with TypeScript and imports it via a `data:` URL, checks route splitting
 * and pure-data hygiene, validates all live modules & 12 future concept blueprints,
 * runs `agents/round-check.mjs` on both standalone GLBs, and verifies both 4-view
 * contact sheet PNGs on disk.
 *
 * Usage (from work-learn-studio):
 *   node tests/learning-hub.mjs
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const WORKSPACE_ROOT = path.resolve(REPO_ROOT, "..");

const LEARNING_DIR = path.join(REPO_ROOT, "src", "features", "learning");
const INDEX_PATH = path.join(LEARNING_DIR, "index.ts");
const PAGE_PATH = path.join(LEARNING_DIR, "LearningHubPage.tsx");
const CATALOG_PATH = path.join(LEARNING_DIR, "catalog.ts");
const ROUND_CHECK = path.join(WORKSPACE_ROOT, "agents", "round-check.mjs");

const ANATOMY_GLB = "C:/Users/Josh/Documents/LanternLive/learning-models/anatomy/adult_body_vascular_nervous_v1.glb";
const OCMAP_GLB = "C:/Users/Josh/Documents/LanternLive/learning-models/ocmap/orange_county_terrain_v1.glb";

const ANATOMY_SHOT = path.join(
  WORKSPACE_ROOT,
  "handovers",
  "open",
  "shots",
  "learning-models",
  "adult_body_vascular_nervous_v1_4view.png",
);
const OCMAP_SHOT = path.join(
  WORKSPACE_ROOT,
  "handovers",
  "open",
  "shots",
  "learning-models",
  "orange_county_terrain_v1_4view.png",
);

const REQUIRED_LIVE_ROUTES = ["/anatomy", "/oc-map", "/helix", "/research"];
const REQUIRED_DOMAINS = [
  "Biology & Medicine",
  "Earth & Space",
  "Engineering & Physics",
  "History & Civic Systems",
];
const PLACEHOLDER_RE = /\b(lorem|ipsum|todo|tbd|placeholder)\b/i;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MIN_PNG_BYTES = 20 * 1024;

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    const detail = fn();
    passed += 1;
    console.log(`  ok   ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    failed += 1;
    console.log(` FAIL  ${name} — ${err?.message || String(err)}`);
  }
}

async function checkAsync(name, fn) {
  try {
    const detail = await fn();
    passed += 1;
    console.log(`  ok   ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    failed += 1;
    console.log(` FAIL  ${name} — ${err?.message || String(err)}`);
  }
}

/** Strip JS/TS comments so prose comments don't trigger browser-global regexes. */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\r\n]*/g, "");
}

/** Load and evaluate a standalone TypeScript module in-memory via data URL. */
async function loadCatalogModule(tsPath) {
  const source = fs.readFileSync(tsPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      isolatedModules: true,
    },
    fileName: tsPath,
  });
  if (transpiled.diagnostics?.length) {
    const msgs = transpiled.diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    throw new Error(`TypeScript transpile diagnostics: ${msgs.join("; ")}`);
  }
  const encoded = Buffer.from(transpiled.outputText, "utf8").toString("base64");
  return import(`data:text/javascript;base64,${encoded}`);
}

console.log("Learning Studio & GLB Foundry — verification suite\n");

// 1. src/features/learning/index.ts
check("1. learning/index.ts defines /learn and lazy-loads LearningHubPage with ssr: false", () => {
  assert.ok(fs.existsSync(INDEX_PATH), `Missing file: ${INDEX_PATH}`);
  const src = fs.readFileSync(INDEX_PATH, "utf8");
  assert.match(src, /["']\/learn["']/, "Route /learn not defined in index.ts");
  assert.match(src, /from\s+["']next\/dynamic["']/, "Missing next/dynamic import in index.ts");
  assert.match(
    src,
    /dynamic[\s\S]*?import\(\s*["']\.\/LearningHubPage["']\s*\)[\s\S]*?ssr\s*:\s*false/,
    "LearningHubPage must be lazy-loaded via next/dynamic(..., { ssr: false })",
  );
  return "/learn + dynamic(ssr: false)";
});

// 2. src/features/learning/LearningHubPage.tsx
check("2. LearningHubPage.tsx guards wheel propagation and wires openPage + floating paper", () => {
  assert.ok(fs.existsSync(PAGE_PATH), `Missing file: ${PAGE_PATH}`);
  const src = fs.readFileSync(PAGE_PATH, "utf8");
  assert.match(
    src,
    /onWheel\s*=\s*\{[\s\S]{0,80}stopPropagation\s*\(/,
    "Missing onWheel stopPropagation handler in LearningHubPage.tsx",
  );
  assert.match(src, /\bopenPage\b/, "Missing openPage wiring in LearningHubPage.tsx");
  assert.match(
    src,
    /\bopenFloatPaper\b|\buseFloat\.setState\b/,
    "Missing Research floating paper wiring (openFloatPaper / useFloat.setState)",
  );
  return "onWheel + openPage + float paper";
});

// 3. src/features/learning/catalog.ts pure data check
check("3. catalog.ts contains zero browser globals (window., document., localStorage.)", () => {
  assert.ok(fs.existsSync(CATALOG_PATH), `Missing file: ${CATALOG_PATH}`);
  const raw = fs.readFileSync(CATALOG_PATH, "utf8");
  const code = stripComments(raw);
  const badHits = [];
  for (const [label, re] of [
    ["window.", /\bwindow\s*\./],
    ["document.", /\bdocument\s*\./],
    ["localStorage.", /\blocalStorage\s*\./],
  ]) {
    if (re.test(code)) badHits.push(label);
  }
  assert.equal(badHits.length, 0, `Forbidden browser globals in catalog.ts: ${badHits.join(", ")}`);
  return "pure data module";
});

// Load catalog module via TypeScript in-memory transpile
let catalog = null;
await checkAsync("3b. catalog.ts transpiles and imports cleanly via TypeScript in-memory", async () => {
  assert.ok(fs.existsSync(CATALOG_PATH), `Missing file: ${CATALOG_PATH}`);
  catalog = await loadCatalogModule(CATALOG_PATH);
  assert.ok(Array.isArray(catalog.LIVE_LEARNING_MODULES), "LIVE_LEARNING_MODULES must be exported as an array");
  assert.ok(Array.isArray(catalog.FUTURE_LEARNING_CONCEPTS), "FUTURE_LEARNING_CONCEPTS must be exported as an array");
  assert.equal(typeof catalog.formatCoordinatorBrief, "function", "formatCoordinatorBrief must be exported as a function");
  return `${catalog.LIVE_LEARNING_MODULES.length} live, ${catalog.FUTURE_LEARNING_CONCEPTS.length} concepts`;
});

// 4. LIVE_LEARNING_MODULES
check("4. LIVE_LEARNING_MODULES covers all 4 live routes with reportId, highlights, description", () => {
  assert.ok(catalog, "catalog module did not load");
  const mods = catalog.LIVE_LEARNING_MODULES;
  const routes = mods.map((m) => m.route ?? m.href ?? m.path);
  for (const req of REQUIRED_LIVE_ROUTES) {
    assert.ok(
      routes.includes(req),
      `Missing live module for route ${req} (found: ${JSON.stringify(routes)})`,
    );
  }
  for (const mod of mods) {
    const label = mod.id ?? mod.title ?? mod.route ?? "unknown";
    assert.equal(typeof mod.reportId, "string", `${label}: reportId must be a string`);
    assert.ok(mod.reportId.trim().length > 0, `${label}: reportId must be non-empty`);
    assert.ok(Array.isArray(mod.highlights) && mod.highlights.length > 0, `${label}: highlights must be a non-empty array`);
    for (const h of mod.highlights) {
      assert.ok(typeof h === "string" && h.trim().length > 0, `${label}: empty highlight entry`);
    }
    assert.equal(typeof mod.description, "string", `${label}: description must be a string`);
    assert.ok(mod.description.trim().length > 0, `${label}: description must be non-empty`);
  }
  return REQUIRED_LIVE_ROUTES.join(", ");
});

// 5. FUTURE_LEARNING_CONCEPTS
check("5. FUTURE_LEARNING_CONCEPTS has 12 unique concepts across 4 domains with valid https:// sources", () => {
  assert.ok(catalog, "catalog module did not load");
  const concepts = catalog.FUTURE_LEARNING_CONCEPTS;
  assert.equal(concepts.length, 12, `Expected exactly 12 concepts, got ${concepts.length}`);

  const ids = new Set();
  const domainsFound = new Set();

  for (const c of concepts) {
    assert.ok(typeof c.id === "string" && c.id.trim().length > 0, "Concept missing id");
    assert.ok(!ids.has(c.id), `Duplicate concept id: ${c.id}`);
    ids.add(c.id);

    assert.ok(
      REQUIRED_DOMAINS.includes(c.domain),
      `${c.id}: unexpected domain "${c.domain}"`,
    );
    domainsFound.add(c.domain);

    // Zero placeholder text anywhere in the concept JSON
    const serialized = JSON.stringify(c);
    const match = serialized.match(PLACEHOLDER_RE);
    assert.equal(match, null, `${c.id}: placeholder text detected ("${match?.[0]}")`);

    assert.ok(
      Array.isArray(c.interactiveLines) && c.interactiveLines.length >= 3,
      `${c.id}: expected >= 3 interactiveLines, got ${c.interactiveLines?.length ?? 0}`,
    );
    for (const line of c.interactiveLines) {
      assert.ok(typeof line === "string" && line.trim().length > 0, `${c.id}: empty interactiveLine`);
    }

    assert.ok(
      Array.isArray(c.dataSources) && c.dataSources.length >= 2,
      `${c.id}: expected >= 2 dataSources, got ${c.dataSources?.length ?? 0}`,
    );
    for (const src of c.dataSources) {
      assert.ok(src && typeof src.url === "string", `${c.id}: dataSource missing url`);
      let parsed;
      try {
        parsed = new URL(src.url);
      } catch {
        throw new Error(`${c.id}: invalid URL "${src.url}"`);
      }
      assert.equal(parsed.protocol, "https:", `${c.id}: URL must use https:// (got "${src.url}")`);
      assert.ok(parsed.hostname.includes("."), `${c.id}: URL hostname looks invalid ("${src.url}")`);
    }
  }

  for (const dom of REQUIRED_DOMAINS) {
    assert.ok(domainsFound.has(dom), `Missing domain in FUTURE_LEARNING_CONCEPTS: ${dom}`);
  }
  return `12 concepts, ${domainsFound.size} domains`;
});

// 6. formatCoordinatorBrief
check("6. formatCoordinatorBrief formats selected briefs cleanly and handles empty input", () => {
  assert.ok(catalog, "catalog module did not load");
  const targetIds = ["socal-earthquake-faults", "human-heart-hemodynamics"];
  const brief = catalog.formatCoordinatorBrief(targetIds);
  assert.equal(typeof brief, "string", "formatCoordinatorBrief must return a string");
  assert.ok(brief.trim().length > 40, "formatCoordinatorBrief output is unexpectedly short");

  for (const id of targetIds) {
    const concept = catalog.FUTURE_LEARNING_CONCEPTS.find((c) => c.id === id);
    assert.ok(concept, `Expected concept "${id}" in FUTURE_LEARNING_CONCEPTS`);
    assert.ok(
      brief.includes(concept.title),
      `Brief missing title "${concept.title}" for "${id}"`,
    );
    const mentionsAnySource = concept.dataSources.some(
      (s) => (s.name && brief.includes(s.name)) || (s.label && brief.includes(s.label)) || brief.includes(s.url),
    );
    assert.ok(
      mentionsAnySource,
      `Brief missing data source reference for "${id}"`,
    );
  }

  const emptyBrief = catalog.formatCoordinatorBrief([]);
  assert.equal(typeof emptyBrief, "string", "formatCoordinatorBrief([]) must return a string");
  return `${brief.length} chars (non-empty), ${emptyBrief.length} chars (empty)`;
});

// 6b. Blueprints that are built say so, open their page, and leave the "next" count
check("6b. Faults, Heart and Circuits blueprints are linked to live modules and left out of what is next", () => {
  const want = {
    "socal-earthquake-faults": "/faults",
    "human-heart-hemodynamics": "/heart",
    "electronic-circuit-rf": "/circuits",
  };
  const linked = {};
  for (const c of catalog.FUTURE_LEARNING_CONCEPTS) {
    const live = catalog.liveModuleFor(c);
    assert.equal(Boolean(c.liveModuleId), Boolean(live), `${c.id}: liveModuleId "${c.liveModuleId}" names no live module`);
    if (live) linked[c.id] = live.route;
  }
  assert.deepEqual(linked, want);
  assert.equal(catalog.NEXT_LEARNING_CONCEPTS.length, 12 - Object.keys(want).length);
  const next = catalog.formatCoordinatorBrief([]);
  for (const id of Object.keys(want)) assert.ok(!next.includes(`(${id})`), `the default brief still proposes ${id}`);
  assert.equal((next.match(/^### /gm) ?? []).length, 3, "the default brief offers 3 concepts");

  const circuits = catalog.LIVE_LEARNING_MODULES.find((m) => m.route === "/circuits");
  assert.equal(circuits.reportId, "electronic-circuits-rf");
  assert.equal(circuits.glbPath, undefined);

  const page = fs.readFileSync(PAGE_PATH, "utf8");
  assert.match(page, /\{NEXT_LEARNING_CONCEPTS\.length\} Next-Gen Blueprints/);
  assert.match(page, /live \? "Live now" : concept\.complexity/);
  assert.match(page, /live \? "Live now" : activeConcept\.complexity/);
  assert.equal((page.match(/openPage\(live\.route\)/g) ?? []).length, 2, "card and drawer both open the live page");
  return "3 live, 9 next";
});

// 6c. The vehicles page is live, but was never a blueprint
check("6c. /vehicles is a live 3D module with its own card picture and no blueprint", () => {
  const mods = catalog.LIVE_LEARNING_MODULES.filter((m) => m.route === "/vehicles");
  assert.equal(mods.length, 1);
  assert.equal(mods[0].id, "us-vehicles-3d");
  assert.equal(mods[0].reportId, "us-vehicle-engineering");
  assert.equal(mods[0].status, "LIVE 3D");
  assert.ok(!catalog.FUTURE_LEARNING_CONCEPTS.some((c) => c.liveModuleId === "us-vehicles-3d"));
  assert.match(fs.readFileSync(PAGE_PATH, "utf8"), /key\.includes\("vehicles"\)/);
  return "us-vehicles-3d";
});

// 7. Both standalone GLB files exist on disk
check("7a. Anatomy GLB exists on disk", () => {
  assert.ok(fs.existsSync(ANATOMY_GLB), `Missing GLB: ${ANATOMY_GLB}`);
  const bytes = fs.statSync(ANATOMY_GLB).size;
  assert.ok(bytes > 1024, `Anatomy GLB too small: ${bytes} bytes`);
  return `${(bytes / 1024).toFixed(1)} KB`;
});

check("7b. Orange County terrain GLB exists on disk", () => {
  assert.ok(fs.existsSync(OCMAP_GLB), `Missing GLB: ${OCMAP_GLB}`);
  const bytes = fs.statSync(OCMAP_GLB).size;
  assert.ok(bytes > 1024, `OC Map GLB too small: ${bytes} bytes`);
  return `${(bytes / 1024).toFixed(1)} KB`;
});

// 8. round-check.mjs --file <glb> --expect-clips
for (const [label, glbPath] of [
  ["8a. round-check.mjs passes for Anatomy GLB", ANATOMY_GLB],
  ["8b. round-check.mjs passes for Orange County GLB", OCMAP_GLB],
]) {
  check(label, () => {
    assert.ok(fs.existsSync(ROUND_CHECK), `Missing round-check.mjs: ${ROUND_CHECK}`);
    assert.ok(fs.existsSync(glbPath), `Missing GLB: ${glbPath}`);
    const out = execFileSync(
      "node",
      [ROUND_CHECK, "--file", glbPath, "--expect-clips"],
      { cwd: WORKSPACE_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    const firstLine = out.trim().split(/\r?\n/).filter(Boolean).pop() || "exit 0";
    return firstLine.slice(0, 100);
  });
}

// 9. Both 4-view verification PNG sheets exist and are valid PNGs > 20 KB
for (const [label, pngPath] of [
  ["9a. Anatomy 4-view PNG exists, valid magic header, > 20 KB", ANATOMY_SHOT],
  ["9b. Orange County 4-view PNG exists, valid magic header, > 20 KB", OCMAP_SHOT],
]) {
  check(label, () => {
    assert.ok(fs.existsSync(pngPath), `Missing 4-view PNG: ${pngPath}`);
    const buf = fs.readFileSync(pngPath);
    assert.ok(
      buf.length > MIN_PNG_BYTES,
      `PNG too small (${buf.length} bytes, expected > ${MIN_PNG_BYTES})`,
    );
    assert.ok(
      buf.subarray(0, 8).equals(PNG_MAGIC),
      `Invalid PNG magic header in ${pngPath}`,
    );
    return `${(buf.length / 1024).toFixed(1)} KB`;
  });
}

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
