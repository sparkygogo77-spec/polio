#!/usr/bin/env node
/**
 * 🦕 MODELFLOOR (J, 11 Dec 2026): a mod's models as one floor: mobs in one line biggest to smallest, the wheel brings
 * the next into focus, only its neighbours stay; a press opens its course and live animation map on the right; items
 * come onto a bench seen from a player's eyes.
 *
 *   node --import ../shared/pw-args.mjs tests/modelfloor.mjs http://localhost:3311
 *
 * No browser: the floor's rules (`hub/floor/floorRules.ts`). The Builder, with a stand-in Helper holding four mobs and
 * two items (a small .glb made here; the real spider .glb of this PC when it is there, for the course and the map).
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import {
  EYE, FACE_HOUR, NODES, SUN_HOUR, VIEW_HOUR, arriveAt, benchFor, camFor, chipWords, clockAngle, gameLength, itemKind, layMap, lineUp, mapOf, nodeOf, shownAt, stepFocus,
} from "../src/features/hub/floor/floorRules.ts";
import { shotFor } from "../src/features/hub/stage/moveShots.ts";
import { FLOOR_PANELS, overlaps, panelBoxes, describe } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3311").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const LL = "C:/Users/Josh/Documents/LanternLive";
const SPIDER = [`${LL}/creatures/spider/orb/spider_orb_a100.glb`, `${LL}/creatures/spider/orb/spider_orb.glb`].find((f) => fs.existsSync(f)) ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- no browser ---- */
const mobs = ["Wasp", "Godzilla", "Spider", "Croc", "Kraken", "Lizardman"].map((name) => ({ id: name.toLowerCase(), name, length: gameLength(name) }));
const line = lineUp(mobs);
const gapsGrow = line.every((s, i) => i === 0 || (s.x > line[i - 1].x && s.z > line[i - 1].z));
check("1. the line is biggest to smallest, Godzilla first, each next one in front of the last and to its right", line[0].id === "godzilla" && line.every((s, i) => i === 0 || s.length <= line[i - 1].length) && gapsGrow, line.map((s) => `${s.name} ${s.length}`).join(" > "));
check("1a. J's own size for a mob wins over the table; a mob the table does not know takes its model's length", gameLength("Godzilla", null, { w: 9, h: 30, d: 70 }) === 70 && gameLength("Thing", { w: 1, h: 1, d: 3 }) === 3);
check("2. only the one in focus, the one before and the one after show; the whole line when asked; a pinned one stays", JSON.stringify(shownAt(3, 6, false)) === "[2,3,4]" && JSON.stringify(shownAt(0, 6, false)) === "[0,1]" && shownAt(2, 6, true).length === 6 && JSON.stringify(shownAt(4, 6, false, [0])) === "[0,3,4,5]");
check("2a. the wheel moves one place and stops at the ends", stepFocus(0, -1, 6) === 0 && stepFocus(0, 1, 6) === 1 && stepFocus(5, 1, 6) === 5);
const big = camFor(line[0], 30, 1.6), small = camFor(line[line.length - 1], 0.6, 1.6);
check("3. the camera comes down and in for a small mob, and stands in front of it", small.dist < big.dist / 8 && small.y < big.y / 8 && big.z > line[0].z && small.z > line[line.length - 1].z, `Godzilla from ${big.dist.toFixed(1)} blocks at ${big.y.toFixed(1)} high; ${line[line.length - 1].name} from ${small.dist.toFixed(1)} at ${small.y.toFixed(2)}`);

