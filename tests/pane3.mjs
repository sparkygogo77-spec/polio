#!/usr/bin/env node
/**
 * 🗂 PANE3 live: the sandbox pane in tabs (World · Creature · Fight) instead of one long strip.
 *   1. every data- attribute the all-open pane shows (what base's pane had, every section open) is reachable in the
 *      three-tab layout in at most two presses (its tab, then its fold or Advanced);
 *   2. no visible control under 24 px, on any tab (map dots excepted: they are spots on a picture);
 *   3. the pane fits 760 px of height without scrolling on the tab it opens on;
 *   4. a press on Fight shows Brawl, and the open tab is remembered for this sandbox.
 * With $SHOTS set, one picture of the pane per layout (A tabs3, B tabs2, C folds, D rail), the same crop for each.
 *
 *   node --import ../shared/pw-args.mjs tests/pane3.mjs http://localhost:3376
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3376").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.v1", "polio.sandbox.sizes.v1", "polio.sandbox.layout.v1", "polio.sandbox.tabs.v1", "polio.sandbox.folds.v1", "polio.sandbox.rail.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [MAMMOTH, ORB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("0. The mammoth's sandbox opens with the spider", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
await page.waitForSelector("[data-pane-layout] [data-world-size]", { timeout: 120_000 }).catch(() => {});
await page.waitForTimeout(2500);

const setLayout = async (l) => {
  await page.evaluate((v) => { if (v) localStorage.setItem("polio.sandbox.layout.v1", v); else localStorage.removeItem("polio.sandbox.layout.v1"); window.dispatchEvent(new Event("polio:pane-layout")); }, l);
  await page.waitForSelector(`[data-pane-layout="${l ?? "all"}"]`, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(800);
};

/* The base pane: every section open (what a test driver gets with no layout chosen). Its data- names, visible ones only. */
await setLayout(null);
const names = await page.evaluate(() => {
  const pane = document.querySelector("[data-behaviour-pane]");
  const seen = new Set();
  for (const el of pane.querySelectorAll("*")) {
    if (!el.getClientRects().length) continue;
    for (const a of el.getAttributeNames()) if (a.startsWith("data-") && !/^data-(pane-layout|pane-section|pane-fold|open|value|state|slot)$/.test(a)) seen.add(a);
  }
  return [...seen].sort();
});
console.log(`   ${names.length} data- names in the all-open pane`);

await setLayout("tabs3");
/* Presses to reach an element: a hidden tab, a folded section, a closed details (Advanced, All clips), each one press. */
const reach = await page.evaluate((list) => {
  const pane = document.querySelector("[data-behaviour-pane]");
  const cost = (el) => {
    let n = 0;
    for (let e = el.parentElement; e && e !== pane; e = e.parentElement) {
      if (e.matches('[role="tabpanel"]') && getComputedStyle(e).display === "none") n++;
      else if (e.matches("[data-pane-fold]:not([data-open])")) n++;
      else if (e.tagName === "DETAILS" && !e.open && !(el.tagName === "SUMMARY" && el.parentElement === e)) n++;
    }
    return n;
  };
  return Object.fromEntries(list.map((a) => {
    const els = [...pane.querySelectorAll(`[${a}]`)];
    return [a, els.length ? Math.min(...els.map(cost)) : 99];
  }));
}, names);
/* The fighters' health rows come and go with the fights (99: none at this moment), so they are not counted. */
const far = Object.entries(reach).filter(([a, n]) => n > 2 && a !== "data-fight-hp");
check("1. Every control of the all-open pane is at most two presses away in the three tabs", names.length > 20 && !far.length, far.length ? JSON.stringify(far) : `${names.length} names, most presses ${Math.max(...Object.values(reach))}`);

