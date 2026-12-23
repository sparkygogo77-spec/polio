// Covers: src/features/play/InHandPartRateOverlay.tsx, src/features/play/kit.ts, src/features/sandrounds/RoundUi.tsx, src/features/models/held/partRates.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";
import * as zustand from "zustand";

// Exercise the real modules without booting the renderer or a Next server.
const storage = new Map();
const localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) };
function load(fileName, deps = {}) {
  const source = readFileSync(new URL("../src/features/" + fileName, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { fileName, compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {};
  const modules = { three: THREE, zustand, ...deps };
  new Function("exports", "require", "window", "localStorage", outputText)(
    exports, id => modules[id] ?? {}, { addEventListener() {} }, localStorage);
  return exports;
}

const rates = load("models/held/partRates.ts");
const { heldParts } = load("play/InHandPartRateOverlay.tsx", {
  "../models/held/partRates": rates,
  "../models/anvil/forgeRules": load("models/anvil/forgeRules.ts"),
  "../sandrounds/rules": load("sandrounds/rules.ts"),
});
const gun = new THREE.Group();
for (const name of ["g_stock", "g_receiver", "g_sight_front", "a_mag", "g_barrel", "a_sight", "g_sight_rear", "a_gripL", "a_gripR", "a_rail", "a_muzzle"]) {
  const bone = new THREE.Group();
  bone.name = name;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry());
  mesh.name = "Mesh";
  bone.add(mesh);
  gun.add(bone);
}
const parts = heldParts(gun);
assert.deepEqual(parts.map(p => p.id), ["sight", "sight_rear", "sight_front", "barrel", "mag", "grip", "muzzle", "rail", "stock", "receiver"]);
assert.equal(parts[0].detachable, true);
assert.equal(parts[1].detachable, false);
const rear = parts[1];
rates.keepCarried(rear.word, rear.sig, 2);
const restored = load("models/held/partRates.ts");
const all = restored.usePartRates.getState().all;
assert.equal(restored.carried(all, rear.word, heldParts(gun.clone())[1].sig), 2);
assert.equal(restored.carried(all, parts[2].word, parts[2].sig), null);
restored.keepCarried(rear.word, rear.sig, null);
assert.equal(restored.carried(restored.usePartRates.getState().all, rear.word, rear.sig), null);

const { PlayKit } = load("play/kit.ts", { "./blocks.ts": { BlockEdits: class {} } });
const calls = [];
const kit = {
  holdsPower: () => false, holdsWorn: () => false, holdsGun: () => true, gunCtx: () => ({}),
  gun: { reload: () => calls.push("R"), inspect: () => calls.push("T"), throwBlast: () => calls.push("G") },
};
const key = code => PlayKit.prototype.key.call(kit, code);
assert.equal(key("KeyU"), false);
let open = false;
kit.onTogglePartRate = () => { open = !open; };
assert.equal(key("KeyU"), true);
assert.equal(open, true);
assert.equal(key("KeyU"), true);
assert.equal(open, false);
assert.equal(key("KeyB"), false);
for (const code of ["KeyR", "KeyT", "KeyG"]) assert.equal(key(code), true);
assert.deepEqual(calls, ["R", "T", "G"]);
kit.holdsGun = () => false;
assert.equal(key("KeyU"), false);
assert.equal(open, false);
console.log("ok  in-hand parts, sight order, persisted ratings and gun keys");
