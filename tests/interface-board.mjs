#!/usr/bin/env node
/**
 * AN INTERFACE BUILD OPENS ON ITS OWN BOARD (J, 17 Nov 2026: "so why am i not
 * in the interface yet I cant access it from the page").
 *
 *   1. pressing an Interface card on the Builds page opens /interface/<id>,
 *      and the open site stays the open site;
 *   2. Add a screen → Builder: its picture shows with the interface map's
 *      sections as named boxes; pressing one shows the file it maps to;
 *   3. rename one, draw a new one, crop one into a portion;
 *   4. a dropped picture of any app becomes a screen of its own;
 *   5. a reload keeps all of it;
 *   6. a site card still switches the Builder to that site; no page errors.
 *
 *   npx next start -p 3471
 *   node tests/interface-board.mjs http://127.0.0.1:3471
 */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3471").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const shots = JSON.parse(readFileSync(new URL("../public/interface/screens.json", import.meta.url), "utf8"));
const builderShot = shots.screens.find((s) => s.id === "builder");

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));

const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
const node = (id) => ({ id, pageId: "page_home", featureId: "prose", label: id, prompt: "", content: id, data: "", x: 40, y: 40, w: 200, h: 40, groupId: null, options: {}, priority: "must", custom: false });
const doc = JSON.stringify({ state: { pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [node("n1")] }, version: 0 });
const NOW = Date.now();

await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
await page.evaluate(({ NOW, doc }) => {
  localStorage.clear();
  localStorage.setItem("builder.builds", JSON.stringify({ state: {
    projects: [
      { id: "a", name: "Sol face", updatedAt: NOW },
      { id: "b", name: "Mochi", updatedAt: NOW - 100e3 },
      { id: "ui", name: "Builder screens", updatedAt: NOW - 50e3, kind: "interface" },
    ],
    activeId: "a",
  }, version: 0 }));
  localStorage.setItem("builder.studio", doc);
  localStorage.setItem("builder.doc:b", doc);
}, { NOW, doc });
const builds = async () => { await page.goto(`${BASE}/builds`, { waitUntil: "networkidle" }); await page.waitForTimeout(800); };
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state ?? {});
const board = () => page.evaluate(() => JSON.parse(localStorage.getItem("builder.interface:ui") ?? "null"));

/* 1. The card is the door. */
await builds();
const card = page.locator('[data-build-id="ui"]');
check("the Interface card is on the Builds page", (await card.count()) === 1);
await card.locator(":scope > *").first().click().catch(() => {});
await page.waitForURL(/\/interface\/ui$/, { timeout: 8000 }).catch(() => {});
check("pressing the Interface card opens its own page", new URL(page.url()).pathname === "/interface/ui", page.url());
await page.waitForSelector("[data-iface-board]", { timeout: 15000 }).catch(() => {});
check("the page is the Interface board, named for the build", (await page.locator('[data-iface-board="ui"]').count()) === 1 && /Builder screens/.test(await page.locator("[data-iface-name]").innerText().catch(() => "")));
check("the open site stays the open site", (await saved()).activeId === "a");
check("the Builder's top bar is still there (a normal page, nothing covering it)", (await page.locator("[data-app-topbar]").count()) === 1);

/* 2. Add the Builder screen. */
await page.click("[data-iface-add]");
await page.waitForSelector('[data-iface-pick="builder"]', { timeout: 10000 }).catch(() => {});
check("Add a screen offers the Builder's own screens, outermost first", (await page.locator("[data-iface-pick]").first().getAttribute("data-iface-pick")) === "builds" && (await page.locator("[data-iface-pick]").count()) === shots.screens.length + 1);
await page.click('[data-iface-pick="builder"]');
await page.waitForSelector('[data-iface-screen="builder"] img', { timeout: 10000 }).catch(() => {});
const loaded = await page.$eval('[data-iface-screen="builder"] img', (i) => i.complete && i.naturalWidth > 0).catch(() => false);
check("the Builder screen's picture shows", loaded);
const names = await page.$$eval('[data-iface-screen="builder"] [data-iface-section]', (els) => els.map((e) => e.getAttribute("data-iface-section")));
check("its sections from the interface map show as named boxes", names.length === builderShot.sections.length && names.includes("Top bar") && names.includes("Side panel"), names.join(", "));
await page.locator('[data-iface-section="Side tabs"]').click();
const file = await page.locator("[data-iface-file]").first().getAttribute("data-iface-file").catch(() => null);
const wanted = builderShot.sections.find((s) => s.name === "Side tabs").files[0].file;
check("pressing a section shows the code file it maps to", file === wanted, `${file} (map: ${wanted})`);
check("and whether that is measured or guessed", (await page.locator("[data-iface-sure]").getAttribute("data-iface-sure").catch(() => null)) === builderShot.sections.find((s) => s.name === "Side tabs").sure);

