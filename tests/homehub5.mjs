#!/usr/bin/env node
/**
 * 🏠 HOMEHUB5 (J, 10 Dec 2026): Home's ring of projects acts as the chat ring does, each ring a project with six of its
 * newest models orbiting on it in 3D, evenly spread, each pressable; a key for the Helper; nothing overlapping up top.
 *
 *   node --import ../shared/pw-args.mjs tests/homehub5.mjs http://localhost:3295
 *
 * No browser: which models a ring takes (`hub/rings/ringPlan.ts`). The Builder, with a stand-in Helper holding one mod of
 * eight .glb models and one .blend-only model (a small .glb made here), too old for the one-press update.
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { PER_RING, ringModels, slotAngle, markAngle } from "../src/features/hub/rings/ringPlan.ts";
import { HOME_PANELS, overlaps, panelBoxes, describe } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3295").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- no browser ---- */
const lib = [
  ...Array.from({ length: 8 }, (_, i) => ({ name: `Item ${i}`, at: 1000 + i, cover: { name: `item${i}`, path: `models_glb/item${i}.glb`, ext: "glb", at: 1000 + i } })),
  { name: "Only blend", at: 5000, cover: { name: "b", path: "models_glb/b.blend", ext: "blend", at: 5000 } },
];
const floats = [
  { id: "f1", name: "Opened last", url: "http://x/projects/model?project=lanterns&path=a.glb", project: { id: "models:lanterns" } },
  { id: "f2", name: "Loose one", url: "http://x/loose.glb" },
  { id: "f3", name: "A blend", url: "http://x/b.blend", ext: "blend", project: { id: "models:lanterns" } },
];
const url = (p) => `http://x/projects/model?project=lanterns&path=${p}`;
const mod = ringModels("mod:lanterns", floats, lib, url);
check("1. a mod's ring: six models, the one opened last first, then its newest .glb files; a .blend-only model left off",
  mod.length === PER_RING && mod[0].floatId === "f1" && mod[1].name === "Item 7" && mod[5].name === "Item 3" && !mod.some((m) => /blend/i.test(m.url)), mod.map((m) => m.name).join(", "));
const builder = ringModels("ui:builder", floats, null, url, true);
const research = ringModels("ui:research", floats, null, url);
check("1a. the Builder's ring holds the loose models open in the Builder; a ring with nothing of its own is empty", builder.length === 1 && builder[0].floatId === "f2" && research.length === 0);
const gaps = Array.from({ length: PER_RING }, (_, s) => slotAngle(2, (s + 1) % PER_RING, 7) - slotAngle(2, s, 7)).map((d) => ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
check("1b. the six places are spread evenly and turn; the rings turn opposite ways; the marks spread evenly", gaps.every((g) => Math.abs(g - Math.PI / 3) < 1e-9) && slotAngle(0, 0, 10) !== slotAngle(0, 0, 0) && Math.sign(slotAngle(0, 0, 10) - slotAngle(0, 0, 0)) !== Math.sign(slotAngle(1, 0, 10) - slotAngle(1, 0, 0)) && Math.abs(markAngle(1, 4) - markAngle(0, 4) - Math.PI / 2) < 1e-9);

/* A small .glb: one pyramid. */
function pyramid() {
  const pos = new Float32Array([0, 1, 0, -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]);
  const idx = new Uint16Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 1, 3, 2, 1, 4, 3]);
  const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(idx.buffer), Buffer.alloc((4 - (idx.byteLength % 4)) % 4)]);
  const json = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.9, 0.6, 0.2, 1] } }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.byteLength }, { buffer: 0, byteOffset: pos.byteLength, byteLength: idx.byteLength }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 5, type: "VEC3", min: [-1, 0, -1], max: [1, 1, 1] }, { bufferView: 1, componentType: 5123, count: idx.length, type: "SCALAR" }] };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + bin.length, 8);
  const ch = (b, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(b.length, 0); h.writeUInt32LE(t, 4); return Buffer.concat([h, b]); };
  return Buffer.concat([head, ch(j, 0x4e4f534a), ch(bin, 0x004e4942)]);
}
const GLB = pyramid();
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 9, groups: [{ name: "models_glb", models: [
  ...Array.from({ length: 8 }, (_, i) => ({ name: `thing_${i}`, path: `models_glb/thing_${i}.glb`, ext: "glb", at: Date.now() - i * 60_000, size: 2000 })),
  { name: "old_blend", path: "models_glb/old_blend.blend", ext: "blend", at: Date.now(), size: 2000 },
] }] }] };

