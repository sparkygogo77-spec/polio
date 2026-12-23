/**
 * 🧹 C117 wave 2 in a real browser, with a stand-in Helper (nothing reaches J's own questions, ratings or chats). Called by
 * tests/c117-wave2-hud-leaks.mjs when BASE is set. PART=builds,names,rounds,hud,rig picks some of the walks (each has a browser
 * of its own, so they can run side by side); SHOTS=<folder> keeps pictures; GUNS=<LanternLive folder> uses the real DSR-50 and
 * B23R files in place of a small stand-in shape.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./board.mjs";

const HELPER = "http://127.0.0.1:47821", SHOTS = process.env.SHOTS ?? "", GUNS = process.env.GUNS ?? "";
const parts = new Set((process.env.PART ?? "builds,names,rounds,hud,rig").split(","));

function shape() {
  const pos = new Float32Array([0, 1, 0, -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), idx = new Uint16Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 1, 3, 2, 1, 4, 3]);
  const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(idx.buffer)]);
  const mesh = (name, x) => ({ name, mesh: 0, translation: [x, 0, 0], scale: [0.4, 0.2, 0.1] });
  const json = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0, 1, 2] }], nodes: [mesh("body", 0), mesh("barrel", 0.6), mesh("grip", -0.5)],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.9, 0.6, 0.2, 1] } }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.byteLength }, { buffer: 0, byteOffset: pos.byteLength, byteLength: idx.byteLength }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 5, type: "VEC3", min: [-1, 0, -1], max: [1, 1, 1] }, { bufferView: 1, componentType: 5123, count: idx.length, type: "SCALAR" }] };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const b = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]), head = Buffer.alloc(12), ch = (x, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(x.length, 0); h.writeUInt32LE(t, 4); return Buffer.concat([h, x]); };
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + b.length, 8);
  return Buffer.concat([head, ch(j, 0x4e4f534a), ch(b, 0x004e4942)]);
}
const GLB = shape(), ROOT = "C:/Users/Josh/Documents/LanternLive/";
const REAL = { dsr50: ["sonnet56_med_gun_dsr50_v1", "sonnet56_high_gun_dsr50_v1", "opus56_low_gun_dsr50_v1", "helium_med_gun_dsr50_v1", "helium_high_gun_dsr50_v1"], b23r: ["gun_b23r_1200_helium_xhigh_v1", "gun_b23r_1200_neon_xhigh_v1", "gun_b23r_1200_sonnet_max_v1"] };
const now = Date.now(), at = new Date(now).toISOString();
const round = (id, title, dir, names) => ({ id, title, view: "model", kind: "model", createdAt: at, updatedAt: at, at, options: names.map((n, i) => ({ key: "ABCDE"[i], title: `${"ABCDE"[i]} · ${n}`, label: n, model: n, glb: `${ROOT}${dir}/${n}.glb`, clip: "idle", box_count: 3, faces: 18 })) });
export const ROUNDS = [round("c117-dsr50", "DSR-50 five ways", "exp-gun-dsr50", REAL.dsr50), round("c117-b23r", "B23R three ways", "exp-pistol-1200", REAL.b23r), round("c117-spiders", "Three spiders", "creatures/spider", ["spider_r2_t1", "spider_r2_t2", "spider_r2_t3"])];
const chat = (n, k) => ({ id: `local_${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`, name: k ?? `Coordinator ${n}`, code: `C${n}`, lane: `coordinator-${n}`, state: "work", kind: "coordinator", lastSeen: at, turns: 1, emoji: "🧭", status: "Working" });
const COORDS = [...[chat(117), chat(96)].map((c) => ({ id: c.id, name: c.name, code: c.code, chats: [c] })), { id: "antigravity-neon-1", name: "Antigravity Neon", colour: "blue", seat: "blue", chats: [] }];
export const FEED = { updated: at, lanes: [], decisions: [], merges: [], checks: [], questions: [], rounds: [], iterations: ROUNDS, coordinators: COORDS };
const HAVE = GUNS ? new Map() : null;
const real = (p) => { if (!HAVE) return GLB; const n = path.basename(p); if (!HAVE.has(n)) { const hit = fs.readdirSync(GUNS, { recursive: true }).find((f) => path.basename(String(f)) === n); HAVE.set(n, hit ? fs.readFileSync(path.join(GUNS, String(hit))) : GLB); } return HAVE.get(n); };

export async function open({ w = 1500, h = 900, news = false } = {}) {
  const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST" };
    const json = (b, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: cors, body: "" });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/projects/model") return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: cors, body: real(u.searchParams.get("path") ?? "") });
    if (u.pathname === "/projects/models") return json({ ok: true, blender: true, projects: [] });
    if (u.pathname === "/health") return json({ helper: true, paired: true, doors: [], started: 1 });
    if (u.pathname.startsWith("/lanes")) return json({ ok: true, feed: FEED, beats: [], now: Date.now() });
    return json({ ok: false });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript((n) => { try { localStorage.setItem("polio.helper.seen", "1"); if (n) localStorage.setItem("polio.whatsnew.auto", "on"); } catch { /* no storage */ } }, news);
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(90_000);
  return { browser, page, errors, shot: (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 60_000 }).catch(() => console.log(`      (no picture: ${name})`)) : null) };
}
const url = (glb) => `${HELPER}/projects/model?project=lanterns&path=${encodeURIComponent(glb.replace(ROOT, ""))}`;
export const takesOf = (r) => r.options.map((o) => ({ name: o.model, ext: "glb", url: url(o.glb) }));
/** Into the Builder with the saved board, no sandbox kept from before. */
export async function builder(page, BASE) {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 240_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.sand/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.round; }, null, { timeout: 240_000, polling: 500 });
  await page.waitForTimeout(1200);
}
export const F = (page, fn, ...a) => page.evaluate(([f, x]) => window.__floatModels[f](...x), [fn, a]);
export const until = async (page, read, ok, ms = 60_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(200); } return s; };
/** The drawn boxes of these keys, and every pair of them that lies on one another by more than a pixel. */
export async function clashes(page, sels) {
  const boxes = await page.evaluate((list) => list.flatMap((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return { s, words: (e.innerText || e.getAttribute("aria-label") || "").trim().slice(0, 24), l: r.left, t: r.top, r: r.right, b: r.bottom, on: r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden" }; })).filter((b) => b.on), sels);
  const out = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]; if (a.s === b.s) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 1 && h > 1) out.push(`${a.words || a.s} / ${b.words || b.s}: ${Math.round(w)}×${Math.round(h)}`);
  }
  return { boxes, out };
}
/** True when a press at the middle of this key lands on it. */
export const onTop = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return "missing"; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e.contains(t) || t?.contains(e) && t.closest(s) ? "yes" : `under ${t?.outerHTML.slice(0, 140)}`; }, sel);

