/**
 * 🧺 LEFTOVERS item 4 (🧬 MOBMAKER's "Not done": not yet inside 🪟 WORKSPACE4's workspace host):
 *   1. the /mob address opens the New mob console as a workspace tab beside the coordinator (not over Home);
 *   2. its ← closes the tab;
 *   3. Home → New → Mob opens the same tab (Home steps aside).
 * Dev server: node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/leftovers-mobmaker.mjs http://localhost:3374
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3374").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const TAB = '[data-workspace-page="/mob"]';

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 240_000 });
  await seedBoard(page, readBoard("solface"));

  /* 1. the address */
  await page.goto(`${BASE}/mob`, { waitUntil: "load", timeout: 240_000 });
  const inTab = await page.waitForSelector(`${TAB} [data-mobmaker]`, { timeout: 120_000 }).then(() => true).catch(() => false);
  const tab = await page.locator('[data-workspace-tab="/mob"]').count();
  check("1. /mob opens New mob as a workspace tab", inTab && tab === 1, JSON.stringify({ inTab, tab, url: page.url() }));
  const box = inTab ? await page.locator(`${TAB} [data-mobmaker]`).boundingBox() : null;
  check("1b. the console fills its tab (seen, not 0 tall)", !!box && box.height > 200 && box.width > 300, JSON.stringify(box));

  /* 2. ← closes the tab */
  if (inTab) await page.locator(`${TAB} [data-mobmaker-close]`).click();
  await page.waitForTimeout(600);
  check("2. ← closes the tab", (await page.locator('[data-workspace-tab="/mob"]').count()) === 0 && (await page.locator("[data-mobmaker]").count()) === 0);

  /* 3. Home → New → Mob (a fresh visit) */
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 240_000 });
  await page.waitForTimeout(3000);
  await page.locator("[data-home-key]").first().click({ timeout: 20_000 }).catch(() => {});
  /* Home may already be up (or the press may toggle it shut): press until its New shows, at most three times. */
  for (let i = 0; i < 3 && !(await page.waitForSelector("[data-hub-new]", { timeout: 8_000 }).then(() => true).catch(() => false)); i++) await page.locator("[data-home-key]").first().click({ timeout: 20_000 }).catch(() => {});
  const w1 = await page.locator("[data-hub-new]").count();
  await page.locator("[data-hub-new]").first().click({ timeout: 30_000 }).catch(() => {});
  await page.waitForSelector("[data-hub-new-sheet]", { timeout: 20_000 }).catch(() => {});
  const w2 = await page.locator("[data-hub-new-sheet] button", { hasText: /^\s*Mob(?!\w*\s*model)/ }).count();
  console.log("     waypoints", JSON.stringify({ hubNew: w1, mobButtons: w2 }));
  await page.locator("[data-hub-new-sheet] button", { hasText: /^\s*Mob(?!\w*\s*model)/ } /* its words run on: "MobA new creature…" */).first().click({ timeout: 20_000 }).catch(() => {});
  const viaHome = await page.waitForSelector(`${TAB} [data-mobmaker]`, { timeout: 30_000 }).then(() => true).catch(() => false);
  check("3. Home → New → Mob opens the same tab", viaHome, await page.evaluate(() => JSON.stringify({ sheet: document.querySelectorAll("[data-hub-new-sheet]").length, home: document.querySelector("[data-home-layer]")?.getBoundingClientRect().width ?? 0, tabs: [...document.querySelectorAll("[data-workspace-tab]")].map((t) => t.getAttribute("data-workspace-tab")), pages: document.querySelectorAll("[data-workspace-pages]").length, back: document.querySelectorAll("[data-workspace-pages-back]").length, mob: document.querySelectorAll("[data-mobmaker]").length })));

  const real = errors.filter((e) => !/load-manifest|loadManifest|ResizeObserver/.test(e));
  check("no page errors", real.length === 0, real.slice(0, 2).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e).slice(0, 300));
} finally {
  await browser.close();
  done();
}
