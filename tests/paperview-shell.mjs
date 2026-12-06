// Needs a dev server: URL_BASE=http://localhost:3421 node --import ../shared/pw-args.mjs tests/paperview-shell.mjs
import { createRequire } from "node:module";
import { checker } from "./header-lib.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3421";
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const box = (sel) => page.locator(sel).first().boundingBox();
/* Whether the thing at a point of `sel` is `sel` itself: nothing (a chip, a dock) lies over it. */
const onTop = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  const hits = [0.05, 0.3, 0.5, 0.7, 0.95].filter((f) => el.contains(document.elementFromPoint(r.left + r.width * f, r.top + 14)));
  return hits.length >= 4;
}, sel);
try {
  await page.goto(`${base}/research/sample-library-report`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-workspace-pages] [data-report]", { timeout: 120_000 });
  check("nebula under the report", (await page.locator("[data-workspace-pages] [data-workspace-ground]").count()) === 1);
  const host = await box("[data-workspace-pages]");
  const paper = await box("[data-paper]");
  check("the report is a paper with space round it", !!paper && paper.x - host.x >= 12 && host.x + host.width - paper.x - paper.width >= 12, JSON.stringify({ host, paper }));
  check("the paper ends inside the workspace", !!paper && paper.y + paper.height <= host.y + host.height);
  check("nothing lies over the paper's head", await onTop("[data-paper]"));
  await page.click("[data-float-open]");
  await page.waitForSelector("[data-float-paper] [data-report]", { timeout: 60_000 });
  check("floating: the board is back", (await page.locator("[data-workspace-pages]").count()) === 0);
  check("floating paper's head is on top", await onTop("[data-float-head]"));
  const a = await box("[data-float-paper]");
  await page.mouse.move(a.x + 20, a.y + 12); await page.mouse.down(); await page.mouse.move(a.x + 140, a.y + 62, { steps: 5 }); await page.mouse.up();
  const b = await box("[data-float-paper]");
  check("it drags", Math.abs(b.x - a.x - 120) < 6 && b.y > a.y, JSON.stringify({ a, b }));
  await page.click('[data-dock-to="right"]');
  const c = await box("[data-float-paper]");
  check("it docks right", c.x + c.width > 1600 - 40, JSON.stringify(c));
  await page.click("[data-float-tab]");
  await page.waitForSelector("[data-workspace-pages] [data-report]", { timeout: 60_000 });
  check("back as a tab", (await page.locator("[data-float-paper]").count()) === 0);
  await page.evaluate(() => history.pushState({}, "", "/builder"));
  await page.goto(`${base}/research`, { waitUntil: "load" });
  await page.waitForSelector("[data-workspace-pages] [data-paper]", { timeout: 120_000 });
  check("Research home is a paper too", true);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran through", false, e.message); }
await page.evaluate(() => localStorage.clear()).catch(() => {});
await browser.close();
process.exit(done());
