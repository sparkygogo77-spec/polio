#!/usr/bin/env node
/**
 * 🐂 BULLMAP (J, 9 Dec 2026: "lets make this a model small enough to fit in the animation map, the animation map should
 * be vertical and if we fit it in the c panel its fine to only show one at a time").
 *
 *   node --import ../shared/pw-args.mjs tests/bullmap-page.mjs http://localhost:3696
 *   SHOTS=<folder> saves the bull's map, its ram step close up, and the map in the C-Panel.
 *
 * 1. the Rage Bull's ram plays as a small 3D model (its real model drawn solid, not the red blur) with the blocks it
 *    has broken beside it;  2. the map is one column that scrolls down;  3. in the C-Panel one animation at a time,
 *    next steps through two.
 * Red on base: there is no Rage Bull in the map.
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3696").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultNavigationTimeout(180_000); page.setDefaultTimeout(60_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (name, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const el = sel ? page.locator(sel).first() : page; await el.screenshot({ path: `${SHOTS}/${name}.png` }); };
try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-section='animations']", { timeout: 20_000 });
  await page.click("[data-hub-section='animations']");
  await page.waitForSelector("[data-animmap]", { timeout: 20_000 });
  await page.click("[data-animmap-chip='kind:rings']");
  await page.click("[data-animmap-chip='thing:rage-bull']");
  await page.waitForSelector("[data-animmap-map='rage-bull'] [data-animmap-step='bull-run'] [data-animmap-bull3d]", { timeout: 20_000 });
  await page.locator("[data-animmap-step='bull-run']").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);

  /* 1. the model, not the blur: many opaque red pixels with hard edges (a blur is faint and soft) */
  const px = await page.$eval("[data-animmap-step='bull-run'] canvas[data-animmap-bull3d]", (c) => {
    const g = c.getContext("2d"); const d = g.getImageData(0, 0, c.width, c.height).data;
    let red = 0, solid = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) solid++; if (d[i] > 90 && d[i] > d[i + 1] * 1.6 && d[i + 3] > 200) red++; }
    return { red, solid, all: d.length / 4, w: c.clientWidth, h: c.clientHeight };
  });
  const broken = Number(await page.getAttribute("[data-animmap-step='bull-run'] [data-animmap-broken]", "data-animmap-broken"));
  check("1. The ram is a small 3D bull model with the blocks broken beside it", px.red > px.all * 0.08 && px.w <= 140 && broken > 0,
    `${px.red} solid red px of ${px.all} (${px.w}×${px.h}), ${broken} blocks broken`);
  await shot("bull-map", "[data-animmap]");
  await shot("bull-ram-step", "[data-animmap-step='bull-run']");

  /* 2. one column: every section shares its left edge, each below the last, and the map is taller than the screen's share */
  const col = await page.$$eval("[data-animmap-map] [data-animmap-section]", (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), top: r.top, bottom: r.bottom }; }));
  const oneCol = col.length >= 2 && col.every((c) => c.x === col[0].x) && col.every((c, i) => !i || c.top >= col[i - 1].bottom - 1);
  await page.click("[data-animmap-chip='thing:green-ring']");
  await page.waitForSelector("[data-animmap-map='green-ring']");
  const ring = await page.$$eval("[data-animmap-map='green-ring'] [data-animmap-section]", (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), top: r.top, bottom: r.bottom }; }));
  const ringCol = ring.every((c) => c.x === ring[0].x) && ring.every((c, i) => !i || c.top >= ring[i - 1].bottom - 1);
  const layout = await page.getAttribute("[data-animmap-map]", "data-animmap-layout");
  check("2. The map is vertical: one column of animations that scrolls down", layout === "column" && oneCol && ringCol && ring.length >= 6,
    `bull ${col.length} sections, ring ${ring.length} sections from y ${Math.round(ring[0]?.top)} to ${Math.round(ring.at(-1)?.bottom)}`);

  /* 3. in the C-Panel: one at a time, next steps through two */
  await page.click("[data-animmap-chip='thing:rage-bull']");
  await page.click("[data-animmap-place='panel']");
  await page.waitForSelector("[data-panel-slot='animmap'] [data-animmap-layout='one']", { timeout: 30_000 });
  const slot = "[data-panel-slot='animmap']";
  const shown = async () => ({ n: (await page.$$(`${slot} [data-animmap-section]`)).length, id: await page.getAttribute(`${slot} [data-animmap-one]`, "data-animmap-one") });
  const s0 = await shown();
  await shot("panel-1", slot);
  await page.click(`${slot} [data-animmap-step-anim='next']`);
  const s1 = await shown();
  await page.waitForTimeout(800);
  await shot("panel-2", slot);
  await page.click(`${slot} [data-animmap-step-anim='next']`);
  const s2 = await shown();
  const bullInPanel = (await page.$$(`${slot} [data-animmap-bull3d]`)).length;
  const placeholder = await page.$("[data-animmap-in-panel]");
  check("3. In the C-Panel one animation at a time; next steps through two", s0.n === 1 && s1.n === 1 && s2.n === 1 && s0.id !== s1.id && s1.id !== s2.id && bullInPanel > 0 && !!placeholder,
    `${s0.id} → ${s1.id} → ${s2.id}, ${bullInPanel} bull models`);
  check("No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
const code = done();
console.log(code ? "RESULT_BULLMAP_PAGE FAIL" : "RESULT_BULLMAP_PAGE");
process.exit(code);
