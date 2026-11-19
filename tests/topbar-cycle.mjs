#!/usr/bin/env node
/**
 * The Builder's top bar and the cycle between builds (J's Mark up, 17 Nov 2026).
 *
 * 1. The site's mark, Builds and the Agents key are in the top bar, at its far
 *    left and in that order, and gone from the Builder's own bar.
 * 2. Just under them, ‹ name › steps through the builds that open on this
 *    board, newest first, and within the open build's project when it is in
 *    one: › goes on, ‹ comes back to where it started.
 * 3. The board is saved before each swap: an edit made on one build is still
 *    there after › and ‹.
 *
 * 4. The same on the six repo fixtures: each loaded onto the open site, the
 *    top bar holds its three, and › then ‹ brings the whole board back.
 *
 *   node tests/topbar-cycle.mjs [base] [sites folder]   # sites: <folder>/<site>/site/document.json
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3121").replace(/\/$/, "");
const SITES = process.argv[3] ?? process.env.SITES ?? "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* 1. Pure: the order and the step. */
let C = null;
try { C = await import("../src/features/builds/switcher/cycle.ts"); } catch (e) { check("the cycle module loads", false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); }
if (C) {
  const ps = [
    { id: "a", name: "A", updatedAt: 30 },
    { id: "b", name: "B", updatedAt: 50 },
    { id: "c", name: "C", updatedAt: 10 },
    { id: "i", name: "Iface", updatedAt: 99, kind: "interface" },
    { id: "g1", name: "G1", updatedAt: 5, group: "g" },
    { id: "g2", name: "G2", updatedAt: 7, group: "g" },
  ];
  /* 🔀 SWITCH (19 Nov 2026): an Interface opens on this board now, so the cycle reaches it too. */
  check("sites and Interfaces, newest first", C.cycleOf(ps, "a").map((p) => p.id).join() === "i,b,a,c,g2,g1", C.cycleOf(ps, "a").map((p) => p.id).join());
  check("within the open build's project when it is in one", C.cycleOf(ps, "g1").map((p) => p.id).join() === "g2,g1");
  check("› and ‹ wrap at the ends", C.stepFrom(["b", "a", "c"], "c", 1) === "b" && C.stepFrom(["b", "a", "c"], "b", -1) === "c" && C.stepFrom(["b", "a", "c"], "a", 1) === "c");
  check("nothing to step to with one build", C.stepFrom(["a"], "a", 1) === null);
  const o1 = C.heldOrder(ps, "a").join();
  const bumped = ps.map((p) => (p.id === "a" ? { ...p, updatedAt: 1000 } : p));
  check("the order holds when a save makes the build left the newest", C.heldOrder(bumped, "b").join() === o1, `${o1} vs ${C.heldOrder(bumped, "b").join()}`);
  check("and is taken afresh when the builds change", C.heldOrder([...bumped, { id: "d", name: "D", updatedAt: 2000 }], "b")[0] === "d");
}

/* 2 and 3: the Builder. */
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1685, height: 1167 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
page.setDefaultTimeout(60_000);
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/^http:\/\/127\.0\.0\.1:47821\/.*/, (r) => r.fulfill({ status: 404, body: "" }));
await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));

const NOW = Date.now();
await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
await page.evaluate((NOW) => {
  localStorage.clear();
  localStorage.setItem("polio.helper.seen", "1");
  const env = (s) => JSON.stringify({ state: s, version: 0 });
  const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
  const node = (content) => ({ id: "n1", pageId: "page_home", featureId: "prose", label: "n1", prompt: "", content, data: "", x: 40, y: 40, w: 200, h: 40, groupId: null, options: {}, priority: "must", custom: false });
  const doc = (name, content) => env({ brief: { name }, pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [node(content)] });
  localStorage.setItem("builder.builds", env({
    projects: [
      { id: "a", name: "Sol face", updatedAt: NOW - 100e3 },
      { id: "b", name: "Mochi", updatedAt: NOW },
      { id: "c", name: "Sunk", updatedAt: NOW - 200e3 },
      { id: "i", name: "Builder screens", updatedAt: NOW - 50e3, kind: "interface" },
    ],
    activeId: "a",
  }));
  localStorage.setItem("builder.studio", doc("Sol face", "from a"));
  localStorage.setItem("builder.doc:b", doc("Mochi", "from b"));
  localStorage.setItem("builder.doc:c", doc("Sunk", "from c"));
}, NOW);
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-studio-bar]", { timeout: 60_000 });
await page.waitForSelector("[data-app-topbar] [data-agents-key]", { timeout: 30_000 }).catch(() => {});
await page.waitForSelector("[data-build-cycle]", { timeout: 30_000 }).catch(() => {});

