/**
 * No server. node --import ./tests/lib/ts-resolve.mjs tests/hotbar-inventory.mjs
 * Covers: src/features/play/PlayBar.tsx, src/features/play/InventoryOverlay.tsx, src/features/hub/sandui/SandQuestions.tsx
 */
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { Hotbar, HAND, ITEMS, SLOTS, slotOfCode } from "../src/features/play/hotbar.ts";
import { equipInSandbox, inventoryRows } from "../src/features/play/inventory.ts";
import { tick } from "../src/features/hub/sandui/holdRules.ts";
import { Flyer } from "../src/features/models/fly.ts";
import { PlayKit } from "../src/features/play/kit.ts";
import { dropHeld, stepAnvil } from "../src/features/models/stage/anvil.ts";

const bar = new Hotbar([]);
assert.equal(SLOTS.length, 9);
for (let i = 0; i < 9; i++) {
  assert.equal(slotOfCode("Digit" + (i + 1)), i);
  assert.equal(slotOfCode("Numpad" + (i + 1)), i);
  bar.equip(ITEMS[i]);
}
assert.equal(slotOfCode("Digit0"), -1);
const full = bar.slots.slice();
bar.press(0);
bar.press(0);
assert.equal(bar.held, full[0]);
bar.equip(full[4]);
assert.deepEqual(bar.slots, full);
bar.equip(ITEMS[10]);
assert.equal(bar.held, ITEMS[10]);
assert.equal(bar.selected, 4);
assert.equal(bar.collected.get(full[4].id), full[4]);
assert.equal(new Hotbar().slots.includes(ITEMS[10]), false);
console.log("PASS 1–9 select stable slots, reuse and overflow stay local");

const takes = ["a", "b", "c"].map(key => ({
  key, label: "Take " + key, name: "rifle", vkey: "round/set",
  url: "http://localhost/projects/model?project=lanterns&path=" + encodeURIComponent(key + "/rifle.glb"),
}));
const live = [{ id: "round", title: "Rate these", at: 1, takes: [...takes,
  { key: "d", name: "croc", url: "/models/croc.glb", label: "Croc", vkey: "round" }] }];
const state = tick({ snaps: { round: live[0] }, held: {} }, "round", "c", true, 2);
const rows = inventoryRows(state, live, 3, []);
assert.deepEqual(rows.map(r => r.item.review.option), ["a", "b"]);
assert.equal(rows[0].item.review.question, "round/set");
assert.notEqual(rows[0].item.id, rows[1].item.id);
assert.deepEqual(inventoryRows(state, [], 3, []), rows);
console.log("PASS inventory keeps unchecked takes, excludes checked takes and creatures");

globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { querySelector: () => null });
const flyer = new Flyer(new EventTarget(), () => {});
let rendered, ground;
const kit = Object.assign(Object.create(PlayKit.prototype), {
  hotbar: new Hotbar([]), setItem(item) { rendered = item; }, attack() {},
});
const anvil = {
  group: { position: new Vector3(10, 0, 10) }, holder: { visible: true }, step() {},
  forge: { step() {}, solids: () => [] },
  dropOn(spot, ref) { ground = this.ground = spot; this.now = ref; this.state = "lying"; this.droppedAt = -5000; },
  pickUp() { assert.fail("walking over a dropped item must not equip it"); },
};
const stage = {
  flyer, anvil, playKit: () => kit, anvilOf: () => anvil, wakeFights() {}, groundAt: () => 0,
  fly(mode) { flyer.begin(new PerspectiveCamera(), new Vector3(), mode); flyer.kit = kit; return true; },
};
flyer.onDrop = () => dropHeld.call(stage);
const key = (code, props = {}) => window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { code, ...props }));
const [a, b] = rows.map(r => r.item);
assert.ok(equipInSandbox(stage, a));
assert.equal(rendered, a);
assert.ok(flyer.play);
key("KeyE", { ctrlKey: true });
assert.equal(flyer.inventory, false);
key("KeyE");
assert.ok(flyer.inventory && flyer.cursor);
key("KeyE", { repeat: true });
key("KeyQ");
assert.equal(kit.hotbar.held, a);
assert.ok(flyer.inventory);
key("Escape");
assert.ok(!flyer.inventory && flyer.play);
key("KeyE");
key("KeyE");
assert.equal(flyer.inventory, false);
equipInSandbox(stage, b);
assert.equal(rendered, b);
key("Digit1");
key("Digit1");
assert.equal(rendered, a);
console.log("PASS Flyer E opens and closes, Esc resumes, question selections equip directly");

kit.syncShelf([a, b]);
key("KeyQ");
assert.equal(rendered, HAND);
assert.equal(stage.holding, null);
assert.equal(anvil.now.url, a.url);
assert.equal(kit.hotbar.slots[0], null);
flyer.player.place(ground.x, 1.62, ground.z, 0, 0);
stepAnvil.call(stage, .02);
kit.syncShelf([a, b]);
key("KeyH");
key("KeyH");
key("Digit1");
assert.equal(kit.hotbar.held, HAND);
key("Digit2");
assert.equal(rendered, b);
kit.syncShelf([a]);
assert.equal(rendered, HAND);
assert.equal(kit.hotbar.indexOf(b), -1);
equipInSandbox(stage, a);
assert.equal(rendered, a);
flyer.end();
console.log("PASS Q and shelf removal clear slots, walking, H and refresh cannot restore them");
