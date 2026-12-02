#!/usr/bin/env node
/**
 * 🧭 ONEBAR pictures for the console: an old /models link opened in the workspace, with the View menu (the old
 * Models page's tools) open. node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/onebar-shot.mjs <base> <dir>
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3341").replace(/\/$/, "");
const DIR = process.argv[3] ?? "onebar-shots";
mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 180_000 });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/models?model=${encodeURIComponent("/models/dark_lantern.glb")}&name=Dark%20lantern`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForURL((u) => u.pathname === "/builder", { timeout: 60_000 });
  await page.waitForSelector("[data-float-ready]", { timeout: 90_000 });
  await page.waitForTimeout(2500);
  await page.locator("[data-model-tools-toggle]:visible").first().click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${DIR}/1-model-in-workspace-view-menu.png` });
  console.log("saved", `${DIR}/1-model-in-workspace-view-menu.png`);
} finally {
  await browser.close();
}
