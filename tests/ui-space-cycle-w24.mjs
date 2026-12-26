// Covers: src/features/play/SandboxLabs.tsx, src/features/models/float/previewCycle.ts, src/features/models/float/FloatModels.tsx
// Pure Node, no server: the gun preview cycle engine and its anvil driver, and the lab dock's buttons pressed for real.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { Quaternion, Vector3 } from "three";
import * as C from "../src/features/models/float/previewCycle.ts";

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("  ok " + name); };
const mem = (seed = {}) => { const m = new Map(Object.entries(seed)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const read = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8");

/* ── engine ── */
test("default order is J's, with a pause after every showing", () => {
  const c = C.defaultCycle();
  assert.deepEqual(c.steps.filter((s) => s.kind !== "pause").map((s) => s.kind), ["float_attachments", "reload_floating", "drop_to_ground", "pickup_3p", "return_center"]);
  c.steps.forEach((s, i) => assert.equal(s.kind === "pause", i % 2 === 1));
  assert.deepEqual([...C.STEP_KINDS], ["float_attachments", "pause", "reload_floating", "drop_to_ground", "pickup_3p", "return_center"]);
});

test("edits: order, seconds (clamped), add, remove; never empty", () => {
  let c = C.defaultCycle();
  c = C.moveStep(c, 2, -1);
  assert.equal(c.steps[1].kind, "reload_floating");
  assert.equal(C.moveStep(c, 0, -1), c);
  assert.equal(C.setSeconds(c, 0, 99).steps[0].seconds, C.MAX_SECONDS);
  assert.equal(C.setSeconds(c, 0, 0).steps[0].seconds, C.MIN_SECONDS.float_attachments);
  assert.equal(C.addStep(c, "pause").steps.length, c.steps.length + 1);
  while (c.steps.length > 1) c = C.removeStep(c, 0);
  assert.equal(C.removeStep(c, 0), c);
});

test("saved in storage, broken or blocked storage gives a cycle that runs", () => {
  const store = mem(), c = { ...C.setSeconds(C.defaultCycle(), 1, 3.5), spin: false, loop: false };
  C.saveCycle(store, c);
  assert.deepEqual(C.loadCycle(store), c);
  assert.deepEqual(C.loadCycle(mem({ [C.CYCLE_KEY]: "{oops" })), C.defaultCycle());
  assert.deepEqual(C.normalizeCycle({ steps: [{ kind: "nope" }] }).steps, C.defaultCycle().steps);
  const blocked = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  assert.deepEqual(C.loadCycle(blocked), C.defaultCycle());
  assert.doesNotThrow(() => C.saveCycle(blocked, c));
});

test("clock: play walks every step, pause holds, step plays one and holds, loop off ends", () => {
  const c = { steps: [{ kind: "pause", seconds: 1 }, { kind: "drop_to_ground", seconds: 1 }], spin: true, loop: false };
  let r = C.playRun(C.IDLE);
  r = C.tickRun(r, c, 0.5);
  const held = C.pauseRun(r);
  assert.equal(C.tickRun(held, c, 10), held);
  r = C.tickRun(C.playRun(held), c, 0.6);
  assert.deepEqual([r.index, r.time], [1, 0]);
  assert.equal(C.tickRun(r, c, 2).status, "idle");
  assert.deepEqual([C.tickRun(r, { ...c, loop: true }, 2).index, C.tickRun(r, { ...c, loop: true }, 2).lap], [0, 1]);
  let s = C.stepRun(C.IDLE, c);
  s = C.tickRun(s, c, 5);
  assert.deepEqual([s.status, s.index, s.time], ["paused", 0, 1]);
  s = C.stepRun(s, c);
  assert.deepEqual([s.status, s.index, s.time], ["stepping", 1, 0]);
});

test("a reload is never cut off by a shorter step", () => {
  const c = { steps: [{ kind: "reload_floating", seconds: 1 }, { kind: "pause", seconds: 1 }], spin: true, loop: true };
  assert.equal(C.tickRun(C.playRun(C.IDLE), c, 2, 3).index, 0);
  assert.equal(C.tickRun(C.playRun(C.IDLE), c, 2).index, 1);
});

test("positions join up: every step starts where the one before left the gun", () => {
  const points = { center: [0, 2, 0], ground: [1, 0.1, 0], held: [0.8, 1.4, 0] };
  const c = C.defaultCycle();
  let r = C.playRun(C.IDLE), last = points.center, biggest = 0, seen = new Set();
  for (let i = 0; i < 4000 && r.lap < 2; i++) {
    const p = C.posePosition(C.cycleFrame(c, r), points);
    biggest = Math.max(biggest, Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]));
    seen.add(C.cycleFrame(c, r).to);
    last = p;
    r = C.tickRun(r, c, 1 / 60);
  }
  assert.ok(biggest < 0.12, `largest one-frame move ${biggest}`);
  assert.deepEqual([...seen].sort(), ["center", "ground", "held"]);
});

