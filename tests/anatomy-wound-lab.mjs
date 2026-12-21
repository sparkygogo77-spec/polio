// Covers: src/features/models/wounds/anatomyView.ts, src/features/models/wounds/AnatomyPanel.tsx
import assert from "node:assert/strict";
import { NearestFilter } from "three";
import { anatomyFrame, anatomyPresets, anatomyTexture, anatomyView } from "../src/features/models/wounds/anatomyView.ts";

const expected = {
  Normal: [1, false, false, false, true],
  "Skull & Brain X-Ray": [.12, true, true, false, false],
  "Full Bones + Blood": [0, true, false, true, true],
  "Headshot Anatomy": [.2, true, true, false, true],
};
const keys = ["skinOpacity", "showSkull", "showBrain", "showBones", "showBlood"];
assert.deepEqual(Object.keys(anatomyPresets), Object.keys(expected));
for (const [name, values] of Object.entries(expected)) {
  assert.deepEqual(anatomyPresets[name], Object.fromEntries(keys.map((k, i) => [k, values[i]])));
}
assert.deepEqual(anatomyView(), anatomyPresets.Normal);
for (const [skinOpacity, result] of [[-1, 0], [2, 1], [.42, .42], [NaN, 1], [Infinity, 1]]) {
  assert.equal(anatomyView({ skinOpacity }).skinOpacity, result);
}

for (let mask = 0; mask < 16; mask++) {
  for (const skinOpacity of [0, .4, 1]) for (const hit of [false, true]) {
    const input = { skinOpacity, showOrgans: true, showHeart: true, organs: ["lung"] };
    keys.slice(1).forEach((key, i) => input[key] = Boolean(mask & (1 << i)));
    const frame = anatomyFrame(input, hit);
    assert.deepEqual(Object.keys(frame.view).sort(), [...keys].sort());
    const allowed = new Set();
    if (skinOpacity) allowed.add("skin");
    if (input.showSkull) allowed.add("skull");
    if (input.showBrain) allowed.add("brain");
    if (input.showBones) allowed.add("bones");
    if (input.showBlood && hit) allowed.add("blood");
    assert.deepEqual(new Set(frame.chunks.map(c => c.layer)), allowed);
    assert.equal(frame.brainExposed, hit && skinOpacity < 1 && input.showBrain);
    assert.equal(frame.skullExposed, hit && skinOpacity < 1 && input.showSkull);
    assert.equal(frame.chunks.some(c => c.kind === "fragment"), frame.brainExposed || frame.skullExposed);
  }
}

const shot = anatomyFrame(anatomyPresets["Headshot Anatomy"], true);
assert.ok(shot.brainExposed && shot.skullExposed);
for (const [layer, kind] of [["brain", "fragment"], ["skull", "fragment"], ["blood", "cavity"], ["blood", "splatter"]]) {
  assert.ok(shot.chunks.some(c => c.layer === layer && c.kind === kind));
}
for (const preset of Object.values(anatomyPresets)) {
  for (const chunk of anatomyFrame(preset, true).chunks) {
    const texture = anatomyTexture(chunk);
    assert.ok(texture.isDataTexture && texture.image.data instanceof Uint8Array);
    assert.equal(texture.image.data.length, chunk.width * chunk.height * 4);
    assert.equal(texture.magFilter, NearestFilter);
    assert.equal(texture.minFilter, NearestFilter);
    texture.dispose();
  }
}
console.log("PASS  4 presets, opacity, 96 layer/hit combinations, no extra anatomy, headshot fragments and Node textures");
