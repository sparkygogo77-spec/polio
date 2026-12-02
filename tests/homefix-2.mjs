#!/usr/bin/env node
/**
 * 🏠 HOMEFIX 2 (J, 2 Dec ~18:10: "reserach and live redners are still here and i want them in a workspace"):
 *   node --import ../shared/pw-args.mjs tests/homefix-2.mjs http://localhost:3352
 *   1. the top bar's left holds no Research or Live renders tab (outside the ⋯);
 *   2. the ⋯ lists both; Research pressed there opens as a page in the Builder's workspace (a tab), on /builder;
 *   3. Live renders the same.
 * Red on base: both are tabs on the bar's left, and the ⋯ has neither.
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3352").replace(/\/$/, "");
let bad = 0;
const check = (name, ok, got = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  (${got})`}`); if (!ok) bad++; };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", (r) => r.fulfill({ status: 503, headers: { "access-control-allow-origin": "*" }, body: "" }));
try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load" });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-app-topbar]", { timeout: 120_000 });
  await page.waitForTimeout(3000);

  const onBar = await page.evaluate(() => {
    const bar = document.querySelector("[data-app-topbar]");
    return [...bar.querySelectorAll("a, button")].filter((e) => !e.closest("[data-topbar-more]") && e.getBoundingClientRect().width > 0)
      .map((e) => (e.textContent ?? "").trim()).filter((t) => /^(Research|Live renders)$/.test(t));
  });
  check("1. no Research or Live renders on the top bar's left", onBar.length === 0, onBar.join(", "));

  await page.click("[data-topbar-more-toggle]");
  const inMore = await page.evaluate(() => [...document.querySelectorAll("[data-topbar-more] [data-topbar-page]")].map((e) => e.getAttribute("data-topbar-page")));
  for (const [n, path, label] of [[2, "/research", "Research"], [3, "/renders", "Live renders"]]) {
    const has = inMore.includes(path);
    if (has) {
      if (!(await page.locator("[data-topbar-more][data-open]").count())) await page.click("[data-topbar-more-toggle]");
      await page.click(`[data-topbar-more] [data-topbar-page='${path}']`);
      await page.waitForTimeout(2500);
    }
    const got = await page.evaluate((path) => {
      const s = JSON.parse(localStorage.getItem("polio.workspace.pages") ?? "null");
      return { path: location.pathname, host: !!document.querySelector("[data-workspace-pages]"), tab: !!s?.tabs?.some((t) => t.path === path), active: s?.active ?? null, who: window.__workspace?.who() ?? null };
    }, path);
    check(`${n}. ${label} is in the ⋯ and opens as a workspace page`, has && got.path === "/builder" && got.host && got.active === path, JSON.stringify({ has, ...got }));
  }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e).slice(0, 300));
} finally {
  await browser.close();
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
