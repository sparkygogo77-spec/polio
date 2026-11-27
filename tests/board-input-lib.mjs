/**
 * 🎯 BOARDIN: opens the Builder on an Interface build (one Builder screen as a picture part, its sections over it)
 * in a fresh headless browser, and reads where the view stands: zoom, pan, the pane's scroll, the board's box.
 */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";

export async function openInterface(BASE, { width = 1500, height = 950 } = {}) {
  const shots = JSON.parse(readFileSync(new URL("../public/interface/screens.json", import.meta.url), "utf8"));
  const builderShot = shots.screens.find((s) => s.id === "builder");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await page.route(/127\.0\.0\.1:47821|localhost:47821/, (r) => r.abort());
  const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
  const doc = JSON.stringify({ state: { pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [] }, version: 0 });
  const NOW = Date.now();
  const old = { screens: [{ id: "scr_old", name: "Builder", from: "builder", mapId: "builder", picture: builderShot.picture, w: builderShot.w, h: builderShot.h,
    sections: builderShot.sections.map((s, i) => ({ id: `sec_${i}`, name: s.name, box: s.box, files: s.files, sure: s.sure })) }], portions: [] };
  await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
  await page.evaluate(({ NOW, doc, old }) => {
    localStorage.clear();
    localStorage.setItem("builder.builds", JSON.stringify({ state: { projects: [{ id: "a", name: "Sol face", updatedAt: NOW }, { id: "ui", name: "Builder screens", updatedAt: NOW - 50e3, kind: "interface" }], activeId: "a" }, version: 0 }));
    localStorage.setItem("builder.studio", doc);
    localStorage.setItem("builder.interface:ui", JSON.stringify(old));
  }, { NOW, doc, old });
  await page.goto(`${BASE}/builds`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.locator('[data-build-id="ui"] > *').first().click().catch(() => {});
  await page.waitForURL(/\/builder(\/|$|\?)/, { timeout: 15000 }).catch(() => {});
  await settle(page);
  return { page, errors, close: () => browser.close() };
}

export async function settle(page) {
  await page.waitForSelector("[data-node-id]", { timeout: 30000 }).catch(() => {});
  const read = () => page.evaluate(() => [...document.querySelectorAll("[data-node-id]")].slice(0, 5).map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}`; }).join(";"));
  let was = await read();
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(400); const now = await read(); same = now === was ? same + 1 : 0; was = now; }
}

/** Where the view stands: zoom, pan, the pane's scroll both ways, the board's box and the first part's box on screen. */
export const view = (page) => page.evaluate(() => {
  const st = window.__studioHistory?.doc?.();
  const pane = document.querySelector("[data-studio-pane]");
  const board = pane?.querySelector("[data-node-id]")?.getBoundingClientRect();
  const pr = pane?.getBoundingClientRect();
  return { zoom: st?.zoom, pan: st?.pan, top: pane?.scrollTop ?? 0, left: pane?.scrollLeft ?? 0, part: board ? { x: Math.round(board.x), y: Math.round(board.y), w: Math.round(board.width) } : null,
    pane: pr ? { x: Math.round(pr.x), y: Math.round(pr.y), w: Math.round(pr.width), h: Math.round(pr.height), sh: pane.scrollHeight, sw: pane.scrollWidth } : null };
});