const legs = ["idle", "start", "walk", "sneak", "run", "stop", "turn", "threat", "attack", "attack", "walk", "feed", "rest", "hurt", "react", "death"].map((kind, i) => ({ kind, label: `${kind} ${i}`, at: i * 2, seconds: 2 }));
const map = mapOf(legs);
const walk = map.nodes.find((n) => n.id === "walk");
check("4. every kind of walking is one walk icon (walk, creep, setting off, stopping)", ["walk", "sneak", "start", "stop", "back", "side"].every((k) => nodeOf(k) === "walk") && walk.moves === 5 && map.nodes.filter((n) => n.id === "walk").length === 1 && nodeOf("react") === "hurt", `${map.nodes.length} icons for ${legs.length} moves`);
const lay = layMap(map.nodes, map.edges, 64), again = layMap(map.nodes, map.edges, 64), first = layMap(map.nodes, map.edges, 1);
const pts = Object.values(lay.pos);
let near = 1e9; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) near = Math.min(near, Math.hypot((pts[i][0] - pts[j][0]) * 420, (pts[i][1] - pts[j][1]) * 420 * (210 / (0.62 * 420))));
const cols = {}; for (const n of map.nodes) (cols[NODES[n.id].group] ??= []).push(lay.pos[n.id][0]);
const together = Object.values(cols).every((xs) => Math.max(...xs) - Math.min(...xs) < 0.2);
check("5. the map is the best of 64 tried layouts: families together, no two icons on each other, the same every time, never worse than the first try", lay.tries === 64 && together && near > 30 && JSON.stringify(lay.pos) === JSON.stringify(again.pos) && lay.score <= first.score + 1e-9 && pts.every((p) => p[0] > 0 && p[0] < 1 && p[1] > 0 && p[1] < 0.62),
  `score ${lay.score.toFixed(2)} (first try ${first.score.toFixed(2)}), ${lay.crossings} crossing lines, nearest icons ${near.toFixed(0)}px`);
const ring = benchFor("Green Lantern Ring"), lamp = benchFor("Dark Lantern");
const hours = Math.abs(clockAngle(VIEW_HOUR) - clockAngle(SUN_HOUR)) / (Math.PI / 6);
check("6. items: a ring drops to the ground, a lantern is set on the anvil; each comes to rest where it belongs; seen from 8 o'clock with the sun at 5 to 6, on its face", itemKind("green_ring") === "ring" && ring.on === "ground" && ring.arrive === "drop" && lamp.on === "anvil" && lamp.arrive === "set" && arriveAt(ring, 0).dy > 0.9 && arriveAt(ring, 9).done && arriveAt(lamp, 9).dy === 0 && arriveAt(benchFor("Battery"), 0).dx > 1 && EYE === 1.62 && hours >= 2 && hours <= 3 && FACE_HOUR === 6,
  `sun ${hours} hours round from the eyes`);
check("7. every move's shot stands in its front half; a moment's chip names itself", ["croc_walk", "croc_run", "croc_swim", "spider_bound", "spider_web_throw", "croc_idle", "croc_bite"].every((c) => shotFor(c).az <= 45) && chipWords("Spider on its course: move 3") === "[Spider on its course: move 3] ");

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
const GLB = pyramid(), SPIDER_GLB = SPIDER ? fs.readFileSync(SPIDER) : null;
const file = (path, i) => ({ name: path.split("/").pop().replace(/\.glb$/, ""), path, ext: "glb", at: Date.now() - i * 60_000, size: 2000 });
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 6, groups: [
  { name: "creatures", models: ["creatures/wasp/takes/wasp.glb", "creatures/godzilla/takes/godzilla.glb", "creatures/spider/orb/spider_orb.glb", "creatures/croc/takes/croc.glb"].map(file) },
  { name: "models_glb", models: ["models_glb/green_ring.glb", "models_glb/dark_lantern.glb"].map(file) },
] }] };

