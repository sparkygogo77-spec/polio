#!/usr/bin/env node
/**
 * 🧊 PASTEUP part 2, P2.3 (J, 27 Nov 2026: "the reload bar messed up my view by causing the refit"): the "older build,
 * Reload" bar floats over the top. Nothing under it moves, the board is not refitted, and it has Reload and a ×.
 *
 *   npx next dev --webpack -p 3114   (this branch)
 *   node tests/reload-bar.mjs http://localhost:3114
 *
 * Covers: src/core/shell/BuildGuard.tsx
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3114").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const where = (page) => page.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)].join(","); };
  return { bar: r("[data-app-topbar]"), frame: r("[data-frame]"), main: r("main") };
});

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await ctx.route("http://127.0.0.1:47821/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 5, null, { timeout: 180_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const before = await where(page);
  /* A chunk that could not be loaded: the same bar a newer build on the server brings. */
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { message: "ChunkLoadError: Loading chunk 99 failed." })));
  await page.locator("[data-stale-build]").waitFor({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const shown = await page.locator("[data-stale-build]").count();
  check("the reload bar shows", shown === 1);
  const after = await where(page);
  check("nothing under it moves: the top bar, the page and the board stay where they were", JSON.stringify(after) === JSON.stringify(before), `${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  const pos = await page.evaluate(() => getComputedStyle(document.querySelector("[data-stale-build]")).position);
  check("it floats over the top", pos === "fixed", pos);
  check("the GitHub button is still there to press", await page.locator("[data-github-button]").first().isVisible().catch(() => false));
  check("it has Reload", (await page.locator("[data-stale-reload]").count()) === 1);
  await page.locator("[data-stale-close]").click();
  await page.waitForTimeout(300);
  check("and a × that hides it", (await page.locator("[data-stale-build]").count()) === 0);
  check("hiding it moves nothing either", JSON.stringify(await where(page)) === JSON.stringify(before));
} catch (e) {
  check("ran to the end", false, String(e?.message ?? e).split("\n")[0]);
} finally {
  await browser?.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
