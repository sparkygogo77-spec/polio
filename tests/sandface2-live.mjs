#!/usr/bin/env node
/**
 * 🪟 SANDFACE2 live: the sandbox's bottom console in its four looks and the Models here strip in its four, at three window
 * sizes. Per look: the middle of the view stays clear, nothing overlaps (tests/lib/no-overlap.mjs), and with SHOTS one
 * picture of the console (same crop for every look) and of the strip.
 *   SHOTS=<dir> node --import ../shared/pw-args.mjs tests/sandface2-live.mjs http://localhost:3819
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE = (process.argv[2] ?? "http://localhost:3819").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { SANDBOX_PANELS, panelBoxes, overlaps, describe } = await import("./lib/no-overlap.mjs");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const b = await chromium.launch();
const SIZES = [[1828, 918], [1366, 768], [1100, 700]];
for (const [w, h] of SIZES) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
  await page.evaluate(() => window.__floatModels.view({ name: "rn_deagle_2_C", ext: "glb", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures/arsenal/rn_deagle_2_C.glb" }));
  await page.waitForFunction(() => !!window.__sandConsole && !!document.querySelector("[data-model-bar]"), null, { timeout: 180_000 });
  await page.waitForTimeout(8000);
  await page.evaluate(() => document.querySelector("[data-forge-skip]")?.click());
  for (const look of ["bar", "icons", "corner", "line"]) {
    await page.evaluate((l) => window.__sandConsole.look(l), look);
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const q = document.querySelector("[data-model-bar]").getBoundingClientRect();
      const mid = { x: innerWidth * 0.35, y: innerHeight * 0.3, r: innerWidth * 0.65, b: innerHeight * 0.7 };
      const inMiddle = q.right > mid.x && q.left < mid.r && q.bottom > mid.y && q.top < mid.b;
      return { look: document.querySelector("[data-model-bar]").dataset.consoleLook, top: Math.round(q.top), h: Math.round(q.height), w: Math.round(q.width), left: Math.round(q.left), inMiddle, add: !!document.querySelector("[data-console-add]") };
    });
    check(`${w}x${h} console ${look}: drawn, out of the middle, one or two lines`, r.look === look && !r.inMiddle && r.h <= 64, JSON.stringify(r));
    if (look === "line") check(`${w}x${h} console line: on the bottom edge with + Add folded in`, r.top + r.h >= h - 1 && r.add, JSON.stringify(r));
    const clash = overlaps(await panelBoxes(page, SANDBOX_PANELS));
    check(`${w}x${h} console ${look}: nothing overlaps`, clash.length === 0, describe(clash.slice(0, 3)));
    if (SHOTS && w === 1828) await page.screenshot({ path: `${SHOTS}/console-${look}.png`, clip: { x: 0, y: h - 150, width: w, height: 150 } });
    if (SHOTS && w === 1828 && look === "line") await page.screenshot({ path: `${SHOTS}/window-line.png` });
  }
  if (w === 1828) {
    await page.evaluate(() => window.dispatchEvent(new Event("polio:models-here")));
    await page.waitForSelector('[data-model-grid="add"]', { timeout: 120_000 }).catch(() => {});
    await page.waitForTimeout(6000);
    for (const look of ["tall", "small", "side", "wrap"]) {
      const ok = await page.evaluate((l) => { window.__dominoLook?.(l); return !!window.__dominoLook; }, look);
      await page.waitForTimeout(1500);
      const n = await page.locator(`[data-model-grid="add"][data-domino-look="${look}"] [data-grid-add]`).count();
      check(`Models here strip, look ${look}: drawn with its models`, ok && n > 0, String(n));
      const grid = page.locator('[data-model-grid="add"]');
      if (SHOTS && n) { const q = await grid.boundingBox(); await page.screenshot({ path: `${SHOTS}/domino-${look}.png`, clip: { x: Math.max(0, q.x - 8), y: Math.max(0, q.y - 8), width: Math.min(q.width + 16, w - q.x + 8), height: Math.min(q.height + 16, h - q.y + 8, 520) } }); }
    }
    await page.evaluate(() => window.__dominoLook?.("tall"));
  }
  check(`${w}x${h} no page errors`, errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}
await b.close();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
