#!/usr/bin/env node
/**
 * 🔭 MODELFOCUS: J's opened Blender models in the C-Panel's dropdown, one at a time and fixed in view, with a camera
 * that pans (J, 27 Nov 2026: "blender models should be apart of the same dropdown as the interfaces, ofcourse only the
 * ones ive opened and i have to close them individually … i want to be able to single it out but where its unmovable
 * and singularly focused on my screen above the control panel"; "i still cant move the frame"; "the dropdown for
 * interfaces is stuck in the page it doesnt pull over"; brief Pleo/handovers/open/modelfocus-brief.md).
 *
 * Red on the base, green with this lane:
 *   1. the dropdown floats: a layer on the page itself (not inside the C-Panel), under its button, on screen, nothing
 *      over it; Escape and a press outside close it;
 *   2. every opened model is in it, marked as a model, each with its own ×; closing one takes it out of the list;
 *   3. a model picked there stands alone, fixed, filling the board's pane above the console (`--console-h`), with no
 *      head to move it, its board box kept and nothing put into the build;
 *   4. the frame pans with a middle drag, a right drag and Shift + left drag; a left drag still orbits; a hint says so;
 *   5. a Mark up loop drawn over the focused model lands on its surface as a correction;
 *   6. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/modelfocus.mjs http://localhost:3117 [shots-dir]
 *
 * Covers: src/features/models/float/FloatModels.tsx, src/features/models/float/store.ts, src/features/models/viewer.ts, src/features/agents/coordpanel/cycler/Cycler.tsx
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3117").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();

/* A tiny .glb: a box, from triangles. */
function glb(w, h, d, rgba) {
  const x = w / 2, y = h / 2, z = d / 2;
  const v = (i) => [i & 1 ? x : -x, i & 2 ? y : -y, i & 4 ? z : -z];
  const quad = (a, b, c, e) => [[v(a), v(b), v(c)], [v(a), v(c), v(e)]];
  const tris = [...quad(4, 5, 7, 6), ...quad(1, 0, 2, 3), ...quad(5, 1, 3, 7), ...quad(0, 4, 6, 2), ...quad(6, 7, 3, 2), ...quad(0, 1, 5, 4)];
  const pos = [], nor = [];
  for (const [a, b, c] of tris) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]];
    const l = Math.hypot(...n) || 1;
    for (const p of [a, b, c]) { pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); }
  }
  const count = pos.length / 3;
  const P = Buffer.from(new Float32Array(pos).buffer), N = Buffer.from(new Float32Array(nor).buffer);
  const bin = Buffer.concat([P, N]);
  const min = [0, 1, 2].map((k) => Math.min(...pos.filter((_, i) => i % 3 === k)));
  const max = [0, 1, 2].map((k) => Math.max(...pos.filter((_, i) => i % 3 === k)));
  const json = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "Body" }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: rgba, metallicFactor: 0, roughnessFactor: 0.6 } }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: P.length }, { buffer: 0, byteOffset: P.length, byteLength: N.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count, type: "VEC3", min, max }, { bufferView: 1, componentType: 5126, count, type: "VEC3" }],
  };
  let js = Buffer.from(JSON.stringify(json));
  if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - (js.length % 4), 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c0 = Buffer.alloc(8); c0.writeUInt32LE(js.length, 0); c0.writeUInt32LE(0x4e4f534a, 4);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(bin.length, 0); c1.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c0, js, c1, bin]).toString("base64");
}

