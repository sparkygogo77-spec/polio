#!/usr/bin/env node
/**
 * 🗺 MINIMAP (J, 3 Dec 00:21), in the real sandbox: a mammoth and two spiders.
 *   - a map in the corner: every creature its own icon, true to size, ringed in its status colour; who rules is crowned;
 *   - faint status rims on every model, in the same colour; a mood changed in the pane changes both; Outlines turns them off;
 *   - Mark up keeps the behaviour pane open beside it and offers the statuses to go with the markup;
 *   - a press on an icon opens that creature's pane; no shader or page errors.
 *
 *   node tests/minimap-live.mjs [base, default http://localhost:3372]   (needs the Helper on 47821 for the models)
 *
 * Red on base: there is no [data-minimap], no rims, and Mark up hides the pane.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3372").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => { if (!/Loading chunk/.test(e.message)) errors.push(e.message); });
page.on("console", (m) => { if (m.type() === "error" && /WebGLProgram|shader/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.v1"); localStorage.removeItem("polio.minimap.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const HAMMOCK = take("spiderhunt_spider_sleep_hall", "creatures/spider/behaviours/spiderhunt_spider_sleep_hall.glb");
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = (name) => SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 240_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0])) : null;

const id = await F("sandbox", [MAMMOTH, HAMMOCK, ORB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("0. The mammoth's sandbox opens with the two spiders", !!st0);
await page.waitForTimeout(4000);

/* 1-3: the map */
const map = await page.waitForFunction(() => { const d = [...document.querySelectorAll("[data-minimap-dot]")]; return d.length === 3 ? d.map((g) => ({ id: g.getAttribute("data-minimap-dot"), r: +g.getAttribute("data-r"), tint: g.getAttribute("data-tint"), mood: g.getAttribute("data-mood"), pic: !!g.querySelector("image") })) : null; }, null, { timeout: 60_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
check("1. A map in the corner with every creature on it (mammoth and two spiders)", !!map, JSON.stringify(map));
if (!map) { clearTimeout(watchdog); await browser.close(); done(); }
const now = await page.evaluate(() => window.__minimap.now());
const big = now.dots.reduce((a, b) => (b.r > a.r ? b : a)), small = now.dots.reduce((a, b) => (b.r < a.r ? b : a));
const mb = map.find((x) => x.id === big.id), ms = map.find((x) => x.id === small.id);
check("2. Icons are true to size: the biggest's icon to the smallest's is their bodies' ratio (unless the small one is at the 3 px least)",
  ms.r <= 3.01 ? mb.r > ms.r : Math.abs(mb.r / ms.r - big.r / small.r) < 0.05 * (big.r / small.r), `${big.id} ${big.r.toFixed(2)} m → ${mb.r} px, ${small.id} ${small.r.toFixed(2)} m → ${ms.r} px`);
check("3. Each icon is ringed in its status colour (calm green to start) and shows the creature's picture", map.every((x) => x.tint === "#5dffa8" && x.mood === "calm") && (await page.waitForFunction(() => document.querySelectorAll("[data-minimap-dot] image").length >= 1, null, { timeout: 60_000 }).then(() => true).catch(() => false)));
const king = await page.getAttribute("[data-minimap]", "data-minimap-king");
const ranks = await page.$$eval("[data-minimap-rank-row]", (r) => r.map((x) => x.textContent));
check("4. Who rules is crowned and the top ones are named with their share", !!king && (await page.$$("[data-minimap-crown]")).length === 1 && ranks.length === 3 && /%/.test(ranks[0]), `${king} · ${ranks.join(" | ")}`);

/* 5-7: the rims */
const rims = await page.waitForFunction(() => { const r = window.__minimap.rims(); return r && r.bodies.length === 3 && r.bodies.every((b) => b.shells > 0) ? r : null; }, null, { timeout: 30_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
check("5. Every model has a faint status rim on its silhouette, calm green", !!rims && rims.on && rims.bodies.every((b) => b.tint === "#5dffa8" && b.shells > 0 && b.shells <= b.meshes), JSON.stringify(rims?.bodies));
const guest = st0.guests[0].id;
await F("mood", id, guest, "enraged");
const mad = await page.waitForFunction((g) => { const d = document.querySelector(`[data-minimap-dot="${g}"]`); const r = window.__minimap.rims().bodies.find((b) => b.id === g); return d?.getAttribute("data-tint") === "#ff5a5a" && r?.tint === "#ff5a5a"; }, guest, { timeout: 10_000, polling: 250 }).then(() => true).catch(() => false);
check("6. Enraged in the pane: its icon ring and its rim turn red together", mad);
await shot("minimap-on");
await page.click("[data-minimap-rims]");
const offRims = await page.waitForFunction(() => { const r = window.__minimap.rims(); return !r.on && r.bodies.every((b) => b.shells === 0) ? r : null; }, null, { timeout: 5000, polling: 250 }).then(() => true).catch(() => false);
await page.click("[data-minimap-rims]");
const backRims = await page.waitForFunction(() => window.__minimap.rims().bodies.every((b) => b.shells > 0), null, { timeout: 5000, polling: 250 }).then(() => true).catch(() => false);
check("7. Outlines turns the rims off and on again", offRims && backRims);

/* 8: a press on an icon opens its pane */
const other = st0.guests[1].id;
await page.click(`[data-minimap-dot="${other}"]`, { force: true });
const picked = await page.waitForFunction((g) => document.querySelector(`[data-sandbox-member="${g}"]`)?.getAttribute("aria-pressed") === "true", other, { timeout: 5000 }).then(() => true).catch(() => false);
check("8. A press on an icon opens that creature's pane", picked);

/* 9-10: Mark up keeps the pane */
await page.click("[data-model-board-markup-open]");
await page.waitForSelector("[data-model-board-markup]", { timeout: 10_000 });
await page.waitForTimeout(800);
const boxes = await page.evaluate(() => {
  const b = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null; };
  return { pane: b("[data-behaviour-pane]"), mark: b("aside[data-model-board-markup]"), map: b("[data-minimap]") };
});
const apart = (a, b) => !!a && !!b && (a.r <= b.l + 1 || b.r <= a.l + 1 || a.b <= b.t + 1 || b.b <= a.t + 1);
check("9. Mark up opens beside the behaviour pane, which stays (neither covers the other, nor the map)", !!boxes.pane && apart(boxes.pane, boxes.mark) && apart(boxes.map, boxes.mark), JSON.stringify(boxes));
const chips = await page.$$eval("[data-mark-status]", (c) => c.map((x) => ({ id: x.getAttribute("data-mark-status"), on: x.getAttribute("aria-pressed"), t: x.textContent })));
check("10. Mark up offers each creature's status from the pane to go with the markup (the enraged one says so)", chips.length === 3 && chips.every((c) => c.on === "true") && chips.some((c) => c.id === guest && /enraged/.test(c.t)), JSON.stringify(chips));
await shot("minimap-markup");
check("11. No shader or page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
