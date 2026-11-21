#!/usr/bin/env node
/**
 * STRIP BARE CLEARS THE BOARD.
 *
 * J (20 Nov 2026): "I tried to right click the board and strip bare and it
 * only did that for the background instead of deleting everything on it".
 *
 *   1. right press on the bare page, press Strip: it asks first, naming how
 *      many parts go ("Remove all 8 parts from this board? Undo works");
 *   2. Keep leaves every part where it was;
 *   3. Remove all leaves 0 parts on the board;
 *   4. one undo brings every one of them back;
 *   5. the old background-only strip is still in the wheel's tray, named
 *      for what it does.
 *
 *   node tests/strip-bare.mjs http://127.0.0.1:3123
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const URL_ = process.argv[2] ?? "http://127.0.0.1:3123";
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};

const node = (id, x, y, w, h) => ({
  id, pageId: "page_home", featureId: "box", label: `Part ${id}`, prompt: "", content: "", data: "", x, y, w, h, groupId: null, options: {},
  priority: "must", custom: false, glyph: null, hue: null, locked: false, link: null, colour: { bg: "rgb(166, 216, 111)" }, font: null,
  anim: null, animSpeed: 1, animDelay: 0, animEase: "smooth", aura: null, auraSize: 1, auraStyle: "glow", texture: null, sketch: null,
  radius: 8, edge: null,
});
const parts = [];
for (let i = 0; i < 8; i++) parts.push(node(`s${i}`, 200 + (i % 4) * 200, 200 + Math.floor(i / 4) * 160, 140, 90));
const doc = JSON.stringify({ state: {
  pages: [{ id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" }],
  nodes: parts, groups: [], shapes: [], format: {}, brief: { name: "STRIP", gimmick: "", master: "" },
  frameWidth: 1440, activePageId: "page_home", trail: [], swept: 999,
}, version: 0 });

const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 }, deviceScaleFactor: 1 });
await ctx.addInitScript((d) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("builder.studio", d); sessionStorage.setItem("seeded", "1"); } }, doc);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${URL_}/builder`, { waitUntil: "networkidle" });
for (let i = 0; i < 160 && !(await page.locator('[data-node-id="s0"]').count()); i++) await page.waitForTimeout(250);
await page.waitForTimeout(1500);

const frame = () => page.evaluate(() => { const r = document.querySelector("[data-frame]").getBoundingClientRect(); return { x: r.left, y: r.top, z: r.width / 1440 }; });
const onBoard = () => page.evaluate(() => new Set([...document.querySelectorAll("[data-node-id]")].map((e) => e.getAttribute("data-node-id")).filter((id) => /^s\d$/.test(id ?? ""))).size);
const openWheel = async () => {
  await page.keyboard.press("Escape"); await page.waitForTimeout(200);
  const f = await frame();
  const x = f.x + 1250 * f.z, y = f.y + 760 * f.z;
  await page.mouse.move(x, y); await page.mouse.down({ button: "right" }); await page.waitForTimeout(250);
  await page.mouse.up({ button: "right" }); await page.waitForTimeout(300);
};
const pressStrip = async () => {
  const shard = page.locator('[data-radial] [data-shard="delete"]').first();
  if (!(await shard.count())) return false;
  await shard.click({ force: true }); await page.waitForTimeout(400);
  return true;
};

const start = await onBoard();
check("the board starts with its 8 parts", start === 8, `${start}`);

/* 1, 2. */
await openWheel();
const tray = await page.evaluate(() => [...document.querySelectorAll("[data-radial] button")].map((b) => b.textContent?.trim()).filter(Boolean));
await pressStrip();
const ask = await page.evaluate(() => document.querySelector("[data-strip-ask]")?.textContent?.trim() ?? null);
check("1. Strip asks first, naming how many go", !!ask && /Remove all 8 parts from this board\? Undo works/.test(ask), ask ?? "no ask");
const keep = page.locator("[data-strip-keep]");
if (await keep.count()) { await keep.click(); await page.waitForTimeout(300); }
check("2. Keep leaves every part", (await onBoard()) === 8, `${await onBoard()}`);

/* 3. */
await openWheel();
await pressStrip();
const confirm = page.locator("[data-strip-confirm]");
if (await confirm.count()) { await confirm.click(); await page.waitForTimeout(600); }
const left = await onBoard();
check("3. Remove all leaves 0 parts on the board", left === 0, `${left} left`);

/* 4. */
await page.mouse.click(10, 10).catch(() => {});
await page.keyboard.press("Escape"); await page.waitForTimeout(200);
await page.keyboard.press("Control+z"); await page.waitForTimeout(800);
const back = await onBoard();
check("4. one undo brings all 8 back", back === 8, `${back} back`);

/* 5. */
check("5. the background-only strip is still in the tray, named for what it does", tray.some((t) => /Strip the background only/.test(t)), JSON.stringify(tray.slice(0, 8)));

check("no page error", errors.length === 0, errors.join(" / "));
await browser.close();
const bad = results.filter((x) => !x).length;
console.log(`\n${bad ? `${bad} FAILED` : "all good"} — ${results.length - bad}/${results.length}`);
process.exit(bad ? 1 : 0);
