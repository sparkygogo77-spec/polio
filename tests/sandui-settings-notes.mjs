// node tests/sandui-settings-notes.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import "./lib/ts-resolve.mjs";

registerHooks({
  resolve(spec, context, next) {
    return next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : spec, context);
  },
});
const data = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: key => data.get(key) ?? null,
  setItem: (key, value) => data.set(key, value),
  removeItem: key => data.delete(key),
} });
const { readSaved, useSandUi } = await import("../src/features/hub/sandui/sandStore.ts");
const { buttonSlots, snapMagneticEdge } = await import("../src/features/hub/sandui/holdRules.ts");
const ui = useSandUi.getState;
const key = "polio.sandbox.ui.v1";
const reload = () => {
  useSandUi.setState({ loaded: false });
  ui().load();
  return ui().buttons;
};
const box = { w: 1620, h: 1068 };
const [doom] = reload();
assert.equal(doom.label, "Doom");
assert.equal(doom.icon, "⭐");
assert.equal(doom.colour, "#7bd389");
assert.equal(doom.to, "doom");
assert.ok(doom.told);
assert.deepEqual(buttonSlots([doom], box).visible[0].pos,
  { left: 790, top: box.h * .4 - 20, edge: "free", docked: false });
const old = { ...doom, at: "2026-12-19", icon: "🎭", docked: true, edge: "left", x: 0, y: .35 };
const read = (buttons, dismissedBuiltins = []) => readSaved(JSON.stringify({ buttons, dismissedBuiltins })).buttons;
assert.deepEqual(read([old]), [doom]);
const edited = { ...old, label: "Mask", x: .99, y: .72, edge: "right", pinned: true };
assert.deepEqual(read([edited]), [edited]);
const original = { ...edited, id: "bmxv9kjnh", icon: "⭐" };
assert.deepEqual(read([old, original]), [original]);
assert.deepEqual(read([old], [original.id]), []);
localStorage.setItem(key, JSON.stringify({ buttons: [original, old] }));
reload();
ui().place(doom);
assert.deepEqual(reload(), [original]);
ui().unplace(original.id);
assert.deepEqual(reload(), []);
console.log("Passed Doom placement, migration, edits, deduplication and dismissal");

for (const [edge, x, y] of [["left", 49, 205], ["right", 1577, 326], ["bottom", 710, 1027]]) {
  const slot = snapMagneticEdge({ left: x, top: y }, box);
  assert.equal(slot.edge, edge);
  const { id } = ui().place({ to: "wounds", label: edge, icon: "🎯", colour: "#ffcf90", x: .5, y: .4 });
  ui().moveButton(id, (slot.left + 20) / box.w, (slot.top + 20) / box.h, edge);
  ui().editButton(id, { pinned: true, rating: 8 });
  const before = reload().find(b => b.id === id);
  ui().editButton(id, { inFolder: true });
  const hidden = buttonSlots(reload(), box);
  assert.ok(!hidden.visible.some(item => item.b.id === id));
  assert.ok(hidden.occupied.some(p => p.left === slot.left && p.top === slot.top));
  ui().editButton(id, { label: "Updated", inFolder: false });
  const restored = buttonSlots(reload(), box).visible.find(item => item.b.id === id);
  assert.deepEqual(restored.pos, slot);
  assert.deepEqual(restored.b, { ...before, label: "Updated", inFolder: false });
}
console.log("Passed Test Folder round trips and exact left, right and bottom positions");

const { availablePanel, contrastKey, motionKey, motionOptions, resetPreferences } =
  await import("../src/features/studio/settingspage/preferences.ts");
const { useSettings, getSetting, registerSettingDefs } = await import("../src/core/settings/store.ts");
const { genfeed, HIDE_DRAW } = await import("../src/features/agents/gen/index.ts");
registerSettingDefs(genfeed.settings);
const settings = useSettings.getState;
assert.equal(availablePanel("pictures", ["look", "motion"]), "look");
assert.equal(availablePanel("pages", ["inspector"]), "inspector");
assert.equal(availablePanel("motion", ["look", "motion"]), "motion");
settings().set("privacy.blur", true);
for (const [id, value] of [[contrastKey, true], [HIDE_DRAW, false], ...motionOptions.map(o => [motionKey, o.value])]) {
  settings().set(id, value);
  assert.equal(getSetting(id), value);
  const snapshot = localStorage.getItem("builder.settings");
  useSettings.setState({ values: {} });
  localStorage.setItem("builder.settings", snapshot);
  await useSettings.persist.rehydrate();
  assert.equal(getSetting(id), value);
}
resetPreferences(settings().reset, HIDE_DRAW);
await useSettings.persist.rehydrate();
assert.equal(getSetting(contrastKey), false);
assert.equal(getSetting(HIDE_DRAW), true);
assert.equal(getSetting(motionKey), "full");
assert.deepEqual(settings().values, { "privacy.blur": true });
console.log("Passed live settings, persistence, panel fallback and scoped reset");
