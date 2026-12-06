// PAPERVIEW2 swapper to the side, no outline, paper meets the console. Needs a dev server:
// URL_BASE=http://localhost:3431 node --import ../shared/pw-args.mjs tests/paperview2-shell.mjs
import { createRequire } from "node:module";
import { checker } from "./header-lib.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3431";
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.addInitScript(() => localStorage.setItem("polio.workspace.pages", JSON.stringify({
  tabs: [{ path: "/library", title: "Library" }, { path: "/research/sample-library-report", title: "Report" }],
  active: "/research/sample-library-report", shown: true })));
const box = (sel) => page.locator(sel).first().boundingBox();
try {
  await page.goto(`${base}/research/sample-library-report`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-workspace-pages] [data-report]", { timeout: 120_000 });
  for (const height of [900, 700]) {
    await page.setViewportSize({ width: 1600, height });
    await page.waitForTimeout(700);
    const host = await box("[data-workspace-pages]");
    const rail = await box("[data-workspace-tabs]");
    const paper = await box("[data-paper]");
    const consoleTop = await page.evaluate(() => {
      const h = parseFloat(getComputedStyle(document.querySelector("[data-studio-root]")).getPropertyValue("--console-h")) || 0;
      return { h, y: document.querySelector("[data-workspace-pages]").offsetParent.getBoundingClientRect().bottom - h };
    });
    check(`${height}: the swapper is a narrow rail on the side`, rail.width <= 40 && rail.height > host.height - 4, JSON.stringify(rail));
    check(`${height}: no row above the board`, Math.abs(paper.y - host.y) <= 1, JSON.stringify({ host: host.y, paper: paper.y }));
    check(`${height}: the paper meets the console`, consoleTop.h > 0 && Math.abs(paper.y + paper.height - consoleTop.y) <= 1, JSON.stringify({ bottom: paper.y + paper.height, consoleTop }));
  }
  const look = await page.evaluate(() => { const s = getComputedStyle(document.querySelector("[data-paper]")); return { border: s.borderTopWidth, shadow: s.boxShadow }; });
  check("no lines round the board", look.border === "0px" && look.shadow === "none", JSON.stringify(look));
  check("Library is a rail entry, no card behind", (await page.locator('[data-workspace-tab="/library"]').count()) === 1 && (await page.locator("[data-ring-card]").count()) === 0);
  await page.click('[data-workspace-tab="/library"] [role="tab"]');
  await page.waitForSelector('[data-workspace-page="/library"]', { timeout: 60_000 });
  check("the rail swaps pages", true);
} catch (e) { check("ran through", false, e.message); }
await page.evaluate(() => localStorage.clear()).catch(() => {});
await browser.close();
process.exit(done());