const seen = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; }).length, sel);
/** Pressed where it is drawn: fails when something lies over it. */
const press = async (page, sel) => { await page.waitForSelector(sel, { state: "attached" }); assert.equal(await onTop(page, sel), "yes", `${sel} can be pressed`); const b = await page.locator(sel).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const bigRound = async (page, i) => { const id = await F(page, "round", takesOf(ROUNDS[i])), n = ROUNDS[i].options.length; const s = await until(page, () => F(page, "roundState", id), (x) => x.id === ROUNDS[i].id && x.loaded === n, 90_000); assert.equal(s?.loaded, n, JSON.stringify(s)); return id; };

export async function run(BASE, ok) {
  const walk = async (kind, o, f) => { if (!parts.has(kind)) return; const b = await open(o); try { await f(b); assert.deepEqual(b.errors, [], "page errors"); } catch (e) { await b.shot(`${kind}-failed`); console.log("   page errors:", b.errors.slice(0, 4)); throw e; } finally { await b.browser.close(); } };

  await walk("builds", {}, async ({ page, shot }) => ok("L5. Builds: every Start something heading whole at five widths; Home and Projects go there", async () => {
    await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    await page.waitForSelector("[data-start-row] [data-start]");
    for (const w of [390, 1024, 1280, 1500, 1920]) {
      await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(500);
      const cut = await page.$$eval("[data-start-row] [data-start]", (l) => l.flatMap((b) => { const c = b.getBoundingClientRect(); return [...b.querySelectorAll("span.block")].filter((t) => { const g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(); return r.right > c.right - 4 || r.bottom > c.bottom - 2 || t.clientWidth < 90; }).map((t) => t.textContent.slice(0, 30) + " " + t.clientWidth); }));
      assert.deepEqual(cut, [], `at ${w}`);
      await shot(`builds-${w}`);
    }
    await page.setViewportSize({ width: 1500, height: 900 });
    /* the press alone: the sandbox behind Home takes a while to draw here */
    const go = (sel) => page.locator(sel).click({ noWaitAfter: true });
    await go("[data-builds-projects]");
    await page.waitForSelector('[data-home-tab="projects"][aria-pressed="true"]', { timeout: 120_000 });
    await page.waitForTimeout(1500); await shot("builds-projects");
    await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-start-row] [data-start]"); await page.waitForTimeout(1500);
    await go("[data-builds-home]");
    await page.waitForSelector('[data-home-tab="models"][aria-pressed="true"]', { timeout: 120_000 });
    assert.equal(new URL(page.url()).pathname, "/home");
  }));

  await walk("names", {}, async ({ page, shot }) => ok("L2. Home opens the kept sandbox four times: one \"sandbox\" in its title, none in Models here", async () => {
    await builder(page, BASE);
    const t = takesOf(ROUNDS[0])[0];
    await F(page, "sandbox", [{ ...t, name: "DSR-50 sandbox sandbox sandbox" }]);
    const read = () => page.evaluate(() => ({ title: window.__floatModels?.sceneNow().scene?.name ?? "", main: window.__floatModels?.sceneNow().scene?.mainName ?? "", head: document.querySelector("[data-float-focus-head]")?.innerText ?? "", here: document.querySelector("[data-one-panel-models]")?.innerText ?? "", focus: document.querySelector("[data-one-panel-focus]")?.innerText ?? "" }));
    const good = (s) => { assert.equal(s.title, "DSR-50 sandbox", JSON.stringify(s)); assert.doesNotMatch(s.head + s.here + s.focus + s.main, /sandbox/i, JSON.stringify(s)); };
    good(await until(page, read, (s) => !!s.title));
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => { for (const k of ["polio.float-models.v1", "polio.workspace.last"]) localStorage.removeItem(k); });
      await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
      good(await until(page, read, (s) => !!s.title, 90_000));
    }
    await page.waitForTimeout(1500); await shot("names");
  }));

  await walk("rounds", {}, async ({ page, shot }) => ok("L1. DSR-50, B23R, spiders and back, also paused: only the round's own models stand", async () => {
    await builder(page, BASE);
    const id = await bigRound(page, 0), st = () => F(page, "roundState", id);
    await shot("rounds-dsr50");
    const go = async (i, how) => {
      await page.evaluate((x) => window.__floatModels.round(x), takesOf(ROUNDS[i]));
      const s = await until(page, st, (x) => x.id === ROUNDS[i].id && x.loaded === ROUNDS[i].options.length && x.sliding === 0, 90_000);
      assert.deepEqual([s?.id, s?.standing, s?.sliding], [ROUNDS[i].id, ROUNDS[i].options.length, 0], `${how}: ${JSON.stringify(s)}`);
    };
    await go(1, "guns to guns"); await page.waitForTimeout(1500); await shot("rounds-b23r");
    await go(2, "guns to creatures"); await shot("rounds-spiders");
    await go(0, "creatures to guns");
    await page.evaluate((x) => { window.__floatModels.smart(x).paused = true; }, id);
    await go(1, "paused"); await page.waitForTimeout(800); await shot("rounds-paused");
  }));

  await walk("hud", { news: true }, async ({ page, shot }) => ok("L4. Agents, NEON, What's New, Test Folder, Restore Notes and the bars each have their own pixels; Light closes; 4 picks a slot from the Gun Panel", async () => {
    await builder(page, BASE);
    await bigRound(page, 0);
    await page.waitForSelector("[data-whatsnew-summary],[data-merge-news-card],[data-merge-news-pill]", { timeout: 60_000 });
    if (await seen(page, "[data-merge-news-fold]")) await page.locator("[data-merge-news-fold]").click();
    else if (await page.locator('[data-whatsnew-summary][aria-expanded="true"]').count()) await page.locator("[data-whatsnew-summary]").click();
    await page.waitForTimeout(1200);
    const KEYS = ["[data-agents-key]", "[data-agents-tab-coord]", "[data-whatsnew-summary]", "[data-merge-news-pill]", "[data-sandui-edit-folder]", "[data-model-board-foot]", "[data-sandrounds-bar]", '[data-highlight-target="rating"]', "[data-behaviour-pane]"];
    let c = await clashes(page, KEYS); await shot("hud-round");
    assert.deepEqual(c.out, []);
    assert.ok(c.boxes.filter((b) => b.s === "[data-agents-tab-coord]").length >= 2, "the other coordinators' tabs are drawn");
    assert.ok(c.boxes.some((b) => /whatsnew-summary|news-pill/.test(b.s)), "What's New is drawn");
    for (const s of ["[data-light-key]", "[data-sandui-foot-interfaces]", "[data-model-rig]", "[data-sandui-edit-folder]", "[data-rate-notes]", "[data-agents-key]"]) assert.equal(await onTop(page, s), "yes", s);
    /* the Light panel's own × */
    await press(page, "[data-light-key]"); await page.waitForSelector('[data-light-key][aria-pressed="true"]');
    await page.waitForTimeout(500); await shot("hud-light");
    await press(page, '[data-sandui-window-close="light"]');
    await page.waitForSelector('[data-light-key][aria-pressed="false"]');
    await press(page, "[data-light-key]"); await page.waitForSelector('[data-light-key][aria-pressed="true"]');
    await press(page, "[data-light-key]"); await page.waitForSelector('[data-light-key][aria-pressed="false"]');
    /* narrower, and with the Rounds bar folded */
    for (const [w, h] of [[1280, 760], [1100, 700]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1300); c = await clashes(page, KEYS); await shot(`hud-${w}`); assert.deepEqual(c.out, [], `at ${w}`); }
    await page.setViewportSize({ width: 1500, height: 900 });
  }));

  await walk("rig", {}, async ({ page, shot }) => ok("L3. Rig: its tips stand clear of Rest and Test; Hold it takes Rig away; then 4 picks slot 4 from the Gun Panel", async () => {
    await builder(page, BASE);
    const t = takesOf(ROUNDS[0])[0], id = await F(page, "view", t);
    await page.waitForSelector("[data-model-rig]"); await until(page, () => F(page, "anvil", id), (a) => !!a?.now || !!a?.item, 60_000);
    await page.waitForTimeout(1500);
    await press(page, "[data-model-rig]"); await page.waitForSelector("[data-rig-rest]"); await page.waitForTimeout(1200); await shot("rig-on");
    const c = await clashes(page, ["[data-rig-tools]", "[data-rig-guide]", "[data-rig-bone]", '[data-highlight-target="rating"]', "[data-rig-timeline]", "[data-sandui-edit-folder]", "[data-model-board-foot]"]);
    assert.deepEqual(c.out, []);
    for (const s of ["[data-rig-rest]", "[data-rate-notes]"]) assert.equal(await onTop(page, s), "yes", s);
    await page.evaluate(() => document.querySelector("[data-anvil-hold]").click());
    await page.waitForFunction(() => !document.querySelector("[data-rig],[data-rig-guide],[data-rig-pane]"), null, { timeout: 20_000 });
    await page.waitForTimeout(1500); await shot("rig-held");
    const left = await page.evaluate((x) => { const st = window.__floatModels.smart(x), names = []; st.scene.traverse((o) => { if (/rig|gizmo|TransformControls/i.test(o.name + " " + o.type)) names.push(o.name || o.type); }); return { names, flying: st.flyer.on, paused: st.paused, controls: st.controls.enabled, rig: document.querySelector("[data-model-rig]").getAttribute("aria-pressed") }; }, id);
    assert.deepEqual(left, { names: [], flying: true, paused: false, controls: false, rig: "false" });
    /* the Gun Panel in focus, then 4 */
    const slot = () => page.evaluate((x) => window.__floatModels.smart(x).playKit().hotbar.selected, id);
    const gun = (await seen(page, "[data-ballistics]")) ? "[data-ballistics]" : "[data-gun-tune]";
    if (await seen(page, gun)) {
      await page.keyboard.press("Escape"); await page.waitForTimeout(300);
      await page.locator(`${gun} [role=slider], ${gun} input[type=range], ${gun} button`).first().focus();
      const was = await slot(); await page.keyboard.press(was === 3 ? "5" : "4"); await page.waitForTimeout(300);
      assert.equal(await slot(), was === 3 ? 4 : 3, "the slot changed"); await shot("rig-slot4");
    } else console.log("      (no Gun Panel for this shape: 4e covers the keys)");
  }));
}
