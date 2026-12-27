// ✏️ MARKCREATE: Mark up's Create tool (a space for a new item: drawn in, moved, sized, recoloured, sent as an edit), Mark up on
// top of the coordinator's + (the + turns Back, the tool row takes the line), the crosshair beside Iterations, and "Mark the
// Builder" no longer shutting the Mark models pane. No server: the pure helpers run in Node 24, the wiring is read from source.
// Run: node tests/markcreate.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log(`ok - ${name}`); };

const create = await import(pathToFileURL(path.join(root, "src/features/markup/create.ts")).href);
const { linePress } = await import(pathToFileURL(path.join(root, "src/features/markup/linePress.ts")).href);

ok("a dragged rectangle is the same either way round, and a slip is not kept", () => {
  assert.deepEqual(create.dragBox([200, 150], [100, 50]), { x: 100, y: 50, w: 100, h: 100 });
  assert.equal(create.bigEnough({ x: 0, y: 0, w: 5, h: 80 }), false);
  assert.equal(create.bigEnough({ x: 0, y: 0, w: 40, h: 30 }), true);
});

ok("ink drawn past the edge runs along it; the topmost space under the pen takes it", () => {
  const b = { x: 10, y: 10, w: 100, h: 50 };
  assert.deepEqual(create.clampTo(b, [300, -20]), [110, 10]);
  const edits = [{ id: 1, kind: "create", box: b }, { id: 2, kind: "area", box: b }, { id: 3, kind: "create", box: { x: 50, y: 20, w: 30, h: 30 } }];
  assert.equal(create.createAt(edits, [60, 30]).id, 3);
  assert.equal(create.createAt(edits, [20, 20]).id, 1);
  assert.equal(create.createAt(edits, [500, 500]), undefined);
});

ok("moving a space carries its ink; sizing scales it", () => {
  const c = { box: { x: 0, y: 0, w: 100, h: 100 }, ink: [[[10, 10], [50, 50]]] };
  assert.deepEqual(create.shiftCreate(c, 5, -3).ink, [[[15, 7], [55, 47]]]);
  const big = create.sizeCreate(c, [200, 50]);
  assert.deepEqual(big.box, { x: 0, y: 0, w: 200, h: 50 });
  assert.deepEqual(big.ink, [[[20, 5], [100, 25]]]);
});

ok("the spectrum runs the hues round, and a colour has a plain name", () => {
  assert.equal(create.colourName(create.hueHex(0)), "red");
  assert.equal(create.colourName(create.hueHex(1 / 3)), "green");
  assert.equal(create.colourName(create.hueHex(2 / 3)), "blue");
  assert.equal(create.colourName(create.CREATE_FILL), "violet");
  assert.equal(create.colourName("#ffffff"), "white");
  assert.match(create.SPECTRUM, /^linear-gradient\(to right, #/);
  const w = create.createWords({ box: { x: 0, y: 0, w: 120, h: 80 }, fill: "#ff0000", ink: [[[1, 1], [2, 2]]] }, "the board");
  assert.match(w, /^New item here: a red \(#ff0000\) rectangle, 120 × 80 on screen, over the board, with 1 stroke drawn inside it/);
});

ok("Create is a Mark up tool and a kind of edit that is sent, pictured and named", () => {
  const layer = read("src/features/markup/MarkupLayer.tsx"), edits = read("src/features/markup/edits.ts");
  assert.match(layer, /const ALL_TOOLS: Tool\[\] = \[[^\]]*"create"/);
  assert.match(layer, /if \(tool === "create"\) \{[^]{0,200}?createAt\(/);
  assert.match(layer, /data-markup-create-grip=/);
  assert.match(layer, /data-markup-create-corner=/);
  assert.match(layer, /data-markup-spectrum=/);
  assert.match(layer, /e\.kind === "create"\) paintCreate\(/);
  assert.match(edits, /kind: "create"; box: Box; fill: string; ink: Pt\[\]\[\]/);
  assert.match(edits, /e\.kind === "create"\) s = createWords\(/);
  assert.match(edits, /if \(e\.kind === "create"\) \{ row\.fill = e\.fill; row\.ink = e\.ink; \}/);
});

/* 🎯 CROSSCHIP (J, 11 Dec 23:28: "markup gets rid of my key grid, instead it shouldnt change anything around it"): the tool row
   no longer takes the line and the + stays the +; Mark up's own key is lit and leaves it. 🎛 CPANELBAR: the keys are one grid. */
ok("Mark up and the crosshair sit in the coordinator's key grid with the +; marking changes none of them, its own key leaves it", () => {
  const line = read("src/features/markup/LineMark.tsx"), mgr = read("src/features/agents/AgentsManager.tsx"), layer = read("src/features/markup/MarkupLayer.tsx");
  assert.match(mgr, /<LineMarkKeys tint=\{cc\.outer\}[^]{0,300}?plus=\{<PlusKey height=\{TERM_LINE_H\} open=\{termOpen\} onClick=\{\(\) => setTermOpen/);
  // What the key does today: on, it leaves; off, it marks the Builder, or with Shift the model in front (the Builder when none is).
  const yes = () => true, no = () => false;
  assert.equal(linePress(true, false, no), "leave");
  assert.equal(linePress(true, true, yes), "leave");
  assert.equal(linePress(false, false, yes), "builder");
  assert.equal(linePress(false, true, yes), "model");
  assert.equal(linePress(false, true, no), "builder");
  assert.match(line, /linePress\(marking, model, [^]{0,120}?if \(to === "leave"\) closeMarkup\(\); else openMarkup\(to\);/);
  assert.match(line, /data-line-markup="" aria-pressed=\{marking\}[^]{0,700}?onPointerDown=\{\(e\) => \{[^}]*press\(e\.shiftKey\); \}\}/);
  assert.doesNotMatch(line.slice(line.indexOf("export function LineMarkKeys")), /if \(marking\)|data-markup-dock="line"|data-line-mark-back=""/);
  assert.match(layer, /docks\.filter\(\(d\) => d\.dataset\.markupDock === "line"\)/);
  // the line's own chips, then the grid: crosshair, Mark up, and the + the manager gives it
  assert.match(line, /\{queue\}\s*<LineGrid height=\{height\} cells=\{\{\s*crosshair: \([^]*?data-line-crosshair=""[^]*?markup: \([^]*?data-line-markup=""[^]*?\n\s*plus,\n/);
});

ok("Mark the Builder leaves the Mark models pane open", () => {
  const fm = read("src/features/models/float/FloatModels.tsx");
  assert.doesNotMatch(fm, /if \(markingBuilder\) setPanel\(false\)/);
  assert.match(fm, /!markingBuilder && panel && !useMarkup\.getState\(\)\.on\) openMarkup\("model"\)/);
});

console.log(`\n${pass} passed`);
