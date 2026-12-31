// The phone's model viewer loads one model at a time, and a stuck load holds the line for 15 seconds at most: the
// next pick still loads. A late old model never stays on top, and never costs him the view he had turned to.
// No server or browser needed: the stage is a stand-in whose loads land when the test says so, and the 15 seconds
// are shortened to WAIT milliseconds.
// Run: node tests/phone-modelview-line.mjs
// Covers: src/features/phone/home/ModelView.tsx
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import React, { act } from "react";

const require = createRequire(import.meta.url);
const { JSDOM } = require(require.resolve("jsdom", { paths: [process.cwd(), join(homedir(), "PolioHelper/polio")] }));
const { window } = new JSDOM("<main></main>", { url: "http://localhost" });
Object.assign(globalThis, { window, document: window.document, HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = require("react-dom/client");

/* The viewer's own wait, made short: only a timer of exactly 15 seconds is touched. */
const WAIT = 40, realTimeout = globalThis.setTimeout;
let waits = 0;
globalThis.setTimeout = (fn, ms, ...rest) => { if (ms === 15_000) waits++; return realTimeout(fn, ms === 15_000 ? WAIT : ms, ...rest); };

const vec = (x, y, z) => ({ x, y, z, toArray() { return [this.x, this.y, this.z]; }, put(a) { [this.x, this.y, this.z] = a; } });
/** Where a model's own first look puts the camera: every landing moves it, as the real stage's does. */
const FRAME = [10, 10, 10];
const stages = [], loads = [];
class ModelStage {
  constructor() {
    this.root = null; this.name = ""; this.heard = [];
    this.camera = { position: vec(0, 0, 5) };
    this.controls = { target: vec(0, 0, 0), enableZoom: false, addEventListener: (kind, fn) => { if (kind === "change") this.heard.push(fn); } };
    stages.push(this);
  }
  changed() { for (const fn of this.heard) fn(); }
  load(url, name) {
    return new Promise((done, fail) => loads.push({
      name,
      land: () => { this.root = { name }; this.name = name; this.camera.position.put(FRAME); this.controls.target.put([0, 0, 0]); this.changed(); done({ meshes: 1, parts: [] }); },
      fail: () => fail(new Error("off")),
    }));
  }
  setViewAt(p, t) { this.camera.position.put(p); this.controls.target.put(t); this.changed(); }
  /** His finger on the glass. */
  turnTo(p) { this.camera.position.put(p); this.changed(); }
  clipList() { return []; }
  playGroup() {}
  dispose() { this.disposed = true; }
}

const source = readFileSync(new URL("../src/features/phone/home/ModelView.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { fileName: "ModelView.tsx", compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
const mod = {};
const fakes = { "../../models/clipGroups": { groupClips: () => [] }, "../../models/viewer": { __esModule: true, ModelStage }, "./light": { __esModule: true, lighten() {} } };
new Function("require", "exports", outputText)((id) => fakes[id] ?? require(id), mod);
const { ModelView } = mod;

const sleep = (ms) => new Promise((r) => realTimeout(r, ms));
const settle = () => act(async () => { await sleep(5); });
const pastTheWait = () => act(async () => { await sleep(WAIT * 2.5); });
const names = () => loads.map((l) => l.name);
const land = (i) => act(async () => { loads[i].land(); await sleep(5); });

/** A page with the viewer on it. `pick` is a tap on another model of the same round (or, with no `keep`, the Models page). */
async function page(keep) {
  stages.length = 0; loads.length = 0;
  const root = createRoot(window.document.querySelector("main")), ready = [];
  const pick = async (name) => { await act(async () => { root.render(React.createElement(ModelView, { show: { url: `/m/${name}.glb`, name }, keep, onReady: (moves, stage) => ready.push(stage ? name : null) })); }); await settle(); };
  const el = () => window.document.querySelector("[data-ph-stage]");
  return { pick, ready, state: () => el().dataset.phStage, words: () => el().querySelector("p")?.textContent ?? "", close: () => act(async () => { root.unmount(); }) };
}
const cam = () => stages[0].camera.position.toArray();

test("a first load that never ends does not block the second pick", async () => {
  const p = await page("round");
  await p.pick("A");
  assert.deepEqual(names(), ["A"]);
  await p.pick("B");
  assert.deepEqual(names(), ["A"], "still one at a time: B waits its turn");
  await pastTheWait();
  assert.deepEqual(names(), ["A", "B"], "after the wait, B loads though A never ended");
  await land(1);
  assert.equal(stages[0].name, "B");
  assert.equal(p.state(), "ready");
  assert.equal(p.words(), "");
  assert.equal(p.ready.at(-1), "B");
  await p.close();
});

test("a first load that ends after the second leaves the second on screen, from the view he had", async () => {
  const p = await page("round");
  await p.pick("P");
  await land(0);
  stages[0].turnTo([1, 2, 3]);
  await p.pick("A");
  await p.pick("B");
  await pastTheWait();
  await land(2);
  assert.equal(stages[0].name, "B");
  assert.deepEqual(cam(), [1, 2, 3], "B came in at the spot he judged P from");
  stages[0].turnTo([4, 5, 6]);
  /* the old one comes in late, on top */
  await land(1);
  assert.deepEqual(names(), ["P", "A", "B", "B"], "B goes on again");
  assert.equal(p.state(), "wait", "and the page says it is loading meanwhile");
  await land(3);
  assert.equal(stages[0].name, "B", "the newest pick is what is on screen");
  assert.deepEqual(cam(), [4, 5, 6], "at the view he had turned to, not the late model's");
  assert.equal(p.state(), "ready");
  assert.equal(p.ready.at(-1), "B");
  await settle();
  assert.deepEqual(names(), ["P", "A", "B", "B"], "and nothing loads after that");
  await p.close();
});

test("the same on the Models page, where the camera is not kept from model to model", async () => {
  const p = await page(undefined);
  await p.pick("P");
  await land(0);
  await p.pick("A");
  await p.pick("B");
  await pastTheWait();
  await land(2);
  assert.deepEqual(cam(), FRAME, "a new model opens at its own first look");
  stages[0].turnTo([4, 5, 6]);
  await land(1);
  await land(3);
  assert.equal(stages[0].name, "B");
  assert.deepEqual(cam(), [4, 5, 6], "the same model again comes back the way he had it");
  await p.close();
});

test("a late old model that lands while the wanted one is still loading starts nothing new", async () => {
  const p = await page("round");
  await p.pick("P");
  await land(0);
  stages[0].turnTo([1, 2, 3]);
  await p.pick("A");
  await p.pick("B");
  await pastTheWait();
  await land(1);
  assert.deepEqual(names(), ["P", "A", "B"], "B is on its way and will land on top");
  assert.equal(p.state(), "wait");
  await land(2);
  assert.equal(stages[0].name, "B");
  assert.deepEqual(cam(), [1, 2, 3], "from his view, not the late model's first look");
  assert.equal(p.state(), "ready");
  /* the next pick of the round still starts from his view */
  stages[0].turnTo([7, 8, 9]);
  await p.pick("C");
  await land(3);
  assert.deepEqual(cam(), [7, 8, 9]);
  await p.close();
});

test("a slow model that is still the wanted one lands as usual after the wait", async () => {
  const p = await page("round");
  await p.pick("P");
  await land(0);
  stages[0].turnTo([1, 2, 3]);
  await p.pick("A");
  await pastTheWait();
  stages[0].turnTo([2, 2, 2]);
  await land(1);
  assert.deepEqual(names(), ["P", "A"], "no second load of it");
  assert.equal(stages[0].name, "A");
  assert.deepEqual(cam(), [2, 2, 2], "at the view he has now, not the one from before the wait");
  assert.equal(p.state(), "ready");
  await p.close();
});

test("the wanted model failed, then a late old one lands: the wanted one is tried again", async () => {
  const p = await page("round");
  await p.pick("A");
  await p.pick("B");
  await pastTheWait();
  await act(async () => { loads[1].fail(); await sleep(5); });
  assert.match(p.words(), /did not open/);
  await land(0);
  assert.deepEqual(names(), ["A", "B", "B"]);
  await land(2);
  assert.equal(stages[0].name, "B");
  assert.equal(p.state(), "ready");
  await p.close();
});

test("with no wait run out, play is as before: one at a time, and a model skipped past hands its camera on", async () => {
  const p = await page("round");
  await p.pick("P");
  await land(0);
  assert.equal(p.state(), "ready");
  stages[0].turnTo([1, 2, 3]);
  await p.pick("A");
  await p.pick("B");
  assert.deepEqual(names(), ["P", "A"], "B waits for A");
  await land(1);
  assert.deepEqual(names(), ["P", "A", "B"]);
  assert.deepEqual(cam(), [1, 2, 3], "A, skipped past, put his view back for B");
  assert.equal(p.state(), "wait", "A is not what he asked for: the page still says loading");
  await land(2);
  assert.equal(stages[0].name, "B");
  assert.deepEqual(cam(), [1, 2, 3]);
  assert.equal(p.state(), "ready");
  await settle();
  assert.deepEqual(names(), ["P", "A", "B"]);
  assert.equal(stages.length, 1, "one stage for the whole round");
  await p.close();
  assert.equal(stages[0].disposed, true);
});

test("the wait is the phone's own 15 seconds", () => {
  assert.ok(waits > 0, "the viewer set a 15 second timer");
});
