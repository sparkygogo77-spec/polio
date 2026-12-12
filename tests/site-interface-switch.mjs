#!/usr/bin/env node
/**
 * 🔀 SWITCH: GOING BETWEEN A SITE AND AN INTERFACE ON THE BOARD (J's Mark up, 19 Nov 2026: "once i go to site i
 * cant goback to interfaces it doesnt do much I want the site board to be gone when im working on a interface and
 * the interface only"; brief handovers/open/switch-brief.md).
 *
 *   1. from a site, one press beside the build's name opens the Interface (and one press comes back);
 *   2. while the Interface is open the site board is gone: no page strip or Panels, no device widths, no phone
 *      window, no Look / Motion / Pages / Site tabs or panels, and the board reads Screens; its screens are on it;
 *   3. back on the site, its board is exactly as it was (its parts where they were, its page strip, its tabs);
 *   4. the ‹ › cycle reaches the Interface too, so every way round works both ways.
 *   Site → Interface → site → Interface, checking what is on screen each time.
 *
 *   npx next start -p 3474          (a build of this branch)
 *   node tests/site-interface-switch.mjs http://127.0.0.1:3474
 *
 * Covers: src/features/studio/page/head.tsx, src/features/studio/page/StudioPage.tsx, src/features/studio/page/side.tsx,
 * src/features/studio/page/toolbar.tsx, src/features/studio/board/DesktopCanvas.tsx, src/features/builds/switcher/cycle.ts
 */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3474").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const shots = JSON.parse(readFileSync(new URL("../public/interface/screens.json", import.meta.url), "utf8"));
const builderShot = shots.screens.find((s) => s.id === "builder");

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));

const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
const node = (id, x, y) => ({ id, pageId: "page_home", featureId: "prose", label: id, prompt: "", content: `Site words ${id}`, data: "", x, y, w: 240, h: 40, groupId: null, options: {}, priority: "must", custom: false });
const doc = JSON.stringify({ state: { pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [node("site1", 60, 80), node("site2", 420, 260)] }, version: 0 });
const NOW = Date.now();
const old = {
  screens: [{ id: "scr_old", name: "Builder", from: "builder", mapId: "builder", picture: builderShot.picture, w: builderShot.w, h: builderShot.h,
    sections: builderShot.sections.map((s, i) => ({ id: `sec_${i}`, name: s.name, box: s.box, files: s.files, sure: s.sure })) }],
  portions: [],
};

await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
await page.evaluate(({ NOW, doc, old }) => {
  localStorage.clear();
  localStorage.setItem("builder.builds", JSON.stringify({ state: {
    projects: [
      { id: "a", name: "Sol face", updatedAt: NOW },
      { id: "ui", name: "Builder screens", updatedAt: NOW - 50e3, kind: "interface" },
    ],
    activeId: "a",
  }, version: 0 }));
  localStorage.setItem("builder.studio", doc);
  localStorage.setItem("builder.interface:ui", JSON.stringify(old));
}, { NOW, doc, old });

const active = () => page.evaluate(() => JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state?.activeId ?? null);
const settle = async () => {
  const read = () => page.evaluate(() => [...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return `${e.getAttribute("data-node-id")}@${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}`; }).join(";"));
  let was = await read();
  for (let i = 0, same = 0; i < 24 && same < 3; i++) { await page.waitForTimeout(500); const now = await read(); same = now === was ? same + 1 : 0; was = now; }
};
/* What a person sees: only what is drawn with a size, never a hidden copy. */
const seen = () => page.evaluate(() => {
  const vis = (sel) => [...document.querySelectorAll(sel)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; });
  const tabs = [...document.querySelectorAll("[data-side-tab]")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.getAttribute("data-side-tab"));
  const label = document.querySelector("[data-page-label]")?.textContent?.trim() ?? null;
  const parts = Object.fromEntries([...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("data-node-id"), [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(",")]; }));
  return {
    pageStrip: vis("[data-page-strip]"), panelsTab: vis("[data-panels-tab]"), devices: vis("[data-device-switch]"),
    phone: vis("[data-preview-window]"), preview: vis("[data-preview-toggle]"), lookPanel: vis("[data-look-panel]"),
    tabs, label, parts, pictures: [...document.querySelectorAll("[data-node-id] img")].filter((i) => i.getBoundingClientRect().width > 0).length,
  };
});
const press = async (sel) => {
  const el = page.locator(sel).first();
  if (!(await el.count())) return false;
  await el.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(600);
  await settle();
  return true;
};
const SITE_TABS = ["look", "motion", "pages", "format", "system"];
const siteGone = (s, step) => {
  check(`${step}: no page strip or Panels`, !s.pageStrip && !s.panelsTab);
  check(`${step}: no device widths, no phone window, no preview key`, !s.devices && !s.phone && !s.preview, JSON.stringify({ devices: s.devices, phone: s.phone, preview: s.preview }));
  check(`${step}: no site tabs or site panels in the side`, !s.tabs.some((t) => SITE_TABS.includes(t)) && !s.lookPanel, s.tabs.join(","));
  check(`${step}: the board reads Screens, not a site page`, s.label === "Screens", String(s.label));
  check(`${step}: no site part on the board`, !("site1" in s.parts) && !("site2" in s.parts));
  check(`${step}: the Interface's screen is on the board`, s.pictures >= 1, `${s.pictures} pictures`);
};

/* 1. The site. */
await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__home && !!document.querySelector("[data-home-layer]"), null, { timeout: 60_000 });
await page.evaluate(() => window.__home.leave()); /* the Builder lands on Home; the site is under it */
await page.waitForSelector("[data-node-id]", { timeout: 30000 }).catch(() => {});
await settle();
const site0 = await seen();
check("the site is open with its board", (await active()) === "a" && "site1" in site0.parts && site0.pageStrip, JSON.stringify({ parts: Object.keys(site0.parts), strip: site0.pageStrip }));

/* 2. One press to the Interface. */
const hop1 = await press('[data-kind-hop="interface"]');
check("from a site, one press beside its name goes to the Interface", hop1 && (await active()) === "ui", `button ${hop1 ? "found" : "missing"}, open ${await active()}`);
const iface1 = await seen();
siteGone(iface1, "Interface");

/* 3. One press back: the site exactly as it was. */
const hop2 = await press('[data-kind-hop="site"]');
check("from the Interface, one press goes back to the site", hop2 && (await active()) === "a", `button ${hop2 ? "found" : "missing"}, open ${await active()}`);
const site1 = await seen();
check("the site's parts are back exactly where they were", ["site1", "site2"].every((id) => site1.parts[id] && site1.parts[id] === site0.parts[id]), JSON.stringify({ before: [site0.parts.site1, site0.parts.site2], after: [site1.parts.site1, site1.parts.site2] }));
check("the site's page strip and tabs are back", site1.pageStrip && site1.devices && SITE_TABS.slice(0, 4).every((t) => site1.tabs.includes(t)), site1.tabs.join(","));

/* 4. The ‹ › cycle reaches the Interface too, and it is as it was. */
await press("[data-cycle-next]:not([disabled])");
check("the ‹ › cycle reaches the Interface from the site", (await active()) === "ui", String(await active()));
const iface2 = await seen();
siteGone(iface2, "Interface again");
const ifaceIds = (s) => Object.keys(s.parts).sort().join(",");
check("the Interface comes back with the same screens and sections", ifaceIds(iface2) === ifaceIds(iface1) && iface1.pictures >= 1 && !("site1" in iface1.parts), `${Object.keys(iface1.parts).length} → ${Object.keys(iface2.parts).length}`);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
