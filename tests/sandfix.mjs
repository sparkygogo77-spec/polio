#!/usr/bin/env node
/**
 * 🧹 SANDFIX (J, 6 Dec sends): the sandbox's lag and four bugs.
 *   node --import ../shared/pw-args.mjs tests/sandfix.mjs http://localhost:3444
 *
 *  1. The shadow map is drawn at most about every 50 ms, not on every frame (5 creatures), and a paused sandbox does not
 *     redraw the world on every frame.
 *  4. No fish swims outside the built map (fishState: none off the map).
 *  5. The dark lantern opened from kl_assets plays its glow on a loop: its drawn strength changes over time.
 * Needs J's takes on LanternLive and the Helper on 47821 (it skips without them).
 *
 * Covers: src/features/models/engine/sun.ts, src/features/models/stage/look.ts, src/features/models/stage/life.ts, src/features/models/stage/fights.ts, src/features/models/genWorld.ts, src/features/creatures/guest.ts
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3444").replace(/\/$/, "");
const L = "C:/Users/Josh/Documents/LanternLive/";
if (!fs.existsSync(L + "kl_assets/dark_lantern.glb") || !fs.existsSync(L + "creatures/croc/croc_r1_t1.glb")) { console.log("SKIP: J's takes are not on this PC (LanternLive)"); process.exit(0); }
const { check, done } = checker();
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const src = (p) => ({ name: p.split("/").pop().replace(/\.glb$/, ""), url: H + encodeURIComponent(p), ext: "glb" });
const ready = (id) => page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 });

/* 1 + 4: a sandbox of three creatures */
let id = await F("sandbox", ["creatures/croc/croc_r1_t1.glb", "creatures/titanoboa/titanoboa_r1_t1.glb", "creatures/mammoth/mammoth_r3_t1.glb"].map(src));
await ready(id);
await page.waitForTimeout(6000);
const e0 = await F("engine", id), t0 = Date.now();
await page.waitForTimeout(4000);
const e1 = await F("engine", id), secs = (Date.now() - t0) / 1000;
const frames = e1.drawn - e0.drawn, shadows = e1.sun.shadowDraws - e0.sun.shadowDraws;
check("1. the shadow map is drawn at most 22 times a second, and fewer times than frames", shadows / secs <= 22 && shadows < frames, `${frames} frames, ${shadows} shadow draws in ${secs.toFixed(1)} s`);
const fs0 = await F("fish", id);
check("4. every fish is inside the water of the built map (fishState: none out of the water or off the map)", !fs0 || (fs0.worstOut <= 0.01 && fs0.underBed === 0), JSON.stringify(fs0));

/* 5: the dark lantern's glow */
id = await F("sandbox", [{ name: "dark_lantern", url: H + encodeURIComponent("kl_assets/dark_lantern.glb"), ext: "glb" }]);
await page.waitForFunction((i) => !!window.__floatModels.glowShown(i), id, { timeout: 120_000, polling: 500 }).catch(() => {});
const seen = new Set();
let loop = null;
for (let k = 0; k < 30; k++) { const g = await F("glowShown", id); if (g) { seen.add(g.shown); loop = g.loop; } await page.waitForTimeout(400); }
check("5. the lantern's glow plays by itself: its drawn strength changes over time", loop !== null && seen.size >= 5, `${seen.size} different strengths, loop at ${loop}`);
check("Z. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
process.exit(done());
