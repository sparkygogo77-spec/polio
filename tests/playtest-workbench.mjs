#!/usr/bin/env node
/**
 * 🔧 WORKBENCH (J, 29 Nov 2026: "no crater formed on my landing in the play area … the workbench settings can be
 * better, i should also be able to play the animation … locked into a view … able to back out into the testing mode
 * and large size version"). Red on the base (no crater.ts, no bench view), green with this lane:
 *   1-3. the crater's blocks: a bowl under the landing, deepest in the middle, on ground and blocks alike;
 *   4. a hard landing in Play digs a crater (the ground gets a hole, the bowl's dirt shows);
 *   5. the bench is a view of its own (its own scene and camera), the take floating over it, its move playing;
 *   6. Space pauses the move, X makes it see-through, T puts it full size in the play area and backs out;
 *   7. the settings strip: no line runs off the side (J's picture: Landings was cut off);  8. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/playtest-workbench.mjs http://localhost:3258 [shotDir]
 *
 * Covers: src/features/playtest/crater.ts, src/features/playtest/bench.ts, src/features/playtest/PlayStage.ts, src/features/playtest/Playtest.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { webTakeGlb } from "./playtest-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3258").replace(/\/$/, "");
const SHOTS = process.argv[3];
const { check, done } = checker();

const has = existsSync(new URL("../src/features/playtest/crater.ts", import.meta.url));
check("0. crater.ts exists", has);
if (has) {
  const C = await import("../src/features/playtest/crater.ts");
  const flat = { solid: (_x, y) => y < 0 };
  const cells = C.craterCells(flat, [0.5, 0, 0.5], 3);
  const depthAt = (x, z) => cells.filter((k) => k.startsWith(`${x},`) && k.endsWith(`,${z}`)).length;
  check("1. a landing on grass digs a bowl under it", cells.length > 20 && cells.every((k) => Number(k.split(",")[1]) < 0), String(cells.length));
  check("2. deepest in the middle, shallow at the rim", depthAt(0, 0) === C.craterDepth(3) && depthAt(3, 0) === 1, `${depthAt(0, 0)} / ${depthAt(3, 0)}`);
  const tower = { solid: (x, y, z) => y < 0 || (x >= -2 && x < 3 && z >= -2 && z < 3 && y < 10) };
  check("3. on a tower top it dents the tower (blocks as well as ground)", C.craterCells(tower, [0.5, 10, 0.5], 2).some((k) => k.split(",")[1] === "9"));
}

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
await ctx.route("http://127.0.0.1:47821/**", (r) => r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" }));
await ctx.route("**/bench-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: webTakeGlb() }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.playtest.shaders.v1", JSON.stringify({ profile: "OFF", on: {} })); } catch {} });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${BASE}/models`);
  await page.waitForSelector("[data-model-game]", { timeout: 120_000 });
  await page.locator("[data-model-game]").click();
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 60_000 });
  /* 4. A hard fall onto the flat ground. */
  await page.evaluate(() => { const st = window.__playtest; st.load("flat"); st.player.pos = [12.5, 45, 12.5]; st.player.peak = 45; st.player.vel = [0, -30, 0]; });
  await page.waitForFunction(() => window.__playtest.readout().craters > 0, null, { timeout: 20_000 }).catch(() => {});
  const crater = await page.evaluate(() => {
    const st = window.__playtest, r = st.readout();
    let hole = false, bowl = 0;
    st.world.traverse((o) => { if (o.material?.alphaMap) hole = true; if (o.name === "crater") bowl = o.count; });
    return { craters: r.craters, hole, bowl, dug: !st.scene.world.solid(12, -1, 12), note: r.note };
  });
  check("4. a hard landing digs a crater: a hole in the grass and dirt round the bowl", crater.craters >= 1 && crater.hole && crater.bowl > 0 && crater.dug, JSON.stringify(crater));
  /* 5. The bench view. */
  await page.evaluate(() => { const st = window.__playtest; st.bench.models = [{ name: "bench_a", url: "/bench-test/a.glb", file: "movement/bench_a.glb" }]; });
  await page.evaluate(() => window.__playtest.enterBench());
  await page.waitForFunction(() => window.__playtest.readout().bench.on && !window.__playtest.bench.status, null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(600);
  const view = await page.evaluate(() => {
    const st = window.__playtest, b = st.bench;
    let inView = false; b.view.traverse((o) => { if (o === b.spin) inView = true; });
    let inPlay = false; st.scene3.traverse((o) => { if (o === b.spin) inPlay = true; });
    return { on: b.on, inView, inPlay, ownCamera: b.camera !== st.camera, playing: st.readout().bench.playing, kids: b.spin.children.length };
  });
  check("5. the bench is its own view: the take floats there (not in the play area), its move playing", view.on && view.inView && !view.inPlay && view.ownCamera && view.kids > 0 && view.playing === true, JSON.stringify(view));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/bench-view.png`, scale: "css" });
  await page.keyboard.press("Space");
  const paused = (await page.evaluate(() => window.__playtest.readout().bench.playing)) === false;
  await page.keyboard.press("KeyX");
  const see = await page.evaluate(() => { let t = 0; window.__playtest.bench.spin.traverse((o) => { if (o.isMesh && o.material?.transparent && o.material.opacity < 0.5) t++; }); return t; });
  await page.keyboard.press("KeyT");
  await page.waitForFunction(() => window.__playtest.readout().take === "bench_a", null, { timeout: 20_000 }).catch(() => {});
  const full = await page.evaluate(() => ({ take: window.__playtest.readout().take, on: window.__playtest.readout().bench.on }));
  check("6. Space pauses the move, X makes it see-through, T tries it full size and backs out", paused && see > 0 && full.take === "bench_a" && full.on === false, JSON.stringify({ paused, see, full }));
  /* 7. The settings strip (shown when not at the bench). */
  await page.evaluate(() => document.exitPointerLock?.());
  await page.waitForTimeout(400);
  const over = await page.evaluate(() => [...document.querySelectorAll("[data-playtest-move]")].filter((r) => r.scrollWidth > r.clientWidth + 1).map((r) => r.getAttribute("data-playtest-move")));
  const rows = await page.locator("[data-playtest-move]").count();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/settings.png`, scale: "css" });
  check("7. no settings line runs off the side", rows > 5 && over.length === 0, JSON.stringify({ rows, over }));
} catch (e) {
  check("browser run", false, String(e));
}
check("8. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
done();
