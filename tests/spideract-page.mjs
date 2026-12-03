#!/usr/bin/env node
/**
 * 🕷 SPIDERACT in a real Builder with the real Helper (J's model markups on spider_orb, 3 Dec 00:35-00:39):
 *   1. J's spider (spider_orb.glb) opens in the land sandbox in its own albino colours (legs #dde7f8), not repainted;
 *   2. the world has no fog and the canvas is clear above it, so the background J picks top right shows
 *      ("i dont want fog like this … i want the bckground i actually choose in the top right!!");
 *   3. over 40 s of its own life it never plays a cave clip (sleep up a wall, tour, kill with the cow: "oh my?");
 *   4. Eat: it walks on while the feed clip plays on top ("it should MOVE indpendently of EATING").
 *
 *   node --import ../shared/pw-args.mjs tests/spideract-page.mjs http://localhost:3373
 *
 * Red on base: no `air` hook, fog on, the spider repainted red, cave clips in its rests, eating stands still.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3373").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const ORB = { name: "spider_orb", url: H + encodeURIComponent("creatures/spider/orb/spider_orb.glb"), ext: "glb" };

const id = await F("sandbox", [ORB]);
const life0 = await page.waitForFunction((i) => window.__floatModels.life(i), id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
const mats = await F("materials", id);
const leg = mats.find((m) => /orb_weaver:base/.test(m.name ?? ""));
check("1. J's spider opens alive in the sandbox in its own albino colours (legs #dde7f8)", !!life0 && !!leg && /dde7f8/i.test(JSON.stringify(leg)), JSON.stringify(leg));

const hasAir = await page.evaluate(() => typeof window.__floatModels.air === "function");
const air = hasAir ? await F("air", id) : null;
await F("bg", "midnight");
const alpha = await F("alphaAt", id, 0.02, 0.02);
check("2. No fog, and the canvas is clear above the world so the picked background shows", !!air && air.fog === false && air.background === null && alpha === 0, JSON.stringify({ air, alpha }));

/* 3. 40 s of world time of its own life: what it plays. */
const CAVE = /sleep_|hammock|tour|kill_|wake_|wall|ceiling|bite_[ab]/;
const seen = new Set();
const t0 = Date.now();
while (Date.now() - t0 < 45_000) { const l = await F("life", id); if (l) { seen.add(l.doing); for (const n of l.layers) seen.add(n); } await page.waitForTimeout(400); }
const life1 = await F("life", id);
const pool = [...life1.moves, ...life1.rests, ...life1.acts];
check("3. By itself it never plays a cave clip (sleeps up a wall, the tour, kills with the cow)", !pool.some((n) => CAVE.test(n)) && ![...seen].some((n) => CAVE.test(n)) && pool.includes("spider_walk") && pool.includes("spider_idle"), `played ${[...seen].join(" ")}; pool ${pool.join(" ")}`);

/* 4. Eat: it walks on with the feed on top. */
await F("scene", id, "main", "eat");
const a = await F("life", id);
await page.waitForTimeout(4000);
const b = await F("life", id);
check("4. Eating, it walks on (travels) with the feed clip on top", a?.eating === "spider_layer_fangs_feed" && a.state === "move" && a.doing === "spider_walk" && b.travelled > a.travelled, JSON.stringify({ a: a && { state: a.state, doing: a.doing, eating: a.eating, layers: a.layers, travelled: a.travelled }, b: b && { state: b.state, travelled: b.travelled } }));
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/spideract-sandbox.png`, timeout: 90_000 }).catch(() => null);
check("5. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
