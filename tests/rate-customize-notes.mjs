// Covers: src/features/models/float/RateDrawer.tsx, src/features/models/float/FloatModels.tsx, src/features/models/float/rateCustomize.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import React, { act, createElement as h } from "react";
import * as THREE from "three";
import ts from "typescript";
import * as rules from "../src/features/models/float/rateCustomize.ts";
import * as versionNav from "../src/features/models/float/modelVersionNav.ts";

const memory = new Map();
const storage = { getItem: k => memory.get(k), setItem: (k, v) => memory.set(k, v) };
const blocked = { getItem() { throw Error(); }, setItem() { throw Error(); } };
for (const box of ["rating", "models", "customize"]) {
  const initial = box !== "customize";
  assert.equal(rules.boxOpen(storage, box), initial);
  rules.saveBox(storage, box, !initial);
  assert.equal(rules.boxOpen(storage, box), !initial);
  assert.equal(rules.boxOpen(blocked, box), initial);
}
assert.equal(rules.readScale(storage, "rail"), 1);
assert.equal(rules.saveScale(storage, "rail", 10), 2.5);
assert.equal(rules.saveScale(storage, "other", -5), 0.4);
assert.equal(rules.readScale(storage, "rail"), 2.5);
assert.equal(rules.clampScale(1.131), 1.15);
assert.equal(rules.clampScale(NaN), 1);
assert.equal(rules.saveScale(blocked, "rail", 1.2), 1.2);
assert.equal(rules.readScale(blocked, "rail"), 1);
assert.equal(rules.selectPart(["rail"], "rail"), "rail");
assert.equal(rules.selectPart(["rail"], "removed"), null);
assert.equal(rules.selectPart(["rail"], null), null);
assert.equal(rules.notesAction(false).action, "restore");
assert.equal(rules.notesAction(true).action, "close");

// Mount the drawer and its real floating controls against an isolated stage and verdict field.
const require = createRequire(import.meta.url);
const { JSDOM } = require(require.resolve("jsdom", { paths: [process.cwd(), join(homedir(), "PolioHelper/polio")] }));
const { window } = new JSDOM("<main></main>", { url: "http://localhost", pretendToBeVisual: true });
const { document } = window;
Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true,
  requestAnimationFrame: window.requestAnimationFrame, cancelAnimationFrame: window.cancelAnimationFrame });
const { createRoot } = require("react-dom/client");
const source = file => readFileSync(new URL("../src/features/models/float/" + file, import.meta.url), "utf8");
function load(code, imports) {
  const exports = {};
  const { outputText } = ts.transpileModule(code, { fileName: "test.tsx", compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } });
  new Function("require", "exports", outputText)(id => imports[id] ?? (id.startsWith("react") ? require(id) : {}), exports);
  return exports;
}
const empty = selector => selector({ lanes: {}, all: {}, models: [], open: [], view: "view" });
function VerdictButtons() {
  const [open, change] = React.useState(false);
  return open ? h("div", null, h("textarea", { "data-verdict-words": "" }),
    h("button", { "data-verdict-close": "", onClick: () => change(false) }, "Close"))
    : h("button", { "data-verdict-why": "", onClick: () => change(true) }, "Why");
}
let actor = { id: "main", url: "rail.glb", name: "Rail" };
const drawer = load(source("RateDrawer.tsx"), {
  three: THREE, "lucide-react": require("lucide-react"),
  "@/core/lib/atRest": load(source("../../../core/lib/atRest.ts"), {}),
  "@/features/agents/feed": { useLive: empty },
  "@/features/creatures/sandbox": { useSandbox: empty },
  "@/features/hub/pane/panels": { usePanels: empty },
  "@/features/verdict/drafts": { useDrafts: Object.assign(empty, { subscribe: () => () => {} }), tookBack: () => [] },
  "@/features/verdict/roundSend": { useSentRounds: { subscribe: () => () => {} } },
  "@/features/verdict/verdictStore": { useVerdicts: empty },
  "@/features/verdict/autoSave": { recoverDraftOnClear: () => () => {} }, // nothing here clears a draft
  "@/features/verdict/verdictRules": { SCORES: [1, 10], SCORE_FACE: {} },
  "@/features/verdict/VerdictButtons": { VerdictButtons },
  "@/features/rounds/rates": { useRates: empty, ratesOf: () => ({}) },
  "@/features/rounds/rateRules": { hasRates: () => false },
  "@/features/models/roundmix": { roundOfTake: () => null },
  "./oneFocus": { useOneFocus: empty, heldInView: () => null, takeKey: n => n,
    selection: () => ({ actors: [], focus: actor }),
    ratingIsCurrent: (view, shown) => view === "view" && shown.id === actor.id && shown.url === actor.url && shown.name === actor.name },
  "./store": { useFloatModels: empty },
  "./consoleLook": { railRates: () => true },
  "./modelVersionNav": versionNav,
  "./drawerRules": { versionsOf: () => [], shownVersions: () => ({ shown: [] }) },
});
const floats = source("FloatModels.tsx");
const controls = load(
  'import * as React from "react"; import {Button, Slider, VirtualList} from "@/core/ui";' +
  'import {useRatingModel} from "./RateDrawer"; import {boxOpen, saveBox, readScale, saveScale, notesAction, selectPart, UndoStack, fragmentParts} from "./rateCustomize";' +
  floats.slice(floats.indexOf("const ratingStorage ="), floats.indexOf("function Slot(")) +
  "export { RatingToolbar, useRatingBox };", {
    "./RateDrawer": drawer, "./rateCustomize": rules,
    "@/core/ui": { Button: "button", Slider: props => h("button", { onClick: () => props.onValueChange([1.55]) }, "Slide") },
  });
