#!/usr/bin/env node
/**
 * 🧭 ONEBAR step 1 (J, 2 Dec 2026: "the model renderers ALSO leave the workspace ... optimize the nebula background
 * or as necessary to make everything sit in the workspace but not every option should be easily exitable with esc or
 * with an x either").
 *
 *   1. Escape never closes a model in the workspace (it stays until J closes it from its ⋯ menu)
 *   2. no bare × on a model's head: Close sits in its ⋯ menu, and closes it from there
 *   3. Play opens inside the workspace (under the bars, never over the whole window) and Escape does not close it
 *   4. the nebula holds still while a 3D view is in front
 *
 *   npx next dev --webpack -p 3341
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/onebar-play.mjs http://localhost:3341
 *
 * Red on base (1, 2, 4), green on the branch (3 holds on both: Play already takes the focused model's box).
 * Covers: src/features/models/split/SplitStage.tsx, src/features/models/split/CloseMenu.tsx,
 * src/features/models/float/FloatModels.tsx, src/features/studio/ground.ts
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3341").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const cols = () => page.evaluate(() => window.__floatModels?.columns?.().columns.length ?? -1);

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 180_000 });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 90_000 });
  await page.evaluate(() => window.__floatModels.view({ name: "Dark lantern", url: "/models/dark_lantern.glb", ext: "glb" }));
  await page.waitForSelector("[data-float-ready]", { timeout: 90_000 });
  await page.waitForTimeout(1500);

  /* 4 first, while the model stands in front: the ground holds still (checked twice a second). */
  await page.waitForTimeout(1200);
  const still = await page.evaluate(() => [...document.querySelectorAll("[data-workspace-ground]")].map((g) => g.hasAttribute("data-ground-covered")));
  check("4. the nebula holds still while a model stands in front", still.length > 0 && still.every(Boolean), JSON.stringify(still));

  /* 1. Escape twice. */
  const before = await cols();
  await page.mouse.click(750, 400);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  const after = await cols();
  check("1. Escape does not close the model", before >= 1 && after === before, JSON.stringify({ before, after }));

  /* 3. Play inside the workspace; Escape does not close it. */
  let play = null;
  if (after >= 1) {
    await page.locator("[data-model-game]:visible").first().click();
    await page.waitForSelector("[data-playtest]", { timeout: 60_000 });
    await page.waitForTimeout(1500);
    play = await page.evaluate(() => {
      const r = document.querySelector("[data-playtest]").getBoundingClientRect();
      const bar = document.querySelector("[data-app-topbar]")?.getBoundingClientRect();
      return { top: Math.round(r.top), barBottom: Math.round(bar?.bottom ?? 0), share: +((r.width * r.height) / (innerWidth * innerHeight)).toFixed(2) };
    });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    play.afterEsc = await page.evaluate(() => !!document.querySelector("[data-playtest]"));
    const leave = page.locator("[data-playtest-close]");
    if (await leave.count()) await leave.first().click();
    await page.waitForTimeout(800);
  }
  check("3. Play opens inside the workspace and Escape does not close it", !!play && play.top >= play.barBottom && play.share < 0.9 && play.afterEsc, JSON.stringify(play));

  /* 2. No bare ×: Close is in the ⋯ menu. */
  const bare = await page.locator("[data-split-close]:visible").count();
  let closed = null;
  const menu = page.locator("[data-split-col] [data-close-menu]:visible").first();
  if (!bare && (await menu.count())) {
    await menu.click();
    await page.locator("[data-split-close]:visible").first().click();
    await page.waitForTimeout(800);
    closed = await cols();
  }
  check("2. Close sits in the model's ⋯ menu (no bare ×) and closes it", bare === 0 && closed === 0, JSON.stringify({ bare, closed }));
} catch (e) {
  check("ran without throwing", false, String(e.message).slice(0, 300));
} finally {
  if (errors.length) console.log("page errors:", errors.slice(0, 3).join(" | ").slice(0, 400));
  await browser.close();
}
done();
