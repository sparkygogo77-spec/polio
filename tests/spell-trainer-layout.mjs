import assert from "node:assert/strict";
import {
  createDefaultFrostLayout, createDefaultFireLayout, createDefaultTrainerVisitLayout,
  addSpellSlot, removeSpellSlot, updateSpellSlot, reorderSpellSlot, cycleSlotState,
  updateTrainerHeader, spellSchoolToUiDoc, trainerVisitToUiDoc,
} from "../src/features/hub/uiStudio/spellTrainerLayout.ts";

const visit = createDefaultTrainerVisitLayout();
assert.deepEqual({ ...visit, slots: [] }, {
  id: "trainer-visit", trainerName: "[Trainer Name]", locationLabel: "[Location]",
  portraitTag: "[Portrait Frame]", dialoguePlaceholder: "[Visit Prompt Placeholder]",
  schoolFocus: "mixed", slots: [],
});
assert.deepEqual(visit.slots.map(s => s.school), ["frost", "fire"]);

function checkDoc(doc, slots) {
  assert.equal(doc.schema, "lantern-ui-layout-v1");
  assert.equal(doc.source, "builder");
  assert.ok(doc.id && doc.name && doc.canvas.width > 0 && doc.canvas.height > 0);
  assert.deepEqual(doc.widgets.filter(w => w.kind === "slot").map(w => w.id), slots.map(s => s.id));
  assert.equal(new Set(doc.widgets.map(w => w.id)).size, doc.widgets.length);
  for (const [i, widget] of doc.widgets.entries()) {
    assert.equal(widget.z, i);
    assert.ok(widget.style.bg && widget.style.fg && widget.style.border && widget.style.accent);
    assert.equal(widget.rect.length, 4);
    const [x, y, w, h] = widget.rect;
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1 && y + h <= 1);
  }
}

for (const [school, defaults] of [["frost", createDefaultFrostLayout], ["fire", createDefaultFireLayout]]) {
  const slots = defaults();
  assert.ok(slots.length >= 2);
  assert.notEqual(defaults()[0], slots[0]);
  for (const [order, slot] of slots.entries()) {
    const label = school === "frost" ? "Frost" : "Fire";
    assert.deepEqual(slot, {
      id: school + "-" + (order + 1), school, order, label: label + " Slot " + (order + 1),
      icon: "[Icon]", hotkey: "[Key]", tierTag: "[Tier]", costPlaceholder: "[Cost]",
      reqPlaceholder: "[Req]", state: "locked", notesPlaceholder: "[Notes]",
    });
  }
  const doc = spellSchoolToUiDoc(school, slots);
  checkDoc(doc, slots);
  assert.doesNotMatch(JSON.stringify([doc, visit, trainerVisitToUiDoc(visit)]), /damage|dmg|lore|quest|boss|skill.tree|power|mana|gold/i);
  slots.forEach(Object.freeze);
  Object.freeze(slots);
  const id = slots[0].id;
  let preview = slots;
  for (const state of ["learnable", "learned", "locked"]) {
    preview = cycleSlotState(preview, id);
    assert.equal(preview[0].state, state);
  }
  const added = addSpellSlot(slots, school);
  assert.equal(added.length, slots.length + 1);
  assert.deepEqual(removeSpellSlot(added, added.at(-1).id), slots);
  const moved = reorderSpellSlot(slots, 0, 2);
  assert.equal(moved[2].id, id);
  assert.deepEqual(moved.map(s => s.order), [0, 1, 2]);
  assert.deepEqual(reorderSpellSlot(slots, -1, 2), slots);
  const remaining = removeSpellSlot(slots, id);
  assert.deepEqual(remaining.map(s => s.order), [0, 1]);
  let many = remaining;
  while (many.length < 125) many = addSpellSlot(many, school);
  checkDoc(spellSchoolToUiDoc(school, many), many);
  checkDoc(spellSchoolToUiDoc(school, []), []);
  assert.deepEqual(slots, defaults());
}

const patch = {
  trainerName: "[Name edit]", locationLabel: "[Location edit]", portraitTag: "[Portrait edit]",
  dialoguePlaceholder: "[Prompt edit]", schoolFocus: "fire",
};
const header = updateTrainerHeader(visit, patch);
const extended = addSpellSlot(header, "fire");
const id = extended.slots.at(-1).id;
const edits = {
  label: "[Edit Spell Name]", hotkey: "[Edit Key]", icon: "[Edit Icon]", tierTag: "[Edit Tier]",
  costPlaceholder: "[Edit Cost]", reqPlaceholder: "[Edit Req]", notesPlaceholder: "[Edit Notes]",
};
const edited = cycleSlotState(updateSpellSlot(extended, id, edits), id);
const doc = trainerVisitToUiDoc(edited);
checkDoc(doc, edited.slots);
assert.ok(doc.widgets.some(w => w.kind === "portrait"));
for (const label of [...Object.values(patch), "Available to Learn"]) {
  assert.ok(doc.widgets.some(w => w.label === label));
}
const group = doc.widgets.filter(w => w.groupId === id);
assert.equal(group[0].icon, edits.icon);
assert.equal(group[0].hotkey, edits.hotkey);
assert.deepEqual(group.map(w => w.label), [
  edits.label, edits.tierTag, edits.costPlaceholder, edits.reqPlaceholder, edits.notesPlaceholder, "learnable",
]);
assert.deepEqual(removeSpellSlot(edited, id), header);
assert.deepEqual(visit, createDefaultTrainerVisitLayout());
console.log("Spell and trainer layout checks passed.");
