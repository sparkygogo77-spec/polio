#!/usr/bin/env node
/**
 * 🔭 MODELFOCUS part 2: side by side (J, 27 Nov 2026: "i want to be able to put interfaces side by side"; brief
 * Pleo/handovers/open/modelfocus-brief.md, P2.1).
 *
 * Red on the base and on part 1 (no ⫴ in the dropdown, one model at a time), green with this lane:
 *   1. pure: the divider keeps each column at its least share and the pair's total; a column's × shares its width out;
 *   2. from the dropdown, a second model opens beside the first: two columns over the board, each with its live viewer;
 *   3. an Interface's piece opens beside them as a still of that piece;
 *   4. the divider drags to size the columns;
 *   5. each column's × closes only it; the last one puts the board back;
 *   6. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/modelfocus2.mjs http://localhost:3117 [shots-dir]
 *
 * Covers: src/features/models/split/SplitStage.tsx, src/features/models/split/PieceStill.tsx, src/features/models/float/store.ts, src/features/models/float/FloatModels.tsx, src/features/agents/coordpanel/cycler/Cycler.tsx
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3117").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();

/* 1. pure */
{
  const S = await import("../src/features/models/float/store.ts");
  S.useFloatModels.setState({ models: [{ id: "a" }, { id: "b" }, { id: "c" }] });
  S.setColumns([{ kind: "model", id: "a" }, { kind: "model", id: "b" }, { kind: "model", id: "c" }]);
  S.moveDivider(0, -0.9);
  const s1 = S.useFloatModels.getState().sizes;
  check("1. the divider stops at a column's least share and keeps the pair's total", Math.abs(s1[0] - S.MIN_SHARE) < 1e-9 && Math.abs(s1[0] + s1[1] - 2 / 3) < 1e-9, JSON.stringify(s1));
  S.closeColumn(0);
  const st = S.useFloatModels.getState();
  check("…a column's × shares its width out, and the first model is the focused one", st.columns.length === 2 && Math.abs(st.sizes[0] + st.sizes[1] - 1) < 1e-9 && st.focused === "b", JSON.stringify(st.sizes));
  S.besideFloating({ kind: "model", id: "b" });
  check("…the same thing twice is one column", S.useFloatModels.getState().columns.length === 2);
}

/* A tiny .glb box. */
function glb(rgba) {
  const v = (i) => [i & 1 ? 0.5 : -0.5, i & 2 ? 0.6 : -0.6, i & 4 ? 0.4 : -0.4];
  const quad = (a, b, c, e) => [[v(a), v(b), v(c)], [v(a), v(c), v(e)]];
  const tris = [...quad(4, 5, 7, 6), ...quad(1, 0, 2, 3), ...quad(5, 1, 3, 7), ...quad(0, 4, 6, 2), ...quad(6, 7, 3, 2), ...quad(0, 1, 5, 4)];
  const pos = tris.flat(2);
  const P = Buffer.from(new Float32Array(pos).buffer);
  const json = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: rgba, metallicFactor: 0 } }], buffers: [{ byteLength: P.length }], bufferViews: [{ buffer: 0, byteLength: P.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count: pos.length / 3, type: "VEC3", min: [-0.5, -0.6, -0.4], max: [0.5, 0.6, 0.4] }] };
  let js = Buffer.from(JSON.stringify(json));
  if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - (js.length % 4), 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + P.length, 8);
  const c0 = Buffer.alloc(8); c0.writeUInt32LE(js.length, 0); c0.writeUInt32LE(0x4e4f534a, 4);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(P.length, 0); c1.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c0, js, c1, P]).toString("base64");
}

