/** Covers: src/features/models/held/view.ts, src/features/models/select/held.ts, src/features/models/select/SelectTool.tsx */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";

const read = path => readFileSync(new URL("../src/features/models/" + path, import.meta.url), "utf8");
// Run the real selection code without constructing the WebGL renderer or loading the game.
function load(fileName, source, imports = {}, globals = {}) {
  const { outputText } = ts.transpileModule(source, { fileName, compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React,
  } });
  const exports = {};
  new Function("require", "exports", ...Object.keys(globals), outputText)(
    id => id === "three" ? THREE : imports[id] ?? {}, exports, ...Object.values(globals));
  return exports;
}
const view = read("held/view.ts");
const ast = ts.createSourceFile("view.ts", view, ts.ScriptTarget.Latest);
const stage = ast.statements.find(s => ts.isClassDeclaration(s) && s.name.text === "HeldStage");
const members = stage.members.filter(m => ["shellMat", "fillMat", "shells", "lit", "clock", "dockSide", "setLit", "pulsePart", "setRating"].includes(m.name?.getText(ast)));
const { Stage } = load("view.ts", 'import * as THREE from "three"; export class Stage { wake() {} showFit() {}\n' +
  members.map(m => m.getText(ast)).join("\n") + "\n}");
const rating = new Stage();
const root = new THREE.Group(), slide = new THREE.Mesh(new THREE.BoxGeometry()), grip = slide.clone();
root.name = "Gun";
root.add(slide, grip);
rating.alone = { root };
rating.rated = [{ part: "Gun", meshes: [slide, grip] }];
rating.setLit("Gun");
assert.equal(rating.shells.length, 0);
rating.rated = [{ part: "Slide", meshes: [slide] }, { part: "Grip", meshes: [grip] }];
grip.visible = false;
rating.setLit("Slide");
assert.equal(rating.lit, "");
grip.visible = true;
rating.setLit("Slide");
assert.equal(slide.children.length, 2);
assert.equal(grip.children.length, 0);
const shell = slide.children.find(m => m.material.side === THREE.BackSide);
assert.ok(shell.material.depthTest && !shell.material.depthWrite);
function checkTint(mat) {
  assert.equal(mat.side, THREE.FrontSide);
  assert.ok(mat.depthTest && !mat.depthWrite && mat.polygonOffset && mat.polygonOffsetUnits < 0);
}
checkTint(rating.fillMat);
for (const side of [0, 1, -1]) {
  rating.dockSide = side;
  const values = new Set();
  for (let i = 0; i <= 360; i++) {
    rating.clock = i * Math.PI / 180;
    rating.pulsePart();
    const alpha = rating.fillMat.opacity;
    assert.ok(alpha > 0 && alpha <= (side ? 0.05 : 0.10));
    assert.ok(shell.material.opacity >= 0.25 && shell.material.opacity <= 0.50);
    values.add(alpha);
  }
  assert.ok(values.size > 1);
}

const held = load("held.ts", read("select/held.ts"));
const scene = new THREE.Scene();
scene.add(root);
const pass = { scene, roots: [{ root }] };
const st = { scene, flyer: { on: true, play: true }, playKit: () => ({ passNow: () => pass }), camera: new THREE.PerspectiveCamera() };
const glow = new held.HeldGlow();
const overlay = () => scene.getObjectByName("__held_glow");
const part = { kind: "part", held: [{ mesh: slide }], line: [] };
glow.show(st, part);
assert.equal(overlay(), undefined, "rating wins over hover");
let disposed = false;
shell.material.addEventListener("dispose", () => { disposed = true; });
rating.setLit("Grip");
assert.ok(disposed && !slide.children.length);
glow.show(st, part);
checkTint(overlay().material);
assert.ok(overlay().material.opacity >= 0.14 && overlay().material.opacity <= 0.18);
for (const kind of ["gun", "hands"]) {
  glow.show(st, { kind, held: [{ mesh: slide }, { mesh: grip }] });
  assert.equal(scene.children.filter(m => m.name === "__held_glow").length, 1);
  assert.ok(overlay().material.opacity <= 0.05);
  assert.equal(overlay().geometry.attributes.position.count, slide.geometry.index.count, "skip lit grip");
}
rating.setLit("Slide");
assert.ok(glow.stale(st), "rating after hover invalidates it");
glow.show(st, null);
assert.equal(overlay(), undefined);
rating.setLit("");
assert.equal(slide.children.length + grip.children.length, 0);
rating.setLit("Grip");
rating.setRating(false);
assert.equal(grip.children.length, 0);

// Mount the effect with a real event target and controlled animation frames.
class Surface extends EventTarget {
  style = {};
  getAttribute() { return null; }
  setAttribute() {}
  removeAttribute() {}
  getBoundingClientRect() { return {}; }
}
const canvas = new Surface(), win = new Surface(), frames = new Map();
let cleanup, id = 0;
st.renderer = { domElement: canvas };
const { SelectTool } = load("SelectTool.tsx", read("select/SelectTool.tsx"), {
  react: { useState: v => [v, () => {}], useRef: current => ({ current }), useEffect: fn => { cleanup = fn(); } },
  "./held": { ...held, heldRungs: () => ({ key: "slide", rungs: [part] }) },
  "./glow": { Glow: class { group = new THREE.Group(); show() {} tint() {} dispose() {} } },
}, { window: win, document: {}, HTMLElement: Surface,
  requestAnimationFrame: fn => { frames.set(++id, fn); return id; }, cancelAnimationFrame: key => frames.delete(key) });
win.setTimeout = () => {};
win.clearTimeout = () => {};
SelectTool({ on: true, stage: () => st, wrap: { current: canvas }, mark: { addPick: () => true } });
assert.equal(overlay(), undefined, "no default highlight");
for (const event of ["pointerleave", "pointercancel", "pick", "mode", "close"]) {
  win.__sandselect.hover(1, 1);
  assert.ok(overlay());
  canvas.dispatchEvent(new Event("pointermove"));
  if (event === "close") cleanup();
  else if (event === "pick") win.__sandselect.pick();
  else if (event === "mode") {
    st.flyer.play = false;
    const [key, follow] = frames.entries().next().value;
    frames.delete(key);
    follow();
    st.flyer.play = true;
  }
  else canvas.dispatchEvent(new Event(event));
  assert.equal(overlay(), undefined, event);
  assert.equal(frames.size, event === "close" ? 0 : 1, "no queued hover after " + event);
}
console.log("PASS: part pulse, depth, whole-model guard, no stacking, hover and selection cleanup");
