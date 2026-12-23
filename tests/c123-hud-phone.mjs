#!/usr/bin/env node
/**
 * C123: the Builder at 1280x800, Home's model cards, and the phone pages when the PC does not answer.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/c123-hud-phone.mjs                                 the rules alone
 *   BASE=http://localhost:3987 node --import ./tests/lib/ts-resolve.mjs tests/c123-hud-phone.mjs      and in a browser
 *
 * PART=hud,models,phone picks some of the browser walks; SHOTS=<folder> keeps pictures. A stand-in Helper answers:
 * nothing reaches J's own.
 *
 * Covers: src/features/home/modelCards.ts, src/features/home/ModelsPane.tsx, src/features/home/HomeLayer.tsx,
 * src/features/whatsnew/corner.ts, src/features/models/float/BlenderTools.tsx, src/features/models/float/FloatModels.tsx,
 * src/features/phone/PhonePage.tsx, src/features/phone/home/PhoneHome.tsx, src/features/phone/home/data.ts
 */
import assert from "node:assert/strict";
import { firstCards, namePieces, PAGE } from "../src/features/home/modelCards.ts";
import { newsSpot } from "../src/features/whatsnew/corner.ts";
import { SLOW_MS } from "../src/features/phone/offline.ts";

let n = 0, bad = 0;
const ok = async (name, f) => { try { await f(); n++; console.log(`PASS ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${String(e?.message ?? e).split("\n").slice(0, 12).join("\n     ")}`); } };
const box = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });
const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

await ok("1. the first cards come from the sections in order, with each section's whole count", () => {
  const s = [{ label: "Guns", items: Array.from({ length: 40 }, (_, i) => i) }, { label: "Mobs", items: Array.from({ length: 30 }, (_, i) => i) }, { label: "Other", items: [1] }];
  assert.deepEqual(firstCards(s, PAGE).map((x) => [x.label, x.items.length, x.total]), [["Guns", 40, 40], ["Mobs", 8, 30]]);
  assert.deepEqual(firstCards(s, 999).map((x) => x.items.length), [40, 30, 1]);
});
await ok("2. a file name wraps at its _ and - and keeps its ending in one piece", () => {
  assert.deepEqual(namePieces("neon_gun-m16.glb"), { stem: ["neon_", "gun-", "m16"], ext: ".glb" });
  assert.deepEqual(namePieces("Wolf v1.2"), { stem: ["Wolf ", "v1.2"], ext: "" });
});
await ok("3. What's New stands clear of the console and of the Rate panel, folded and open", () => {
  const W = 1280, H = 800, con = box(0, 672, 1280, 128), foot = box(0, 770, 1280, 30), rate = box(952, 281, 320, 463);
  for (const [w, h] of [[182, 32], [320, 480], [300, 400]]) for (const [bars, tools] of [[[con], []], [[foot], [rate]]]) {
    const s = newsSpot(W, H, w, h, bars, [], tools), tall = Math.min(h, s.maxHeight ?? h);
    const me = { left: W - s.right - w, right: W - s.right, top: H - s.bottom - tall, bottom: H - s.bottom };
    for (const b of [...bars, ...tools]) assert.ok(!hit(me, b), JSON.stringify({ w, h, s }));
  }
});
await ok("4. the phone pages wait four to five seconds", () => assert.ok(SLOW_MS >= 4000 && SLOW_MS <= 5000));

