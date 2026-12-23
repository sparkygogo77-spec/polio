import assert from "node:assert/strict";
import { iconPosition, lineAppearance, namePopup } from "../src/features/usage/live/chartEras.ts";

const ids = ["running", "resting", "zoomed"];
for (const [pointer, keyboard, expected] of [
  [undefined, undefined, undefined],
  ["resting", undefined, "resting"],
  [undefined, "running", "running"],
  ["zoomed", "running", "zoomed"],
  [undefined, "running", "running"],
  [undefined, undefined, undefined],
]) {
  for (const id of ids) {
    const { showName, opacity } = lineAppearance(id, pointer, keyboard);
    assert.equal(showName, id === expected);
    if (!expected || id === expected) assert.equal(opacity, 1);
    else assert.ok(opacity > 0 && opacity < 1);
  }
}

for (const [panel, height, radius] of [[385, 170, 9], [1100, 380, 16]]) {
  const width = panel - 64;
  const icons = [];
  for (let i = 0; i < 18; i++) {
    const icon = iconPosition({ x: width, y: height - 36, r: radius }, icons, width + 18, height - 22);
    assert.ok(icon.x >= radius && icon.x + radius <= width + 18);
    assert.ok(icon.y >= radius && icon.y + radius <= height - 22);
    for (const p of icons) assert.ok(Math.hypot(icon.x - p.x, icon.y - p.y) >= icon.r + p.r);
    icons.push(icon);
  }
  for (const x of [0, width / 2, width, width + 18]) {
    for (const y of [0, height / 2, height - 1]) {
      const box = namePopup(x, y, width, height, icons.map(p => ({ ...p, y: p.y + 22 })));
      assert.ok(box.left >= 0 && box.maxWidth > 0 && box.left + box.maxWidth <= width);
      assert.ok(box.top >= 0 && box.top + box.height <= height);
      assert.ok(box.top > y || box.top + box.height < y);
    }
  }
}
console.log("Live chart inspection, clustered icons and popup bounds passed at 385px and 1100px.");