const mesh = new THREE.Mesh(new THREE.BoxGeometry());
mesh.name = "Barrel";
const stage = { root: new THREE.Group().add(mesh), scene: new THREE.Scene(), sized: 2,
  setSize(size) { this.sized = size; } };
const guest = { id: "guest", name: "Second", url: "second.glb", root: new THREE.Group(), size: 1,
  setSize(size) { this.size = size; } };
stage.guests = [guest];
const getStage = () => stage;
function App() {
  const [open, setOpen] = controls.useRatingBox("rating");
  return h(drawer.RateDrawer, { open, setOpen, name: "Rail", viewId: "view", stage: getStage, Toolbar: controls.RatingToolbar });
}
const root = createRoot(document.querySelector("main"));
const find = selector => document.querySelector(selector);
async function press(label) {
  const button = [...document.querySelectorAll("button")].find(b => b.textContent === label);
  assert.ok(button, label);
  await act(async () => button.click());
}
try {
  await act(async () => root.render(h(App)));
  assert.ok(find("[data-rate-drawer=open]"));
  assert.ok(find("[data-one-panel-models]"));
  await press("Models here");
  assert.equal(find("[data-one-panel-models]"), null);
  await press("Customize");
  await press("Slide");
  assert.equal(stage.sized, 3.1);
  await press("Reset");
  assert.equal(stage.sized, 2);
  await press("Barrel");
  assert.equal(stage.scene.children.length, 1);
  await press("All parts");
  assert.equal(stage.scene.children.length, 0);
  await act(async () => find("[data-rate-drawer-fold]").click());
  assert.ok(find("[data-rate-drawer=folded]"));
  await press("Restore Notes");
  assert.ok(find("textarea"));
  assert.equal(document.activeElement, find("textarea"));
  await press("Notes");
  assert.equal(find("textarea"), null);
  await press("Restore Notes");
  assert.ok(find("textarea"));
  // C118 (c6cf4717): a note line belongs to its model. A redraw keeps it; another model never gets it, and the slider moves over.
  const field = find("textarea");
  await act(async () => root.render(h(App)));
  assert.equal(find("textarea"), field);
  const main = actor;
  actor = guest;
  await act(async () => root.render(h(App)));
  await press("Slide");
  assert.equal(guest.size, 1.55);
  assert.equal(stage.sized, 2);
  assert.equal(field.isConnected, false);
  assert.equal(find("textarea"), null);
  actor = main;
  await act(async () => root.render(h(App)));
  assert.equal(find("output").textContent, "1.00\u00d7");
  actor = guest;
  await act(async () => root.render(h(App)));
  assert.equal(find("output").textContent, "1.55\u00d7");
  await press("Restore Notes");
  assert.ok(find("textarea"));
  assert.equal(document.activeElement, find("textarea"));
  await press("Close");
  assert.equal(find("textarea"), null);
  await press("Restore Notes");
  assert.ok(find("textarea"));
} finally {
  await act(async () => root.unmount());
  window.close();
}
console.log("ok  rate-customize-notes");
