#!/usr/bin/env node
/**
 * 🏠 HUB round hub-1 (J, 30 Nov 2026): Home starts with My projects, every project the same size, in each of the four
 * takes; New opens what can be made.
 *
 *   node --import ../shared/pw-args.mjs tests/hub.mjs http://localhost:3280
 *   SHOTS=<folder> also saves one picture of Home per take (same crop: the whole Home layer).
 *
 * Red on base: Home has no [data-hub-projects] there.
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3280").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-home-layer]", { timeout: 120_000 });
  await page.waitForSelector("[data-hub-projects]", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1500);

  const order = await page.evaluate(() => {
    const t = document.querySelector("[data-hub-projects]")?.getBoundingClientRect();
    const k = document.querySelector("[data-home-kind]")?.getBoundingClientRect();
    return { tier: t?.top ?? null, kinds: k?.top ?? null };
  });
  check("1. Home starts with My projects, above the kinds to start from", order.tier !== null && order.kinds !== null && order.tier < order.kinds, JSON.stringify(order));

  const ids = await page.evaluate(() => window.__hub.state().projects);
  check("2. Lanterns, the Builder, the Console helper and the Helper tray icon are projects", ["mod:lanterns", "ui:builder", "ui:console", "ui:tray"].every((i) => ids.includes(i)), ids.join(", "));

  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  for (const T of ["P1", "P2", "P3", "P4"]) {
    await page.evaluate((t) => { window.__hub.take(t); window.__hub.newOpen(false); }, T);
    await page.waitForTimeout(300);
    const sizes = await page.evaluate(() => [...document.querySelectorAll("[data-hub-project]")].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }));
    check(`3${T}. Take ${T}: every project the same size`, sizes.length >= 4 && new Set(sizes).size === 1, [...new Set(sizes)].join(" / "));
    if (SHOTS) await page.locator("[data-home-layer]").screenshot({ path: `${SHOTS}/${T.toLowerCase()}.png` });
  }

  await page.evaluate(() => window.__hub.take("P1"));
  await page.click("[data-hub-new]");
  await page.waitForSelector("[data-hub-new-sheet]", { timeout: 5_000 }).catch(() => {});
  const opts = await page.evaluate(() => [...document.querySelectorAll("[data-hub-new-option]")].map((e) => e.getAttribute("data-hub-new-option")));
  check("4. New opens what can be made: models, animations, sound effects, graphics, menus, settings, sites and more", ["model", "animation", "sound", "graphics", "menu", "settings", "site"].every((o) => opts.includes(o)) && opts.length > 7, opts.join(", "));
  if (SHOTS) await page.locator("[data-home-layer]").screenshot({ path: `${SHOTS}/new.png` });

  check("5. No page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
