#!/usr/bin/env node
/**
 * 🕹 CONSOLE parts 1, 2 and 4 (J, 27 Nov 2026): the control console along the bottom of the workspace.
 *
 * 1. It sits along the bottom of the board's column (right of the C-Panel or side panel, to the right edge), about a
 *    fifth of the window, in its own material; dragging its top edge resizes it, its key folds it, and its height is
 *    `--console-h` on the studio root.
 * 2. The mark and move tools are in it and left the top bar; a press takes the tool up.
 * 4. Graphs stand on its top edge, over the board.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/console.mjs http://127.0.0.1:3116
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
await page.waitForFunction(() => /\d+px/.test(getComputedStyle(document.querySelector("[data-studio-root]") ?? document.body).getPropertyValue("--console-h")), null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(800);

const con = page.locator("[data-control-console]");
const box = await con.boundingBox().catch(() => null);
const col = await page.locator("[data-studio-scroll]").boundingBox().catch(() => null);
check("the control console is on the Builder", (await con.count()) === 1);
check("…along the bottom of the window", !!box && Math.abs(box.y + box.height - 1000) <= 2, box ? `bottom ${Math.round(box.y + box.height)}` : "none");
check("…across the board's column, side panel's edge to the right", !!box && !!col && Math.abs(box.x - col.x) <= 1 && Math.abs(box.x + box.width - (col.x + col.width)) <= 1, box && col ? `${Math.round(box.x)}–${Math.round(box.x + box.width)} vs ${Math.round(col.x)}–${Math.round(col.x + col.width)}` : "");
check("…about a sixth of the window high, as drawn", !!box && box.height >= 140 && box.height <= 200, box ? `${Math.round(box.height)}px` : "");
const cssH = () => page.evaluate(() => getComputedStyle(document.querySelector("[data-studio-root]")).getPropertyValue("--console-h").trim());
check("…and says its height as --console-h", (await cssH()) === `${Math.round(box?.height ?? -1)}px`, await cssH());
const face = await con.evaluate((el) => getComputedStyle(el).backgroundImage);
check("…in a material of its own (not the panel's glass, not the sky)", /gradient/.test(face) && (await con.getAttribute("data-console-look")) === "copper");

/* Resize by the top edge. */
if (box) {
  await page.mouse.move(box.x + box.width / 2, box.y); await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y - 80, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(200);
}
const taller = await con.boundingBox();
check("dragging its top edge up makes it taller", !!taller && !!box && taller.height - box.height >= 70, taller ? `${Math.round(taller.height)}px` : "");
await page.locator("[data-console-fold]").click(); await page.waitForTimeout(200);
const folded = await con.boundingBox();
check("its key folds it to a strip", !!folded && folded.height <= 44, folded ? `${Math.round(folded.height)}px` : "");
check("…and folded, --console-h is the strip", (await cssH()) === `${Math.round(folded?.height ?? -1)}px`, await cssH());
await page.locator("[data-console-fold]").click(); await page.waitForTimeout(200);

/* Part 2: the tools live in it. */
const barHas = await page.evaluate(() => !!document.querySelector("[data-studio-bar] [data-tool-picker], [data-studio-bar] [data-draw-space-button]"));
check("the tool picker and Draw a space left the top bar", !barHas);
for (const t of ["move", "connect", "space", "draw", "box", "words", "erase"]) check(`the console has ${t}`, (await page.locator(`[data-control-console] [data-console-tool='${t}']`).count()) === 1);
await page.locator("[data-console-tool='draw']").click(); await page.waitForTimeout(400);
check("CONSOLE3 One Draw: pressing Draw opens Mark up with its pen", (await page.locator("[data-console-markup]").getAttribute("aria-pressed")) === "true" && (await page.locator("[data-markup-tool='auto'][aria-pressed='true']").count()) >= 1);
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
if ((await page.locator("[data-console-markup]").getAttribute("aria-pressed")) === "true") await page.evaluate(() => document.querySelector("[data-markup-close]")?.click());
await page.waitForTimeout(200);
await page.locator("[data-console-tool='move']").click(); await page.waitForTimeout(200);
check("pressing Select & move takes it up, with its own settings in the console", /Select/.test((await page.locator("[data-tool-picker]").getAttribute("aria-label")) ?? "") && (await page.locator("[data-console-settings] [data-tool-options]").count()) === 1, await page.locator("[data-tool-picker]").getAttribute("aria-label"));
await page.locator("[data-console-tool='box']").click(); await page.waitForTimeout(300);
check("pressing Box opens Mark up (a mark, not an edit)", (await page.locator("[data-console-markup]").getAttribute("aria-pressed")) === "true");
/* Mark up covers the screen (its own Done or Escape leaves it); the console becomes a hole in it after 🧩 COLLAGE. */
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
if ((await page.locator("[data-console-markup]").getAttribute("aria-pressed")) === "true") await page.evaluate(() => document.querySelector("[data-markup-done], [aria-label=\"Done\"]")?.click());
await page.waitForTimeout(200);
await page.keyboard.press("v");

/* Part 4: graphs over the board, on the console's top edge. */
const out = await page.locator("[data-console-outputs]").boundingBox().catch(() => null);
const now = await con.boundingBox();
const band = await page.locator("[data-studio-scroll] > [data-studio-band]").boundingBox().catch(() => null);
const floor = band && now && Math.abs(band.y + band.height - now.y) <= 1 ? band.y : now?.y ?? 0;
check("graphs stand just above the console (and above the Add bar when it is there)", !!out && out.y + out.height <= floor && floor - (out.y + out.height) <= 16, out ? `gap ${Math.round(floor - out.y - out.height)}` : "none");
check("…the context graph alone (CONSOLE3: no Merges, no Checks)", (await page.locator("[data-console-output]").count()) === 1);

await page.screenshot({ path: process.env.SHOT ?? "console.png" });
check("no page error", errors.length === 0, errors.join(" / "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
