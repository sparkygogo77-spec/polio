#!/usr/bin/env node
/**
 * 🏠 HOMEFALL (J, 1 Dec 2026): the Builder's Home is where you land and fall back to, never an empty site page; the
 * site's page is not built while Home is up at start; where J was comes back after a reload.
 *
 *   node --import ../shared/pw-args.mjs tests/homefall.mjs http://localhost:3325
 *
 * Red on the live base: a reload with Home up lands on the site's page (check 1), and the canvas is built under Home (2).
 * The Reload banner only shows on a production build (BUILD_TIME); its button is `window.location.reload()`, which is
 * what checks 1 and 6 press.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3325").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultNavigationTimeout(180_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

const state = () => page.evaluate(() => ({ ...(window.__homefall?.place() ?? {}), layer: !!document.querySelector("[data-home-layer]") }));
const ready = async () => {
  await page.waitForFunction(() => !!window.__homefall && !!window.__home, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
};
const measure = () => page.evaluate(() => (window.gc?.(), {
  nodes: document.getElementsByTagName("*").length,
  heapMB: Math.round(((performance.memory?.usedJSHeapSize ?? 0) / 1048576) * 10) / 10,
}));

try {
  /* 1. Home up, then a reload (the Reload banner's press): Home again, not the site's page. */
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await ready();
  await page.evaluate(() => window.__home.open());
  await page.waitForTimeout(300);
  const t0 = Date.now();
  await page.evaluate(() => window.location.reload());
  await page.waitForSelector("[data-home-layer]", { timeout: 120_000 }).catch(() => {});
  const homeMs = Date.now() - t0;
  await ready();
  let s = await state();
  check("1. a reload with Home up lands on Home", s.open && s.layer && s.at === "home", JSON.stringify(s));

  /* 2. The site's page is not built under Home at start. */
  check("2. the site's canvas is not built under Home", !s.boardReady && !s.canvas, JSON.stringify(s));
  const onHome = await measure();

  /* 3. Escape on Home with an empty page under it: Home stays (nothing to go back to). */
  if (s.empty) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    s = await state();
    check("3. Escape on Home over an empty page keeps Home", s.open && s.layer, JSON.stringify(s));
    const close = await page.locator("[data-home-close]").count();
    check("3b. no × back to an empty page", close === 0, `× buttons ${close}`);
  } else {
    check("3. (the default document is not empty here; Escape-over-empty not tried)", true, "skipped");
  }

  /* 4. A site with something on it, left to from Home: a reload comes back to that page (J's last place). */
  await page.evaluate(() => window.__studioStartNewSite?.("Homefall check", 7));
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__home.leave());
  await page.waitForTimeout(800);
  s = await state();
  const board = await measure();
  check("4a. leaving Home for a filled page shows and builds it", !s.open && s.boardReady && !s.empty, JSON.stringify(s));
  await page.reload({ waitUntil: "domcontentloaded" });
  await ready();
  await page.waitForTimeout(2000);
  s = await state();
  /* 🏠 HOMEHUB (J, 10 Dec: "i dont like this being the default page lets make it the home"): a reload lands on Home. */
  check("4b. a reload on a filled page lands on Home (Home is the first page)", s.open && s.at === "home", JSON.stringify(s));

  /* 5. A workspace page opened and closed over a board that was not chosen: Home, not the empty page. */
  await page.evaluate(() => window.__home.open());
  await page.waitForTimeout(300);
  await page.goto(`${BASE}/research`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => location.pathname === "/builder" || location.pathname === "/home", null, { timeout: 120_000 }).catch(() => {});
  await ready();
  await page.waitForSelector("[data-workspace-pages]", { timeout: 60_000 }).catch(() => {});
  s = await state();
  check("5a. a workspace page opened from Home keeps Home under it", s.open, JSON.stringify(s));
  /* Leave Home for the filled board, then close the page over it: the board stays (it was J's place). */
  await page.evaluate(() => window.__home.leave());
  await page.waitForTimeout(300);
  for (const b of await page.locator("[data-workspace-close]").all()) await b.click().catch(() => {});
  await page.waitForTimeout(500);
  s = await state();
  check("5b. closing the page over a chosen, filled board leaves that board", !s.open && s.at === "board", JSON.stringify(s));

  /* 6. Home → reload (the banner) once more, then Escape on Home with a filled page goes back to it. */
  await page.evaluate(() => window.__home.open());
  await page.waitForTimeout(300);
  await page.evaluate(() => window.location.reload());
  await ready();
  s = await state();
  check("6a. reload from Home: Home again", s.open && s.at === "home", JSON.stringify(s));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  s = await state();
  check("6b. Escape on Home with a filled page under it goes back to the page", !s.open && s.at === "board", JSON.stringify(s));

  console.log(`\nMEASURED (dev server, headless, 1440x900): reload → Home layer ${homeMs} ms; on Home (site not built) ${onHome.nodes} elements, ${onHome.heapMB} MB JS heap; with the site's page built ${board.nodes} elements, ${board.heapMB} MB.`);
  check("7. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
