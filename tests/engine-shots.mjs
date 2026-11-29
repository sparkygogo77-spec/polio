#!/usr/bin/env node
/**
 * ⚙ ENGINE: pictures on the real graphics card: J's spider and moon takes in a model view (the view, the sun, 1st
 * person) and Play's crater. Skips without J's takes (LanternLive on this PC).
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/engine-shots.mjs http://localhost:3277 <folder>
 *
 * Covers: src/features/models/engine/sun.ts
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
if (!fs.existsSync("C:/Users/Josh/Documents/LanternLive/creatures/spider/round-1/spider_r1_n4.glb") || !fs.existsSync("C:/Users/Josh/Documents/LanternLive/movement/moon/moon_r3_p1.glb")) { console.log("SKIP: J's takes are not on this PC (LanternLive)"); process.exit(0); }
import { openBoard } from "./lib/board.mjs";
const BASE = (process.argv[2] ?? "http://localhost:3277").replace(/\/$/, "");
const OUT = process.argv[3];
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const FILES = { "spider.glb": "C:/Users/Josh/Documents/LanternLive/creatures/spider/round-1/spider_r1_n4.glb", "moon.glb": "C:/Users/Josh/Documents/LanternLive/movement/moon/moon_r3_p1.glb" };
await page.route("**/engine-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(FILES[new URL(r.request().url()).pathname.split("/").pop()]) }));
const save = (name, url) => fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(",")[1], "base64"));
await openBoard(page, BASE, "solface");
await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 90_000 });
const [sp, mn] = await page.evaluate(() => window.__floatModels.add([{ name: "spider", url: "/engine-test/spider.glb", ext: "glb" }, { name: "moon", url: "/engine-test/moon.glb", ext: "glb" }]));
for (const [id, name] of [[sp, "spider"], [mn, "moon"]]) {
  await page.evaluate((x) => window.__floatModels.focus(x), id);
  await page.waitForFunction((x) => !!document.querySelector(`[data-float-model="${x}"][data-float-ready]`), id, { timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.evaluate((x) => window.__floatModels.pause(x, true), id);
  await page.screenshot({ path: `${OUT}/${name}-view.png` });
  if (await page.evaluate(() => typeof window.__floatModels.lookAtSun === "function")) {
    await page.evaluate((x) => window.__floatModels.lookAtSun(x), id);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${name}-sun.png` });
  }
  await page.evaluate((x) => window.__floatModels.follow(x, "1P"), id);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${name}-1st.png` });
  await page.evaluate((x) => window.__floatModels.follow(x, null), id);
  console.log(name, JSON.stringify(await page.evaluate((x) => window.__floatModels.engine?.(x), id)));
}
await page.evaluate(() => window.__floatModels.focus(null));
await page.goto(`${BASE}/models?model=${encodeURIComponent("/engine-test/spider.glb")}&name=spider`);
await page.waitForSelector("[data-model-game]", { timeout: 90_000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/models-page.png` });
await page.locator("[data-model-game]").click();
await page.waitForFunction(() => !!window.__playtest, null, { timeout: 30_000 });
await page.waitForTimeout(1000);
const crater = await page.evaluate(async () => {
  const st = window.__playtest; st.load("flat"); st.frozen = true; st.dig([12.5, 0, 12.5], 4);
  st.player.pos = [12.5, 5, 3.5]; st.player.vel = [0, 0, 0]; st.player.yaw = st.input.yaw = Math.PI; st.player.pitch = st.input.pitch = -0.55;
  await new Promise((r) => setTimeout(r, 300));
  /* Whichever way faces the crater. */
  const V = st.camera.position.constructor;
  if (st.camera.getWorldDirection(new V()).z < 0) { st.player.yaw = st.input.yaw = 0; await new Promise((r) => setTimeout(r, 300)); }
  await new Promise((r) => setTimeout(r, 600));
  return st.renderer.domElement.toDataURL("image/png");
});
save("play-crater", crater);
await browser.close();
