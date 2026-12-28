#!/usr/bin/env node
/**
 * 🧩 RECURSIVE ARCHITECTURAL SEPARATION GATE (Fable 5.2 hardened):
 *   1. Dynamically discovers every system folder under `src/systems/<id>/` (zero hard-coded lists).
 *   2. Proves NOTHING in `src/core/**` or `src/features/**` (outside `src/features/systemsHost/`) imports `@/systems`.
 *   3. Proves `src/features/systemsHost/**` never names or statically imports any individual system folder.
 *   4. Proves NO system inside `src/systems/<id>/**` imports `@/core/**`, `@/features/**`, or any sibling system!
 *   5. Proves `src/systems/registry.ts` uses ONLY lazy dynamic `import()` and zero static system/Three imports.
 *   6. Proves all Three.js 3D system canvases use `DataTexture` (zero `CanvasTexture`) and dispose cleanly.
 */
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  ok   ${name}`);
}

function walkTs(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkTs(abs));
    else if (/\.(ts|tsx|mjs)$/.test(ent.name)) out.push(abs);
  }
  return out;
}

const SYSTEMS_ROOT = path.join(ROOT, "src/systems");
const SYSTEM_IDS = fs
  .readdirSync(SYSTEMS_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

console.log(`Builder Thin-Host Recursive Separation Gate — ${SYSTEM_IDS.length} discovered systems`);

test("discovers all 8 separated system folders dynamically under src/systems/", () => {
  for (const expected of ["aero-sim", "car-service", "demolition-sim", "equalizer", "mod-workshop", "nano-banana", "phone-teardown", "vfx-studio"]) {
    assert.ok(SYSTEM_IDS.includes(expected), `Missing system folder src/systems/${expected}`);
  }
});

test("NOTHING in src/core/** or src/features/** (outside src/features/systemsHost) touches @/systems", () => {
  const coreFiles = walkTs(path.join(ROOT, "src/core"));
  const featFiles = walkTs(path.join(ROOT, "src/features")).filter(
    (f) => !f.replace(/\\/g, "/").includes("/src/features/systemsHost/"),
  );
  for (const abs of [...coreFiles, ...featFiles]) {
    const src = fs.readFileSync(abs, "utf8");
    const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
    assert.equal(/@\/systems\b|\.\.\/systems\b/.test(src), false, `Core/feature leak into @/systems in ${rel}`);
  }
});

test("src/features/systemsHost/** never hard-wires or statically imports any individual system folder", () => {
  for (const abs of walkTs(path.join(ROOT, "src/features/systemsHost"))) {
    const src = fs.readFileSync(abs, "utf8");
    const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
    assert.equal(/from\s+["']three["']/.test(src), false, `Three.js imported in ${rel}`);
    for (const id of SYSTEM_IDS) {
      assert.equal(
        new RegExp(`@\\/systems\\/${id}\\b`).test(src),
        false,
        `Host file ${rel} hard-wires system "${id}"`,
      );
    }
  }
});

test("src/systems/registry.ts has ZERO static system/Three imports and lazy-loads every discovered system", () => {
  const src = fs.readFileSync(path.join(SYSTEMS_ROOT, "registry.ts"), "utf8");
  assert.equal(/from\s+["']three["']/.test(src), false);
  assert.equal(/import\s+.*from\s+["']\.\/[a-z0-9-]+\//.test(src), false, "Static import of a system folder in registry.ts");
  for (const id of SYSTEM_IDS) {
    assert.ok(src.includes(`id: "${id}"`), `Missing catalog entry for ${id}`);
    assert.ok(src.includes(`import("./${id}/`), `Missing lazy import() for ${id}`);
  }
});

test("zero Builder coupling & zero cross-system coupling across every file in src/systems/<id>/**", () => {
  for (const id of SYSTEM_IDS) {
    const files = walkTs(path.join(SYSTEMS_ROOT, id));
    assert.ok(files.length > 0, `Empty system directory: ${id}`);
    for (const abs of files) {
      const text = fs.readFileSync(abs, "utf8");
      const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
      assert.equal(/@\/core\//.test(text), false, `System ${rel} imports Builder @/core/`);
      assert.equal(/@\/features\//.test(text), false, `System ${rel} imports Builder @/features/`);
      for (const other of SYSTEM_IDS) {
        if (other === id) continue;
        assert.equal(
          text.includes(`../${other}`) || text.includes(`@/systems/${other}`),
          false,
          `Cross-system coupling: ${rel} imports ${other}`,
        );
      }
    }
  }
});

test("every Three.js canvas file under src/systems/ uses DataTexture (no CanvasTexture) and calls renderer.dispose()", () => {
  const allSystemFiles = SYSTEM_IDS.flatMap((id) => walkTs(path.join(SYSTEMS_ROOT, id)));
  const threeFiles = allSystemFiles.filter((f) => /from\s+["']three["']/.test(fs.readFileSync(f, "utf8")));
  assert.ok(threeFiles.length >= 3, "Expected at least 3 Three.js system canvases");
  for (const abs of threeFiles) {
    const src = fs.readFileSync(abs, "utf8");
    const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
    assert.ok(src.includes("THREE.DataTexture"), `${rel} must use THREE.DataTexture`);
    assert.equal(src.includes("THREE.CanvasTexture"), false, `${rel} must not use CanvasTexture`);
    assert.ok(src.includes("renderer.dispose()"), `${rel} must dispose WebGLRenderer on unmount`);
  }
});

await test("SystemsHostPage enforces shelf enabled gate, isolates external iframe to allow-scripts, and restricts external URLs to loopback", async () => {
  const page = fs.readFileSync(path.join(SYSTEMS_ROOT, "SystemsHostPage.tsx"), "utf8");
  assert.match(page, /if\s*\(\s*!isEnabled\s*\)/, "SystemsHostPage must gate disabled systems");
  assert.match(page, /sandbox="allow-scripts"/, "External iframe sandbox must be restricted to allow-scripts");
  const { sanitizeExternalUrl } = await import("../src/systems/store.ts");
  assert.equal(sanitizeExternalUrl("http://127.0.0.1:4100/app"), "http://127.0.0.1:4100/app");
  assert.equal(sanitizeExternalUrl("https://evil.example.com/app"), "");
  assert.equal(sanitizeExternalUrl("javascript:alert(1)"), "");
});

await test("floating modules respect saved unload, live unload and listener cleanup", async () => {
  const { useSystemsHost, watchFloatingSystem } = await import("../src/systems/store.ts");
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: () => '{"enabledIds":[]}', setItem() {},
  } });
  try {
    let closed = 0;
    const close = () => closed++;
    assert.equal(watchFloatingSystem("equalizer", close), undefined);
    assert.equal(closed, 1);
    const { setEnabled } = useSystemsHost.getState();
    setEnabled("equalizer", true);
    const unsubscribe = watchFloatingSystem("equalizer", close);
    setEnabled("mod-workshop", false);
    assert.equal(closed, 1);
    setEnabled("equalizer", false);
    assert.equal(closed, 2);
    unsubscribe();
    setEnabled("mod-workshop", true);
    assert.equal(closed, 2);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

console.log(`All ${passed} checks passed.`);
