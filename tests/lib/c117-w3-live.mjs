/**
 * 🗂 C117 wave 3B in a real browser: Home → Projects (search, P4's cue) and Lanterns → Feed and Questions with 193 items.
 * The Helper is a stand-in: nothing reaches J's own questions, ratings or chats. Called by tests/c117-wave3-catalog.mjs.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const HELPER = "http://127.0.0.1:47821", SHOTS = process.env.SHOTS ?? "", at = new Date().toISOString();
const questions = Array.from({ length: 193 }, (_, i) => ({ id: `w3-${i}`, about: "SPIDER", project: "mod:lanterns", question: `Lanterns spider question ${i}?`, what: "Which one", options: ["a", "b", "c"].map((k) => ({ key: k, label: `Take ${k}`, desc: "words" })), answer: "", askedAt: at }));
const FEED = { updated: at, lanes: [], decisions: questions, merges: [], checks: [], questions, rounds: [], iterations: [], coordinators: [] };
const models = ["creatures/spider/spider_a.glb", "creatures/gun1911b/gun1911b_a.glb"].map((path) => ({ name: path.split("/").pop().replace(".glb", ""), path, ext: "glb", at: 1, size: 10 }));

export async function run(BASE, ok) {
  const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } }), errors = [];
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST" };
  await ctx.route(`${HELPER}/**`, (r) => {
    const p = new URL(r.request().url()).pathname, json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors, body: "" });
    if (r.request().method() === "POST") return json({ ok: true });
    if (p === "/projects/models") return json({ ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: models.length, groups: [{ name: "creatures", models }] }] });
    if (p === "/health") return json({ helper: true, paired: true, doors: [], started: 1 });
    if (p.startsWith("/lanes")) return json({ ok: true, feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.home.projects", "P4"); } catch { /* no storage */ } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  const shot = (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : null);
  const ids = () => page.$$eval("[data-hub-project]", (l) => l.map((e) => e.dataset.hubProject));
  const count = (s) => page.locator(s).count();
  try {
    await page.goto(`${BASE}/home?tab=projects`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
    await ok("7a. P4 says how many are hidden, the wheel brings them, and its key does", async () => {
      const strip = page.locator("[data-strip-box]");
      /* a window narrow enough to hide some, whatever Home's width is */
      for (const w of [1280, 900, 700, 560]) { await page.setViewportSize({ width: w, height: 860 }); await page.waitForTimeout(500); if (await strip.evaluate((e) => e.scrollWidth > e.clientWidth + 90)) break; }
      const more = page.locator('[data-strip-more="right"]');
      await more.waitFor();
      assert.ok(Number(await more.getAttribute("data-hidden")) >= 1);
      assert.match(await strip.evaluate((e) => getComputedStyle(e).maskImage), /gradient/);
      await shot("p4-start");
      await strip.hover({ position: { x: 150, y: 40 } });
      await page.mouse.wheel(0, 4000);
      await more.waitFor({ state: "detached" });
      await page.waitForSelector('[data-strip-more="left"]');
      const last = await page.locator("[data-hub-project]").last().evaluate((e) => { const r = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return r.right <= b.right + 1; });
      assert.ok(last, "the last project is whole");
      await shot("p4-end");
      await page.locator('[data-strip-more="left"]').click();
      await more.waitFor();
    });
    await ok("7b. the search narrows every arrangement, Esc clears, nothing found says so, Enter opens", async () => {
      const all = (await ids()).length, box = page.locator("[data-find-input='projects']");
      for (const t of ["P1", "P3", "P4"]) {
        await page.locator(`[data-hub-take='${t}']`).click();
        await box.fill("tray"); await page.waitForFunction(() => document.querySelectorAll("[data-hub-project]").length === 1);
        assert.deepEqual(await ids(), ["ui:tray"], t);
        if (t === "P4") await shot("p4-search");
        await box.press("Escape"); await page.waitForFunction((n) => document.querySelectorAll("[data-hub-project]").length === n, all);
      }
      await box.fill("zzz"); await page.waitForSelector("[data-hub-projects-none]");
      await box.fill("lantern"); await box.press("Enter"); await page.waitForSelector("[data-hub-mod='lanterns'] [data-hub-sections]");
    });
    await page.setViewportSize({ width: 1280, height: 860 });
    await ok("7c. Animations leaves when Feed opens; Feed draws 25 of 193, then 50, then all", async () => {
      await page.locator("[data-hub-section='animations']").click(); await page.waitForSelector("[data-hub-animations]");
      await page.locator("[data-hub-section='feed']").click(); await page.waitForSelector("[data-feed-item]", { timeout: 120_000 });
      assert.deepEqual([await count("[data-hub-animations]"), await count("[data-hub-mod] [data-animmap]")], [0, 0]);
      assert.equal(await count("[data-feed-item]"), 25);
      const total = Number(await page.locator("[data-feed-list]").getAttribute("data-count")), nodes = await count("[data-feed] *");
      assert.equal(total, 193); assert.ok(nodes < 2000, `${nodes} elements`);
      console.log(`      ${nodes} elements in the Feed`);
      await page.locator("[data-more-rows]").scrollIntoViewIfNeeded(); await shot("feed");
      await page.locator("[data-more-rows-next]").click(); await page.waitForFunction(() => document.querySelectorAll("[data-feed-item]").length === 50);
      await page.locator("[data-more-rows-all]").click(); await page.waitForFunction(() => document.querySelectorAll("[data-feed-item]").length === 193);
      assert.equal(await count("[data-more-rows]"), 0);
      console.log(`      ${await count("[data-feed] *")} with Show all`);
    });
    await ok("7d. Questions draws 25 of 193 too, and a section key leaves the Rage Bull lab", async () => {
      await page.locator("[data-hub-section='questions']").click(); await page.waitForSelector("[data-hub-question]");
      assert.equal(await count("[data-hub-question]"), 25);
      assert.equal(await count("[data-feed]"), 0);
      await page.locator("[data-more-rows-next]").click(); await page.waitForFunction(() => document.querySelectorAll("[data-hub-question]").length === 50);
      await page.locator("[data-hub-constructlab]").click(); await page.waitForFunction(() => !document.querySelector("[data-hub-question]"));
      await page.locator("[data-hub-section='questions']").click(); await page.waitForSelector("[data-hub-question]");
    });
    assert.deepEqual(errors, [], "page errors");
  } catch (e) { await shot("failed"); console.log("   page errors:", errors.slice(0, 4)); throw e; } finally { await browser.close(); }
}
