#!/usr/bin/env node
/**
 * 🎮 PLAYFEEL (J, 30 Nov 2026: "gridded blocks have a visual glitch to them"). Red on the base, green on the branch.
 *   1. slow frames never draw the world under the screen's own pixels: 30 slow frames fed to Play's pace leave the
 *      pixel ratio at 1 (it stepped down to 0.85, and on to 0.6, stretching every block line soft and stepped);
 *   2. the block lines are worked out per pixel (the block program uses fwidth), not read from a 64-pixel picture;
 *   3. (printed, not a check) on a wide stone floor seen low, the mean change per pixel in the far band between
 *      1/16-block sideways steps: sharper far lines move more, so it does not tell a glitch from a fix;
 *   4. the far floor still shows its lines (not one flat colour);
 *   5. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/playfeel-grid.mjs http://localhost:3291
 *
 * Needs a graphics card (pictures are read back). Effects off, so only the blocks are measured.
 *
 * Covers: src/features/playtest/blocks.ts, src/features/playtest/PlayStage.ts
 */
import { chromium } from "playwright-core";
import sharp from "sharp";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3291").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const errors = [];
const OFF = { bloom: false, tonemap: false, light: false, fog: false, shadows: false, ao: false, vignette: false, dof: false, chroma: false, sharpen: false, outline: false, fxaa: false };

try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((o) => localStorage.setItem("polio.playtest.shaders.v1", JSON.stringify({ on: o, pickedOnce: true })), OFF);
  await page.goto(`${BASE}/models?model=${encodeURIComponent("/playfeel-test.glb")}&name=playfeel`);
  await page.waitForSelector("[data-model-game]", { timeout: 120_000 });
  await page.locator("[data-model-game]").click();
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 60_000 });

  /* 1. Play's pace, fed 30 frames at 30 ms (a slow PC): the drawing size it answers. */
  const pace = await page.evaluate(() => { const p = window.__playtest.pace; const was = p.ratio; for (let i = 0; i < 30; i++) p.tick(30); const now = p.ratio; p.ratio = was; return { was, now }; });
  check("1. slow frames never draw the world under the screen's own pixels", pace.now >= 1, JSON.stringify(pace));

  await page.evaluate(() => {
    const st = window.__playtest;
    st.load("flat");
    /* A wide stone floor, one block high: its far lines run out to under a pixel. */
    st.scene.boxes.push({ min: [-60, 0, -90], max: [60, 1, 30] });
    st.build();
    st.frozen = false;
    window.__playfeelX = 0.3;
    const put = () => { st.player.pos[0] = window.__playfeelX; st.player.pos[1] = 1; st.player.pos[2] = 0.3; st.player.vel[0] = st.player.vel[1] = st.player.vel[2] = 0; st.input.yaw = 0.35; st.input.pitch = -0.12; };
    put(); setInterval(put, 20);
    /* Only the 3D view in the picture: every panel over it (menu, sliders, read-outs) is hidden. */
    const cv = st.renderer.domElement; cv.setAttribute("data-playfeel-view", "");
    for (const el of document.querySelectorAll("body *")) if (!el.contains(cv)) el.style.visibility = "hidden";
    cv.style.visibility = "visible";
  });
  await page.waitForTimeout(2500);

  /* 2. The block program. */
  const prog = await page.evaluate(() => {
    const st = window.__playtest, gl = st.renderer.getContext();
    return st.renderer.info.programs.filter((p) => p.cacheKey.includes("lambert")).some((p) => gl.getAttachedShaders(p.program).some((s) => /fwidth\s*\(\s*uv\s*\)/.test(gl.getShaderSource(s) ?? "")));
  });
  check("2. the block lines are worked out per pixel (fwidth), not read from a picture", prog);

  /* 3-4. The far band, a step at a time. */
  const box = await page.locator("[data-playfeel-view]").boundingBox();
  const clip = { x: Math.round(box.x + box.width * 0.2), y: Math.round(box.y + box.height * 0.465), width: Math.round(box.width * 0.6), height: Math.round(box.height * 0.05) };
  const frames = [];
  for (let i = 0; i < 6; i++) {
    await page.evaluate((x) => { window.__playfeelX = x; }, 0.3 + i / 16);
    await page.waitForTimeout(1500);
    const shot = await page.screenshot({ clip });
    if (process.env.SHOT && i === 0) await sharp(shot).toFile(`${process.env.SHOT}.png`);
    const { data } = await sharp(shot).greyscale().raw().toBuffer({ resolveWithObject: true });
    frames.push(Float32Array.from(data));
  }
  let crawl = 0;
  for (let i = 1; i < frames.length; i++) { let d = 0; for (let j = 0; j < frames[i].length; j++) d += Math.abs(frames[i][j] - frames[i - 1][j]); crawl += d / frames[i].length; }
  crawl /= frames.length - 1;
  const f = frames[0]; let m = 0; for (const v of f) m += v; m /= f.length; let sd = 0; for (const v of f) sd += (v - m) ** 2; sd = Math.sqrt(sd / f.length);
  console.log(JSON.stringify({ crawl: +crawl.toFixed(2), sd: +sd.toFixed(2), mean: +m.toFixed(1) }));
  check("4. the far floor still shows its lines (not one flat colour)", sd > 2, `sd ${sd.toFixed(2)}`);
  check("5. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