test("attachments float only in their step, and shut before it ends", () => {
  const c = C.defaultCycle(), at = (index, time) => C.cycleFrame(c, { status: "playing", index, time, lap: 0 }).floatOpen;
  assert.equal(at(0, 1), true);
  assert.equal(at(0, 4.5), false);
  assert.equal(at(1, 0.2), false);
});

/* ── the driver over a stand-in anvil ── */
function rig() {
  const log = [];
  class Anvil {
    state = "up"; rise = 0; spinParts = false; lie = new Quaternion(); turn = new Quaternion();
    holder = { position: new Vector3(0, 1.34, 0), quaternion: new Quaternion(), scale: new Vector3(1, 1, 1), updateMatrixWorld() {} };
    group = { position: new Vector3() };
    now = { root: { animations: [{ name: "Reload", duration: 2.5 }] }, dims: new Vector3(1, 0.3, 0.1) };
    get top() { return new Vector3(0, 1, 0); }
    step() { log.push("step"); }
    lift() { this.state = "up"; return true; }
    stopPreview() {}
    floatAttachments(open) { log.push("float:" + open); }
    act(name) { log.push("act:" + name); return true; }
  }
  const anvil = new Anvil();
  const stage = { camera: { position: new Vector3(0, 2, 3) }, controls: { target: new Vector3(0, 1.3, 0) }, dirty: false, groundAt: () => 0, wakeFights() {} };
  return { anvil, stage, log };
}
const config = C.defaultCycle();

test("driver: floats, reloads with the gun's clip, drops, picks up, returns; Stop restores everything", () => {
  const { anvil, stage, log } = rig(), cam = stage.camera.position.clone(), target = stage.controls.target.clone();
  const d = new C.CycleDriver(anvil, stage, () => config);
  d.play();
  let low = Infinity;
  for (let i = 0; i < 1200; i++) { anvil.step(0.05); low = Math.min(low, anvil.holder.position.y); if (d.run.index === 6 && d.run.time > 1.5) break; }
  assert.ok(log.includes("float:true") && log.includes("float:false") && log.includes("act:Reload"));
  assert.ok(low < 0.2, "reached the ground");
  assert.ok(anvil.holder.position.y > 1.2, "picked back up");
  assert.equal(anvil.spinParts, true);
  assert.ok(stage.camera.position.distanceTo(cam) > 0.1, "the view follows");
  d.stop();
  assert.equal(Object.prototype.hasOwnProperty.call(anvil, "step"), false);
  assert.equal(anvil.spinParts, false);
  assert.ok(stage.camera.position.distanceTo(cam) < 1e-9 && stage.controls.target.distanceTo(target) < 1e-9);
  assert.ok(anvil.holder.position.distanceTo(new Vector3(0, 1.34, 0)) < 1e-9);
});

test("driver: pause freezes; walking away or another item ends the cycle", () => {
  for (const leave of [(a) => { a.state = "falling"; }, (a) => { a.now = { root: {}, dims: new Vector3(1, 1, 1) }; }]) {
    const { anvil, stage, log } = rig(), d = new C.CycleDriver(anvil, stage, () => config);
    d.play(); anvil.step(0.05);
    d.pause(); const n = log.length; anvil.step(1); assert.equal(log.length, n);
    leave(anvil); anvil.step(0.05);
    assert.equal(d.active, false);
    assert.equal(log.at(-1), "step");
  }
});

