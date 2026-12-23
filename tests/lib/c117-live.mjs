/**
 * 🧯 C117 in a real browser, with a stand-in Helper. Called by tests/c117-builder-p0-fixes.mjs when BASE is set.
 * PART=lab,cards,panel,wheel picks some of the walks (each has a browser of its own, so they can run side by side);
 * SHOTS=<folder> keeps a picture of each; LEAK=1 stops the page giving 3D pictures back, which is how it was before
 * (the "cards" walk must then fail: that is the proof it catches the fault).
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { openBoard, readBoard, seedBoard } from "./board.mjs";

const HELPER = "http://127.0.0.1:47821", SHOTS = process.env.SHOTS ?? "";
const parts = new Set((process.env.PART ?? "lab,cards,panel,wheel").split(","));
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();

function pyramid() {
  const pos = new Float32Array([0, 1, 0, -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), idx = new Uint16Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 1, 3, 2, 1, 4, 3]);
  const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(idx.buffer)]);
  const json = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.9, 0.6, 0.2, 1] } }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.byteLength }, { buffer: 0, byteOffset: pos.byteLength, byteLength: idx.byteLength }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 5, type: "VEC3", min: [-1, 0, -1], max: [1, 1, 1] }, { bufferView: 1, componentType: 5123, count: idx.length, type: "SCALAR" }] };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const b = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]), head = Buffer.alloc(12), ch = (x, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(x.length, 0); h.writeUInt32LE(t, 4); return Buffer.concat([h, x]); };
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + b.length, 8);
  return Buffer.concat([head, ch(j, 0x4e4f534a), ch(b, 0x004e4942)]);
}
const GLB = pyramid();
const file = (path, i) => ({ name: path.split("/").pop().replace(/\.glb$/, ""), path, ext: "glb", at: Date.now() - i * 60_000, size: 2000 });
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 30, groups: [
  { name: "creatures", models: ["wasp", "godzilla", "spider", "croc", ...Array.from({ length: 24 }, (_, i) => `beast${i}`)].map((n, i) => file(`creatures/${n}/takes/${n}.glb`, i)) },
  { name: "models_glb", models: ["models_glb/green_ring.glb", "models_glb/dark_lantern.glb"].map(file) }] }] };

const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const long = "Rebuilding the whole gun rack with every attachment, its idle, fire and reload clips and the sights lined up for the eye";
const C = { id: uid(84), name: "Coordinator 84", code: "C84", lane: "coordinator-84", state: "work", kind: "coordinator", lastSeen: ago(1), turns: 1, emoji: "🧭", status: long, history: [{ at: ago(2), text: `[Work] 📝 NOTES5 | Active | ${long}` }],
  tasks: [{ title: "Read the notes", done: true }, { title: "Pack the panel jobs", done: false }] };
const lane = { id: uid(31), name: "NOTES5", code: "NOTES5", lane: "notes5", state: "work", kind: "lane", lastSeen: ago(1), turns: 1, emoji: "📝", runBy: C.id, status: long };
const FEED = { checks: [], iterations: [], questions: [], decisions: [], merges: [], coordinators: [{ id: C.id, name: C.name, chats: [C, lane] }] };
const TOKENS = { ok: true, now: Date.now(), chats: [C, lane].map((c) => ({ id: c.id, total: 1200, out: 90, at: Date.now(), turns: [], steps: [] })) };
/* The live feed's own faults: `code` as a wave's name, `from` with no `fromId`, no refs or reactions. */
const GROUP = { coordinators: [{ id: "astra", code: "C96", name: "Astra" }, null], layout: "pills", messages: [
  { id: "a", at: ago(9), from: "astra", text: "[Return] Raygun sights done", code: "WAVE21_GUNS_RAYGUN_ADS" },
  { id: "b", at: ago(5), fromId: "antigravity-neon-1", to: "all", text: "Shipped the crossbow", code: [{ file: "src/a.ts", added: 3, removed: 1 }], stats: { status: "shipped" } }] };