const { page, errors, close } = await open(BASE);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }); };
const cols = () => page.evaluate(() => [...document.querySelectorAll("[data-split-col]")].map((e) => { const r = e.getBoundingClientRect(); return { key: e.getAttribute("data-split-col"), kind: e.getAttribute("data-split-kind"), x: r.x, w: r.width, h: r.height, canvas: !!e.querySelector("[data-float-model] canvas"), still: !!e.querySelector("[data-piece-still-frame]") }; }));
try {
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 30_000 }).catch(() => {});
  const ids = await page.evaluate(({ a, b }) => {
    const url = (s) => URL.createObjectURL(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: "model/gltf-binary" }));
    return [...window.__floatModels.add([{ name: "blue_lantern", url: url(a) }]), ...window.__floatModels.add([{ name: "violet_lantern", url: url(b) }])];
  }, { a: glb([0.3, 0.55, 1, 1]), b: glb([0.7, 0.4, 1, 1]) });
  await page.waitForFunction((n) => document.querySelectorAll("[data-float-model][data-float-ready]").length >= n, ids.length, { timeout: 30_000 }).catch(() => {});

  /* 2 */
  await page.waitForSelector("[data-head-slot=after] [data-cpanel-cycler]", { timeout: 10_000 }).catch(() => {});
  await page.locator("[data-cpanel-cycler-name]").first().click();
  await page.locator(`[data-cpanel-cycler-model="${ids[0]}"]`).click();
  await page.waitForTimeout(300);
  await page.locator("[data-cpanel-cycler-name]").first().click();
  const hasBeside = await page.locator(`[data-cpanel-cycler-beside="model:${ids[1]}"]`).count();
  check("2. each row in the dropdown has a way to open it beside", hasBeside === 1);
  if (hasBeside) await page.locator(`[data-cpanel-cycler-beside="model:${ids[1]}"]`).click();
  await page.waitForTimeout(800);
  const two = await cols();
  check("…a second model opens beside the first: two columns, side by side", two.length === 2 && two[1].x >= two[0].x + two[0].w && Math.abs(two[0].w - two[1].w) <= 2, JSON.stringify(two));
  check("…each with its live viewer, the same height", two.length === 2 && two.every((c) => c.canvas) && Math.abs(two[0].h - two[1].h) < 1 && (await page.evaluate((ids) => ids.every((id) => window.__floatModels.ready(id)), ids)), JSON.stringify(two.map((c) => c.canvas)));

  /* 3 */
  const piece = await page.evaluate(() => { const d = window.__studioHistory?.doc?.(); const n = (d?.nodes ?? []).filter((x) => x.w > 200 && x.h > 100)[0]; return n ? { id: n.id, label: n.label } : null; });
  const build = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state?.activeId ?? null; } catch { return null; } });
  if (piece && build) {
    await page.evaluate(({ b, p }) => window.__cpanelOpened.set([{ build: b, piece: p.id, name: p.label || "Piece", at: Date.now() }]), { b: build, p: piece });
    await page.locator("[data-cpanel-cycler-name]").first().click();
    await page.locator(`[data-cpanel-cycler-beside="piece:${build}:${piece.id}"]`).click().catch(() => {});
    await page.waitForTimeout(800);
  }
  const three = await cols();
  check("3. an Interface's piece opens beside them, as a still of it", three.length === 3 && three[2].kind === "piece" && three[2].still, JSON.stringify({ piece, build, three: three.map((c) => [c.kind, c.still]) }));
  await shot("1-three-columns");

  /* 4 */
  const d = await page.evaluate(() => { const r = document.querySelector('[data-split-divider="0"]')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
  if (d) { await page.mouse.move(d.x, d.y); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(d.x + i * 20, d.y); await page.mouse.up(); await page.waitForTimeout(400); }
  const sized = await cols();
  check("4. the divider drags to size the columns", !!d && sized.length === 3 && sized[0].w > three[0].w + 80 && sized[1].w < three[1].w - 80 && Math.abs(sized[2].w - three[2].w) < 2, JSON.stringify([three, sized].map((l) => l.map((c) => Math.round(c.w)))));

  /* 5 */
  await page.locator('[data-split-close="1"]').click();
  await page.waitForTimeout(500);
  const after = await cols();
  check("5. a column's × closes only it", after.length === 2 && after[0].key === `m:${ids[0]}` && after[1].kind === "piece" && (await page.evaluate((id) => window.__floatModels.list().some((m) => m.id === id), ids[1])), JSON.stringify(after.map((c) => c.key)));
  const onBoard = await page.evaluate((id) => !!document.querySelector(`[data-float-layer] [data-float-model="${id}"]`), ids[1]);
  check("…and that model goes back to its place on the board", onBoard);
  await page.locator('[data-split-close="1"]').click();
  await page.locator('[data-split-close="0"]').click();
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => ({ stage: !!document.querySelector("[data-model-focus-stage]"), board: getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility }));
  check("…the last one puts the board back", !back.stage && back.board === "visible", JSON.stringify(back));
  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
}
process.exit(done());