const BASE = process.env.BASE?.replace(/\/$/, ""), parts = new Set((process.env.PART ?? "hud,models,phone").split(","));
if (BASE) {
  const L = await import("./lib/c117-w2-live.mjs");
  const walk = async (part, name, o, f) => {
    if (!parts.has(part)) return;
    const b = await L.open(o);
    await ok(name, async () => { try { await f(b); assert.deepEqual(b.errors, [], "page errors"); } catch (e) { await b.shot(`${part}-failed`); throw e; } });
    await b.browser.close();
  };

  await walk("hud", "H. at 1280x800 View, Rate, Customize, What's New, Home, the console and the title keep off each other", { w: 1280, h: 800, news: true }, async ({ page, shot }) => {
    const NEWS = ["[data-whatsnew-summary]", "[data-merge-news-card]", "[data-merge-news-pill]"];
    const clear = async (name, sels) => { await page.waitForTimeout(1300); await shot(name); const c = await L.clashes(page, sels); assert.deepEqual(c.out, [], name); return c.boxes.map((b) => b.s); };
    const fold = () => page.evaluate(() => { if (!document.querySelector("[data-home-unfold]")) document.querySelector("[data-home-fold]")?.click(); });
    await L.builder(page, BASE);
    await page.waitForSelector(NEWS.join(), { timeout: 60_000 });
    let seen = await clear("1-board", [...NEWS, "[data-control-console]"]);
    assert.ok(seen.includes("[data-control-console]") && seen.some((s) => NEWS.includes(s)), String(seen));
    await page.evaluate(() => window.__home.open()); await page.waitForSelector("[data-home-fold]"); await fold();
    seen = await clear("2-board-home", [...NEWS, "[data-control-console]", "[data-home-layer]"]);
    assert.ok(seen.includes("[data-home-layer]"));
    await page.evaluate(() => window.__home.leave());

    await L.F(page, "view", L.takesOf(L.ROUNDS[0])[0]);
    await page.waitForSelector("[data-rate-drawer=open] [data-rate-drawer-fold]");
    await page.waitForSelector("[data-model-tools-toggle]");
    const PANELS = [...NEWS, "[data-rate-drawer=open]", "[data-highlight-target=rating]", "[data-model-board-foot]", "[data-sandrounds-bar]"];
    seen = await clear("3-model", PANELS);
    assert.ok(seen.includes("[data-rate-drawer=open]") && seen.some((s) => NEWS.includes(s)), String(seen));
    assert.equal(await L.onTop(page, "[data-rate-drawer-fold]"), "yes");

    await page.locator("[data-model-tools-toggle]").first().click();
    await page.waitForSelector("[data-model-tools-menu]"); await page.waitForTimeout(600); await shot("4-view");
    const covered = await page.evaluate(() => [...document.querySelectorAll("[data-model-tools-menu] button")].filter((b) => { const r = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).map((b) => b.textContent));
    assert.deepEqual(covered, [], "every key of the View menu can be pressed");
    await page.locator("[data-model-turntable]").click();
    assert.equal(await page.locator("[data-model-turntable]").getAttribute("aria-pressed"), "true");
    await page.locator("[data-model-turntable]").click();
    await page.mouse.click(560, 600);
    assert.equal(await page.locator("[data-model-tools-menu]").count(), 0, "a press elsewhere shuts it");

    await page.locator("[data-rate-drawer-fold]").click();
    await page.waitForSelector("[data-rate-drawer=folded]");
    const pill = page.locator("[data-highlight-target=rating] button", { hasText: "Customize" });
    assert.equal(await pill.count(), 1, "Customize stays when the rating is hidden");
    await pill.click();
    await page.waitForSelector('section[aria-label="Customize"]');
    await clear("5-rating-hidden", PANELS);
    await pill.click();

    await page.evaluate(() => window.__home.open()); await page.waitForSelector("[data-home-layer]"); await fold(); await page.waitForTimeout(800);
    await clear("6-model-home", [...PANELS, "[data-home-layer]"]);
    const over = await page.evaluate(() => { const h = document.querySelector("[data-home-layer]").getBoundingClientRect(), v = document.querySelector("[data-split-host]").getBoundingClientRect(), t = document.querySelector("[data-split-col]").getBoundingClientRect(); return { home: h.top, view: v.top, title: t.top }; });
    assert.ok(over.view > over.title + 10, "the title bar is drawn above the view");
    assert.ok(over.home >= over.view, `Home starts under the model's title: ${JSON.stringify(over)}`);
  });

  await walk("models", "M. Home draws 48 cards, more on a scroll or a press, and searches them all", { w: 1280, h: 800 }, async ({ page, shot }) => {
    const many = { ...L.ROUNDS[0], id: "c123-many", options: Array.from({ length: 200 }, (_, i) => ({ key: `k${i}`, label: `c123_long_named_gun_rifle_take_${i}.glb`, model: `c123_long_named_gun_rifle_take_${i}.glb`, picture: "", glb: `C:/Users/Josh/Documents/LanternLive/c123/take_${i}.glb` })) };
    const body = JSON.stringify({ ok: true, feed: { ...L.FEED, iterations: [many] }, beats: [], now: Date.now() });
    await page.route("**/api/lanes*", (r) => r.fulfill({ status: 200, contentType: "application/json", body }));
    await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    await page.waitForFunction(() => !!window.__homeModels && !!document.querySelector("[data-home-models]"), null, { timeout: 240_000 });
    const cards = () => page.locator("[data-home-model]").count();
    const total = await L.until(page, () => page.evaluate(() => window.__homeModels.list().length), (x) => x === 200, 20_000);
    assert.equal(total, 200);
    await page.waitForTimeout(1000); await shot("models");
    const first = await cards();
    assert.ok(first >= 48 && first < 200, `${first} drawn of 200`);
    const split = await page.evaluate(() => [...document.querySelectorAll("[data-home-model-name]")].filter((e) => { const x = e.lastElementChild; return x?.textContent !== ".glb" || x.getClientRects().length !== 1; }).length);
    assert.equal(split, 0, "no .glb is split over two lines");
    await page.locator("[data-home-more]").scrollIntoViewIfNeeded();
    assert.ok(await L.until(page, cards, (c) => c > first, 10_000) > first, "a scroll to the foot brings more");
    await page.fill("[data-home-search]", "take_199");
    assert.equal(await L.until(page, cards, (c) => c === 1, 10_000), 1, "the last of 200 is found");
    await page.fill("[data-home-search]", "");
    await page.waitForTimeout(600);
    for (let i = 0; i < 6 && (await page.locator("[data-home-more]").count()); i++) { await page.locator("[data-home-more]").click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(150); }
    assert.equal(await cards(), 200, "Load more reaches them all");
  });

  await walk("phone", "P. /phone and /phone/home say the PC is offline within five seconds, Retry asks again, and a PC that answers clears it", { w: 390, h: 844 }, async ({ page, shot }) => {
    let up = false;
    const answer = (body) => (r) => (up ? r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) }) : undefined /* silent, as an unreachable PC is */);
    const lanes = { ok: true, feed: L.FEED, beats: [], presses: [], now: Date.now() };
    await page.route("http://127.0.0.1:47821/**", answer(lanes));
    await page.route("**/api/lanes*", (r) => r.fulfill({ status: 404, body: "" }));
    await page.route("**/phone/home/feed", (r) => r.fulfill({ status: 404, body: "" }));
    for (const [path, reach, wait, on] of [["/phone", "data-phone-reach", "Reaching the PC…", "ok"], ["/phone/home", "data-ph-reach", "Reading your PC…", "on"]]) {
      up = false;
      await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 240_000 });
      await page.waitForFunction((s) => { const e = document.querySelector(s); return e && Object.keys(e).some((k) => k.startsWith("__reactFiber")); }, `[${reach}]`, { timeout: 60_000 });
      const t = Date.now();
      await page.waitForSelector("[data-pc-offline]", { timeout: 8000 });
      assert.ok(Date.now() - t < 6000, `${path} took ${Date.now() - t} ms`);
      await shot(`phone${path.replace(/\//g, "-")}`);
      assert.match(await page.locator("[data-pc-offline]").innerText(), /PC offline[\s\S]*Retry[\s\S]*Tailscale[\s\S]*Helper/);
      assert.ok((await page.locator("[data-pc-retry]").boundingBox()).height >= 44);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "nothing wider than the phone");
      if (path === "/phone") for (const s of ["[data-phone-pentest]", "[data-phone-alone]"]) assert.ok((await page.locator(s).boundingBox()).height >= 44, s);
      await page.locator("[data-pc-retry]").click();
      assert.ok((await page.locator(`[${reach}]`).innerText()).includes(wait), "Retry shows it is asking");
      await page.waitForSelector("[data-pc-offline]", { timeout: 8000 });
      if (path === "/phone/home") {
        up = true;
        await page.locator("[data-pc-retry]").click();
        await page.waitForSelector(`[${reach}="${on}"]`, { timeout: 8000 });
        assert.equal(await page.locator("[data-pc-offline]").count(), 0);
      }
    }
    /* /phone with a PC that answers from the start */
    await page.goto(`${BASE}/phone`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-phone-reach="ok"]', { timeout: 30_000 });
    assert.equal(await page.locator("[data-pc-offline]").count(), 0);
  });
}
console.log(`\n${n} passed, ${bad} failed${BASE ? "" : " (no BASE: the browser walks did not run)"}`);
process.exit(bad ? 1 : 0);