async function open(kind) {
  const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" };
    const json = (b, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: cors, body: "" });
    if (u.pathname === "/projects/model") return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: cors, body: GLB });
    if (u.pathname === "/projects/models") return json(LIST);
    if (u.pathname === "/health") return json({ helper: true, paired: true, doors: [], started: 1 });
    if (u.pathname === "/lanes/tokens") return json(TOKENS);
    if (u.pathname === "/lanes/groupchat") return json(GROUP);
    if (u.pathname === "/lanes/usage" || u.pathname === "/limits/usage") return json({ ok: false, error: "Forbidden" }, 403);
    if (u.pathname.startsWith("/lanes") && kind === "panel" && method === "GET") return json({ feed: FEED, beats: [], now: Date.now() });
    if (u.pathname === "/lanes") return json({ feed: { decisions: [], merges: [], checks: [], coordinators: [] }, beats: [], now: Date.now() });
    return json({ ok: method === "POST" });
  });
  if (kind === "panel") {
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(TOKENS) }));
  }
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript((leak) => {
    try { localStorage.setItem("polio.helper.seen", "1"); } catch {}
    /* Every 3D picture the page asks for, so the walk can count the ones still alive. */
    const got = new Set(), get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
      const c = get.call(this, kind, ...a);
      if (c && /webgl/.test(kind) && !got.has(c)) { got.add(c); if (leak) { const ext = c.getExtension.bind(c); c.getExtension = (n) => (n === "WEBGL_lose_context" ? null : ext(n)); } }
      return c;
    };
    window.__live3d = () => [...got].filter((c) => !c.isContextLost()).length;
    window.__keep3d = () => { const cv = document.createElement("canvas"); const c = cv.getContext("webgl2"); window.__kept3d = c; return !!c; };
  }, !!process.env.LEAK);
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  return { browser, page, errors, shot: (n) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${n}.png` }) : null) };
}

export async function run(BASE, ok) {
  const walk = async (kind, f) => { if (!parts.has(kind)) return; const o = await open(kind); try { await f(o); } catch (e) { await o.shot(`${kind}-failed`); console.log("   page errors:", o.errors.slice(0, 4)); throw e; } finally { await o.browser.close(); } };

  await walk("lab", async ({ page, errors, shot }) => ok("L1. Open in the lab: the clip plays from your eyes, with Back, Home and Builder; Back goes back", async () => {
    await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    await page.goto(`${BASE}/fplab?clip=ring-construct`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    await page.waitForSelector('[data-fp-frame^="ring-construct/"] [data-drawn="1"]', { timeout: 120_000 });
    assert.equal(await page.locator("[data-fplab-page]").getAttribute("data-fplab-clip-open"), "ring-construct");
    for (const k of ["back", "home", "builder"]) assert.ok(await page.locator(`[data-fplab-${k}]`).isVisible(), k);
    await page.waitForTimeout(1500); await shot("lab");
    const takes = page.locator('[data-fplab-slot="charge"] [data-fplab-take]');
    await takes.nth(1).click();
    await page.waitForSelector('[data-fp-frame^="lantern-charge/"] [data-drawn="1"]');
    assert.match(page.url(), /clip=lantern-charge&take=/);
    await page.locator("[data-fplab-back]").click();
    await page.waitForURL(/\/home/, { timeout: 120_000 });
    assert.deepEqual(errors, []);
  }));

  await walk("cards", async ({ page, errors, shot }) => ok("L2. Floor ↔ Cards 20 times: no 3D picture is left behind, the main one is never taken, and a lost one comes back", async () => {
    await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    await page.waitForFunction(() => !!window.__hubMod, null, { timeout: 240_000 });
    /* A picture that stands for the Builder's main view: the oldest on the page, so the first to be taken away. */
    assert.ok(await page.evaluate(() => window.__keep3d()));
    await page.evaluate(() => window.__hubMod.open("lanterns"));
    await page.waitForSelector("[data-model-floor]", { timeout: 120_000 });
    await page.waitForFunction(() => window.__modelFloor?.state().frames > 0, null, { timeout: 120_000 });
    const start = await page.evaluate(() => window.__live3d()); let most = start;
    for (let i = 0; i < 20; i++) {
      await page.locator("[data-floor-cards]").click();
      await page.waitForSelector("[data-hub-models]");
      if (i % 5 === 0) for (const k of [0, 1, 2]) { await page.locator("[data-hub-model]").nth(k).hover(); await page.waitForTimeout(150); }
      if (i === 10) { await page.waitForTimeout(1200); await shot("cards"); }
      await page.waitForTimeout(60);
      most = Math.max(most, await page.evaluate(() => window.__live3d()));
      await page.locator("[data-hub-floor]").click();
      await page.waitForFunction(() => window.__modelFloor?.state().frames > 0);
    }
    const end = await page.evaluate(() => ({ live: window.__live3d(), kept: !window.__kept3d.isContextLost() }));
    console.log(`      3D pictures alive: ${start} at first, ${most} at most, ${end.live} at the end; the main one ${end.kept ? "stands" : "WAS TAKEN"}`);
    assert.ok(end.kept, "the oldest picture was taken away");
    assert.ok(end.live <= start + 3 && most <= start + 5, `${start} → ${end.live} (most ${most})`);
    const lose = (how) => page.evaluate((h) => { const c = document.querySelector("[data-floor-canvas]"); window.__ext ??= c.getContext("webgl2").getExtension("WEBGL_lose_context"); window.__ext[h](); }, how);
    await lose("loseContext"); await page.waitForSelector("[data-floor-lost]");
    const was = await page.evaluate(() => window.__modelFloor.state().frames);
    await page.waitForTimeout(200); await lose("restoreContext");
    await page.waitForFunction((n) => !document.querySelector("[data-floor-lost]") && window.__modelFloor.state().frames > n, was);
    await page.evaluate(() => { window.__ext = undefined; }); await lose("loseContext");
    await page.locator("[data-floor-remake]").click();
    await page.waitForFunction(() => !document.querySelector("[data-floor-lost]") && window.__modelFloor.state().frames > 0);
    assert.deepEqual(errors, []);
  }));

  await walk("panel", async ({ page, errors, shot }) => ok("L3. C-Panel: Start opens on the live feed's odd messages, reopens after a reload, and the rolling line is one line", async () => {
    await openBoard(page, BASE, "solface");
    const L = "[data-agents-left] ";
    const up = async () => { await page.locator("[data-agents-key]").first().click({ timeout: 240_000 }); await page.locator(L + "[data-cpage-key]").first().waitFor({ timeout: 240_000 }); };
    await up(); await page.waitForSelector(L + '[data-task-line="compact"] [data-task-line-roll]', { timeout: 120_000 });
    await page.waitForTimeout(800); await shot("panel-line");
    const size = await page.evaluate(() => { const r = (s) => document.querySelector("[data-agents-left] " + s)?.getBoundingClientRect(); const w = r("[data-task-line-words]"); return { box: r("[data-task-line]").height, roll: r("[data-task-line-roll]").height, words: w.height, wide: w.width }; });
    console.log("      the line:", JSON.stringify(size));
    assert.ok(size.box <= 60 && size.words <= 18 && size.wide > 60, JSON.stringify(size));
    await page.locator(L + "[data-head-work-key]").first().click(); await page.waitForFunction(() => !document.querySelector("[data-agents-left] [data-task-line]"));
    await page.locator(L + "[data-head-work-key]").first().click(); await page.waitForSelector(L + "[data-task-line]");
    const start = async () => { await page.waitForSelector(L + "[data-start-page]", { timeout: 120_000 }); await page.waitForSelector(L + "[data-coord-groupchat]", { timeout: 60_000 }); await page.waitForTimeout(3000); };
    await page.locator(L + '[data-cpage-key="start"]').click(); await start(); await shot("panel-start");
    assert.match(await page.locator(L + "[data-coord-groupchat]").first().innerText(), /Raygun sights done/);
    assert.equal(await page.locator("[data-panel-guard], [data-page-guard-card]").count(), 0);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("[data-agents-key]").first().waitFor({ timeout: 240_000 }); await page.waitForTimeout(2500);
    if (!(await page.locator(L + "[data-cpage-key]").count())) await up();
    await start();
    assert.equal(await page.locator("[data-panel-guard], [data-page-guard-card]").count(), 0);
    assert.deepEqual(errors, []);
  }));

  await walk("wheel", async ({ page, errors, shot }) => ok("L4. The wheel scrolls Add a model and the Animation map; over the model it zooms", async () => {
    await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 240_000 });
    await seedBoard(page, readBoard("pst"));
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("polio.sandbox.")) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
    await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    await page.evaluate(() => window.__home?.leave?.());
    await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 240_000 });
    await page.waitForTimeout(1500);
    const url = (p) => `${HELPER}/projects/model?project=lanterns&path=${encodeURIComponent(p)}`;
    await page.evaluate((t) => window.__floatModels.sandbox(t), ["wasp", "croc"].map((n) => ({ name: n, url: url(`creatures/${n}/takes/${n}.glb`), ext: "glb" })));
    await page.waitForSelector("[data-sandbox-panels]", { timeout: 120_000 });
    await page.waitForTimeout(2500);
    const wheel = async (sel) => {
      const at = await page.locator(sel).first().boundingBox();
      const room = await page.evaluate((s) => { const e = document.querySelector(s); e.scrollTop = 0; return e.scrollHeight - e.clientHeight; }, sel);
      await page.mouse.move(at.x + at.width / 2, at.y + Math.min(at.height / 2, 200)); await page.mouse.wheel(0, 240); await page.waitForTimeout(500);
      return { room, moved: await page.evaluate((s) => document.querySelector(s).scrollTop, sel) };
    };
    await page.click('[data-sandbox-panel-icon="models"]'); await page.waitForTimeout(500);
    const add = page.locator('[data-behaviour-pane] :is(button, summary):has-text("Add a model")').first();
    if (await add.count()) { await add.click(); await page.waitForTimeout(800); }
    await shot("wheel-add");
    const a = await wheel("[data-pane-scroll]");
    await page.click('[data-sandbox-panel-icon="animmap"]'); await page.waitForSelector('[data-sandbox-wide="animmap"] [data-animmap]', { timeout: 120_000 }); await page.waitForTimeout(800);
    const b = await wheel("[data-wide-scroll]"); await shot("wheel-map");
    console.log("      Add a model:", JSON.stringify(a), "· Animation map:", JSON.stringify(b));
    assert.ok(a.room > 0 && a.moved > 50, `Add a model ${JSON.stringify(a)}`);
    assert.ok(b.room > 0 && b.moved > 50, `Animation map ${JSON.stringify(b)}`);
    assert.deepEqual(errors, []);
  }));
}
