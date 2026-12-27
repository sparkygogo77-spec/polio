#!/usr/bin/env node
/**
 * 🧩 ARCHITECTURAL SEPARATION GATE: proves core Builder stays a thin host/displayer
 * and every system in `src/systems/<id>/` stays strictly lazy-loaded and cross-decoupled.
 */
import { register } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

console.log("Builder Thin-Host Separation Gate — checks");

const SYSTEM_IDS = [
  "equalizer",
  "nano-banana",
  "phone-teardown",
  "car-service",
  "vfx-studio",
  "demolition-sim",
  "aero-sim",
];

test("core src/features/index.ts registers ONLY the single thin systemsHost module (no individual simulators)", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/features/index.ts"), "utf8");
  assert.match(src, /import\s+\{\s*systemsHost\s*\}\s+from\s+"\.\/systemsHost"/);
  for (const id of SYSTEM_IDS) {
    assert.equal(src.includes(`systems/${id}`), false, `Found direct import of systems/${id} in src/features/index.ts`);
  }
});

test("src/features/systemsHost/index.ts uses ONLY dynamic imports (zero eager simulator/Three.js/WebAudio imports)", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/features/systemsHost/index.ts"), "utf8");
  assert.equal(/from\s+"three"/.test(src), false);
  assert.equal(/import\s+.*from\s+"@\/systems\/(?!types)/.test(src), false, "Static import from @/systems/* found in systemsHost");
  assert.match(src, /dynamic<RouteProps>/);
});

test("src/systems/registry.ts has ZERO static imports of any system code or Three.js and lazy-loads all 7 systems", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/systems/registry.ts"), "utf8");
  assert.equal(/from\s+"three"/.test(src), false);
  assert.equal(/import\s+.*from\s+"\.\/[a-z0-9-]+\//.test(src), false, "Static import of a system folder found in registry.ts");
  for (const id of SYSTEM_IDS) {
    assert.ok(src.includes(`id: "${id}"`), `Missing catalog entry for ${id}`);
    assert.ok(src.includes(`import("./${id}/`), `Missing lazy dynamic import() for ${id}`);
  }
});

test("zero cross-coupling: no system imports files from another sibling system", () => {
  for (const id of SYSTEM_IDS) {
    const dir = path.join(ROOT, "src/systems", id);
    const files = fs.readdirSync(dir).filter((f) => /\.(ts|tsx)$/.test(f));
    assert.ok(files.length > 0, `Empty system directory: ${id}`);
    for (const f of files) {
      const text = fs.readFileSync(path.join(dir, f), "utf8");
      for (const other of SYSTEM_IDS) {
        if (other === id) continue;
        assert.equal(
          text.includes(`../${other}`) || text.includes(`@/systems/${other}`),
          false,
          `Cross-system coupling: ${id}/${f} imports ${other}`,
        );
      }
    }
  }
});

test("all 3D canvas modules in src/systems/ use DataTexture (never HTMLCanvasElement textures) and call renderer.dispose()", () => {
  const canvasFiles = [
    "src/systems/phone-teardown/PhoneTeardownCanvas.tsx",
    "src/systems/car-service/CarBay3DCanvas.tsx",
    "src/systems/demolition-sim/DemolitionSimSystem.tsx",
  ];
  for (const rel of canvasFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.match(src, /addEventListener\("lostpointercapture", cancelDrag\)/);
    assert.match(src, /removeEventListener\("lostpointercapture", cancelDrag\)/);
    if (rel.includes("demolition")) assert.match(src, /intersectObjects\(\[\.\.\.colMeshes, \.\.\.slabMeshes\]/);
    assert.ok(src.includes("THREE.DataTexture"), `${rel} must use THREE.DataTexture`);
    assert.equal(src.includes("THREE.CanvasTexture"), false, `${rel} must not use CanvasTexture`);
    assert.ok(src.includes("renderer.dispose()"), `${rel} must dispose WebGLRenderer on unmount`);
  }
});

test("wait for saved remote choice before loading, isolate frames and mount only one EQ", () => {
  const host = fs.readFileSync("src/systems/SystemsHostPage.tsx", "utf8");
  assert.match(host, /if \(activeManifest && !hydrated\) return null;[\s\S]*key=\{activeManifest.id\}/);
  assert.doesNotMatch(host, /allow-same-origin/);
  assert.match(fs.readFileSync("src/systems/equalizer/SystemView.tsx", "utf8"), /floating \?.* : <EqualizerBox embedded/);
});

register("./lib/ts-resolve-hooks.mjs", import.meta.url);
const {useSystemsHost, sanitizeExternalUrl} = await import("../src/systems/store.ts");
test("old shelf data cannot inflate counts, malformed URLs do not clear remote choices", () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:()=>JSON.stringify({
      enabledIds:["equalizer","equalizer",null,"retired"], remoteUrls:{equalizer:"https://example.com/"}
    })}});
    useSystemsHost.getState().hydrate();
    assert.deepEqual(useSystemsHost.getState().enabledIds, ["equalizer"]);
    assert.equal(useSystemsHost.getState().remoteUrls.equalizer,"https://example.com/");
    assert.equal(sanitizeExternalUrl(null), "");
    assert.match(fs.readFileSync("src/systems/SystemsHostPage.tsx","utf8"), /disabled=\{!!urlDraft.trim\(\) && !sanitizeExternalUrl/);
  } finally {
    if (prior) Object.defineProperty(globalThis,"localStorage",prior);
    else delete globalThis.localStorage;
  }
});
console.log(`All ${passed} checks passed.`);
