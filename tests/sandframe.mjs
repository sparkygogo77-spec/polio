#!/usr/bin/env node
/**
 * 🖼 SANDFRAME (J, 10 Dec 2026: "test in the simulation its still massively buggy"; 🧫 SIMTEST bugs 12, 13, 14, 16): the
 * sandbox fills the window, its tools never cover each other, no glare blob on the lakes, dark models show in Add a model.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/sandframe.mjs http://localhost:3735
 *
 * A (no server):
 *  1. a docked tool's lift is measured from the box's bottom to the highest bar in it (none: 0);
 *  2. the water is matte enough to have no hard sky spot, and reflects the sky only faintly;
 *  3. Add a model's tiles stand on a pale light (a black model reads on the dark pane).
 * B (the Builder's sandbox at 1400×860 and 1920×1040; skips without J's takes):
 *  4. the view and the Mark the Builder strip under it reach the window's bottom (no black strip);
 *  5. no canvas of the board's sky behind the sandbox is drawn (clouds and sparks out of the page);
 *  6. at rest, in Play, in Rig, in Rig with New model and in New model, no sandbox panel covers another (🧱 no-overlap list);
 *  7. Rig's pane has "Back to the world", which brings the take pane back;
 *  8. the ocean, seen from the sandbox's camera, has no white blob (largest patch of near-white under 15 cells of 8 px).
 * Red on base: 1-3 (no clear.ts, glossy water, dark tiles), 4, 5 at 1920, 6 (Rig timeline and New model words on the bar), 7.
 *
 * Covers: src/features/models/float/FloatModels.tsx, src/features/models/float/clear.ts, src/features/rig/RigBench.tsx, src/features/rig/RigPane.tsx, src/features/modelpipe/NewOverlay.tsx, src/features/studio/ground.ts, src/features/world/mesh.ts, src/features/hub/ModelGridAdd.tsx, src/features/hub/SpeciesPicker.tsx
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const read = (p) => { try { return fs.readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };

/* ------------------------------------------------------------------------------------------- A: no server */
const hasClear = !!read("src/features/models/float/clear.ts");
let lifts = null;
if (hasClear) {
  const C = await import(new URL("src/features/models/float/clear.ts", ROOT).href);
  const el = (top, h = 40) => ({ getBoundingClientRect: () => ({ top, height: h, width: 100 }) });
  const root = (els) => ({ querySelectorAll: () => els });
  lifts = [C.barsRise(root([el(600), el(640)]), 700), C.barsRise(root([]), 700), C.barsRise(root([el(600, 0)]), 700)];
}
check("1. a docked tool's lift reaches the highest bar in its box (none: 0)", !!lifts && lifts[0] === 100 && lifts[1] === 0 && lifts[2] === 0, JSON.stringify(lifts));
const mesh = read("src/features/world/mesh.ts");
const rough = Number(/WATER = \{[^}]*roughness: ([\d.]+)/.exec(mesh)?.[1] ?? 0), sky = Number(/WATER = \{[^}]*sky: ([\d.]+)/.exec(mesh)?.[1] ?? 1);
check("2. the water is matte enough for no hard sky spot and reflects the sky faintly", rough >= 0.5 && sky <= 0.4 && /envMapIntensity: WATER\.sky/.test(mesh), `roughness ${rough}, sky ${sky}`);
check("3. Add a model's tiles (grid and picker) stand on a pale light", /background: LIFT/.test(read("src/features/hub/ModelGridAdd.tsx")) && /background: LIFT/.test(read("src/features/hub/SpeciesPicker.tsx")));

