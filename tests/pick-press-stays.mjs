#!/usr/bin/env node
/**
 * 🔎 BOARDCHECK: THE PRESS THAT PICKS A PART DOES NOT ALSO PRESS THAT PART (22 Nov 2026, found on the live site:
 * picking a chat's icon with the crosshair opened that chat in the desktop app, because pick mode turned off on
 * pointerdown and the release and click of the same press went to what was underneath).
 *
 *   1. pick mode on, the pointer on a Builder button (Mark up's), one real click: the part lands on the board;
 *   2. the page under the pick never hears that press's mouseup or click, and the button is not pressed;
 *   3. the next click, after the pick, works as any click (pick mode has let go).
 *
 *   npx next dev --webpack -p 3143
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pick-press-stays.mjs http://localhost:3143
 *
 * Covers: src/features/studio/interface/pick/PickMode.tsx
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3143").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
/* No Helper here: its address answers nothing, as on a PC without it. */
await ctx.route(`${HELPER}/**`, (r) => r.abort());
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await openBoard(page, BASE, "solface");
await page.waitForSelector("[data-dissect-press]");
await page.waitForTimeout(3000);
const picks = () => page.evaluate(() => (window.__studioHistory?.doc?.()?.nodes ?? []).filter((n) => n.hooks?.["data-iface-pick"]).length);

/* What the page itself hears, below pick mode: listeners on the document, in the bubble phase. */
await page.evaluate(() => {
  window.__heard = [];
  for (const t of ["mouseup", "click"]) document.addEventListener(t, (e) => window.__heard.push(`${t} on ${e.target?.closest?.("[data-markup-button]") ? "Mark up's button" : e.target?.tagName}`));
});

const button = page.locator("[data-markup-button]").first();
const pressedBefore = await button.getAttribute("aria-pressed");
const box = await button.boundingBox();
check("1: Mark up's button is on screen to pick", !!box);
if (box) {
  const at = [box.x + box.width / 2, box.y + box.height / 2];
  const before = await picks();
  await page.locator("[data-dissect-press]").click();
  await page.evaluate(() => { window.__heard.length = 0; });
  await page.mouse.move(at[0], at[1], { steps: 4 });
  await page.waitForSelector("[data-dissect-outline]", { timeout: 15_000 }).catch(() => {});
  check("1: pick mode outlines the part under the pointer", (await page.locator("[data-dissect-outline]").count()) === 1);
  await page.mouse.click(at[0], at[1]);
  await page.waitForFunction((n) => (window.__studioHistory?.doc?.()?.nodes ?? []).filter((x) => x.hooks?.["data-iface-pick"]).length > n, before, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(800);
  check("1: the part landed on the board", (await picks()) > before, `${before} picked parts before, ${await picks()} after`);

  const heard = await page.evaluate(() => window.__heard.slice());
  check("2: the page under the pick hears nothing of that press", heard.length === 0, heard.join(", ") || "nothing heard");
  check("2: the picked button was not pressed", (await button.getAttribute("aria-pressed")) === pressedBefore && (await page.locator("[data-dissect-press]").getAttribute("data-on")) === "0", `aria-pressed ${pressedBefore} → ${await button.getAttribute("aria-pressed")}`);

  /* 3. Pick mode has let go: an ordinary click is heard again. */
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__heard.length = 0; });
  await page.mouse.click(at[0], at[1]);
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__heard.slice());
  check("3: the next click is an ordinary click", after.some((h) => h.startsWith("click")), after.join(", ") || "nothing heard");
}

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
