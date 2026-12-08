// Needs a dev server: URL_BASE=http://localhost:3640 node --import ../shared/pw-args.mjs tests/paperview3-rail.mjs
// J picked layout A (side rail): it is the only layout, and there is no Layout switch.
import { createRequire } from "node:module";
import { checker } from "./header-lib.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3640";
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const box = (sel) => page.locator(sel).first().boundingBox();
try {
  await page.goto(`${base}/research/sample-library-report`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-paper] [data-reading]", { timeout: 120_000 });
  check("no Layout switch", (await page.getByRole("button", { name: "Spread", exact: true }).count()) === 0 && (await page.getByRole("button", { name: "Booklet", exact: true }).count()) === 0 && (await page.getByRole("button", { name: "Column", exact: true }).count()) === 0);
  check("side rail is shown", (await page.locator('[data-paper][data-look="1"]').count()) === 1 && (await page.locator("[data-rail]").count()) === 1);
  check("no booklet or drawer", (await page.locator("[data-paper] [data-page-prev], [data-paper] [data-drawer]").count()) === 0);
  const host = await box("[data-workspace-pages]"), paper = await box("[data-paper]"), read = await box("[data-reading]"), rail = await box("[data-rail]");
  check("one screen", paper.y + paper.height <= host.y + host.height && read.y + read.height <= paper.y + paper.height, JSON.stringify({ paper, read }));
  check("the page itself does not scroll", await page.locator("[data-paper]").evaluate((el) => el.scrollHeight <= el.clientHeight + 2));
  check("sources as tall as the text, and no taller", Math.abs(rail.height - read.height) < 2 && Math.abs(rail.y - read.y) < 2, JSON.stringify({ rail, read }));
  await page.click('[data-part="Models"]');
  check("Models: one list of tests, ranked bars", (await page.locator("[data-bench]").count()) === 1 && (await page.locator("[data-models] [data-point]").count()) === 3);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran through", false, e.message); }
await page.evaluate(() => localStorage.clear()).catch(() => {});
await browser.close();
process.exit(done());