/* ------------------------------------------------------------------------------------------- B: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(B skipped: no Builder URL)"); process.exit(done()); }
const LIVE = "C:/Users/Josh/Documents/LanternLive/creatures/croc/";
if (!fs.existsSync(LIVE + "croc_r3_t1.glb")) { console.log("B SKIP: J's takes are not on this PC (LanternLive)"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const { readBoard, seedBoard } = await import("./lib/board.mjs");
const { panelBoxes, overlaps, describe, SANDBOX_PANELS } = await import("./lib/no-overlap.mjs");
const sharp = createRequire(import.meta.url)("sharp");
const HELPER = "http://127.0.0.1:47821";
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.setDefaultTimeout(180_000);
const errs = [];
page.on("pageerror", (e) => { if (errs.length < 6) errs.push(e.message.slice(0, 200)); });
/* nothing from this test reaches the Helper's writes: every POST is answered here */
await page.route(`${HELPER}/**`, async (route) => {
  const req = route.request();
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  if (req.method() !== "GET") return route.fulfill({ status: 200, headers: cors, body: '{"ok":true}' });
  try {
    const r = await fetch(req.url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
const shot = (n) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }).catch(() => {}) : null);
const click = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
try {
  for (let t = Date.now(); ; ) { try { await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); break; } catch (e) { if (Date.now() - t > 240_000) throw e; await page.waitForTimeout(3000); } }
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^polio\.sandbox/.test(k)) localStorage.removeItem(k); } catch { /* fresh */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  /* a coordinator's naming card may stand over the Builder: not the sandbox's, kept out of these pictures */
  await page.addStyleTag({ content: '[aria-label="Name this chat"]{display:none!important}' }).catch(() => {});
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "croc_r3_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/croc/croc_r3_t1.glb"), ext: "glb" }]));
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
  await page.waitForTimeout(4000);

  const fill = [], drawn = [], bad = [];
  for (const [w, h] of [[1400, 860], [1920, 1040]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(2500);
    const f = await page.evaluate(() => {
      const b = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.height > 0 ? Math.round(r.bottom) : null; };
      return { win: innerHeight, stage: b("[data-model-focus-stage]"), strip: b("[data-model-builder-strip]") };
    });
    fill.push({ size: `${w}x${h}`, ...f });
    drawn.push(...(await page.evaluate(() => [...document.querySelectorAll("[data-workspace-ground] canvas, [data-ground-clouds] canvas")]
      .filter((c) => getComputedStyle(c).display !== "none" && c.width * c.height > 4).map((c) => `${c.dataset.cloudLayer ?? "sparks"} ${c.width}×${c.height}`))).map((x) => `${w}: ${x}`));
    const look = async (k) => { const o = overlaps(await panelBoxes(page, SANDBOX_PANELS)); if (o.length) bad.push(`${w} ${k}: ${describe(o)}`); await shot(`${w}x${h}-${k}`); };
    await look("rest");
    if (await click("[data-model-game]")) { await page.waitForTimeout(2500); await look("play"); await click("[data-model-game]"); await page.waitForTimeout(1500); }
    if (await click("[data-model-rig]")) {
      await page.waitForFunction(() => !!document.querySelector("[data-rig-timeline]"), null, { timeout: 60_000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await look("rig");
      if (await click("[data-new-model-start]")) { await page.waitForTimeout(1500); await look("rig-newmodel"); await page.keyboard.press("Escape"); await page.waitForTimeout(500); }
      if (w === 1400) {
        const back = await click("[data-rig-pane-leave]");
        await page.waitForTimeout(1500);
        const pane = await page.evaluate(() => !!document.querySelector("[data-behaviour-pane]") && !document.querySelector("[data-rig-pane]"));
        check("7. Rig's pane has Back to the world, which brings the take pane back", back && pane, `button ${back}, take pane back ${pane}`);
      } else { await click("[data-model-rig]"); await page.waitForTimeout(1500); }
    }
    if (await click("[data-new-model-start]")) { await page.waitForTimeout(1500); await look("newmodel"); await page.keyboard.press("Escape"); await page.waitForTimeout(500); }
  }
  check("4. the view and the strip under it reach the window's bottom (no black strip)", fill.every((f) => f.strip !== null && Math.abs(f.win - f.strip) <= 2), JSON.stringify(fill));
  check("5. no canvas of the board's sky is drawn behind the sandbox", drawn.length === 0, drawn.join("; "));
  check("6. at rest, Play, Rig, Rig + New model and New model: no sandbox panel covers another", bad.length === 0, bad.join(" | "));

  /* 8. the ocean: the largest patch of near-white 8 px cells in the view */
  await page.setViewportSize({ width: 1400, height: 860 });
  const opt = await page.evaluate(() => [...document.querySelectorAll("[data-place-select] option")].map((x) => x.value).find((v) => /ocean/i.test(v)) ?? null);
  if (opt) {
    await page.selectOption("[data-place-select]", opt);
    await page.waitForFunction((i) => { const s = window.__floatModels.place(i); return s && /ocean/.test(s.id) ? s : null; }, id, { timeout: 90_000, polling: 500 }).catch(() => {});
    await page.waitForTimeout(6000);
    const cb = await page.evaluate(() => { const r = document.querySelector("[data-float-canvas]").getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
    const png = await page.screenshot({ clip: { x: cb[0], y: cb[1], width: cb[2], height: cb[3] } });
    if (process.env.SHOTS) fs.writeFileSync(`${process.env.SHOTS}/ocean.png`, png);
    const C = 8, { data, info } = await sharp(png).resize({ width: Math.floor(cb[2] / C), height: Math.floor(cb[3] / C), kernel: "cubic" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height, white = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) white[i] = data[i * 3] > 225 && data[i * 3 + 1] > 225 && data[i * 3 + 2] > 225 ? 1 : 0;
    let biggest = 0;
    for (let i = 0; i < W * H; i++) {
      if (!white[i]) continue;
      let n = 0; const q = [i]; white[i] = 0;
      while (q.length) { const j = q.pop(); n++; const x = j % W, y = (j - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const k = ny * W + nx; if (white[k]) { white[k] = 0; q.push(k); } } }
      biggest = Math.max(biggest, n);
    }
    check("8. the ocean has no white glare blob (largest near-white patch under 15 cells of 8 px; SIMTEST's blob pictures measure 39 and 41)", biggest < 15, `${biggest} cells`);
  } else check("8. the ocean has no white glare blob", false, "no ocean in Load place");
  check("9. no page errors", errs.length === 0, errs.join(" | "));
} catch (e) {
  check("B ran", false, String(e).slice(0, 300));
  await shot("error");
}
await browser.close();
process.exit(done());
