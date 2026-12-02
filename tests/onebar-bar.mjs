#!/usr/bin/env node
/**
 * 🧭 ONEBAR steps 2 and 3 (J, 2 Dec 2026: "convert the two top bars we have into one, throw the bottom bar basically
 * into the 3 dots in the one bar but only the home button is truly necessary").
 *
 *   1. one bar at the top: the Builder's page bar is not drawn as a second row; Home, the page and Panels sit in the app bar
 *   2. no bar along the foot of the Builder
 *   3. Builds and the saved/changes line stay on the bar; the rest is not on it until ⋯ is pressed
 *   4. every old control is reachable through ⋯ (and works from there: Zoom in changes the zoom)
 *
 *   npx next dev --webpack -p 3341
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/onebar-bar.mjs http://localhost:3341
 *
 * Red on base (1, 3, 4), green on the branch. A fresh profile has no Helper, so the coordinator column is not on
 * screen: the bar's centre is measured without it.
 * Covers: src/core/shell/TopBar.tsx, src/features/studio/page/toolbar.tsx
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

/* The old controls of both bars, by what each one is. */
const OLD = {
  refresh: "[data-builder-refresh]", publish: "[data-builder-publish]", goLive: "[data-go-live]", markup: "[data-markup-button]",
  settings: "header > div > [data-topbar-more] [aria-label=Settings], header > div:not(:has([data-topbar-more])) > [aria-label=Settings]", theme: "header [aria-label='Toggle theme']",
  sidePanel: "[aria-label='Toggle the side panel']", device: "[data-device=desktop]", search: "[data-tool-search]",
  undo: "[data-history-undo]", redo: "[data-history-redo]", zoomIn: "[aria-label='Zoom in']", zoomOut: "[aria-label='Zoom out']",
  fit: "[data-fit-readout]", motion: "[data-board-motion-switch]", preview: "[data-preview-toggle]",
};
const shown = () => page.evaluate((old) => Object.fromEntries(Object.entries(old).map(([k, s]) => [k, [...document.querySelectorAll(s)].some((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden"; })])), OLD);

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 180_000 });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 180_000 });
  /* A busy dev server sometimes leaves the first load half-mounted: one reload. */
  try { await page.waitForSelector("[data-page-current]", { timeout: 90_000 }); } catch { await page.reload({ waitUntil: "load" }); await page.waitForSelector("[data-page-current]", { timeout: 120_000 }); }
  await page.waitForSelector("[data-builds-key]", { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(2500);

  /* 1. One bar. */
  const bars = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
    const head = document.querySelector("[data-app-topbar]");
    const inHead = (s) => [...head.querySelectorAll(s)].some(vis);
    return { second: [...document.querySelectorAll("[data-studio-bar]")].some(vis), home: inHead("[data-home-key]"), page: inHead("[data-page-current]"), panels: inHead("[data-panels-tab]") };
  });
  check("1. one bar: no second row; Home, the page and Panels in the app bar", !bars.second && bars.home && bars.page && bars.panels, JSON.stringify(bars));

  /* 2. No bar along the foot. */
  const foot = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden" && r.width > innerWidth * 0.3 && r.height >= 24 && r.height <= 70 && r.bottom > innerHeight - 90 && el.querySelectorAll("button").length >= 2;
  }).length);
  check("2. no bar along the foot", foot === 0, String(foot));

  /* 3. What stays, what folds. */
  const stays = await page.evaluate(() => ({ lead: [...document.querySelectorAll("[data-app-topbar] button, [data-app-topbar] a")].some((e) => (e.textContent ?? "").includes("Builds") && e.getBoundingClientRect().width > 0), status: !!document.querySelector("[data-topbar-status]") }));
  const shut = await shown();
  const folded = Object.entries(shut).filter(([, v]) => !v).map(([k]) => k);
  check("3. Builds and the status stay; every other control is folded away", stays.lead && stays.status && folded.length === Object.keys(OLD).length, JSON.stringify({ stays, onBar: Object.entries(shut).filter(([, v]) => v).map(([k]) => k) }));

  /* 4. Through ⋯. */
  let opened = null;
  const toggle = page.locator("[data-topbar-more-toggle]");
  if (await toggle.count()) {
    await toggle.click();
    await page.waitForTimeout(500);
    const open = await shown();
    const before = await page.locator("[data-fit-readout]").first().textContent();
    await page.locator("[data-topbar-more] [aria-label='Zoom in']").first().click();
    await page.waitForTimeout(500);
    const after = await page.locator("[data-fit-readout]").first().textContent();
    opened = { missing: Object.entries(open).filter(([, v]) => !v).map(([k]) => k), before, after, stillOpen: await page.locator("[data-topbar-more][data-open]").count() };
  }
  check("4. every old control is reachable through ⋯ and works from there", !!opened && opened.missing.length === 0 && opened.before !== opened.after && opened.stillOpen === 1, JSON.stringify(opened));
} catch (e) {
  check("ran without throwing", false, String(e.message).slice(0, 300));
} finally {
  if (errors.length) console.log("page errors:", errors.slice(0, 3).join(" | ").slice(0, 400));
  await browser.close();
}
done();
