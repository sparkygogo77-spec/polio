#!/usr/bin/env node
/**
 * 🕹 CONSOLE Part 2.1 (J, 28 Nov 2026): New console. An empty box J drags pieces into at once, then places along the
 * bottom (it becomes the console there), on the board (it scrolls with the board), or leaves floating.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/console-new.mjs http://127.0.0.1:3116
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const BASE = process.argv[2] ?? "http://127.0.0.1:3116";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${BASE}/builder`, { waitUntil: "networkidle", timeout: 180000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForFunction(() => /\d+px/.test(getComputedStyle(document.querySelector("[data-studio-root]") ?? document.body).getPropertyValue("--console-h")), null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(800);

const newKey = page.locator("[data-control-console] [data-console-new]");
check("the console has a New console key", (await newKey.count()) === 1);
if (await newKey.count()) await newKey.click();
await page.waitForTimeout(300);
const box = page.locator("[data-console-box]").first();
const has = async () => (await box.count()) === 1;
check("New console opens an empty box, floating", (await has()) && (await box.getAttribute("data-console-box-place")) === "free" && (await box.locator("[data-console-box-empty]").count()) === 1);
if (await has()) {
  const body = box.locator("[data-console-box-body]");
  await page.locator("[data-control-console] [data-console-tool='draw']").dragTo(body);
  await page.locator("[data-control-console] [data-console-tool='move']").dragTo(body);
  await page.locator("[data-console-outputs] [data-console-output='context']").dragTo(body);
  await page.waitForTimeout(300);
  const pieces = await box.locator("[data-console-box-piece]").evaluateAll((els) => els.map((e) => e.getAttribute("data-console-box-piece")));
  check("tools and a graph dragged in land in it straight away", JSON.stringify(pieces) === JSON.stringify(["tool:draw", "tool:move", "out:context"]), JSON.stringify(pieces));
  await page.keyboard.press("e"); await page.waitForTimeout(100);
  await box.locator("[data-console-tool='move']").click(); await page.waitForTimeout(200);
  check("a key in the new box works like the console's", /Select/.test((await page.locator("[data-tool-picker]").getAttribute("aria-label")) ?? ""), await page.locator("[data-tool-picker]").getAttribute("aria-label"));
  await page.keyboard.press("v");
  /* Move it by its head. */
  const b0 = await box.boundingBox();
  await page.mouse.move(b0.x + 40, b0.y + 14); await page.mouse.down(); await page.mouse.move(b0.x - 60, b0.y - 40, { steps: 6 }); await page.mouse.up();
  const b1 = await box.boundingBox();
  check("its head moves it", Math.round(b0.x - b1.x) === 100 && Math.round(b0.y - b1.y) === 54, `${Math.round(b0.x - b1.x)},${Math.round(b0.y - b1.y)}`);
  /* On the board. */
  await box.locator("[data-console-box-board]").click(); await page.waitForTimeout(300);
  const onBoard = await page.evaluate(() => !!document.querySelector("[data-studio-pane] [data-console-box][data-console-box-place='board']"));
  const b2 = await page.locator("[data-console-box]").first().boundingBox();
  check("placed on the board it stands on the board's surface, where it was", onBoard && !!b2 && Math.abs(b2.x - b1.x) <= 1 && Math.abs(b2.y - b1.y) <= 1, b2 ? `${Math.round(b2.x)},${Math.round(b2.y)}` : "");
  await page.locator("[data-console-box-float]").click(); await page.waitForTimeout(300);
  check("…and lifted off, it floats again", (await page.locator("[data-console-box][data-console-box-place='free']").count()) === 1);
  /* Along the bottom. */
  await page.locator("[data-console-box-bottom]").click(); await page.waitForTimeout(300);
  const con = page.locator("[data-control-console]");
  check("placed along the bottom, it becomes the console", (await page.locator("[data-console-box]").count()) === 0 && !!(await con.getAttribute("data-console-from")) && (await con.locator("[data-console-group='mine'] [data-console-tool]").count()) === 2);
  check("…its graph stands above the console", (await page.locator("[data-console-outputs] [data-console-output]").evaluateAll((e) => e.map((x) => x.getAttribute("data-console-output")))).join() === "context");
  await page.locator("[data-console-float]").click(); await page.waitForTimeout(300);
  check("lifting it off brings the usual tools back", (await con.locator("[data-console-tool]").count()) === 7 && (await page.locator("[data-console-box]").count()) === 1);
  await page.locator("[data-console-box-close]").click(); await page.waitForTimeout(200);
  check("its close key puts it away", (await page.locator("[data-console-box]").count()) === 0);
}

await page.screenshot({ path: process.env.SHOT ?? "console-new.png" });
check("no page error", errors.length === 0, errors.join(" / "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
