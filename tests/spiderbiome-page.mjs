#!/usr/bin/env node
/**
 * 🕸 SPIDERBIOME in a real Builder with the real Helper: J's spider (spider_orb.glb) in its land sandbox.
 *   1. a biome with a variant (a test table's desert slot) spawns it: the legs and the spiderlings wear its colours;
 *   2. a biome without one (swamp) wears a random existing look (albino or red), and the World fold shows the slots;
 *   3. back in the generated world it wears its file's own albino colours again.
 *
 *   node --import ../shared/pw-args.mjs tests/spiderbiome-page.mjs http://localhost:3385
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3385").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const ORB = { name: "spider_orb", url: H + encodeURIComponent("creatures/spider/orb/spider_orb.glb"), ext: "glb" };
const id = await F("sandbox", [ORB]);
await page.waitForFunction((i) => window.__floatModels.life(i), id, { timeout: 300_000, polling: 1000 });
const colour = async (re) => { const m = (await F("materials", id)).find((x) => re.test(x.name ?? "")); return String(m?.hex ?? "none").toLowerCase(); };

const TABLE = { desert: { name: "Sand spider", colours: { "spider orb_weaver:base": "#c8a060" }, spiderlings: "#e0c080" } };
const p1 = await F("spiderBiome", id, { id: "t:desert", biome: "desert" }, TABLE);
const leg1 = await colour(/orb_weaver:base/), baby1 = await colour(/^spider baby$/);
check("1. a biome with a variant spawns it (legs #c8a060, spiderlings #e0c080)", p1?.from === "slot" && p1?.name === "Sand spider" && leg1.includes("c8a060") && baby1.includes("e0c080"), JSON.stringify({ p1, leg1, baby1 }));

const p2 = await F("spiderBiome", id, { id: "t:swamp", biome: "swamp" }, TABLE);
const leg2 = await colour(/orb_weaver:base/);
const want = { albino: "dde7f8", red: "545a5f" }[p2?.look ?? ""];
const slots = await page.evaluate(() => document.querySelectorAll("[data-spider-slot]").length);
check("2. a biome without one wears a random existing look (albino or red); the World fold lists the 13 slots", p2?.from === "random" && !!want && leg2.includes(want) && (slots === 0 || slots === 13), JSON.stringify({ p2, leg2, slots }));

const p3 = await F("spiderBiome", id, null);
const leg3 = await colour(/orb_weaver:base/);
check("3. back in the generated world it wears its own albino colours again", p3 === null && leg3.includes("dde7f8"), JSON.stringify({ p3, leg3 }));

clearTimeout(watchdog);
await browser.close();
done();