/* 3. Rename, draw, crop. */
await page.fill("[data-iface-rename]", "Tab buttons");
check("a section can be renamed", (await page.locator('[data-iface-section="Tab buttons"]').count()) === 1);
const before = await page.locator('[data-iface-section="Tab buttons"]').boundingBox();
const handle = await page.locator("[data-iface-resize]").boundingBox();
await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
await page.mouse.down();
await page.mouse.move(handle.x + 40, handle.y + 30, { steps: 4 });
await page.mouse.up();
const after = await page.locator('[data-iface-section="Tab buttons"]').boundingBox();
check("a section can be resized by its corner", after.width > before.width + 20 && after.height > before.height + 15, `${Math.round(before.width)}→${Math.round(after.width)}`);
await page.click("[data-iface-draw]");
const pic = await page.locator('[data-iface-screen="builder"]').boundingBox();
await page.mouse.move(pic.x + pic.width * 0.5, pic.y + pic.height * 0.5);
await page.mouse.down();
await page.mouse.move(pic.x + pic.width * 0.7, pic.y + pic.height * 0.7, { steps: 5 });
await page.mouse.up();
check("a new section can be drawn", (await page.locator('[data-iface-screen="builder"] [data-iface-section]').count()) === builderShot.sections.length + 1);
await page.locator('[data-iface-section="Tab buttons"]').click({ position: { x: 4, y: 20 } });
await page.click("[data-iface-crop]");
check("a section can be cropped into a portion", (await page.locator("[data-iface-portion]").count()) === 1);
const crop = await page.$eval("[data-iface-crop-view]", (e) => getComputedStyle(e).backgroundImage).catch(() => "");
check("the portion shows its piece of the screen's picture", /builder\.jpg/.test(crop), crop.slice(0, 80));

/* 4. A picture of any app. */
await page.evaluate(async () => {
  const c = Object.assign(document.createElement("canvas"), { width: 8, height: 6 });
  c.getContext("2d").fillRect(0, 0, 4, 3);
  const bin = await new Promise((done) => c.toBlob(done, "image/png"));
  const dt = new DataTransfer();
  dt.items.add(new File([bin], "Other app.png", { type: "image/png" }));
  document.querySelector("[data-iface-board]").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
});
await page.waitForTimeout(1200);
const st = await board();
check("a dropped picture becomes a screen of its own", st?.screens?.length === 2 && st.screens[1].from === "picture" && st.screens[1].w === 8 && /^idb:/.test(st.screens[1].picture), JSON.stringify(st?.screens?.map((s) => [s.name, s.w, s.h])));

/* 5. Reload. */
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-iface-board]", { timeout: 15000 }).catch(() => {});
check("after a reload both screens are there", (await page.locator("[data-iface-screen-tab]").count()) === 2);
await page.click('[data-iface-screen-tab="builder"]');
check("with the renamed and drawn sections", (await page.locator('[data-iface-section="Tab buttons"]').count()) === 1 && (await page.locator('[data-iface-screen="builder"] [data-iface-section]').count()) === builderShot.sections.length + 1);
check("and the portion", (await page.locator("[data-iface-portion]").count()) === 1);
const other = (await board()).screens[1];
await page.click(`[data-iface-screen-tab="${other.id}"]`);
await page.waitForTimeout(500);
check("the dropped picture comes back from this browser's storage", await page.$eval(`[data-iface-screen="${other.id}"] img`, (i) => i.complete && i.naturalWidth === 8).catch(() => false));

/* 6. Sites still open the Builder. */
await builds();
await page.locator('[data-build-id="b"] > button').first().click();
await page.waitForTimeout(800);
check("a site card still switches the Builder to that site", (await saved()).activeId === "b" && !/\/interface\//.test(page.url()));
await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
check("and the Builder opens on it", (await page.locator("[data-app-topbar]").count()) === 1);
await page.goto(`${BASE}/interface/a`, { waitUntil: "networkidle" });
await page.waitForTimeout(600);
check("a site's id under /interface says it is not an Interface", (await page.locator("[data-iface-missing]").count()) === 1);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
