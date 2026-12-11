#!/usr/bin/env node
/**
 * 🔷 BOXEDIT (handovers/open/boxedit-brief.md). J, 8 Dec 2026:
 *   1. "allow me to resize EVERY box in interfaces and confirm immediately uploads it" and "I also want fonts to be
 *      resized with boxes": hold Alt over any box; edges size the box, the corner sizes the box and its words; kept at once.
 *   2. "i icons become EDITABLE ... vectoring stretching ... symbol editors within our current workspaces": Library →
 *      Icons has a square shape editor (stretch, turn, flip), drawn wherever the icon is drawn.
 *   3. "make these icons instead different for every model/ iteration on the board, single icon buttons".
 *
 * Part A, no browser. Part B, the Builder with a stand-in Helper (tests/lib/bezel-panel.mjs).
 *
 *   npx next dev --webpack -p 3305
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/boxedit.mjs http://localhost:3305
 *   node tests/boxedit.mjs            (Part A only)
 *
 * Covers: src/features/boxsize/{boxRules.ts,BoxSizer.tsx}, src/core/shell/AppShell.tsx,
 *         src/features/agents/icons/{iconRules.ts,chosen.tsx,ShapeEditor.tsx,IconShelf.tsx},
 *         src/features/creatures/minimap/{modelMark.ts,MarkStatuses.tsx}
 */
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };

