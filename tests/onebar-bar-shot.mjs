#!/usr/bin/env node
/* 🧭 ONEBAR pictures: the one bar, shut and with ⋯ open. node --import …/pw-args.mjs tests/onebar-bar-shot.mjs <base> <dir> */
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
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-builds-key]", { timeout: 120_000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${DIR}/2-one-bar.png`, clip: { x: 0, y: 0, width: 1500, height: 160 } });
  await page.click("[data-topbar-more-toggle]");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${DIR}/3-one-bar-more-open.png`, clip: { x: 0, y: 0, width: 1500, height: 260 } });
  console.log("saved", DIR);
} finally {
  await browser.close();
}
