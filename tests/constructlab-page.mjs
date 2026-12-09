#!/usr/bin/env node
/**
 * 🐂 CONSTRUCTLAB: the bull page in the Builder (a dev server; no Helper needed).
 *   BASE=http://localhost:3645 SHOTS=<folder> node tests/constructlab-page.mjs
 * 1. Lanterns → 🐂 Red ring · Rage Bull opens the page; with every group open, every setting of rage_bull.json has a row;
 * 2. the strip's tunnel length is the model's at J's game values;
 * 3. the loop runs and, with explosiveness up, a loop breaks more blocks than with none.
 */
import { chromium } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { gameValues, track } from "../src/features/constructlab/model.ts";

const here = dirname(fileURLToPath(import.meta.url));
const bull = JSON.parse(readFileSync(join(here, "../src/features/constructlab/constructs/rage_bull.json"), "utf8"));
const BASE = process.env.BASE ?? "http://localhost:3645";
const SHOTS = process.env.SHOTS ?? "";
let bad = 0;
const ok = (c, w) => { console.log(`${c ? "ok  " : "FAIL"} ${w}`); if (!c) bad++; };
const browser = await chromium.launch({ args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
try {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 240_000 });
  await page.evaluate(() => localStorage.clear());
  await page.waitForFunction(() => window.__hubMod, null, { timeout: 180_000 });
  await page.evaluate(() => window.__hubMod.open("lanterns"));
  await page.locator("[data-hub-constructlab]").click({ timeout: 60_000 });
  await page.locator("[data-construct-lab]").waitFor({ timeout: 60_000 });
  for (const g of bull.groups) {
    const t = page.locator(`[data-cl-group-toggle="${g.id}"]`);
    if ((await t.getAttribute("aria-expanded")) !== "true") await t.click();
  }
  const rows = await page.locator("[data-cl-setting]").evaluateAll((els) => els.map((e) => e.getAttribute("data-cl-setting")));
  ok(rows.length === bull.settings.length && bull.settings.every((s) => rows.includes(s.key)), `every setting has a row (${rows.length} of ${bull.settings.length})`);

  const end = Number(await page.locator("[data-cl-strip]").getAttribute("data-tunnel-end"));
  const want = track(bull, gameValues(bull)).tunnelEnd;
  ok(Math.abs(end - want) < 0.01, `the strip's tunnel is ${end} blocks (model ${want.toFixed(3)})`);

  /* One loop with none, one with explosiveness 30, both read when the bull has stopped (sped up 4×). */
  const set = async (key, value) => page.locator(`[data-cl-input="${key}"]`).evaluate((el, v) => {
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    proto.set.call(el, String(v)); el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  await set("simSpeed", 4);
  const brokenAfterRun = async () => {
    await page.waitForTimeout(300);
    let best = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 120_000) {
      const n = Number(await page.locator("[data-cl-loop]").getAttribute("data-broken"));
      if (n < best) break; /* the loop started again */
      best = n;
      await page.waitForTimeout(250);
    }
    return best;
  };
  const calm = await brokenAfterRun();
  await set("explosive", 30);
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); }
  const loud = await brokenAfterRun();
  ok(calm > 0 && loud > calm, `a loop breaks ${calm} blocks with no blast and ${loud} at explosiveness 30`);
  if (SHOTS) {
    await set("simSpeed", 1);
    await page.waitForTimeout(4500);
    await page.screenshot({ path: join(SHOTS, "bull-page.png") });
  }
} finally {
  await browser.close();
}
console.log(bad ? `${bad} failed` : "all green");
process.exit(bad ? 1 : 0);