/* ---- the Builder ---- */
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const asked = [];
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/projects/model") { const p = u.searchParams.get("path") ?? ""; asked.push(p); return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body: /spider/.test(p) && SPIDER_GLB ? SPIDER_GLB : GLB }); }
    if (u.pathname === "/projects/models") return json(LIST);
    if (u.pathname === "/health") return json({ helper: true, paired: true, commit: "1ivec0mm1t99", doors: [], started: 1765400000000 });
    if (u.pathname === "/lanes") return json({ feed: { decisions: [], merges: [], checks: [], coordinators: [] }, beats: [], now: Date.now() });
    if (method === "POST") return json({ ok: true });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/version", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ commit: "1ivec0mm1t99" }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForFunction(() => !!window.__hubMod, null, { timeout: 180_000 });
  await page.evaluate(() => window.__hubMod.open("lanterns"));
  await page.waitForSelector("[data-model-floor]", { timeout: 60_000 });
  const st = () => page.evaluate(() => window.__modelFloor.state());
  await page.waitForFunction(() => window.__modelFloor?.state().loaded.length >= 2, null, { timeout: 60_000 }).catch(() => {});
  let s = await st();
  check("8. Models is the floor: one picture, the mobs in one line with Godzilla first and in focus", (await page.locator("[data-floor-stage] canvas").count()) === 1 && s.mode === "mobs" && s.order[0] === "creature:godzilla" && s.focus === 0 && s.order.length === 4 && (await page.locator("[data-hub-models]").count()) === 0, s.order.join(" > "));
  check("8a. only the ones in view are drawn, and only their files were asked for", s.shown.length === 2 && s.loaded.length === 2 && asked.filter((p) => /creatures\//.test(p)).length === 2, `shown ${s.shown.join(", ")}; files ${asked.length}`);
  const sizeOf = (id) => s.sizes[id];
  check("8b. each stands at its size in the game on a floor of block squares", Math.max(sizeOf("creature:godzilla")[0], sizeOf("creature:godzilla")[2]) > 30 && (await page.locator("[data-floor-size]").innerText()).includes("48 blocks long"), JSON.stringify(s.sizes));

  /* -- the wheel -- */
  const box = await page.locator("[data-floor-stage]").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const dist0 = s.dist;
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(() => { const x = window.__modelFloor.state(); return x.focus === 1 && x.settled && x.loaded.length >= 3; }, null, { timeout: 30_000 }).catch(() => {});
  s = await st();
  check("9. the wheel brings the next one into focus: the one before and the one after stay, the camera comes in", s.focus === 1 && s.shown.length === 3 && s.dist < dist0 * 0.6 && (await page.locator("[data-floor-model]").count()) >= 2, `focus ${s.focusId}, camera ${dist0.toFixed(0)} → ${s.dist.toFixed(0)} blocks away, shown ${s.shown.length}`);
  const frames0 = s.frames;
  await page.waitForTimeout(700);
  check("9a. at rest nothing is drawn again (a mob with no idle of its own)", (await st()).frames === frames0 || /spider/.test(s.focusId), `${(await st()).frames - frames0} pictures in 0.7 s`);

  /* -- the spider: a press opens its course and its live map on the right -- */
  await page.evaluate(() => window.__modelFloor.focus("creature:spider"));
  await page.waitForFunction(() => { const x = window.__modelFloor.state(); return x.focusId === "creature:spider" && x.settled && x.loaded.includes("creature:spider"); }, null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(300);
  const hit = page.locator("[data-floor-model='creature:spider']");
  const hb = await hit.boundingBox();
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.waitForSelector("[data-floor-pane='creature:spider'] [data-anim-course]", { timeout: 30_000 });
  const sizes = [];
  for (const w of [1500, 1100, 820]) {
    await page.setViewportSize({ width: w, height: 950 });
    await page.waitForTimeout(500);
    const bad = overlaps(await panelBoxes(page, FLOOR_PANELS));
    sizes.push(`${w}:${bad.length ? describe(bad) : "clear"}`);
  }
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.waitForTimeout(400);
  const sb = await page.locator("[data-floor-stage]").boundingBox(), pb = await page.locator("[data-floor-pane]").boundingBox();
  check("10. a press on the one in focus opens its pane on its right: its course in 3D beside it; each has its own pixels at every width", pb.x >= sb.x + sb.width && sizes.every((x) => /clear$/.test(x)), sizes.join(" · "));
  if (!SPIDER_GLB) check("11. (no spider .glb on this PC: the course and the live map are not tried)", true, "skipped");
  else {
    await page.waitForFunction(() => document.querySelector("[data-anim-course]")?.getAttribute("data-course-status") === "ready" && !!document.querySelector("[data-live-map] [data-live-node]"), null, { timeout: 120_000 }).catch(() => {});
    const m0 = await page.evaluate(() => { const m = document.querySelector("[data-live-map]"); return m ? { nodes: [...m.querySelectorAll("[data-live-node]")].map((n) => n.getAttribute("data-live-node")), on: m.getAttribute("data-live-on"), tries: m.getAttribute("data-live-tries"), text: m.innerText.trim(), boxes: m.querySelectorAll("[data-live-node]").length && [...m.querySelectorAll("[data-live-node]")].every((n) => getComputedStyle(n).borderTopWidth === "0px" && getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)") } : null; });
    check("11. its animation map is live: bare icons, no words, one walk icon, the best of 64 layouts, the one playing lit", !!m0 && m0.nodes.length >= 4 && m0.nodes.filter((n) => n === "walk").length === 1 && m0.tries === "64" && m0.text === "" && m0.boxes === true && m0.nodes.includes(m0.on) && (await page.locator("[data-live-node][data-lit]").count()) === 1, JSON.stringify(m0));
    const other = m0.nodes.find((n) => n !== m0.on && n !== "idle");
    await page.locator(`[data-live-node='${other}']`).click();
    await page.waitForFunction((o) => document.querySelector("[data-live-map]")?.getAttribute("data-live-on") === o, other, { timeout: 10_000 }).catch(() => {});
    const clip1 = await page.locator("[data-anim-course-view]").getAttribute("data-course-clip");
    check("11a. a press on an icon takes the course to that family's move, and the icon lights", (await page.locator("[data-live-map]").getAttribute("data-live-on")) === other, `${other}: ${clip1}`);
    await page.locator(`[data-live-node='${other}']`).hover();
    check("11b. words come only on hover", (await page.locator("[data-live-word]").count()) === 1 && (await page.locator("[data-live-word]").innerText()).length > 3);
    const chip = page.locator("[data-floor-chip]");
    check("11c. the moment is a chip to drag into a prompt; the list of walk buttons is gone", (await chip.count()) === 1 && (await chip.getAttribute("draggable")) === "true" && (await page.locator("[data-course-moves]").count()) === 0 && (await page.locator("[data-course-slider]").count()) === 1, await chip.innerText().catch(() => ""));
    if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.locator("[data-model-floor]").screenshot({ path: `${process.env.SHOTS}/floor-pane.png` }); }
  }
  /* -- the pane follows the focus; the whole line; keep in view -- */
  await page.evaluate(() => window.__modelFloor.step(1));
  await page.waitForFunction(() => window.__modelFloor.state().settled, null, { timeout: 20_000 }).catch(() => {});
  s = await st();
  check("12. the pane follows the focus along the line", (await page.locator(`[data-floor-pane='${s.focusId}']`).count()) === 1 && s.focusId !== "creature:spider", s.focusId);
  await page.locator("[data-floor-close]").click();
  await page.locator("[data-floor-pin]").click();
  await page.evaluate(() => window.__modelFloor.focus("creature:godzilla"));
  await page.waitForTimeout(300);
  s = await st();
  check("12a. Keep in view holds a mob in the picture while the focus moves on", s.pinned.length === 1 && s.shown.includes(s.pinned[0]) && s.shown.length === 3, s.shown.join(", "));
  await page.locator("[data-floor-whole]").click();
  await page.waitForFunction(() => window.__modelFloor.state().loaded.length >= 4, null, { timeout: 60_000 }).catch(() => {});
  s = await st();
  check("12b. Whole line shows every mob at once", s.whole && s.shown.length === 4, `${s.shown.length} shown`);
  if (process.env.SHOTS) { await page.waitForTimeout(600); await page.locator("[data-model-floor]").screenshot({ path: `${process.env.SHOTS}/floor-whole.png` }); }
  await page.locator("[data-floor-whole]").click();

  /* -- items on the bench -- */
  await page.locator("[data-floor-mode='items']").click();
  await page.waitForFunction(() => { const x = window.__modelFloor.state(); return x.mode === "items" && x.loaded.some((id) => id.startsWith("item:")) && !x.arriving && x.settled; }, null, { timeout: 60_000 }).catch(() => {});
  s = await st();
  check("13. items come onto the bench one at a time, seen from a player's eyes (1.62 blocks up)", s.mode === "items" && s.shown.length === 1 && s.count === 2 && Math.abs(s.cam[1] - 1.62) < 0.01 && !s.arriving, `${s.focusId}, eyes at ${s.cam[1]}`);
  await page.evaluate(() => window.__modelFloor.step(1));
  const mid = await st();
  await page.waitForFunction(() => { const x = window.__modelFloor.state(); return x.focus === 1 && !x.arriving && x.loaded.length >= 2; }, null, { timeout: 30_000 }).catch(() => {});
  s = await st();
  check("13a. the next item arrives its own way and comes to rest", mid.focus === 1 && s.focus === 1 && !s.arriving && s.shown.length === 1, s.focusId);
  if (process.env.SHOTS) { await page.waitForTimeout(400); await page.locator("[data-model-floor]").screenshot({ path: `${process.env.SHOTS}/floor-items.png` }); }

  /* -- the cards are one press away, and back -- */
  await page.locator("[data-floor-cards]").click();
  const cards = await page.locator("[data-hub-models] [data-hub-model]").count();
  await page.locator("[data-hub-floor]").click();
  check("14. the cards (takes, finish, scrap) are one press away, and The floor comes back", cards >= 6 && (await page.locator("[data-model-floor]").count()) === 1, `${cards} cards`);
  check("15. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);
