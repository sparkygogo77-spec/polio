#!/usr/bin/env node
/**
 * 🎬 SIMONE part 1 in a real Builder with the real Helper (J's two screenshots, 1 Dec ~20:45): the shark's model view at
 * 1100x640 and 1920x1080 shows ONE right-hand pane whose picker is a small closed button; a press opens the takes as a
 * grid beside the pane (not over it, no clipped strip); the size and pace sliders and Hurt it stay in view inside the
 * pane while it is open; the bottom console shows no source line, no Tweak and no question rows until asked.
 *
 *   node --import ../shared/pw-args.mjs tests/simone-live.mjs http://localhost:3320
 *
 * Red on base: the picker opens inside the pane (no [data-sim-swap-close]), no [data-pane-controls], the bar carries
 * [data-source-line] and the question row.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3320").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 280 s"); void browser.close(); process.exit(1); }, 280_000);
const errors = [];

async function run(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    try {
      const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
      await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
    } catch { await route.abort(); }
  });
  const tag = `${width}x${height}`;
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 200_000 });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.click("[data-hub-scene='creature:shark']", { timeout: 30_000 });
  const id = await page.waitForFunction(() => { const l = window.__floatModels?.list?.() ?? []; const m = l.find((x) => /megalodon|shark|mega/i.test(x.name)); return m && window.__floatModels.world(m.id) ? m.id : null; }, null, { timeout: 120_000 }).then((h) => h.jsonValue()).catch(() => null);
  check(`${tag} 1. The shark opens in its scene`, !!id);
  if (!id) { await page.close(); return; }
  const M = `[data-float-model="${id}"]`;
  await page.waitForSelector(`${M} [data-model-pane]`, { timeout: 20_000 });
  const look = () => page.evaluate((M) => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), sw: el.scrollWidth, cw: el.clientWidth }; };
    const view = document.querySelector(M);
    const pane = view.querySelector("[data-model-pane]");
    const grid = view.querySelector("[data-sim-swap-list]");
    const scroller = grid?.children[1] ?? null;
    const ctr = pane?.querySelector("[data-pane-controls]");
    const bar = view.querySelector("[data-model-bar]");
    return {
      panes: view.querySelectorAll("[data-model-pane]").length, view: r(view), pane: r(pane), grid: r(grid), scroller: r(scroller), ctr: r(ctr), bar: r(bar),
      sliders: pane ? pane.querySelectorAll("[data-pane-slider]").length : 0, hurt: pane ? pane.querySelectorAll("[data-sim-hurt]").length : 0,
      barSource: bar ? bar.querySelectorAll("[data-source-line], [data-model-take-tweak], [data-model-take-diff]").length : -1,
      barQuestions: bar ? bar.querySelectorAll("[data-question-row]").length : -1,
      tiles: grid ? grid.querySelectorAll("[data-sim-swap-to]").length : 0,
    };
  }, M);
  const a = await look();
  const inView = (x, v) => x && v && x.l >= v.l - 1 && x.r <= v.r + 1 && x.t >= v.t - 1 && x.b <= v.b + 1;
  check(`${tag} 2. One pane, inside the view, picker closed, no sideways scroll`, a.panes === 1 && inView(a.pane, a.view) && !a.grid && a.pane.sw <= a.pane.cw + 1, JSON.stringify(a));
  check(`${tag} 3. Size, pace and Hurt it in the pane, in view`, a.sliders === 2 && a.hurt === 1 && inView(a.ctr, a.pane), JSON.stringify({ ctr: a.ctr, pane: a.pane }));
  check(`${tag} 4. The bottom console carries no source, Tweak, differences or question rows; it stops short of the pane`, a.barSource === 0 && a.barQuestions === 0 && a.bar && a.bar.r <= a.pane.l, JSON.stringify({ bar: a.bar, pane: a.pane, s: a.barSource, q: a.barQuestions }));
  await page.click(`${M} [data-sim-swap]`);
  await page.waitForSelector(`${M} [data-sim-swap-list]`, { timeout: 10_000 });
  await page.waitForTimeout(400);
  const b = await look();
  check(`${tag} 5. The picker opens as a grid beside the pane, its tiles whole (no sideways scroll)`, b.tiles > 0 && b.grid.r <= b.pane.l && b.scroller.sw <= b.scroller.cw + 1 && inView(b.grid, b.view), JSON.stringify({ grid: b.grid, sc: b.scroller, pane: b.pane, tiles: b.tiles }));
  check(`${tag} 6. With the picker open the controls stay where they were, in view`, inView(b.ctr, b.pane) && b.ctr.t === a.ctr.t, JSON.stringify({ was: a.ctr, now: b.ctr }));
  const size0 = await page.evaluate((i) => window.__floatModels.size?.(i) ?? null, id);
  await page.click(`${M} [data-sim-swap-close]`);
  const c = await look();
  await page.locator(`${M} [data-pane-slider='size']`).fill("1.5");
  const size1 = await page.evaluate((i) => window.__floatModels.size?.(i) ?? null, id);
  check(`${tag} 7. × closes the grid; the Size slider sizes the model`, !c.grid && (size1 === null || size1 === 1.5), JSON.stringify({ size0, size1 }));
  await page.screenshot({ path: `../handovers/open/simone/round-1/shark-${tag}.png` });
  await page.click(`${M} [data-sim-swap]`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `../handovers/open/simone/round-1/shark-${tag}-picker.png` });
  await page.close();
}

try {
  await run(1100, 640);
  await run(1920, 1080);
  check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  clearTimeout(watchdog);
  await browser.close();
}
done();
