#!/usr/bin/env node
/**
 * 🛠 ARMORY: the workshop bench in Play (J, 29 Nov 2026: "walk over and view and cycle between models … rotating them
 * in place while making my marks that rotate with them"). Red on the base (no bench), green with this lane:
 *   1. walking up to the bench shows "V use the bench"; V locks the view onto the turntable with a model on it;
 *   2. ▶ cycles to the next model; a turn turns it;
 *   3. a drag with Mark on draws a mark on the model, kept in the model's space: it turns with the model;
 *   4. Send posts a `markup-model` press naming the file; Leave gives the walk back; 5. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/playtest-armory.mjs http://localhost:3258
 *
 * Covers: src/features/playtest/bench.ts, src/features/playtest/PlayStage.ts, src/features/playtest/Playtest.tsx
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { webTakeGlb } from "./playtest-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3258").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const presses = [];
await ctx.route("http://127.0.0.1:47821/**", (r) => {
  if (r.request().method() !== "POST") return r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
  presses.push(JSON.parse(r.request().postData() ?? "{}"));
  return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true }) });
});
await ctx.route("**/bench-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: webTakeGlb() }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.playtest.shaders.v1", JSON.stringify({ profile: "OFF", on: {} })); } catch {} });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const B = () => page.evaluate(() => window.__playtest?.readout().bench ?? null);
try {
  await page.goto(`${BASE}/models`);
  await page.waitForSelector("[data-model-game]", { timeout: 120_000 });
  await page.locator("[data-model-game]").click();
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 60_000 });
  const has = await page.evaluate(() => !!window.__playtest.bench);
  check("0. Play has a bench", has);
  if (has) {
    await page.evaluate(() => { const st = window.__playtest; st.bench.models = [{ name: "bench_a", url: "/bench-test/a.glb", file: "movement/bench_a.glb" }, { name: "bench_b", url: "/bench-test/b.glb", file: "movement/bench_b.glb" }]; st.player.pos = [-4.5, 0, -2.5]; });
    await page.waitForTimeout(400);
    const near = await B();
    check("1. standing by the bench, it says V uses it", near?.near === true, JSON.stringify(near));
    await page.evaluate(() => window.__playtest.enterBench());
    await page.waitForFunction(() => window.__playtest.readout().bench.on && !window.__playtest.bench.status, null, { timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(500);
    const at = await B();
    check("…V puts you at the bench with the first model on the turntable, its controls shown", at?.on && at.model === "bench_a" && (await page.locator("[data-bench-hud]").count()) === 1, JSON.stringify(at));
    await page.locator("[data-bench-next]").click();
    await page.waitForTimeout(1500);
    check("2. ▶ cycles to the next model", (await B())?.model === "bench_b", JSON.stringify(await B()));
    await page.locator("[data-bench-mark]").click();
    const cv = await page.locator("[data-playtest-canvas]").boundingBox();
    /* Find a spot on the model to draw through. */
    const spot = await page.evaluate(() => {
      const st = window.__playtest, T = st.bench.camera ?? st.camera; const w = st.renderer.domElement.getBoundingClientRect();
      for (let y = 0.9; y > -0.9; y -= 0.05) for (let x = -0.5; x <= 0.5; x += 0.05) {
        const v = { x, y }; st.bench["ray"].setFromCamera(v, T);
        if (st.bench["ray"].intersectObject(st.bench["shown"].obj, true).length && (st.bench["ray"].setFromCamera({ x: x + 0.04, y }, T), st.bench["ray"].intersectObject(st.bench["shown"].obj, true).length)) return { x: w.left + ((x + 1) / 2) * w.width, y: w.top + ((1 - y) / 2) * w.height, dx: 0.02 * w.width };
      }
      return null;
    });
    if (spot && cv) {
      await page.mouse.move(spot.x, spot.y); await page.mouse.down();
      for (let i = 1; i <= 6; i++) await page.mouse.move(spot.x + (spot.dx * i) / 6, spot.y, { steps: 2 });
      await page.mouse.up();
    }
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => { const m = window.__playtest.bench.marks[0]; if (!m) return null; const p = m.points[0].clone(); return { local: p.toArray(), world: m.line.localToWorld(p.clone()).toArray() }; });
    check("3. a drag with Mark on draws a mark on the model", (await B())?.marks === 1 && !!before, JSON.stringify({ spot, before }));
    await page.locator('[data-bench-turn="1"]').click();
    await page.locator('[data-bench-turn="1"]').click();
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => { const m = window.__playtest.bench.marks[0]; if (!m) return null; window.__playtest.bench.spin.updateMatrixWorld(true); const p = m.points[0].clone(); return { local: p.toArray(), world: m.line.localToWorld(p.clone()).toArray() }; });
    const moved = before && after ? Math.hypot(...after.world.map((v, i) => v - before.world[i])) : 0;
    check("…a turn turns the model and the mark with it (same place on the model, moved in the world)", !!after && JSON.stringify(after.local) === JSON.stringify(before.local) && moved > 0.01 && (await B())?.turned === 45, JSON.stringify({ moved, turned: (await B())?.turned }));
    await page.locator("[data-bench-send]").click();
    await page.waitForTimeout(1500);
    const p = presses.find((x) => x.kind === "markup-model");
    check("4. Send posts a model Mark up naming the file, the mark as anchors", !!p && p.model?.name === "bench_b" && p.model?.file === "movement/bench_b.glb" && p.corrections?.[0]?.strokes?.[0]?.anchors?.length >= 2 && !!p.picture?.data, JSON.stringify(p ? { model: p.model, n: p.corrections?.length } : presses.map((x) => x.kind)));
    await page.locator("[data-bench-leave]").click();
    await page.waitForTimeout(300);
    check("…Leave gives the walk back", (await B())?.on === false, JSON.stringify(await B()));
  }
  check("5. no page errors", errors.length === 0, errors.join(" | "));
} finally { await browser.close(); }
done();