/* ---- the Builder ---- */
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  let modelAsks = 0;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/projects/model") { modelAsks++; return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body: GLB }); }
    if (u.pathname === "/projects/models") return json(LIST);
    if (u.pathname === "/health") return json({ helper: true, paired: true, commit: "0ldc0mm1t000", doors: [] });
    if (u.pathname === "/lanes") return json({ feed: { decisions: [], merges: [], checks: [], coordinators: [] }, beats: [], now: Date.now() });
    if (method === "POST") return json({ ok: true });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/version", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ commit: "1ivec0mm1t99" }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.home.projects", "P2"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForSelector("[data-hub-rings]", { timeout: 180_000 });
  await page.waitForSelector("[data-hub-ring-model][data-ring='mod:lanterns']", { timeout: 60_000 }).catch(() => {});
  const rings = await page.evaluate(() => ({
    rings: Number(document.querySelector("[data-hub-rings]")?.getAttribute("data-rings")),
    marks: [...document.querySelectorAll("[data-hub-rings] [data-hub-project]")].map((e) => e.getAttribute("data-hub-project")),
    lanterns: document.querySelectorAll("[data-hub-ring-model][data-ring='mod:lanterns']").length,
    canvas: document.querySelectorAll("[data-hub-rings] > canvas").length,
  }));
  check("2. Home's projects are rings round New: one ring per project, each project's mark on its ring, one canvas for all", rings.rings >= 5 && rings.rings === rings.marks.length && rings.marks.includes("mod:lanterns") && rings.marks.includes("ui:builder") && rings.canvas === 1 && (await page.locator("[data-hub-rings] [data-hub-new]").count()) === 1, JSON.stringify(rings));
  check("2a. the mod's ring has six models on it (the .blend-only one left off)", rings.lanterns === 6, String(rings.lanterns));
  await page.waitForFunction(() => Number(document.querySelector("[data-hub-rings]")?.dataset.loaded ?? 0) >= 6, null, { timeout: 60_000 }).catch(() => {});
  const loaded = await page.evaluate(() => document.querySelector("[data-hub-rings]")?.dataset.loaded ?? "0");
  check("2b. the six are drawn in 3D from their files", Number(loaded) >= 6 && modelAsks >= 6, `drawn ${loaded}, files asked ${modelAsks}`);
  if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.locator("[data-home-layer]").screenshot({ path: `${process.env.SHOTS}/home-rings.png`, clip: { x: 0, y: 0, width: 1500, height: 720 } }); }
  const where = () => page.evaluate(() => [...document.querySelectorAll("[data-hub-ring-model][data-ring='mod:lanterns']")].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  const a = await where();
  await page.waitForTimeout(1500);
  const b = await where();
  let near = 1e9;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) near = Math.min(near, Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1]));
  const moved = a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]));
  check("3. they orbit: every model moves along its ring, spread apart from each other", moved.every((m) => m > 1) && near > 20, `moved ${moved.map((m) => m.toFixed(0)).join(",")}; nearest pair ${near.toFixed(0)}px`);
  const mark = page.locator("[data-hub-rings] [data-hub-project='mod:lanterns']");
  const m0 = await mark.boundingBox();
  const board = await page.locator("[data-hub-rings]").boundingBox();
  await page.mouse.move(board.x + 30, board.y + board.height - 20);
  await page.mouse.down();
  await page.mouse.move(board.x + 230, board.y + board.height - 20, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const m1 = await mark.boundingBox();
  check("4. dragging the empty board turns it, as on the chat ring", Math.hypot(m1.x - m0.x, m1.y - m0.y) > 30, `mark moved ${Math.hypot(m1.x - m0.x, m1.y - m0.y).toFixed(0)}px`);
  await page.locator("[data-hub-rings]").dblclick({ position: { x: 20, y: 20 } });

  /* -- the Helper key, and nothing overlapping up top -- */
  const setup = page.locator("[data-helper-update] [data-helper-setup]");
  check("5. the Helper strip has a key: too old for one press, it downloads the update", (await page.locator("[data-helper-update]").getAttribute("data-state")) === "old" && (await setup.count()) === 1 && (await setup.getAttribute("href")) === "/api/helper/installer" && /Update Polio Helper/.test(await setup.innerText()));
  const sizes = [];
  for (const w of [1500, 1100, 820]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    const bad = overlaps(await panelBoxes(page, HOME_PANELS));
    sizes.push(`${w}:${bad.length ? describe(bad) : "clear"}`);
  }
  check("6. nothing overlaps at the top of Home at any width; the board's Focus bar waits while Home is up", sizes.every((s) => /clear$/.test(s)) && (await page.locator("[data-focus-bar]").count()) === 0, sizes.join(" · "));
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.waitForTimeout(300);

  /* -- a press on a model opens it -- */
  const one = page.locator("[data-hub-ring-model][data-ring='mod:lanterns']").first();
  const box = await one.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1500);
  const opened = await page.evaluate(() => ({ home: !!document.querySelector("[data-home-layer]"), url: location.pathname }));
  check("7. a press on a model leaves Home and opens it", !opened.home, JSON.stringify(opened));
  check("8. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
const pass = results.filter(Boolean).length;
console.log(`\n${pass} of ${results.length} pass`);
process.exit(pass === results.length ? 0 : 1);
