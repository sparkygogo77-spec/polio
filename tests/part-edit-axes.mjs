// Covers: src/features/models/anvil/blocks.ts, src/features/models/anvil/AnvilUi.tsx, src/features/models/anvil/GunWheel.tsx, src/features/hub/sandui/SandUi.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { BoxGeometry } from "three";
import { addStep, partAxes, shaped, sizeNow, workspaceAction } from "../src/features/models/anvil/blocks.ts";

function box(name, x, y, width, height) {
  const g = new BoxGeometry(width, height, 2).translate(x, y, 0);
  return { name, pos: g.attributes.position.array, index: new Uint32Array(g.index.array), uv: null };
}
function range(mesh, axis) {
  const values = mesh.pos.filter((_, i) => i % 3 === axis);
  return [Math.min(...values), Math.max(...values)];
}
const gun = [
  box("Grip", 0, -2, 2, 4), box("Cap", 0, -4.5, 2, 1),
  box("Receiver", 0, 1, 4, 2), box("Barrel", 4, 1, 4, 2),
  box("Muzzle", 7, 1, 2, 2), box("Detached", 7, 8, 2, 2),
];
const size = (m, i, k) => ({ t: "size", on: [{ m }], ...partAxes(m)[i], k, follow: true });
for (const name of ["Barrel", "Receiver"]) {
  assert.deepEqual(partAxes(name).map(a => a.ax), [0, 2, 1]);
  assert.deepEqual(partAxes(name).map(a => a.label), ["Length", "Thickness", "Height"]);
}
for (const name of ["Grip", "Foregrip"]) assert.deepEqual(partAxes(name).map(a => a.ax), [1, 2, 0]);
const grip = shaped(gun, [size("Grip", 0, .5)]);
assert.deepEqual(range(grip.get("Grip"), 1), [-2, 0]);
assert.deepEqual(range(grip.get("Grip"), 0), [-1, 1]);
assert.deepEqual(range(grip.get("Cap"), 1), [-3, -2]);
assert.ok(!grip.has("Receiver"));
let steps = [size("Barrel", 0, 1.5), size("Barrel", 1, 1.5), size("Barrel", 2, .5)];
const long = shaped(gun, steps);
assert.deepEqual([0, 1, 2].map(a => range(long.get("Barrel"), a)), [[2, 8], [.5, 1.5], [-1.5, 1.5]]);
assert.deepEqual(range(long.get("Muzzle"), 0), [8, 10]);
assert.ok(!long.has("Detached"));
steps = addStep(steps, size("Barrel", 0, 1));
assert.equal(sizeNow(steps, [{ m: "Barrel" }], 0), 1);
assert.deepEqual(range(shaped(gun, steps).get("Muzzle"), 0), [6, 8]);
assert.deepEqual(range(shaped(gun, [size("Receiver", 0, .5)]).get("Muzzle"), 0), [4, 6]);

for (const hit of [true, false]) assert.equal(workspaceAction(2, hit), "pan");
assert.equal(workspaceAction(0, false), "rotate");
assert.equal(workspaceAction(0, true), "menu");
assert.equal(workspaceAction(1, true), null);
const source = path => readFileSync(new URL("../src/features/models/" + path, import.meta.url), "utf8");
const ui = source("anvil/AnvilUi.tsx");
assert.match(source("viewer.ts"), /LEFT: THREE.MOUSE.ROTATE,.*RIGHT: THREE.MOUSE.PAN/);
assert.match(ui, /workspaceAction\(e.button, hit\)/);
assert.match(ui, /d\.moved[\s\S]*?return;\s*if \(d.menu\)[\s\S]*?openPartMenu\(st, e,/);
assert.match(ui, /partAxes\(name\).map[\s\S]*?type="range"/);
assert.match(ui, /light.show\(root, on\)/);

// Exercise the SandUi handlers with both browser contextmenu event orders.
const sand = source("../hub/sandui/SandUi.tsx");
const start = sand.indexOf("let down: PointerEvent | null = null, moved");
const end = sand.indexOf('window.addEventListener("pointermove", track', start);
assert.ok(start >= 0 && end > start);
const handlers = stripTypeScriptTypes(sand.slice(start, end));
const make = new Function("stage", "el", "onTheAnvil", "openPartMenu",
  handlers + "\nreturn { pdown, track, ctx, finish };");
const canvas = {};
let menus = 0;
const mouse = make(() => ({ renderer: { domElement: canvas } }),
  { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, () => false, () => ++menus);
const event = { pointerId: 1, button: 2, target: canvas, clientX: 20, clientY: 30,
  preventDefault() {}, stopPropagation() {} };
for (const early of [true, false]) {
  for (const drag of [true, false]) {
    const before = menus;
    mouse.pdown(event);
    if (early) mouse.ctx(event);
    assert.equal(menus, before);
    if (drag) mouse.track({ ...event, clientX: 60 });
    mouse.finish({ ...event, type: "pointerup" });
    if (!early) mouse.ctx(event);
    assert.equal(menus, before + Number(!drag));
  }
}
console.log("ok  part-edit-axes");
