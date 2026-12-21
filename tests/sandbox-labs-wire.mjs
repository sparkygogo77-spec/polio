// Covers: src/features/play/SandboxLabs.tsx, src/features/models/held/ringOrientation.ts, src/features/agents/replies/NoteMass.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { Euler, Quaternion, Vector3 } from "three";
import { faceRingOutward, ringOrientation } from "../src/features/models/held/ringOrientation.ts";

const read = path => readFileSync(new URL("../src/features/" + path, import.meta.url), "utf8");
const require = createRequire(import.meta.url);
function load(path, mocks = {}) {
  const { outputText } = ts.transpileModule(read(path), { fileName: path, compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {};
  new Function("exports", "require", "document", outputText)(exports, name => mocks[name] ?? require(name), { body: {} });
  return exports;
}

const { NoteMass, useLanded } = load("agents/replies/NoteMass.tsx");
assert.equal(NoteMass({ coordId: "test", lastAt: () => "", onGrow() {} }), null);
assert.deepEqual(useLanded.getState().list, []);

// Exercise the actual button callbacks with lightweight panel stand-ins.
let active = null;
const { CraterSimulator } = load("play/SandboxLabs.tsx", {
  react: { useState: initial => [initial === null ? active : initial, next => { active = next; }] },
  "react-dom": { createPortal: node => node },
  "@/core/ui": { Button: "button", Slider: "slider", Switch: "switch" },
  "./craterSim": { yields: {} }, "./hotbar": {}, "./ringLab": {}, "./MountainLiftPanel": {},
  "./IntelligentMobsPanel": { IntelligentMobsPanel: "mobs" },
  "./SniperAdsPanel": { SniperAdsPanel: "sniper" },
  "../models/wounds/AnatomyPanel": { AnatomyPanel: "anatomy" },
});
function nodes(el) {
  if (Array.isArray(el)) return el.flatMap(nodes);
  if (!el?.props) return [];
  if (typeof el.type === "function") return nodes(el.type(el.props));
  return [el, ...nodes(el.props.children)];
}
const kit = { gun: { ads: {} } };
const render = () => nodes(CraterSimulator({ kit }));
for (const [title, type] of [["Intelligent Mobs & MIB AI Lab", "mobs"], ["Sniper ADS Tuning", "sniper"], ["Anatomy Wound Lab", "anatomy"]]) {
  const button = () => render().find(n => n.type === "button" && n.props.children === title);
  assert.ok(button() && !button().props.disabled, title);
  button().props.onClick();
  const panel = render().find(n => n.type === type);
  assert.ok(panel, title);
  if (type === "sniper") assert.equal(panel.props.ads, kit.gun.ads);
  if (type === "mobs") assert.equal(panel.props.kit, kit);
  button().props.onClick();
  assert.ok(!render().some(n => n.type === type));
}

function check(q, forward) {
  assert.ok(new Vector3(0, 0, 1).applyQuaternion(q).distanceTo(forward) < 1e-8);
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(q).distanceTo(new Vector3(0, 1, 0)) < 1e-8);
}
check(ringOrientation(), new Vector3(1, 0, 0));
const wrist = new Quaternion().setFromEuler(new Euler(.4, -.8, 1.2));
check(wrist.clone().multiply(faceRingOutward(new Quaternion(), wrist)), new Vector3(0, 0, -1));
for (const path of ["models/held/hands.ts", "play/kit.ts"]) assert.match(read(path), /faceRingOutward\(/);
console.log("PASS three sandbox labs, upright forward rings and hidden NoteMass");
