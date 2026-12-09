#!/usr/bin/env node
/**
 * 🧰 SANDPANELS probe: opens a sandbox (spider with clips + croc, world standing) and saves one picture of it, plus the pane's
 * boxes as JSON. A scratch helper for the lane; `sandpanels.mjs` is the test.
 *
 *   node --import ../shared/pw-args.mjs tests/sandpanels-probe.mjs http://localhost:3713 out.png [layout]
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3713").replace(/\/$/, "");
const OUT = process.argv[3] ?? "probe.png";
const LAYOUT = process.argv[4] ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 820 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate((l) => { for (const k of ["polio.sandbox.v1", "polio.sandbox.sizes.v1", "polio.sandbox.tabs.v1", "polio.sandbox.folds.v1", "polio.sandbox.rail.v1", "polio.sandbox.panels.v1"]) localStorage.removeItem(k); if (l) localStorage.setItem("polio.sandbox.layout.v1", l); else localStorage.removeItem("polio.sandbox.layout.v1"); }, LAYOUT);
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [take("spider_clips", "creatures/spider/clips/spider_clips.glb"), take("croc_r1_t1", "creatures/croc/croc_r1_t1.glb")]);
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt; }, id, { timeout: 300_000, polling: 1000 }).catch(() => {});
await page.waitForTimeout(6000);
await page.screenshot({ path: OUT });
/* frame times: 6 s as opened, then (icons layout) with This creature, Verdict & words and Clips open */
const frames = () => page.evaluate(() => new Promise((r) => { const g = []; let t = performance.now(); const end = t + 6000; const f = (n) => { g.push(n - t); t = n; if (n < end) requestAnimationFrame(f); else { g.sort((a, b) => a - b); r({ n: g.length, p50: Math.round(g[g.length >> 1]), p90: Math.round(g[Math.floor(g.length * 0.9)]) }); } }; requestAnimationFrame(f); }));
console.log(LAYOUT || 'all', 'as opened', JSON.stringify(await frames()));
if (LAYOUT === 'icons') { for (const k of ['creature', 'take', 'behaviour']) await page.click('[data-sandbox-panel-icon="' + k + '"]', { noWaitAfter: true, timeout: 60000 }); await page.waitForTimeout(2000); console.log('icons, 3 open', JSON.stringify(await frames())); }
const boxes = await page.evaluate(() => [...document.querySelectorAll("[data-behaviour-pane],[data-sandbox-panels],[data-sandbox-panel],[data-minimap],[data-float-focus-head]")].map((e) => { const r = e.getBoundingClientRect(); return { el: e.getAttributeNames().filter((a) => a.startsWith("data-")).slice(0, 2).join(" "), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
console.log(JSON.stringify({ boxes, errors: errors.slice(0, 5) }, null, 1));
await browser.close();