/* 1. The top bar's far left. */
const box = (sel) => page.locator(sel).first().boundingBox();
const top = await box("[data-app-topbar]");
const mark = await box("[data-app-topbar] [data-site-mark]");
const builds = await box("[data-app-topbar] [data-builds-key]");
const key = await box("[data-app-topbar] [data-agents-key]");
check("the site's mark, Builds and the Agents key are in the top bar", !!(mark && builds && key));
check("in that order, left to right", !!(mark && builds && key) && mark.x < builds.x && builds.x < key.x, [mark?.x, builds?.x, key?.x].map((n) => Math.round(n ?? -1)).join(" < "));
check("at the far left of it (the mark by J's drop box at x10)", !!(top && mark) && mark.x - top.x < 30, `mark at ${Math.round(mark?.x ?? -1)}`);
check("Builds by its drop box at x40, the key by its at x150", !!(builds && key) && builds.x < 90 && key.x < 200, `Builds ${Math.round(builds?.x ?? -1)}, key ${Math.round(key?.x ?? -1)}`);
const leftovers = await page.locator("[data-studio-bar] [data-site-mark], [data-studio-bar] [data-agents-key], [data-studio-bar] [data-builds-key]").count();
const buildsWords = await page.locator("[data-studio-bar] button", { hasText: /^Builds$/ }).count();
check("and gone from the Builder's own bar", leftovers === 0 && buildsWords === 0, `${leftovers} items, ${buildsWords} Builds buttons`);
check("each only once on the page", (await page.locator("[data-site-mark]").count()) === 1 && (await page.locator("[data-agents-key]").count()) === 1);

/* 2. The cycle. */
const cyc = await box("[data-build-cycle]");
check("the cycle is just under them, by J's circle at x194 y114", !!(cyc && top) && cyc.y >= top.y + top.height - 2 && cyc.y < 160 && cyc.x < 300, cyc ? `${Math.round(cyc.x)},${Math.round(cyc.y)}` : "not drawn");
const name = () => page.locator("[data-build-cycle] [data-site-build]").innerText().then((t) => t.trim());
const active = () => page.evaluate(() => JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state?.activeId ?? null);
check("it counts the three sites and the Interface (🔀 SWITCH: it opens on this board)", (await page.locator("[data-build-cycle]").getAttribute("data-cycle-count")) === "4");
check("with the open site's name between the arrows", (await name()) === "Sol face", await name());

/* 3. Saved before the swap: an edit on Sol face. */
/* Through the board itself, as a person would (the store's write hooks are only on this PC, `testHooks.ts`): select the part, press Delete. */
const parts = () => page.evaluate(() => window.__studioHistory.doc().nodes.length);
await page.locator('[data-node-id="n1"]').first().click();
await page.keyboard.press("Delete");
await page.waitForFunction(() => window.__studioHistory.doc().nodes.length === 0, null, { timeout: 10_000 }).catch(() => {});
check("the edit: Sol face's one part deleted on the board", (await parts()) === 0, `${await parts()} parts`);
await page.waitForTimeout(400);

