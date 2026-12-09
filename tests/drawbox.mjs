// 🔲 DRAWBOX: boxes drawn from their centre, rounded to a circle, nested on a grid, and the `drawbox` press the Helper saves.
// No server: the pure helpers and the Helper's row writer run in Node 24. The wiring (button beside Mark up) is read from source.
// Run: node tests/drawbox.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log(`ok - ${name}`); } catch (e) { fail++; console.log(`not ok - ${name}\n  ${e.message.split("\n").join("\n  ")}`); } };

const exists = fs.existsSync(path.join(root, "src/features/drawbox/boxes.ts"));
const B = exists ? await import(pathToFileURL(path.join(root, "src/features/drawbox/boxes.ts")).href) : null;
const look = { fill: "rgb(20,16,32)", edge: "rgba(255,255,255,.28)", ink: "rgb(246,241,255)" };
const mk = (id, parent, r, extra = {}) => ({ id, parent, ...r, round: 0, prompt: "", iterations: 1, look, custom: false, ...extra });

await ok("a box grows from the press point outward: the press stays its centre, sizes on the grid", () => {
  assert.ok(B, "src/features/drawbox/boxes.ts is missing");
  const b = B.fromCentre([400, 304], [460, 344]);
  assert.deepEqual(b, { x: 336, y: 264, w: 128, h: 80 });
  assert.equal(b.x + b.w / 2, 400); assert.equal(b.y + b.h / 2, 304);
  /* Dragging the other way gives the same box. */
  assert.deepEqual(B.fromCentre([400, 304], [340, 264]), b);
  /* 🔲 DRAWSNAP: a press off the grid moves the centre at most half a grid step, and every edge lands on the grid. */
  const off = B.fromCentre([403, 299], [460, 340]);
  assert.ok(Math.abs(off.x + off.w / 2 - 403) <= 4 && Math.abs(off.y + off.h / 2 - 299) <= 4, JSON.stringify(off));
  assert.ok(off.x % 8 === 0 && off.y % 8 === 0 && off.w % 8 === 0 && off.h % 8 === 0, JSON.stringify(off));
});

await ok("the round handle takes it from square corners to a full circle", () => {
  const sq = { w: 100, h: 100 };
  assert.equal(B.roundFrom(sq, 0), 0);
  assert.equal(B.roundFrom(sq, 25), 0.5);
  assert.equal(B.roundFrom(sq, 500), 1);
  assert.equal(B.radiusOf({ ...sq, round: 1 }), 50);
  assert.equal(B.isCircle({ ...sq, round: 1 }), true);
  assert.equal(B.isCircle({ w: 160, h: 100, round: 1 }), false);
});

await ok("boxes on boxes: a press inside a box nests the new one in it, snapped to the parent's grid and held inside it", () => {
  const big = mk(1, null, { x: 100, y: 100, w: 400, h: 300 });
  const inner = mk(2, 1, { x: 120, y: 120, w: 80, h: 40 });
  const boxes = [big, inner];
  assert.equal(B.boxAt(boxes, [150, 130]).id, 2, "deepest box wins");
  assert.equal(B.boxAt(boxes, [450, 350]).id, 1);
  assert.equal(B.boxAt(boxes, [20, 20]), null);
  const c = B.fromCentre([483, 203], [700, 240], big);
  assert.ok(c.x >= big.x && c.x + c.w <= big.x + big.w, `held inside: ${JSON.stringify(c)}`);
  assert.equal((c.x - big.x) % B.GRID, 0, "corner on the parent's grid (across)");
  assert.equal((c.y - big.y) % B.GRID, 0, "corner on the parent's grid (down)");
  /* 🔲 DRAWSNAP: a parent off the screen grid, presses anywhere in it (edges too): every part's corner and size land on its grid. */
  const odd = mk(3, null, { x: 101, y: 59, w: 203, h: 147 });
  for (let px = odd.x; px <= odd.x + odd.w; px += 7) for (let py = odd.y; py <= odd.y + odd.h; py += 11) {
    const k = B.fromCentre([px, py], [px + 29, py + 13], odd);
    assert.ok(k.x >= odd.x && k.y >= odd.y && k.x + k.w <= odd.x + odd.w && k.y + k.h <= odd.y + odd.h, `held inside: ${JSON.stringify(k)}`);
    assert.ok((k.x - odd.x) % 8 === 0 && (k.y - odd.y) % 8 === 0 && k.w % 8 === 0 && k.h % 8 === 0, `on the grid: ${JSON.stringify(k)}`);
  }
  /* Moving the big box carries its parts; a part cannot leave its box. */
  const moved = B.moveBy(boxes, 1, { x: 100, y: 100 }, 37, 0);
  assert.equal(moved.find((b) => b.id === 2).x, 120 + 36, "snapped move: 37 px is 36");
  const held = B.moveBy(boxes, 2, { x: 120, y: 120 }, 999, 999);
  const h2 = held.find((b) => b.id === 2);
  assert.equal(h2.x + h2.w, 500); assert.equal(h2.y + h2.h, 400);
  /* Resizing a box never cuts a part off. */
  const small = B.sizeTo(boxes, 1, [130, 130]).find((b) => b.id === 1);
  assert.ok(small.w >= 100 && small.h >= 60, JSON.stringify(small));
  assert.deepEqual(B.familyOf(boxes, 1), [1, 2]);
});

