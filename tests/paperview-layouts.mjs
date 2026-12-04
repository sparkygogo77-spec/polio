// Needs a dev server: URL_BASE=http://localhost:3421 node --import ../shared/pw-args.mjs tests/paperview-layouts.mjs
// SHOTS=<folder> also saves the four layouts, same crop, for J's round.
import { createRequire } from "node:module";
import { checker } from "./header-lib.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3421";
const shots = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const box = (sel) => page.locator(sel).first().boundingBox();
try {
  await page.goto(`${base}/research/sample-library-report`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-paper] [data-reading]", { timeout: 120_000 });
  for (const [n, name] of [[1, "Side rail"], [2, "Spread"], [3, "Booklet"], [4, "Column"]]) {
    await page.getByRole("button", { name, exact: true }).click();
    const host = await box("[data-workspace-pages]"), paper = await box("[data-paper]"), read = await box("[data-reading]");
    check(`${name}: shown`, (await page.locator(`[data-paper][data-look="${n}"]`).count()) === 1);
    check(`${name}: one screen`, paper.y + paper.height <= host.y + host.height && read.y + read.height <= paper.y + paper.height, JSON.stringify({ paper, read }));
    check(`${name}: the page itself does not scroll`, await page.locator("[data-paper]").evaluate((el) => el.scrollHeight <= el.clientHeight + 2));
    if (n <= 2) { const rail = await box("[data-rail]"); check(`${name}: sources as tall as the text, and no taller`, Math.abs(rail.height - read.height) < 2 && Math.abs(rail.y - read.y) < 2, JSON.stringify({ rail, read })); }
    if (n === 3) { await page.click("[data-page-next]"); check("Booklet: pages turn", (await page.inputValue("[data-page]")) === "1"); await page.selectOption("[data-page]", "0"); check("Booklet: footnotes", (await page.locator("[data-footnotes] li").count()) >= 1); }
    if (n === 4) { await page.click("[data-drawer]"); check("Column: sources drawer", (await page.locator("[data-rail]").count()) === 1); await page.click("[data-drawer]"); }
    if (shots) await page.screenshot({ path: `${shots}/layout-${n}.png`, clip: host });
  }
  await page.getByRole("button", { name: "Side rail", exact: true }).click();
  await page.click('[data-part="Models"]');
  check("Models: one list of tests, ranked bars", (await page.locator("[data-bench]").count()) === 1 && (await page.locator("[data-models] [data-point]").count()) === 3);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran through", false, e.message); }
await page.evaluate(() => localStorage.clear()).catch(() => {});
await browser.close();
process.exit(done());
