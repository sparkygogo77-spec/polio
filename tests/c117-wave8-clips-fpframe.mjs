// Covers: src/features/models/held/fit.ts, src/features/animmap/FpFrame.tsx, src/features/hub/floor/contextCare.ts
// Run with node tests/c117-wave8-clips-fpframe.mjs. No server or GPU needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import ts from "typescript";
import { movesOf } from "../src/features/models/held/fit.ts";
import * as contextCare from "../src/features/hub/floor/contextCare.ts";

const moves = movesOf("gun", ["idle", "fire", "ads_fire", "burst_fire", "hip_fire", "reload", "reload_empty"]);
assert.deepEqual(moves.map(m => m.label), [
  "Idle", "Walk", "Aim", "Fire", "Reload", "Ads fire", "Burst fire", "Hip fire", "Reload empty",
]);
const variants = movesOf("gun", ["ads_fire", "fire", "ADS-FIRE", "ads fire", "Fire", "ads_fire"]);
assert.equal(variants.find(m => m.id === "use").clip, "fire");
assert.equal(variants.filter(m => m.own).length, 4);
for (const list of [moves, variants]) {
  const labels = list.map(m => m.label.toLowerCase());
  assert.equal(labels.filter(label => label === "fire").length, 1);
  assert.equal(new Set(labels).size, list.length);
}

// Exercise the component's real effect and context listeners with a controlled frame clock.
const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../src/features/animmap/FpFrame.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
} });
let effect, frame, slot, unavailable = false;
const state = [];
const host = { appendChild(canvas) { canvas.isConnected = true; }, setAttribute() {} };
const canvas = Object.assign(new EventTarget(), {
  style: {}, setAttribute() {}, remove() { this.isConnected = false; },
});
const calls = [];
class Renderer {
  constructor() {
    if (unavailable) throw new Error("No WebGL");
    this.domElement = canvas;
  }
  setPixelRatio() {}
  setSize() {}
  render() { calls.push("world"); }
  dispose() { calls.push("dispose"); }
  forceContextLoss() { calls.push("release"); }
}
class Rig {
  handCam = { fov: 70 };
  setView() {} setTake() {} setGrip() {} pose() {} setConstruct() {} view3() {} dispose() {}
  async setItem() {}
  overlay() { calls.push("hand"); }
}
const imports = {
  react: {
    useRef: value => ({ current: value ?? host }),
    useEffect: fn => { effect = fn; },
    useState(initial) {
      const i = slot++;
      state[i] ??= initial;
      return [state[i], value => { state[i] = value; }];
    },
  },
  three: { ...THREE, WebGLRenderer: Renderer },
  "@/features/hub/floor/contextCare": contextCare,
  "@/features/hub/stage/moveShots": { FP_VIEWS: [{ id: "normal", fov: 105 }] },
  "@/features/fplab/stage": { LabRig: Rig },
  "@/features/fplab/clip": { sampleTake: () => ({ construct: {} }) },
};
const mod = {};
new Function("exports", "require", "window", "requestAnimationFrame", "cancelAnimationFrame", outputText)(
  mod, name => imports[name] ?? (name.endsWith(".json") ? { default: require(name.replace("@/", "../src/")) } : require(name)),
  {}, fn => { frame = fn; return 1; }, () => { frame = null; },
);
function markup() {
  slot = 0;
  return renderToStaticMarkup(mod.FpFrame({ clip: { file: "lantern-charge", take: "game" }, tint: "#ffffff" }));
}
const paused = /3D preview paused — WebGL context busy/;
markup();
const cleanup = effect();
frame(performance.now());
assert.deepEqual(calls, ["world", "hand"]);
const loss = new Event("webglcontextlost", { cancelable: true });
canvas.dispatchEvent(loss);
assert.ok(loss.defaultPrevented);
await Promise.resolve(); // The item finishes loading while the context is still lost.
frame(performance.now());
assert.deepEqual(calls, ["world", "hand"]);
assert.match(markup(), paused);
canvas.dispatchEvent(new Event("webglcontextrestored"));
frame(performance.now());
assert.deepEqual(calls, ["world", "hand", "world", "hand"]);
assert.doesNotMatch(markup(), paused);
cleanup();
assert.equal(frame, null);
assert.ok(canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true })), "listener removed");
await new Promise(resolve => setTimeout(resolve, 0));
assert.deepEqual(calls.slice(-2), ["dispose", "release"]);
unavailable = true;
effect();
assert.match(markup(), paused);
console.log("ok  unique move labels, WebGL pause, restore, cleanup and unavailable preview");