/* 3: the tab it opens on, at 760 px */
const fit = await page.evaluate(() => {
  const p = document.querySelector("[data-behaviour-pane]");
  const panel = document.querySelector('[role="tabpanel"]:not([style*="none"])');
  const parts = panel ? [...panel.children].map((e) => `${e.getAttribute("data-pane-section") ?? e.tagName}:${Math.round(e.getBoundingClientRect().height)}`) : [];
  const deep = [...(document.querySelector('[data-pane-section="creature"]')?.querySelectorAll(":scope > *, :scope > * > *") ?? [])].map((e) => `${[...e.attributes].find((a) => a.name.startsWith("data-"))?.name ?? e.tagName}:${Math.round(e.getBoundingClientRect().height)}`);
  return { tab: document.querySelector('[data-pane-tab][aria-selected="true"]')?.getAttribute("data-pane-tab"), sh: p.scrollHeight, ch: p.clientHeight, top: Math.round(p.getBoundingClientRect().top), parts, deep: deep.slice(0, 16) };
});
check("3. The pane fits 760 px of height without scrolling on the tab it opens on", fit.sh <= fit.ch + 1, JSON.stringify(fit));

/* 2: every tab, every visible control at least 24 px */
const small = [];
for (const t of ["world", "creature", "fight"]) {
  await page.click(`[data-pane-tab="${t}"]`);
  await page.waitForTimeout(400);
  small.push(...await page.evaluate((tab) => {
    const pane = document.querySelector("[data-behaviour-pane]");
    const ctl = [...pane.querySelectorAll("button, select, input, summary, textarea")].map((el) => (el.matches("input[type=checkbox], input[type=radio]") ? el.closest("label") ?? el : el));
    return ctl.filter((el) => el.getClientRects().length && !el.matches("[data-place-dot]")).map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.height < 23.5 || r.width < 23.5).map(({ el, r }) => `${tab}:${el.tagName.toLowerCase()}${[...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}]`).slice(0, 1).join("")} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`);
  }, t));
}
check("2. No visible control under 24 px on any tab", !small.length, small.slice(0, 12).join(", "));

await page.click('[data-pane-tab="fight"]');
await page.waitForTimeout(300);
const fight = await page.evaluate(() => ({ brawl: !!document.querySelector("[data-brawl]")?.getClientRects().length, world: !!document.querySelector("[data-world-size]")?.getClientRects().length, kept: localStorage.getItem("polio.sandbox.tabs.v1") }));
check("4. Fight shows Brawl (and hides World size), and the tab is remembered for this sandbox", fight.brawl && !fight.world && /mammoth_r3_t2\.glb":"fight"/.test(fight.kept ?? ""), JSON.stringify(fight));

if (SHOTS) {
  /* The round: the same crop of the pane for each layout, each on the tab or section it opens on. */
  await page.evaluate(() => { localStorage.removeItem("polio.sandbox.tabs.v1"); localStorage.removeItem("polio.sandbox.folds.v1"); localStorage.removeItem("polio.sandbox.rail.v1"); });
  await setLayout(null); /* a fresh draw of each layout below, each on the tab it opens on */
  const box = await page.evaluate(() => { const r = document.querySelector("[data-behaviour-pane]").getBoundingClientRect(); return { x: Math.max(0, r.left - 12), y: Math.max(0, r.top - 8) }; });
  const clip = { x: box.x, y: box.y, width: 1280 - box.x, height: 760 - box.y };
  for (const [k, l] of [["a", "tabs3"], ["b", "tabs2"], ["c", "folds"], ["d", "rail"]]) {
    await setLayout(l);
    await page.waitForTimeout(1200);
    if (!(await page.$("[data-behaviour-pane]"))) console.log(`   ${l}: the pane is not on the page`);
    await page.screenshot({ path: `${SHOTS}/${k}-${l}.png`, clip, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
  }
  await setLayout(null);
}
/* A dev server compiling a far chunk late (another feature's) is the server's, not the pane's. */
const own = errors.filter((e) => !/Loading chunk .* failed/.test(e));
check("5. No page errors", !own.length, own.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
