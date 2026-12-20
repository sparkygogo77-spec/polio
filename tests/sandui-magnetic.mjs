// node --import ./tests/lib/ts-resolve.mjs tests/sandui-magnetic.mjs
import assert from "node:assert/strict";
import { snapMagneticEdge } from "../src/features/hub/sandui/holdRules.ts";
import { opening, pinKey, readSaved, useSandUi, writeSaved } from "../src/features/hub/sandui/sandStore.ts";

const box = { w: 1000, h: 600 };
const snap = (left, top, taken = []) => snapMagneticEdge({ left, top }, box, taken);
assert.deepEqual(snap(76, 200), { left: 48, top: 200, docked: true, edge: "left" });
assert.equal(snap(77, 200).edge, "free");
assert.equal(snap(932, 200).edge, "right");
assert.equal(snap(500, 532).edge, "bottom");
const taken = [];
for (const [x, y] of [[12, 200], [48, 200], [48, 201], [960, 540], [960, 540], [500, 560], [500, 560]]) {
  const slot = snap(x, y, taken);
  assert.ok(slot.docked);
  for (const p of taken) assert.ok(Math.abs(p.left - slot.left) >= 48 || Math.abs(p.top - slot.top) >= 48);
  taken.push(slot);
}
assert.deepEqual(taken.slice(0, 3).map(p => p.left), [48, 48, 48]);

const storage = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
} });
const ui = useSandUi.getState;
const reload = () => readSaved(localStorage.getItem("polio.sandbox.ui.v1"));
ui().load();
const doom = ui().buttons[0];
assert.equal(doom.id, "builtin-doom");
assert.equal(doom.label, "Doom");
assert.equal(doom.colour, "#7bd389");
assert.equal(doom.to, "doom");
assert.ok(doom.docked && doom.told);
writeSaved(ui());
assert.deepEqual(reload().buttons, [doom]);
ui().editButton(doom.id, { label: "Mask", pinned: true });
ui().moveButton(doom.id, .8, .5, "right");
assert.equal(reload().buttons[0].edge, "left");
assert.equal(reload().buttons[0].label, "Mask");
ui().unplace(doom.id);
assert.deepEqual(reload().dismissedBuiltins, [doom.id]);
assert.deepEqual(reload().buttons, []);
const custom = ui().place({ to: "mob", label: "Mob", colour: "#ffffff", icon: "M", x: .5, y: .5 });
ui().moveButton(custom.id, .98, .5, "right");
assert.equal(reload().buttons[0].edge, "right");

const w = { owner: "builder", id: "mob", w: 400, h: 300, x: 123, y: 200, z: 1 };
ui().pin(w, true);
for (const patch of [{ owner: "sandbox" }, { id: "other" }, { w: 401 }, { h: 301 }]) {
  assert.equal(reload().pins[pinKey({ ...w, ...patch })], undefined);
}
assert.deepEqual(opening(reload(), w.id, w.owner, box, { w: 400, h: 300 }), { w: 400, h: 300, x: 123, y: 200 });
ui().pin(w, false);
assert.deepEqual(reload().pins, {});
assert.deepEqual(reload().buttons, ui().buttons);
console.log("Passed magnetic rails, stacking, permanent buttons, dismissal and size-specific pins.");
