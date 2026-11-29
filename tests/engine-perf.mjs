#!/usr/bin/env node
/**
 * ⚙ ENGINE: frame rates on the real graphics card, uncapped, waiting for the card each frame (a 1 × 1 read back):
 * a model view playing J's moon and spider takes, then Play with shaders on, standing and running. Prints; no checks.
 * DPR=2 for a sharp screen. Skips without J's takes (LanternLive on this PC).
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/engine-perf.mjs http://localhost:3277
 *
 * Covers: src/features/models/engine/sun.ts, src/features/playtest/shaders.ts
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
if (!fs.existsSync("C:/Users/Josh/Documents/LanternLive/creatures/spider/round-1/spider_r1_n4.glb") || !fs.existsSync("C:/Users/Josh/Documents/LanternLive/movement/moon/moon_r3_p1.glb")) { console.log("SKIP: J's takes are not on this PC (LanternLive)"); process.exit(0); }
const BASE = (process.argv[2] ?? "http://localhost:3277").replace(/\/$/, "");
const DPR = Number(process.env.DPR ?? 1);
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const page = await browser.newPage({ viewport: { width: 1700, height: 1100 }, deviceScaleFactor: DPR });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const FILES = { "spider.glb": "C:/Users/Josh/Documents/LanternLive/creatures/spider/round-1/spider_r1_n4.glb", "moon.glb": "C:/Users/Josh/Documents/LanternLive/movement/moon/moon_r3_p1.glb" };
await page.route("**/engine-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(FILES[new URL(r.request().url()).pathname.split("/").pop()]) }));
const fps = (ms) => page.evaluate((ms) => new Promise((res) => {
  const gaps = []; let last = performance.now(); const t0 = last;
  const px = new Uint8Array(4);
  const gl = (document.querySelector('[data-playtest-canvas]') ?? document.querySelector('[data-model-canvas]'))?.getContext('webgl2');
  const f = () => { if (gl) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const now = performance.now(); gaps.push(now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else { gaps.sort((a, b) => a - b); res({ synced: !!gl, fps: Math.round(gaps.length / ((now - t0) / 1000)), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), worst: +gaps[gaps.length - 1].toFixed(1) }); } };
  requestAnimationFrame(f);
}), ms);
for (const m of ["moon", "spider"]) {
  await page.goto(`${BASE}/models?model=${encodeURIComponent(`/engine-test/${m}.glb`)}&name=${m}`);
  await page.waitForSelector("[data-model-game]", { timeout: 120_000 });
  await page.waitForTimeout(2500);
  console.log(`dpr ${DPR} model view ${m} playing:`, JSON.stringify(await fps(4000)));
}
await page.locator("[data-model-game]").click();
await page.waitForFunction(() => !!window.__playtest, null, { timeout: 30_000 });
await page.waitForTimeout(2000);
console.log(`dpr ${DPR} play:`, JSON.stringify(await page.evaluate(() => window.__playtest.shaders.state())));
console.log(`dpr ${DPR} play shaders on, standing:`, JSON.stringify(await fps(4000)));
await page.evaluate(() => { const st = window.__playtest; st.script = { yaw: 0, pitch: 0, forward: true, sprint: true }; });
console.log(`dpr ${DPR} play shaders on, running:`, JSON.stringify(await fps(4000)));
console.log("errors", errors.slice(0, 3));
await browser.close();
