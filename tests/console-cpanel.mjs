#!/usr/bin/env node
/**
 * 🕹 CONSOLE Part 2.2 (J, 28 Nov 2026: "the entirety of the non coordinator side panel to actually always live in the
 * coordinator"): on a wide window the side panel is a section of the C-Panel; the column beside the board is gone.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/console-cpanel.mjs http://127.0.0.1:3116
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

const outside = () => page.evaluate(() => [...document.querySelectorAll("[data-settings-page]")].filter((e) => !e.closest("[data-agents-left]") && !e.hidden).length);
check("no side panel column beside the board", (await outside()) === 0);
const scroll0 = await page.locator("[data-studio-scroll]").boundingBox();
check("…so the board's column starts at the window's left", !!scroll0 && scroll0.x <= 1, scroll0 ? `x ${Math.round(scroll0.x)}` : "");
const key = page.locator("[aria-label='Toggle the side panel']");
await key.click(); await page.waitForTimeout(1200);
const sec = page.locator("[data-agents-left] [data-cpanel-settings] [data-settings-page][data-side-panel]");
check("the side panel key opens the C-Panel with the settings in it", (await sec.count()) === 1);
check("…every group is there", (await sec.locator("[data-side-tab]").count()) >= 5, String(await sec.locator("[data-side-tab]").count()));
check("…and still no column outside the C-Panel", (await outside()) === 0);
const left = await page.locator("[data-agents-left]").boundingBox();
const scroll1 = await page.locator("[data-studio-scroll]").boundingBox();
check("the board starts at the C-Panel's right edge", !!left && !!scroll1 && Math.abs(left.x + left.width - scroll1.x) <= 1, left && scroll1 ? `${Math.round(left.x + left.width)} vs ${Math.round(scroll1.x)}` : "");
if (await sec.count()) {
  await sec.locator("[data-side-tab='motion']").click(); await page.waitForTimeout(300);
  check("a group key there opens that group", (await sec.locator("[data-side-tab='motion']").getAttribute("data-state")) === "on");
  await page.locator("[data-settings-fold]").click(); await page.waitForTimeout(300);
  check("its fold key gives the room back to the coordinator", (await page.locator("[data-cpanel-settings]").count()) === 0 && (await page.locator("[data-cpanel-settings-open]").count()) === 1);
  await page.locator("[data-cpanel-settings-open]").click(); await page.waitForTimeout(300);
  check("…and one Settings key brings it back", (await page.locator("[data-cpanel-settings] [data-settings-page]").count()) === 1);
}
/* Something that asks for a panel (as a part's press does) opens the C-Panel at that group. */
await key.click(); await page.waitForTimeout(500);
check("the side panel key puts the C-Panel away again", (await page.locator("[data-agents-left]").count()) === 0);
await page.evaluate(() => window.dispatchEvent(new CustomEvent("studio:panel", { detail: "pages" }))); await page.waitForTimeout(1000);
check("a request for the Pages panel opens the C-Panel at Pages", (await page.locator("[data-agents-left] [data-side-tab='pages'][data-state='on']").count()) === 1);

await page.screenshot({ path: process.env.SHOT ?? "console-cpanel.png" });
check("no page error", errors.length === 0, errors.join(" / "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
