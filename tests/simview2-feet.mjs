#!/usr/bin/env node
/**
 * 🌊 SIMVIEW2 (J, 2 Dec ~02:25: "why is the spider still floating", picture c58-j-spider-floating.webp: the spiderlegs
 * take high above the steppe hill beside 1282_mammoth, whose pane lists "Charge|mammoth …" part rows over and over).
 * The frost-scarred mammoth (a .blend the Helper turns into a .glb with 125 part clips) opens with a spiderlegs take and
 * spider_clips in one sandbox: every one's lowest foot stands on the ground under it, and the mammoth's pane lists each
 * animation once.
 *
 *   node --import ../shared/pw-args.mjs tests/simview2-feet.mjs http://localhost:3339
 *
 * Red on base: the spider floats (its file's origin is not at its feet) and the pane lists 125 part rows.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3339").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => errors.push(e.message));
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

const take = (name, path, ext = "glb") => ({ name, url: H + encodeURIComponent(path), ext });
const MAMMOTH = take("1282_mammoth_t3_frost_scarred_elder", "creatures/mammoth/1282_mammoth_t3_frost_scarred_elder.blend", "blend");
const LEGS = take("spiderlegs_cave_huntsman", "creatures/spider/legs/spiderlegs_cave_huntsman.glb");
const SPIDER = take("spider_clips", "creatures/spider/clips/spider_clips.glb");

const has = await page.evaluate(() => typeof window.__floatModels.sandbox === "function" && typeof window.__floatModels.feet === "function");
check("0. The model view can say where each model's feet are", has);
if (!has) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
const id = await page.evaluate((l) => window.__floatModels.sandbox(l), [MAMMOTH, LEGS, SPIDER]);
const st = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("1. The mammoth, the spiderlegs take and spider_clips stand in one sandbox", !!st, JSON.stringify(st && st.guests.map((g) => g.id)));
await page.waitForTimeout(3000);

/* 2. Feet on the ground: each one's lowest foot within half a block of the ground under it, sampled three times as they live. */
const samples = [];
for (let k = 0; k < 3; k++) { samples.push(await page.evaluate((i) => window.__floatModels.feet(i), id)); await page.waitForTimeout(1500); }
const all = samples.flatMap((s) => [s.main, ...Object.values(s.guests)]).filter((x) => x !== null);
const worst = Math.max(...all.map((x) => Math.abs(x)));
check("2. Every creature's lowest foot stands on the ground under it (within 0.6 blocks), the spiderlegs take too", all.length >= 9 && worst <= 0.6, JSON.stringify(samples));
await page.screenshot({ path: process.env.SHOTS ? `${process.env.SHOTS}/feet.png` : "feet.png" }).catch(() => {});

/* 3. One row per animation: the mammoth's world clips and its pane rows carry no part names. */
const w = await page.evaluate((i) => window.__floatModels.world(i), id);
const rows = await page.locator(`[data-float-model="${id}"] [data-behaviour-clip]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-behaviour-clip")));
const moves = await page.locator(`[data-float-model="${id}"] [data-behaviour-moves]`).getAttribute("data-behaviour-moves").catch(() => "0");
check("3. The mammoth's pane lists each animation once (no \"Charge|mammoth …\" part rows)", !!w && w.clips.length <= 12 && w.clips.every((c) => !c.name.includes("|")) && rows.length > 0 && rows.every((r) => !r.includes("|")) && new Set(rows).size === rows.length, JSON.stringify({ clips: w?.clips.map((c) => c.name), rows, moves }));
/* 4. With its parts together its life moves the whole body: it has a move and walks somewhere. */
const life = await page.waitForFunction((i) => { const l = window.__floatModels.life(i); return l && l.moves.length && (l.state === "move" || l.travelled > 0.3) ? l : null; }, id, { timeout: 60_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => page.evaluate((i) => window.__floatModels.life(i), id));
check("4. Its life knows its moves from the whole body and sets off", !!life && life.moves.length > 0 && (life.state === "move" || life.travelled > 0.3), JSON.stringify(life));
check("5. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