const press = async (which, want) => {
  await page.locator(`[data-cycle-${which}]`).click();
  await page.waitForFunction((w) => document.querySelector("[data-build-cycle] [data-site-build]")?.textContent?.trim() === w, want, { timeout: 15_000 }).catch(() => {});
  return { name: await name(), id: await active() };
};
const order = [];
order.push(await press("next", "Sunk"));
order.push(await press("next", "Mochi"));
check("› goes on, newest first, wrapping round", order.map((o) => o.name).join() === "Sunk,Mochi", order.map((o) => o.name).join());
const doc = () => page.evaluate(() => window.__studioHistory.doc().nodes.map((n) => n.content).join());
check("the board shows the build it went to", (await doc()) === "from b", await doc());
const back = [];
back.push(await press("prev", "Sunk"));
back.push(await press("prev", "Sol face"));
check("‹ comes back the same way, to where it started", back.map((o) => o.name).join() === "Sunk,Sol face" && back[1].id === "a", back.map((o) => `${o.name}(${o.id})`).join());
check("the edit made before the first swap is still there", (await parts()) === 0, `${await parts()} parts: ${await doc()}`);

/* 4. The six repo fixtures. */
/* Putting a whole document on the board is a write hook, only on this PC's own addresses: on the live site this pass is skipped and says so. */
const canLoad = await page.evaluate(() => typeof window.__studioLoadDoc === "function");
if (!canLoad) console.log("  --   the six fixtures: skipped here (no __studioLoadDoc off this PC); run against a local server for them");
for (const site of canLoad ? ["share-xyz", "trumpmorty-fun", "gotchi-gg", "stonkfun-xyz", "parasiteonsol-fun", "trendtrader-pro"] : []) {
  const file = SITES && join(SITES, site, "site", "document.json");
  if (!file || !existsSync(file)) { check(`${site}: its capture is here`, false, file || "no sites folder given"); continue; }
  const d = JSON.parse(readFileSync(file, "utf8"));
  await page.evaluate((d) => window.__studioLoadDoc(d), { ...d, activePageId: d.pages[0].id });
  await page.waitForTimeout(1500);
  const shape = () => page.evaluate(() => window.__studioHistory.doc().nodes.map((n) => `${n.id}@${Math.round(n.x)},${Math.round(n.y)},${Math.round(n.w)}x${Math.round(n.h)}`).join("|"));
  let before = await shape();
  /* A big board measures its parts for a while after it loads: wait until it holds still. */
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(1000); const again = await shape(); if (again === before) break; before = again; }
  const lead = await page.locator("[data-app-topbar] [data-site-mark], [data-app-topbar] [data-builds-key], [data-app-topbar] [data-agents-key]").count();
  const scroll0 = await box("[data-studio-scroll]");
  const there = await name();
  await page.locator("[data-cycle-next]").click();
  await page.waitForFunction((w) => document.querySelector("[data-build-cycle] [data-site-build]")?.textContent?.trim() !== w, there, { timeout: 15_000 }).catch(() => {});
  const away = await shape();
  await page.locator("[data-cycle-prev]").click();
  await page.waitForFunction((w) => document.querySelector("[data-build-cycle] [data-site-build]")?.textContent?.trim() === w, there, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(800);
  let after = await shape();
  for (let i = 0; i < 20 && after !== before; i++) { await page.waitForTimeout(1000); after = await shape(); }
  const diff = (() => { const a = before.split("|"), b = after.split("|"); const out = a.filter((x, i) => x !== b[i]); return `${out.length} differ${out.length ? `: ${out.slice(0, 2).join(" ")} vs ${b.filter((x) => !a.includes(x)).slice(0, 2).join(" ")}` : ""}`; })();
  const scroll1 = await box("[data-studio-scroll]");
  check(`${site}: the top bar holds its three, and › then ‹ brings all ${before.split("|").length} parts back where they were`,
    lead === 3 && away !== before && after === before && (await name()) === there && !!scroll0 && !!scroll1 && Math.abs(scroll0.x - scroll1.x) < 1 && Math.abs(scroll0.y - scroll1.y) < 1,
    `${lead} in the bar, ${before.split("|").length} parts, ${diff}, name ${await name()}`);
}

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