/* ------------------------------------------------------------------ part A */
const box = await import("../src/features/boxsize/boxRules.ts");
{
  const s = { w: 200, h: 100, f: 1 };
  const e = box.dragTo(s, "e", 50, 30), so = box.dragTo(s, "s", 50, 30), c = box.dragTo(s, "se", 100, 50);
  check("A1. the right edge sizes the width only, words as they were", e.w === 250 && e.h === 100 && e.f === 1, JSON.stringify(e));
  check("A1. the bottom edge sizes the height only (and scrolls what no longer fits)", so.h === 130 && so.w === 200 && so.f === 1 && so.clip === true, JSON.stringify(so));
  check("A1. the corner sizes the box and its words together, by the same amount", c.w === 300 && c.h === 150 && c.f === 1.5, JSON.stringify(c));
  const tiny = box.dragTo(s, "se", -5000, -5000), huge = box.dragTo(s, "se", 9000, 9000);
  check("A1. never smaller than a box can hold, never words past three times", tiny.w >= box.MIN_W && tiny.h >= box.MIN_H && tiny.f >= box.MIN_F && huge.f <= box.MAX_F, JSON.stringify([tiny, huge]));
  const css = box.sizesCss({ '[data-x="a"]': { w: 300, h: 150, f: 1.5 } });
  check("A1. the sheet keeps the box's size on screen and scales its insides", /\[data-x="a"\]\{width:200px!important;height:100px!important;.*zoom:1\.5!important;/.test(css), css.slice(0, 160));
  const read = box.readSizes(JSON.stringify({ "[data-a]": { w: 100, h: 50, f: 1 }, "x{}y": { w: 100, h: 50, f: 1 }, "[data-b]": { w: "wide" }, "[data-c]": { w: 100, h: 50, f: 99 } }));
  check("A1. a hand-edited or odd save never breaks the page: only sound sizes are read", JSON.stringify(Object.keys(read)) === '["[data-a]"]' && JSON.stringify(box.readSizes("{nope")) === "{}", JSON.stringify(read));
  const names = box.namesOf([{ name: "class", value: "x" }, { name: "data-state", value: "open" }, { name: "data-tab", value: "icons" }, { name: "data-shelf", value: "" }, { name: "id", value: "radix-:r1:" }]);
  check("A1. a box is named by marks that stay put (never a state, a hover, a made-up id), best first", JSON.stringify(names) === '["[data-shelf]","[data-tab=\\"icons\\"]"]', JSON.stringify(names));
}
check("A1. the sizer is on every Builder page", /import\("@\/features\/boxsize\/BoxSizer"\)/.test(src("src/core/shell/AppShell.tsx")) && /<BoxSizer \/>/.test(src("src/core/shell/AppShell.tsx")));

const ic = await import("../src/features/agents/icons/iconRules.ts");
{
  const p = ic.PLAIN_SHAPE;
  check("A2. the plain shape draws as it always did", ic.shapeTransform(p) === "" && ic.isPlain(p));
  const x = ic.pullShape(p, "x", 0.5, 0), y = ic.pullShape(p, "y", 0, -0.5), xy = ic.pullShape(p, "xy", 1, 1);
  check("A2. the right handle stretches across, the bottom down, the corner both alike", x.sx === 1.5 && x.sy === 1 && y.sy === 0.5 && y.sx === 1 && xy.sx === 2 && xy.sy === 2, JSON.stringify([x, y, xy]));
  check("A2. a stretch stays inside its limits", ic.pullShape(p, "x", 99, 0).sx === ic.SHAPE_MAX && ic.pullShape(p, "y", 0, -99).sy === ic.SHAPE_MIN);
  check("A2. a turn is kept in whole degrees, -180 to 180, in 15° steps with Shift", ic.turn(370) === 10 && ic.turn(-190) === 170 && ic.turn(22, true) === 15 && ic.turn(180) === 180);
  check("A2. a shape is a vector transform: turn, then stretch and flips", ic.shapeTransform({ sx: 1.5, sy: 0.8, rot: 30, flipX: true, flipY: false }) === "rotate(30deg) scale(-1.5, 0.8)");
  const kept = ic.readShapes(JSON.stringify({ files: { sx: 2, sy: 1, rot: 0 }, nothing: { sx: 2, sy: 1, rot: 0 }, pictures: { sx: 1, sy: 1, rot: 0 }, library: { sx: 9, sy: "x" } }));
  check("A2. only real slots with a real shape are read back", JSON.stringify(Object.keys(kept)) === '["files"]', JSON.stringify(kept));
}
check("A2. the shape is drawn wherever the icon is drawn (the shipped one too) and rides on the option the line's keys draw", /shape \? <Shaped shape=\{shape\}/.test(src("src/features/agents/icons/chosen.tsx")) && /option: \{ \.\.\.shown\.option, shape \}/.test(src("src/features/agents/icons/chosen.tsx")));
check("A2. the editor is in Library → Icons", /<ShapeEditor slot=\{slot\}/.test(src("src/features/agents/icons/IconShelf.tsx")));

const mm = await import("../src/features/creatures/minimap/modelMark.ts");
{
  const board = ["mammoth_idle", "Croc (Purussaurus)", "spider orb", "trex r1 t2", "trex r1 t5", "trex r1 t1", "trex r1 t4", "trex r1 t3", "trex", "trex"];
  const marks = mm.marksFor(board);
  const keys = marks.map((m) => `${m.hue}:${m.cells.join()}`);
  check("A3. every model on the board has its own mark, two of the same name too", new Set(keys).size === board.length, keys.length + " marks");
  const rex = marks.filter((m) => m.kind === "trex");
  check("A3. every take of one creature shares its colour; its pattern is its own", rex.length === 7 && new Set(rex.map((m) => m.hue)).size === 1 && new Set(rex.map((m) => m.cells.join())).size === 7);
  check("A3. the take is read from the name", JSON.stringify(mm.partsOf("trex_r1_t2.glb")) === '{"kind":"trex","take":"r1 t2"}' && mm.partsOf("Croc (Purussaurus)").kind === "croc");
  check("A3. a mark is the same on every visit", JSON.stringify(mm.marksFor(["trex r1 t1"])) === JSON.stringify(mm.marksFor(["trex r1 t1"])));
  check("A3. a mark is a mirrored blocky sign, never empty", marks.every((m) => m.cells.length === 25 && m.cells.some(Boolean) && [0, 1, 2, 3, 4].every((r) => m.cells[r * 5] === m.cells[r * 5 + 4] && m.cells[r * 5 + 1] === m.cells[r * 5 + 3])));
}
const ms = src("src/features/creatures/minimap/MarkStatuses.tsx");
check("A3. the board's row is single icon buttons: the mark, no name or mood words on it (both in its title)", /<ModelMark mark=\{marks\[i\]!\}/.test(ms) && !/\{nameWords\(d\.name\)\}<\/span>/.test(ms) && /width: 26, height: 26/.test(ms) && /title=\{`\$\{statusWords\(d\)\}/.test(ms));

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors } = await openPanel(BASE, null, { kept: false });
const P = "[data-agents-left] ";
try {
  await page.waitForTimeout(1000);
  await page.evaluate(() => { localStorage.removeItem("polio.box-sizes.v1"); localStorage.removeItem("polio.icon-shapes.v1"); });
  await page.locator(P + '[data-head-open="library"]').click();
  await page.locator('[data-lib-tab="icons"]').click();
  await page.locator("[data-icon-shelf]").waitFor();

  /* 1. a box: the Files row of the icons list */
  const row = page.locator('[data-icon-slot="files"]');
  const r0 = await row.boundingBox();
  const word0 = await page.evaluate(() => document.querySelector('[data-icon-slot="files"] span:last-child').getBoundingClientRect().height);
  await page.mouse.move(r0.x + r0.width / 2, r0.y + r0.height / 2);
  await page.keyboard.down("Alt");
  await page.mouse.move(r0.x + r0.width / 2 + 1, r0.y + r0.height / 2);
  await page.locator("[data-box-sizer]").waitFor({ timeout: 5000 }).catch(() => {});
  const held = await page.evaluate(() => document.querySelector("[data-box-sizer]")?.getAttribute("data-box-sizer-for") ?? null);
  check("B1. Alt over a box outlines it with its handles", !!held && (await page.locator("[data-box-handle]").count()) === 3, held ?? "no outline");
  const finds = held ? await page.evaluate((s) => document.querySelector(s)?.getAttribute("data-icon-slot"), held) : null;
  check("B1. …named by a selector that finds that box", finds === "files", String(finds));
  const corner = await page.locator('[data-box-handle="se"]').boundingBox();
  if (corner) {
    await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
    await page.mouse.down();
    await page.mouse.move(corner.x + 40, corner.y + 20, { steps: 6 });
    await page.mouse.move(corner.x + 60, corner.y + 30, { steps: 6 });
    await page.mouse.up();
  }
  await page.keyboard.up("Alt");
  await page.waitForTimeout(300);
  const r1 = await row.boundingBox();
  const word1 = await page.evaluate(() => document.querySelector('[data-icon-slot="files"] span:last-child').getBoundingClientRect().height);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.box-sizes.v1") ?? "{}"));
  check("B1. the corner grew the box and its words together", r1.width > r0.width + 20 && r1.height > r0.height + 5 && word1 > word0 * 1.1, JSON.stringify({ r0, r1, word0, word1 }));
  check("B1. …kept at once", !!held && !!kept[held] && kept[held].f > 1, JSON.stringify(kept));
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(800);
  if (!(await page.locator("[data-icon-shelf]").count())) {
    if (!(await page.locator(P + '[data-head-open="library"]').count())) await page.locator("[data-agents-key]").first().click();
    await page.locator(P + '[data-head-open="library"]').click({ timeout: 60_000 });
    await page.locator('[data-lib-tab="icons"]').click();
  }
  await page.locator("[data-icon-shelf]").waitFor();
  const r2 = await row.boundingBox();
  check("B1. …and kept over a reload", Math.abs(r2.width - r1.width) < 2 && Math.abs(r2.height - r1.height) < 2, JSON.stringify({ r1, r2 }));
  await page.mouse.move(r2.x + 10, r2.y + 10);
  await page.keyboard.down("Alt");
  await page.mouse.move(r2.x + 12, r2.y + 10);
  await page.locator('[data-box-handle="e"]').waitFor({ timeout: 5000 }).catch(() => {});
  const held2 = await page.evaluate(() => document.querySelector("[data-box-sizer]")?.getAttribute("data-box-sizer-for") ?? null);
  if (await page.locator('[data-box-handle="e"]').count()) await page.locator('[data-box-handle="e"]').dblclick();
  const kept2 = await page.evaluate(() => localStorage.getItem("polio.box-sizes.v1"));
  await page.keyboard.up("Alt");
  await page.waitForTimeout(300);
  const r3 = await row.boundingBox();
  check("B1. a double-click on a handle puts the box back", Math.abs(r3.width - r0.width) < 2 && Math.abs(r3.height - r0.height) < 2, JSON.stringify({ r0, r3, held2, kept2 }));

  /* 2. the icon's shape, edited in place */
  await page.locator('[data-icon-slot="questions"]').click();
  await page.locator("[data-icon-shape-editor='questions']").waitFor();
  const grip = await page.locator('[data-icon-shape-grip="x"]').boundingBox();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + 30, grip.y + grip.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.locator('[data-icon-shape-do="flip-y"]').click();
  await page.waitForTimeout(200);
  const shapes = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.icon-shapes.v1") ?? "{}"));
  check("B2. dragging the right handle stretches the icon across; flip down flips it; kept at once", shapes.questions?.sx > 1.2 && shapes.questions?.sy === 1 && shapes.questions?.flipY === true, JSON.stringify(shapes));
  const drawn = await page.evaluate(() => [...document.querySelectorAll('[data-icon-transform]')].filter((e) => !e.closest("[data-icon-shape-editor]")).map((e) => e.getAttribute("data-icon-transform")));
  check("B2. …and drawn in its new shape where the icon is drawn (the list, the C-Panel's head)", drawn.length >= 2 && drawn.every((t) => /scale\(1\.\d+, -1\)/.test(t)), JSON.stringify(drawn));
  await page.locator('[data-icon-shape-do="back"]').click();
  await page.waitForTimeout(200);
  check("B2. Back puts it as drawn", (await page.locator("[data-icon-transform]").count()) === 0);
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | ").slice(0, 240));
} catch (e) {
  check("B. ran to the end", false, String(e.message).slice(0, 300));
} finally {
  await browser.close();
}
done();
