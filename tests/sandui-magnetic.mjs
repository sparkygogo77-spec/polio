// node --import ./tests/lib/ts-resolve.mjs tests/sandui-magnetic.mjs
import assert from "node:assert/strict";
import { BUTTON_SIZE, buttonSlots, snapMagneticEdge } from "../src/features/hub/sandui/holdRules.ts";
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
// Doom floats in the open since WAVE20 (tests/sandui-settings-notes.mjs has its exact place).
assert.ok(!doom.docked && doom.told);
writeSaved(ui());
assert.deepEqual(reload().buttons, [doom]);
ui().editButton(doom.id, { label: "Mask", pinned: true });
ui().moveButton(doom.id, .8, .5, "right");
assert.equal(reload().buttons[0].edge, "free", "pinned: a drop does not move it");
assert.equal(reload().buttons[0].label, "Mask");
ui().unplace(doom.id);
assert.deepEqual(reload().dismissedBuiltins, [doom.id]);
assert.deepEqual(reload().buttons, []);
const custom = ui().place({ to: "mob", label: "Mob", colour: "#ffffff", icon: "M", x: .5, y: .5 });
ui().moveButton(custom.id, .98, .5, "right");
assert.equal(reload().buttons[0].edge, "right");

// C128: no two buttons share a place, floating ones included.
const star = (id, x, y, more = {}) => ({ id, to: "mob", label: id, icon: "⭐", colour: "#7bd389", x, y, told: true, at: "", docked: false, edge: "free", ...more });
const apart = (list, b = box) => {
  const { visible } = buttonSlots(list, b);
  visible.forEach(({ pos: p }, i) => {
    assert.ok(p.left >= 0 && p.top >= 0 && p.left <= b.w - BUTTON_SIZE && p.top <= b.h - BUTTON_SIZE);
    for (const { pos: q } of visible.slice(i + 1)) assert.ok(Math.abs(p.left - q.left) >= BUTTON_SIZE + 8 || Math.abs(p.top - q.top) >= BUTTON_SIZE + 8, JSON.stringify([p, q]));
  });
  return Object.fromEntries(visible.map(({ b: x, pos }) => [x.id, pos]));
};
apart([star("a", .07, .9), star("b", .07, .9)]);
apart([star("a", .07, .9), star("b", .08, .92), star("c", .06, .88), star("d", .07, .5, { docked: true, edge: "left" }), star("e", .07, .5)]);
apart(Array.from({ length: 20 }, (_, i) => star(`n${i}`, .02, .98)), { w: 400, h: 300 });
const kept = apart([star("float", .5, .5), star("pin", .5, .5, { pinned: true })]);
assert.deepEqual([kept.pin.left, kept.pin.top], [480, 280], "the pinned one stays");
const alone = apart([star("a", .3, .3), star("b", .7, .7)]);
assert.deepEqual([alone.a.left, alone.b.left], [280, 680], "clear ones do not move");
assert.equal(buttonSlots([star("a", .5, .5, { inFolder: true }), star("b", .5, .5)], box).visible[0].pos.left, 480, "a floating one in the folder holds no place");
const twice = readSaved(JSON.stringify({ buttons: [doom, doom, star("x", .1, .1), star("x", .1, .1), star("d2", .2, .2, { to: "doom" })] })).buttons;
assert.deepEqual(twice.map(b => b.id).sort(), ["d2", "x"], "one Doom, one of each id");

// C128: "sandbox" once in a title, whatever it ends in.
const sf = await import("../src/features/creatures/scenefile.ts");
const gun = "Exp solo opus56low gun AN-94 v1.glb";
for (const [raw, want] of [
  [`${gun} sandbox sandbox sandbox · S`, `${gun} sandbox`], [`${gun} sandbox sandbox s`, `${gun} sandbox`],
  [`${gun} sandbox sandbox · B`, `${gun} sandbox · B`], [`${gun} sandbox sandbox · S (kept)`, `${gun} sandbox (kept)`],
  ["Sandbox sandbox sandbox", "Sandbox"], ["My sandbox rifle", "My sandbox rifle"], [`${gun} sandbox`, `${gun} sandbox`],
]) assert.equal(sf.oneSandbox(raw), want);
assert.equal(sf.plainName(`${gun} sandbox sandbox sandbox · S`), gun);
assert.equal(sf.plainName("Rifle · S"), "Rifle · S", "an option letter with no sandbox stays");
for (const start of [`${gun} sandbox sandbox sandbox · S`, "Rifle sandbox · B", "Sandbox", "Rifle sandbox (kept)"]) {
  let title = start;
  for (let i = 0; i < 5; i++) { title = sf.sandboxTitle(title); assert.equal(title.match(/sandbox/gi).length, 1, title); }
}
assert.equal(sf.toScene({ id: "s1abcd", name: "A sandbox sandbox · S", main: "a.glb", guests: [], selected: "main" }).name, "A sandbox");

const w = { owner: "builder", id: "mob", w: 400, h: 300, x: 123, y: 200, z: 1 };
ui().pin(w, true);
for (const patch of [{ owner: "sandbox" }, { id: "other" }, { w: 401 }, { h: 301 }]) {
  assert.equal(reload().pins[pinKey({ ...w, ...patch })], undefined);
}
assert.deepEqual(opening(reload(), w.id, w.owner, box, { w: 400, h: 300 }), { w: 400, h: 300, x: 123, y: 200 });
ui().pin(w, false);
assert.deepEqual(reload().pins, {});
assert.deepEqual(reload().buttons, ui().buttons);
console.log("Passed button spacing, one sandbox per title, magnetic rails, stacking, permanent buttons, dismissal and size-specific pins.");