await ok("the press carries every box: place, size, roundness, nesting, look, prompt, attempts, where", () => {
  const boxes = [
    mk(5, null, { x: 100, y: 100, w: 400, h: 300 }, { prompt: "a music player", iterations: 3, round: 0.1 }),
    mk(7, 5, { x: 120, y: 340, w: 360, h: 40 }, { prompt: "play bar", iterations: 2 }),
    mk(6, 5, { x: 120, y: 120, w: 80, h: 80 }, { prompt: "spinning record icon", round: 1, look: { ...look, fill: "#ff00aa" }, custom: true }),
  ];
  const p = B.pressOf(boxes, { surface: "sandbox", page: "/builder", panel: "Models" }, { w: 1000, h: 800 }, "", { mime: "image/webp", data: "AAAA" });
  assert.equal(p.kind, "drawbox");
  assert.equal(p.target, "coordinator");
  assert.equal(p.boxes.length, 3);
  const [a, b, c] = p.boxes;
  assert.equal(a.n, 1); assert.equal(a.parent, null); assert.equal(a.prompt, "a music player"); assert.deepEqual(a.children, [2, 3]);
  assert.equal(b.prompt, "spinning record icon", "reading order: top part first"); assert.equal(b.parent, 1); assert.equal(b.shape, "circle"); assert.equal(b.customLook, true);
  assert.deepEqual(b.inParent, { x: 0.05, y: 0.0667, w: 0.2, h: 0.2667 });
  assert.equal(c.iterations, 2); assert.equal(c.depth, 1);
  assert.equal(p.attempts, 3);
  assert.equal(p.where.surface, "sandbox");
  assert.match(p.lines[1], /^Box 2, inside box 1, 80×80 px circle .*"spinning record icon"; 1 attempt$/);
  assert.ok(p.picture);
  /* An older Helper gets the same boxes as a Mark up of areas. */
  const f = B.fallbackOf(p);
  assert.equal(f.kind, "markup"); assert.equal(f.edits.length, 3); assert.equal(f.edits[0].kind, "area");
  assert.match(f.note, /round of 3 attempts/);
});

await ok("the Helper saves a drawbox press: a data file and picture beside, one line per box in the row", async () => {
  const lanes = await import(pathToFileURL(path.join(root, "helper/server/lanes.ts")).href);
  assert.ok(lanes.PRESS_KINDS.includes("drawbox"), "the Helper does not know the drawbox press");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "drawbox-"));
  const file = path.join(dir, "console-presses.json");
  const boxes = [mk(1, null, { x: 10, y: 10, w: 200, h: 100 }, { prompt: "settings panel", iterations: 4 }), mk(2, 1, { x: 20, y: 20, w: 40, h: 40 }, { prompt: "gear icon", round: 1 })];
  const p = B.pressOf(boxes, { surface: "board", page: "/builder" }, { w: 800, h: 600 }, "", { mime: "image/png", data: "iVBORw0KGgo=" });
  const r = lanes.pressLanes(file, p, new Date("2026-12-08T10:00:00Z"));
  assert.equal(r.ok, true, JSON.stringify(r));
  const row = JSON.parse(fs.readFileSync(file, "utf8")).at(-1);
  assert.equal(row.kind, "drawbox"); assert.equal(row.attempts, 4); assert.equal(row.sentences.length, 2);
  const data = JSON.parse(fs.readFileSync(path.join(dir, ...row.data.split("/")), "utf8"));
  assert.equal(data.boxes[1].parent, 1); assert.equal(data.boxes[1].round, 1); assert.equal(data.boxes[1].prompt, "gear icon");
  assert.ok(fs.existsSync(path.join(dir, ...row.picture.split("/"))));
  const bad = lanes.pressLanes(file, { ...p, boxes: [{ ...p.boxes[0], parent: 3 }] });
  assert.equal(bad.ok, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

await ok("the button sits beside Mark up's pencil, on the Builder and the studio", () => {
  const idx = read("src/features/markup/index.ts");
  assert.match(idx, /id: "markup\.drawbox", order: 21\.65, component: DrawboxButton, routes: onSiteRoutes/);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