const { page, errors, close } = await open(BASE);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }); };
try {
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 30_000 }).catch(() => {});
  const ids = await page.evaluate(({ a, b }) => {
    const url = (s) => URL.createObjectURL(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: "model/gltf-binary" }));
    const one = window.__floatModels.add([{ name: "blue_lantern", url: url(a) }]);
    const two = window.__floatModels.add([{ name: "violet_lantern", url: url(b) }]);
    return [...one, ...two];
  }, { a: glb(1, 1.4, 0.8, [0.3, 0.55, 1, 1]), b: glb(1.2, 0.9, 0.9, [0.7, 0.4, 1, 1]) });
  await page.waitForFunction((n) => document.querySelectorAll("[data-float-model][data-float-ready]").length >= n, ids.length, { timeout: 30_000 }).catch(() => {});
  const nodesBefore = await page.evaluate(() => window.__studioHistory?.doc?.()?.nodes?.length ?? JSON.stringify(window.__studioHistory?.doc?.() ?? null).length);

  /* 1 + 2: the dropdown floats, with the models in it. */
  await page.waitForSelector("[data-head-slot=after] [data-cpanel-cycler]", { timeout: 10_000 }).catch(() => {});
  await page.locator("[data-cpanel-cycler-name]").first().click().catch(() => {});
  await page.waitForSelector("[data-cpanel-cycler-list]", { timeout: 3000 }).catch(() => {});
  const drop = await page.evaluate(() => {
    const l = document.querySelector("[data-cpanel-cycler-list]");
    if (!l) return null;
    const r = l.getBoundingClientRect(), n = document.querySelector("[data-cpanel-cycler]").getBoundingClientRect();
    const rows = [...l.querySelectorAll("[data-cpanel-cycler-model]")];
    const last = rows[rows.length - 1]?.getBoundingClientRect();
    const hit = last ? document.elementFromPoint(last.x + last.width / 2, last.y + last.height / 2) : null;
    return {
      inPanel: !!l.closest("[data-agents-left]"), fixed: getComputedStyle(l).position === "fixed",
      under: Math.abs(r.top - n.bottom) <= 8 || r.bottom <= n.top, onScreen: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      topmost: !!hit && l.contains(hit), models: rows.map((b) => b.textContent), group: !!l.querySelector('[data-cpanel-cycler-group="models"]'),
      closes: l.querySelectorAll("[data-cpanel-cycler-model-close]").length,
    };
  });
  check("1. the dropdown floats on the page, not inside the C-Panel", !!drop && !drop.inPanel && drop.fixed, JSON.stringify(drop));
  check("…under its button, on screen, nothing over it", !!drop && drop.under && drop.onScreen && drop.topmost, JSON.stringify(drop));
  check("2. every opened model is in it, as a model, each with its own ×", !!drop && drop.group && drop.models.length === 2 && drop.models.some((t) => t.includes("blue_lantern")) && drop.models.some((t) => t.includes("violet_lantern")) && drop.closes === 2, JSON.stringify(drop?.models));
  await shot("1-dropdown");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("1. Escape closes it", (await page.locator("[data-cpanel-cycler-list]").count()) === 0);
  await page.locator("[data-cpanel-cycler-name]").first().click();
  await page.waitForTimeout(200);
  const board0 = await page.evaluate(() => { const r = document.querySelector("[data-studio-scroll]").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(board0.x + board0.w - 30, board0.y + 30);
  await page.waitForTimeout(200);
  check("…and so does a press outside", (await page.locator("[data-cpanel-cycler-list]").count()) === 0);

  /* 3: one model, singled out and fixed. */
  const boxBefore = await page.evaluate((id) => window.__floatModels.list().find((m) => m.id === id), ids[0]);
  await page.evaluate(() => document.documentElement.style.setProperty("--console-h", "120px"));
  await page.locator("[data-cpanel-cycler-name]").first().click();
  await page.locator(`[data-cpanel-cycler-model="${ids[0]}"]`).click();
  await page.waitForSelector(`[data-model-focus-stage] [data-float-model="${ids[0]}"]`, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(400);
  const fx = await page.evaluate((id) => {
    const el = document.querySelector(`[data-model-focus-stage] [data-float-model="${id}"]`);
    const pane = document.querySelector("[data-studio-scroll]").getBoundingClientRect();
    if (!el) return null;
    /* Part 2: the model stands in a column (its name and × on a strip over it); the column fills the stage. */
    const r = (el.closest("[data-split-col]") ?? el).getBoundingClientRect();
    return { r: { x: r.x, y: r.y, w: r.width, h: r.height }, pane: { x: pane.x, y: pane.y, w: pane.width, h: pane.height }, below: parseFloat(getComputedStyle(document.querySelector("[data-studio-scroll]")).getPropertyValue("--console-h")) || 0, head: !!el.querySelector("[data-float-model-head], [data-float-model-size]"),
      others: [...document.querySelectorAll("[data-float-model]")].filter((e) => e !== el && e.checkVisibility({ visibilityProperty: true })).length, board: getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility, hint: el.querySelector("[data-float-pan-hint]")?.textContent ?? "" };
  }, ids[0]);
  check("3. the picked model stands alone over the board", !!fx && fx.others === 0 && fx.board === "hidden", JSON.stringify(fx && { others: fx.others, board: fx.board }));
  check("…filling the board's pane above the console", !!fx && Math.abs(fx.r.x - fx.pane.x) <= 1 && Math.abs(fx.r.y - fx.pane.y) <= 1 && Math.abs(fx.r.w - fx.pane.w) <= 1 && fx.below > 0 && Math.abs(fx.r.h - (fx.pane.h - fx.below)) <= 1, JSON.stringify(fx && { r: fx.r, pane: fx.pane, below: fx.below }));
  check("…with nothing to move or size it", !!fx && !fx.head);
  const canvasStill = await page.evaluate((id) => window.__floatModels.ready(id), ids[0]);
  check("…the same viewer carried over (nothing reloaded)", canvasStill === true);
  await shot("2-focused");

  /* 4: pan and orbit. */
  const c = { x: fx.r.x + fx.r.w / 2, y: fx.r.y + fx.r.h / 2 };
  const cam = () => page.evaluate((id) => window.__floatModels.camera(id), ids[0]);
  const dragWith = async (button, mods = []) => {
    for (const k of mods) await page.keyboard.down(k);
    await page.mouse.move(c.x, c.y); await page.mouse.down({ button });
    for (let i = 1; i <= 8; i++) await page.mouse.move(c.x + i * 12, c.y + i * 6);
    await page.mouse.up({ button });
    for (const k of mods) await page.keyboard.up(k);
    await page.waitForTimeout(500);
  };
  const moved = (a, b) => a.target.some((v, i) => Math.abs(v - b.target[i]) > 1e-3);
  for (const [label, button, mods] of [["a middle drag", "middle", []], ["a right drag", "right", []], ["Shift + left drag", "left", ["Shift"]]]) {
    const a = await cam(); await dragWith(button, mods); const b = await cam();
    check(`4. ${label} moves the frame`, !!a && !!b && moved(a, b) && Math.abs(a.azimuth - b.azimuth) < 1, JSON.stringify({ a: a?.target, b: b?.target, az: [a?.azimuth, b?.azimuth] }));
  }
  {
    const a = await cam(); await dragWith("left"); const b = await cam();
    check("…a left drag still orbits", !!a && !!b && Math.abs(a.azimuth - b.azimuth) >= 2, JSON.stringify({ az: [a?.azimuth, b?.azimuth] }));
  }
  check("…and a hint says how", /move/i.test(fx.hint) && /drag/i.test(fx.hint), fx.hint);
  const boxAfter = await page.evaluate((id) => window.__floatModels.list().find((m) => m.id === id), ids[0]);
  check("3. its box on the board did not move", JSON.stringify([boxBefore.x, boxBefore.y, boxBefore.w, boxBefore.h]) === JSON.stringify([boxAfter.x, boxAfter.y, boxAfter.w, boxAfter.h]), JSON.stringify([boxBefore, boxAfter].map((m) => [m.x, m.y, m.w, m.h])));
  const nodesAfter = await page.evaluate(() => window.__studioHistory?.doc?.()?.nodes?.length ?? JSON.stringify(window.__studioHistory?.doc?.() ?? null).length);
  check("…and nothing went into the build", nodesBefore === nodesAfter, `${nodesBefore} → ${nodesAfter}`);

  /* 5: Mark up on the focused model. */
  await page.locator("[data-markup-button]").first().click().catch(() => {});
  const layer = await page.locator("[data-markup-layer]").waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(600);
  const R = Math.min(fx.r.w, fx.r.h) * 0.08;
  await page.mouse.move(c.x + R, c.y); await page.mouse.down();
  for (let i = 1; i <= 36; i++) await page.mouse.move(c.x + R * Math.cos((i / 36) * 2 * Math.PI), c.y + R * Math.sin((i / 36) * 2 * Math.PI));
  await page.mouse.up();
  await page.waitForTimeout(800);
  const corr = await page.evaluate((id) => window.__floatModels.corrections(id), ids[0]);
  check("5. a Mark up loop over the focused model lands on it", layer && corr.length === 1, `${corr.length} corrections, layer ${layer}`);
  await shot("3-marked");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  /* 2: close one with its own ×; back to the board. */
  await page.locator("[data-cpanel-cycler-name]").first().click();
  await page.locator(`[data-cpanel-cycler-model-close="${ids[1]}"]`).click();
  await page.waitForTimeout(300);
  const left = await page.evaluate(() => ({ list: [...document.querySelectorAll("[data-cpanel-cycler-model]")].map((b) => b.getAttribute("data-cpanel-cycler-model")), models: window.__floatModels.list().map((m) => m.id) }));
  check("2. its × closes that model: out of the list and off the board", !left.list.includes(ids[1]) && left.list.includes(ids[0]) && !left.models.includes(ids[1]), JSON.stringify(left));
  await page.keyboard.press("Escape");
  await page.locator("[data-float-unfocus]").click().catch(() => {});
  await page.waitForTimeout(400);
  const back = await page.evaluate((id) => ({ stage: !!document.querySelector("[data-model-focus-stage]"), board: getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility, onBoard: !!document.querySelector(`[data-float-layer] [data-float-model="${id}"]`) }), ids[0]);
  check("3. back to the board puts it where it was", !back.stage && back.board === "visible" && back.onBoard, JSON.stringify(back));
  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
}
process.exit(done());
