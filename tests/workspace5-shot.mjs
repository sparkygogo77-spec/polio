#!/usr/bin/env node
/**
 * 🪟 WORKSPACE5: pictures of the ring (nine models, then three pages) for the console.
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/workspace5-shot.mjs http://localhost:3332 <folder>
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3332").replace(/\/$/, "");
const OUT = process.argv[3] ?? ".";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
try {
  /* The saved board (openBoard waits for a quiet network, which a busy dev server never gives): seeded, then opened. */
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 180_000 });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 90_000 });
  const ids = await page.evaluate(() => window.__floatModels.add(Array.from({ length: 9 }, (_, i) => ({ name: `Lantern ${i + 1}`, url: `/models/dark_lantern.glb?n=${i + 1}`, ext: "glb" }))));
  await page.evaluate((x) => window.__floatModels.takes(x), ids);
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${OUT}/workspace5-models.png` });
  await page.keyboard.press("Alt+ArrowRight");
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/workspace5-turning.png` });
  await page.evaluate(() => window.__floatModels.takes([]));
  await page.evaluate(() => localStorage.setItem("polio.workspace.pages", JSON.stringify({ tabs: [{ path: "/account", title: "Account" }, { path: "/showcase", title: "Showcase" }, { path: "/choices-lab", title: "Choices lab" }], active: "/showcase", shown: true, opened: 0 })));
  await page.reload();
  await page.waitForSelector("[data-workspace-pages]", { timeout: 60_000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/workspace5-pages.png` });
  const pane = await page.evaluate(() => { const r = document.querySelector("[data-split-row]")?.getBoundingClientRect(); return r ? [r.left, r.width] : null; });
  console.log("row", JSON.stringify(pane));
} finally { await browser.close(); }
