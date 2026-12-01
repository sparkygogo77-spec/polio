#!/usr/bin/env node
/**
 * 🎬 SIMONE part 3 in a real Builder (J's dark lantern mark, 1 Dec 20:27: the glow "should be put in here with the models
 * controls … controls for the glow and its strength"): the Dark Lantern opens with its glow on it, the pane has a Glow
 * slider, 0 turns it off, 2 doubles it. 1100x640.
 *
 *   node --import ../shared/pw-args.mjs tests/simone-glow.mjs http://localhost:3320
 *
 * Red on base: `__floatModels.glow` does not exist and the lantern shows no glow.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3320").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 200 s"); void browser.close(); process.exit(1); }, 200_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 150_000 });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate(() => window.__floatModels.view({ name: "dark_lantern", url: "/models/dark_lantern.glb", ext: "glb" }));
  const glow = await page.waitForFunction((i) => window.__floatModels.glow?.(i), id, { timeout: 60_000 }).then((h) => h.jsonValue()).catch(() => null);
  check("1. The Dark Lantern opens with its glow on it", glow === 1, JSON.stringify({ id, glow }));
  const M = `[data-float-model="${id}"]`;
  await page.waitForSelector(`${M} [data-pane-slider='glow']`, { timeout: 20_000 }).catch(() => {});
  const slider = page.locator(`${M} [data-pane-slider='glow']`);
  const n = await slider.count();
  check("2. The pane has a Glow slider", n === 1, JSON.stringify(await page.evaluate((M) => ({ focused: !!document.querySelector(M + "[data-float-focused]"), pane: !!document.querySelector(M + " [data-model-pane]") }), M)));
  if (!n) throw new Error("no glow slider");
  await page.evaluate(([M, v]) => { const el = document.querySelector(M + " [data-pane-slider='glow']"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); }, [M, "0"]);
  await page.waitForTimeout(300);
  const off = await page.evaluate((i) => window.__floatModels.glow(i), id);
  await page.screenshot({ path: "../handovers/open/simone/round-3/lantern-glow-0.png", timeout: 15_000 }).catch((e) => console.log("  shot: " + e.message.slice(0, 80)));
  await page.evaluate(([M, v]) => { const el = document.querySelector(M + " [data-pane-slider='glow']"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); }, [M, "2"]);
  await page.waitForTimeout(300);
  const two = await page.evaluate((i) => window.__floatModels.glow(i), id);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "../handovers/open/simone/round-3/lantern-glow-2.png", timeout: 15_000 }).catch((e) => console.log("  shot: " + e.message.slice(0, 80)));
  check("3. 0 turns the glow off, 2 doubles it", off === 0 && two === 2, JSON.stringify({ off, two }));
  check("4. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  clearTimeout(watchdog);
  await browser.close();
}
done();
