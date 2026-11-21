#!/usr/bin/env node
/**
 * MANY PICKED WITH THE LASSO: ONE FRAME, ONE TAG, NO PILE OF HANDLES.
 *
 * J (20 Nov 2026): "when i select a lot of things with the lasso selection box
 * this clutter is excessive and hard to read". Every picked part drew its own
 * name tag, eight handles and a fill button, piled on top of each other.
 *
 *   1. a lasso (a drag on the bare page) round 12 parts picks all 12;
 *   2. the board draws one frame round them, with one tag saying "12 parts";
 *   3. no picked part draws its own tag, handles or fill button;
 *   4. the overlay (tags, handles, fill buttons, frames) is a handful of
 *      elements, not hundreds; the count is printed for the handover;
 *   5. the frame's handle sizes all 12 as one: a drag on its right edge
 *      widens the lot, one undo step;
 *   6. one part picked still has its own tag and handles, as before.
 *
 *   node tests/lasso-calm.mjs http://127.0.0.1:3123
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
  priority: "must", custom: false, glyph: null, hue: null, locked: false, link: null, colour: { bg: "rgb(120, 180, 240)" }, font: null,
  anim: null, animSpeed: 1, animDelay: 0, animEase: "smooth", aura: null, auraSize: 1, auraStyle: "glow", texture: null, sketch: null,
  radius: 8, edge: null,
});
const parts = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) parts.push(node(`p${r}${c}`, 300 + c * 160, 300 + r * 120, 120, 80));
const doc = JSON.stringify({ state: {
  pages: [{ id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" }],
  nodes: parts, groups: [], shapes: [], format: {}, brief: { name: "LASSO", gimmick: "", master: "" },
  frameWidth: 1440, activePageId: "page_home", trail: [], swept: 999,
}, version: 0 });

const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 }, deviceScaleFactor: 1 });
await ctx.addInitScript((d) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("builder.studio", d); sessionStorage.setItem("seeded", "1"); } }, doc);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${URL_}/builder`, { waitUntil: "networkidle" });
for (let i = 0; i < 160 && !(await page.locator('[data-node-id="p00"]').count()); i++) await page.waitForTimeout(250);
await page.waitForTimeout(1500);

const frame = () => page.evaluate(() => { const r = document.querySelector("[data-frame]").getBoundingClientRect(); return { x: r.left, y: r.top, z: r.width / 1440 }; });
const glide = async (x0, y0, x1, y1, steps = 14) => { for (let i = 1; i <= steps; i++) await page.mouse.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps); };
const overlay = () => page.evaluate(() => {
  const q = (s) => document.querySelectorAll(s).length;
  const tags = [...document.querySelectorAll("[data-part-tag]")].filter((e) => getComputedStyle(e.parentElement).opacity !== "0").length;
  return {
    tags,
    handles: q("[data-resize]") + q("[data-edge-square]"),
    fill: q("[data-fill-tab]"),
    lassoFrame: q("[data-lasso-frame]"),
    lassoTag: document.querySelector("[data-lasso-tag]")?.textContent?.trim() ?? null,
    groupHandles: q("[data-group-resize]"),
    /* Everything the overlay draws for a pick: chips, handles, fill tabs, frames and their pieces. */
    total: q("[data-part-tag]") + q("[data-part-tag] ~ *") + q("[data-resize]") + q("[data-resize] *") + q("[data-fill-tab]") + q("[data-fill-tab] *") + q("[data-lasso-frame]") + q("[data-lasso-frame] *"),
  };
});
const stored = () => page.evaluate(() => (JSON.parse(localStorage.getItem("builder.studio") || "{}").state?.nodes ?? []).map((n) => [n.id, n.w]));

let f = await frame();
/* 1. A lasso from bare page above-left of the parts to below-right of them. */
const sx = f.x + 250 * f.z, sy = f.y + 250 * f.z, tx = f.x + 1000 * f.z, ty = f.y + 680 * f.z;
await page.mouse.move(sx, sy); await page.mouse.down();
await glide(sx, sy, tx, ty);
await page.mouse.up(); await page.waitForTimeout(500);
const picked = await page.evaluate(() => window.__studioHistory?.doc?.()?.selection ?? null);
const shown = await overlay();
check("1. the lasso picks all 12 parts", Array.isArray(picked) ? picked.length === 12 : shown.lassoFrame === 1 || shown.handles >= 96, JSON.stringify(picked));
check("2. one frame round them, one tag: \"12 parts\"", shown.lassoFrame === 1 && shown.lassoTag === "12 parts" && shown.groupHandles === 8, JSON.stringify(shown));
check("3. no picked part draws its own tag, handles or fill button", shown.tags === 0 && shown.handles === 0 && shown.fill === 0, JSON.stringify(shown));
check("4. the overlay is a handful of elements, not hundreds", shown.total <= 20, `overlay elements: ${shown.total}`);
console.log(`       overlay with 12 picked: ${shown.total} elements (tags ${shown.tags}, handles ${shown.handles}, fill buttons ${shown.fill}, frame handles ${shown.groupHandles})`);

/* 5. The frame's right handle, pulled 160 page px: every part widens with it. */
const before = Object.fromEntries(await stored());
const h = await page.evaluate(() => { const e = document.querySelector('[data-lasso-frame] [data-group-resize="e"]'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
if (h) {
  await page.mouse.move(h[0], h[1]); await page.mouse.down();
  await glide(h[0], h[1], h[0] + 160 * f.z, h[1], 10);
  await page.mouse.up(); await page.waitForTimeout(800);
}
const after = Object.fromEntries(await stored());
const grew = parts.filter((p) => (after[p.id] ?? 0) > (before[p.id] ?? 0)).length;
check("5. its handle sizes all 12 as one", !!h && grew === 12, `${grew} of 12 wider`);
await page.keyboard.press("Control+z"); await page.waitForTimeout(800);
const undone = Object.fromEntries(await stored());
check("…and one undo puts them all back", parts.every((p) => undone[p.id] === before[p.id]), JSON.stringify(parts.map((p) => undone[p.id])));

/* 6. One part picked: its own tag and handles, as before. */
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
f = await frame();
await page.mouse.click(f.x + 360 * f.z, f.y + 340 * f.z); await page.waitForTimeout(500);
const one = await overlay();
check("6. one part picked keeps its own tag and handles", one.tags === 1 && one.handles >= 8 && one.lassoFrame === 0, JSON.stringify(one));
console.log(`       overlay with 1 picked: ${one.total} elements`);

check("no page error", errors.length === 0, errors.join(" / "));
await browser.close();
const bad = results.filter((x) => !x).length;
console.log(`\n${bad ? `${bad} FAILED` : "all good"} — ${results.length - bad}/${results.length}`);
process.exit(bad ? 1 : 0);
