#!/usr/bin/env node
/**
 * 🎬 SIMSTUDIO parts 1 and 2 in a real Builder with the real Helper (J, 1 Dec 2026, megalodon marks): Scrap and the
 * Trash on Lanterns' models; the shark in its ocean stays in the scene's box, the camera keeps still, Hurt it flashes
 * red at once; the Model picker swaps it in place.
 *
 *   node --import ../shared/pw-args.mjs tests/simstudio-live.mjs http://localhost:3300
 *
 * Needs Polio Helper (the page's requests are carried to it with the live origin). Small window, browser closed at once.
 * Red on base: no [data-hub-scrap], no [data-sim-swap], no Hurt it.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3300").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 240 s"); void browser.close(); process.exit(1); }, 240_000);
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});

try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 200_000 });
  await page.evaluate(() => localStorage.removeItem("polio.hub.scrapped.v1"));
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-model='creature:mammoth']", { timeout: 30_000 });

  /* Part 1: Scrap asks, hides, the Trash puts it back. */
  await page.click("[data-hub-scrap='creature:mammoth']");
  const asked = await page.locator("[data-hub-scrap-sure='creature:mammoth']").count();
  await page.click("[data-hub-scrap-yes='creature:mammoth']");
  const gone = (await page.locator("[data-hub-model='creature:mammoth']").count()) === 0;
  await page.click("[data-hub-trash-toggle]");
  await page.click("[data-hub-unscrap='creature:mammoth']");
  const back = (await page.locator("[data-hub-model='creature:mammoth']").count()) === 1 && (await page.locator("[data-hub-trash]").count()) === 0;
  check("1. Scrap asks first, hides the model, and the Trash puts it back", asked === 1 && gone && back, JSON.stringify({ asked, gone, back }));

  /* Part 2: the shark in its ocean. */
  await page.click("[data-hub-scene='creature:shark']");
  const id = await page.waitForFunction(() => { const l = window.__floatModels?.list?.() ?? []; const m = l.find((x) => /megalodon|shark|mega/i.test(x.name)); return m && window.__floatModels.world(m.id) ? m.id : null; }, null, { timeout: 120_000 }).then((h) => h.jsonValue()).catch(() => null);
  check("2. The shark opens in its scene", !!id);
  if (id) {
    const W = () => page.evaluate((i) => window.__floatModels.world(i), id);
    const clips = (await W()).clips.map((c) => c.name);
    const samples = [];
    for (const c of clips.filter((n) => /bite|breach|lunge|ambush|crab/i.test(n)).slice(0, 3)) {
      await page.click(`[data-float-model="${id}"] [data-behaviour-clip="${c}"]`);
      for (let k = 0; k < 4; k++) { await page.waitForTimeout(500); samples.push(await W()); }
    }
    check("3. Through its bites and leaps it stays inside the scene's box", samples.length > 0 && samples.every((w) => w.inside), JSON.stringify(samples.map((w) => w.look.map(Math.round))));
    await page.click(`[data-float-model="${id}"] [data-behaviour-clip="${clips.find((n) => /swim/i.test(n)) ?? clips[0]}"]`);
    const c1 = await W(); await page.waitForTimeout(400); const c2 = await W();
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    check("4. The camera does not jiggle with the swim (moves less than the body)", d(c1.camera, c2.camera) <= d(c1.look, c2.look) + 0.05, JSON.stringify({ cam: d(c1.camera, c2.camera).toFixed(2), body: d(c1.look, c2.look).toFixed(2) }));
    /* Pressed and read in one go: a slow headless page can take longer than the half second of red between two calls. */
    const red = await page.evaluate((i) => { document.querySelector(`[data-float-model="${i}"] [data-sim-hurt]`)?.click(); return window.__floatModels.world(i).red; }, id);
    await page.waitForTimeout(900);
    const after = await W();
    check("5. Hurt it: red at once, gone within a second", red > 0.5 && after.red === 0, JSON.stringify({ red, after: after.red, playing: after.clips.find((c) => c.running)?.name }));

    /* Part 1: the Model picker swaps it in place. */
    await page.click(`[data-float-model="${id}"] [data-sim-swap]`);
    await page.waitForSelector(`[data-float-model="${id}"] [data-sim-swap-to]`, { timeout: 30_000 });
    const opts = await page.evaluate((i) => [...document.querySelectorAll(`[data-float-model="${i}"] [data-sim-swap-to]`)].map((o) => o.getAttribute("data-sim-swap-to")), id);
    const now = await page.evaluate((i) => document.querySelector(`[data-float-model="${i}"] [data-sim-swap-to][aria-pressed="true"]`)?.getAttribute("data-sim-swap-to"), id);
    const to = opts.find((v) => v !== now && /.glb$/i.test(v) && /mammoth/i.test(v)) ?? opts.find((v) => v !== now && /.glb$/i.test(v));
    await page.hover(`[data-float-model="${id}"] [data-sim-swap-to="${to}"]`);
    const big = await page.locator(`[data-float-model="${id}"] [data-sim-swap-big]`).innerText().catch(() => "");
    const pics = await page.waitForFunction((i) => document.querySelectorAll(`[data-float-model="${i}"] [data-sim-thumb="1"]`).length >= 3, id, { timeout: 60_000 }).then(() => true).catch(() => false);
    check("6a. The picker is pictures with plain names, the hovered one big, the current one marked", !!now && !!big && !/_/.test(big) && pics, JSON.stringify({ now, big, pics }));
    await page.click(`[data-float-model="${id}"] [data-sim-swap-to="${to}"]`);
    const swapped = await page.waitForFunction(([old, path]) => { const l = window.__floatModels?.list?.() ?? []; const m = l.find((x) => x.id !== old && decodeURIComponent(x.url ?? "").includes(path)); return m && !l.some((x) => x.id === old) ? m.id : null; }, [id, to], { timeout: 90_000 }).then((h) => h.jsonValue()).catch(() => null);
    check("6. The Model picker lists every creature's takes and swaps the model in place", opts.length >= 3 && !!to && !!swapped, JSON.stringify({ options: opts.length, to, swapped }));
  }
  check("7. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  clearTimeout(watchdog);
  await browser.close();
}
done();