/* ── the lab dock, its buttons pressed ── */
const require = createRequire(import.meta.url);
const store = mem();
globalThis.localStorage = store;
let slots = [], cursor = 0;
const React = {
  Fragment: "fragment", useRef: current => ({ current }), useLayoutEffect: fn => fn(),
  useState: (init) => { const i = cursor++, own = slots; if (!(i in own)) own[i] = typeof init === "function" ? init() : init; return [own[i], (v) => { own[i] = typeof v === "function" ? v(own[i]) : v; }]; },
};
const stubs = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? true : String(k)) });
function load(path) {
  const { outputText } = ts.transpileModule(read(path), { fileName: path, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const exports = {};
  new Function("exports", "require", "document", outputText)(exports, (name) =>
    name === "./modHubPresets" ? { useModHubHost: () => ({ open: false, here: false }) } : name === "react" ? React : name === "react/jsx-runtime" ? require(name) : name === "react-dom" ? { createPortal: (n) => n } : stubs, { body: {} });
  return exports;
}
const { CraterSimulator } = load("play/SandboxLabs.tsx");
const source = read("play/SandboxLabs.tsx");
/* Each component keeps its own hook slots, so a re-render reads back what a press set. */
const hooks = new Map();
function nodes(el) {
  if (Array.isArray(el)) return el.flatMap(nodes);
  if (!el?.props) return [];
  if (typeof el.type === "function") {
    const keep = [slots, cursor];
    slots = hooks.get(el.type.name) ?? []; hooks.set(el.type.name, slots); cursor = 0;
    const out = nodes(el.type(el.props));
    [slots, cursor] = keep;
    return out;
  }
  return [el, ...nodes(el.props.children)];
}
const kit = { gun: { ads: {} } };
const render = () => nodes({ type: CraterSimulator, props: { kit } });
const labs = () => render().filter((n) => n.props["data-lab"]);
const lab = (id) => labs().find((n) => n.props["data-lab"] === id);
const press = (attr, value) => render().find((n) => n.props[attr] !== undefined && (value === undefined || n.props[attr] === value)).props.onClick();
const ids = [...source.slice(source.indexOf("const labs = {"), source.indexOf("type LabId")).matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
const panels = { moon: "MoonRingLabPanel", doomBoss: "DoomBossCoopPanel", unrealBundle: "UnrealBundlePanel", titanoboa: "TitanoboaBossPanel" };

test("every one of the 21 labs and the FPS HUD is one press away, with its full name", () => {
  assert.equal(ids.length, 21);
  assert.deepEqual(labs().map((n) => n.props["data-lab"]).sort(), [...ids, "fps"].sort());
  for (const n of labs()) assert.ok(n.props["aria-label"].length >= n.props.children.length - 6 && n.props.title);
  for (const [id, panel] of Object.entries(panels)) {
    lab(id).props.onClick();
    assert.ok(render().some((n) => n.type === panel), id + " opens");
    lab(id).props.onClick();
    assert.ok(!render().some((n) => n.type === panel), id + " closes");
  }
});

test("the five groups collapse, and stay collapsed", () => {
  assert.deepEqual(render().filter((n) => n.props["data-lab-group"]).map((n) => n.props["data-lab-group"]), ["Combat & Guns", "Mobs & Bosses", "World & Physics", "UI & Studio", "Exports"]);
  press("data-lab-group", "Combat & Guns");
  assert.ok(!lab("sniper") && lab("mobs"));
  assert.deepEqual(JSON.parse(store.getItem("polio:lab-dock.v1")).shut, ["Combat & Guns"]);
});

test("search finds a lab even in a shut group", () => {
  const box = () => render().find((n) => n.type === "input");
  box().props.onChange({ target: { value: "sniper" } });
  assert.deepEqual(labs().map((n) => n.props["data-lab"]), ["sniper"]);
  box().props.onChange({ target: { value: "zzz" } });
  assert.equal(labs().length, 0);
  box().props.onChange({ target: { value: "" } });
});

test("pins: saved, shown first, not doubled, undone", () => {
  press("data-lab-pin-mode");
  lab("unrealBundle").props.onClick();
  assert.ok(!render().some((n) => n.type === "UnrealBundlePanel"), "pinning does not open");
  press("data-lab-pin-mode");
  assert.equal(labs()[0].props["data-lab"], "unrealBundle");
  assert.equal(labs().filter((n) => n.props["data-lab"] === "unrealBundle").length, 1);
  assert.deepEqual(JSON.parse(store.getItem("polio:lab-dock.v1")).pins, ["unrealBundle"]);
  lab("unrealBundle").props.onContextMenu({ preventDefault() {}, stopPropagation() {} });
  assert.deepEqual(JSON.parse(store.getItem("polio:lab-dock.v1")).pins, []);
});

test("the Preview Cycle pill is on the console line, and the wheel scrolls its box", () => {
  const f = read("models/float/FloatModels.tsx");
  assert.match(f, /<PreviewCycleControl getStage=\{getStage\}/);
  assert.match(f, /closest\("\[data-gallery-rating\], \[data-preview-cycle-panel\]"\)/);
});

console.log(`PASS ${passed} checks: preview cycle and lab dock`);
