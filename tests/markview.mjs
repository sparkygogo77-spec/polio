#!/usr/bin/env node
/**
 * 🎯 MARKVIEW: a mark keeps the extra view J adds to it, and a reload keeps him where he was (J, 28 Nov 2026: "press
 * another button near the red button to ... ADDS the angle of the line and image that i am currently looking at it
 * from to give a 2nd layer of depth"; "refresh removed me, problematic"; brief Pleo/handovers/open/markview-brief.md).
 *
 * Red on the base (no Add view key, a Send carries one camera; a reload fits the board afresh, closes Mark up and
 * drops the model's marks); green with markup/model/session.ts, models/float/{FloatModels.tsx,store.ts},
 * studio/board/{DesktopCanvas.tsx,store/keptBoardView.ts}:
 *
 *   1. Board: zoomed and scrolled, a reload puts the page's frame back where it was (within 2 px), not fitted afresh.
 *   2. Add view. Dark Lantern L1 in view, Mark up open, one loop drawn, the model turned 120 degrees:
 *      a. beside the red way back is an Add view key; pressed, the mark has a second view with its own dot;
 *      b. the record a Send carries holds two views with different cameras, each with its own picture and screen;
 *      c. the new dot puts the camera on the added view; the red dot still goes back to the drawn one.
 *   3. Reload: the model is in view, Mark up is open, the loop is still there with its added view, the camera kept.
 *   4. No page errors.
 *
 *   npx next dev --webpack -p 3252
 *   node tests/markview.mjs http://localhost:3252
 *
 * Covers: src/features/markup/model/session.ts, src/features/models/float/*, src/features/studio/board/DesktopCanvas.tsx,
 * src/features/studio/board/store/keptBoardView.ts
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3252").replace(/\/$/, "");
const W = 1600, H = 1000;
let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };

const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(String(e.stack ?? e.message ?? e).slice(0, 400)));
  const open = async () => {
    await page.locator("[data-board-tool]").waitFor({ timeout: 180000 });
    await page.waitForTimeout(2500);
  };
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.evaluate(() => { for (const k of ["polio.float-models.v1", "polio.model-view.v1", "polio.model-marks.v1"]) localStorage.removeItem(k); sessionStorage.removeItem("polio.board-view.v1"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await open();

  /* ------------------------------------------------------------------ 1. the board's view */
  const frame = () => page.locator("[data-frame]").first().boundingBox();
  const fr0 = await frame();
  await page.mouse.move(fr0.x + 60, fr0.y + 60);
  await page.keyboard.down("Control"); for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(120); } await page.keyboard.up("Control");
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(900);
  const fr1 = await frame();
  console.log(`  frame fitted ${Math.round(fr0.x)},${Math.round(fr0.y)} ${Math.round(fr0.width)} wide -> moved ${Math.round(fr1.x)},${Math.round(fr1.y)} ${Math.round(fr1.width)} wide`);
  await page.reload({ waitUntil: "networkidle" });
  await open();
  const fr2 = await frame();
  const d1 = Math.max(Math.abs(fr2.x - fr1.x), Math.abs(fr2.y - fr1.y), Math.abs(fr2.width - fr1.width));
  ok("1. a reload puts the board back where it was", Math.abs(fr1.width - fr0.width) > 20 && d1 <= 2, `after reload ${Math.round(fr2.x)},${Math.round(fr2.y)} ${Math.round(fr2.width)} wide, off by ${d1.toFixed(1)} px`);

  /* ------------------------------------------------------------------ 2. add a view */
  const L1 = await page.evaluate(async (base) => {
    const bytes = new Uint8Array(await (await fetch(`${base}/models/dark_lantern_L1.glb`)).arrayBuffer());
    return window.__floatModels.add([{ name: "dark_lantern_L1.glb", files: [new File([bytes], "dark_lantern_L1.glb", { type: "model/gltf-binary" })] }])[0];
  }, BASE);
  await page.waitForFunction((id) => window.__floatModels.ready(id), L1, { timeout: 120000 });
  await page.evaluate((id) => window.__floatModels.focus(id), L1);
  await page.waitForTimeout(1200);
  await page.locator("[data-model-board-markup-open]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  const b = await page.locator(`[data-float-model="${L1}"]`).boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height * 0.45, R = Math.min(b.width, b.height) * 0.1;
  await page.mouse.move(cx + R, cy); await page.mouse.down();
  for (let i = 1; i <= 40; i++) await page.mouse.move(cx + R * Math.cos((i / 40) * 2 * Math.PI), cy + R * Math.sin((i / 40) * 2 * Math.PI));
  await page.mouse.up();
  await page.waitForTimeout(900);
  const drawnCam = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  const sid = (await page.evaluate((id) => window.__floatModels.strokes(id), L1))[0]?.id;
  await page.evaluate((id) => window.__floatModels.spin(id, 120), L1);
  await page.waitForTimeout(600);
  const addKey = page.locator(`[data-float-model="${L1}"] [data-float-addview]`).first();
  await addKey.waitFor({ timeout: 8000 }).catch(() => {});
  const hadKey = (await addKey.count()) > 0;
  if (hadKey) await addKey.click({ force: true });
  await page.waitForTimeout(500);
  const turnedCam = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  const dots = await page.locator(`[data-float-model="${L1}"] [data-float-view]`).count();
  ok("2a. beside the red way back, Add view adds a second view with its own dot", hadKey && dots === 1, `key ${hadKey}, ${dots} view dot(s)`);

  const rec = await page.evaluate((id) => window.__floatModels.payload?.(id) ?? null, L1);
  const views = rec?.corrections?.[0]?.views ?? [];
  const [v1, v2] = views;
  const apart = v1 && v2 ? Math.hypot(...v1.camera.location.map((x, i) => x - v2.camera.location[i])) : 0;
  console.log(`  record: ${views.length} view(s); cameras ${v1?.camera.stop} az ${v1?.camera.azimuth} / ${v2?.camera.stop} az ${v2?.camera.azimuth}, ${apart.toFixed(3)} apart; pictures ${views.filter((v) => v.picture?.data).length}`);
  ok("2b. the sent record holds two views with different cameras, each with a picture and its screen line", views.length === 2 && v1.drawn && !v2.drawn && apart > 0.01 && views.every((v) => v.picture?.data && v.screen?.length > 2), `${views.length} views`);

  await page.evaluate((id) => window.__floatModels.spin(id, 100), L1);
  await page.waitForTimeout(400);
  const dot = page.locator(`[data-float-model="${L1}"] [data-float-view]`).first();
  if (await dot.count()) await dot.click({ force: true });
  await page.waitForTimeout(400);
  const atView = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  const red = page.locator(`[data-float-model="${L1}"] [data-float-back]`).first();
  if (await red.count()) await red.click({ force: true });
  await page.waitForTimeout(400);
  const atDrawn = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  const az = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  ok("2c. the view's dot goes to the added view; the red dot still goes to the drawn one", az(atView.azimuth, turnedCam.azimuth) <= 0.5 && az(atDrawn.azimuth, drawnCam.azimuth) <= 0.5, `view ${atView.azimuth} (added ${turnedCam.azimuth}), red ${atDrawn.azimuth} (drawn ${drawnCam.azimuth})`);

  /* ------------------------------------------------------------------ 3. reload keeps the mark-up */
  await page.evaluate((id) => window.__floatModels.spin(id, 45), L1);
  await page.waitForTimeout(900);
  const beforeCam = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction((id) => window.__floatModels?.ready(id), L1, { timeout: 180000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const focused = await page.evaluate(() => window.__floatModels.focused());
  const markupOpen = (await page.locator("[data-model-board-markup]").count()) > 0 && (await page.locator("[data-markup-layer]").count()) > 0;
  const kept = await page.evaluate((id) => window.__floatModels.corrections(id), L1);
  const ks = kept[0]?.strokes?.[0];
  const camAfter = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  console.log(`  after reload: in view ${focused === L1}, Mark up ${markupOpen}, ${kept.length} correction(s), ${ks?.views?.length ?? 0} added view(s), camera az ${beforeCam.azimuth} -> ${camAfter?.azimuth}`);
  ok("3. a reload keeps the model in view, Mark up open, the loop and its added view", focused === L1 && markupOpen && kept.length === 1 && ks?.shape === "loop" && ks?.views?.length === 1 && az(camAfter.azimuth, beforeCam.azimuth) <= 1, "");
  void sid;
} catch (e) {
  ok("the run finished", false, String(e?.message ?? e).split(String.fromCharCode(10))[0].slice(0, 240));
} finally {
  ok("4. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
