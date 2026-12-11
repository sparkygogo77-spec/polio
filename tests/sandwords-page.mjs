#!/usr/bin/env node
/**
 * 💬 SANDWORDS in a real Builder with J's models from the Helper (🧫 SIMTEST bugs 9, 10, 11): a croc's sandbox with a
 * second croc and a T-rex as guests. The first croc has the guest croc's health; the tags over them and the pane's
 * "Thinking" say words (no "prey:pig:8", no numbers, no arrows, no "waking up"); the map names the first croc by its
 * file, not "Scene" or "croc root"; set enraged, nobody lies down; Spider by biome stays hidden with no spider.
 *
 *   node --import ../shared/pw-args.mjs tests/sandwords-page.mjs http://localhost:3733
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3733").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 1200 s"); void browser.close(); process.exit(1); }, 1_200_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on("pageerror", (e) => errors.push(e.message));
/* reads only: every write to the Helper is answered here and never sent */
await page.route("http://127.0.0.1:47821/**", async (route) => {
  if (route.request().method() !== "GET") { await route.fulfill({ status: 200, body: "{}", headers: { "content-type": "application/json", "access-control-allow-origin": "*" } }); return; }
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
/* home can come up after the page loads: wait for it (or the Builder) before leaving it */
let up = false;
for (let k = 0; k < 80 && !up; k++) {
  up = await page.evaluate(() => { if (window.__floatModels?.view) return true; if (window.__home?.state?.().open) window.__home.leave(); return false; }).catch(() => false);
  if (!up) await page.waitForTimeout(3000);
}
if (!up) {
  const what = await page.evaluate(() => ({ url: location.href, title: document.title, text: (document.body?.innerText ?? "").slice(0, 400) })).catch(() => null);
  console.log("no float hooks:", JSON.stringify(what), "errors:", errors.slice(0, 5).join(" | "));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/no-hooks.png` }).catch(() => {});
  check("0. The Builder opens", false); clearTimeout(watchdog); await browser.close(); process.exit(done());
}
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CROC = take("croc_r3_t1", "creatures/croc/croc_r3_t1.glb");
const CROC2 = take("croc_r3_t2", "creatures/croc/croc_r3_t2.glb");
const TREX = take("trex_r3_t3a_a100", "creatures/trex/trex_r3_t3a_a100.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90_000 }).catch(() => {});

const id = await F("sandbox", [CROC, CROC2, TREX]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("1. The croc's sandbox opens with a second croc and a T-rex", !!st0, JSON.stringify(st0 && st0.guests.map((g) => g.name)));
if (!st0) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }
const guestCroc = st0.guests.find((g) => /croc/.test(g.name)), rex = st0.guests.find((g) => /trex/.test(g.name));

/* health: the first croc and the guest croc are the same animal */
const main = await F("status", id, "main"), gc = await F("status", id, guestCroc.id);
check("2. The first croc has the guest croc's health (not 20 against 100)", main && gc && main.maxHp === gc.maxHp && main.maxHp > 20, JSON.stringify({ main, guest: gc }));

/* words, watched for 40 s */
const bad = /\d|→|prey:|waking up|\bScene\b|\broot\b|creatures-/;
const seen = new Set(), wrong = new Set();
for (let k = 0; k < 20; k++) {
  const tags = await page.$$eval("[data-thought]", (ds) => ds.map((d) => d.textContent ?? ""));
  const pane = await page.$$eval("[data-thinks]", (ds) => ds.map((d) => d.textContent ?? ""));
  for (const t of [...tags, ...pane]) { if (!t) continue; seen.add(t); if (bad.test(t)) wrong.add(t); }
  await page.waitForTimeout(2000);
}
await shot("words");
check("3. Every thought over them and in the pane is words: no codes, numbers, arrows or \"waking up\"", seen.size >= 2 && wrong.size === 0, JSON.stringify({ seen: [...seen].slice(0, 20), wrong: [...wrong] }));

/* the map names the first croc by its file */
const mapText = await page.$eval("[data-minimap]", (a) => a.textContent ?? "").catch(() => "");
check("4. The map calls the first croc by its name (not \"Scene\", \"main\" or \"croc root\")", /croc r3 t1/.test(mapText) && !/\bScene\b|croc root|\bmain\b/.test(mapText), mapText.slice(0, 200));

/* enraged: nobody lies down */
await F("mood", id, "main", "enraged"); await F("mood", id, rex.id, "enraged");
let lay = [];
for (let k = 0; k < 10; k++) {
  await page.waitForTimeout(2000);
  const s = await F("sandboxState", id);
  const r = s.guests.find((g) => g.id === rex.id);
  if (r && (r.action === "rest" || r.action === "sleep")) lay.push(`${r.action}:${r.thinks}`);
}
check("5. Set enraged, the T-rex never lies down to rest or sleep", lay.length === 0, JSON.stringify(lay));

/* the place's own panels */
const spider = await page.$("[data-spider-slots]");
check("6. No \"Spider by biome\" in a croc and T-rex sandbox", !spider);
check("7. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
