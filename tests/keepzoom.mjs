#!/usr/bin/env node
/**
 * 🎥 KEEPZOOM (J, 30 Nov 2026, on spider_grid_g4: "every time i move to a new file i have to zoom again, can we fix that
 * because im properly zoomed every time before i switch").
 *
 * Three walking takes (made here) in a folder list on the Builder's board, the first in view:
 *   1. J zooms in and turns; → steps to the next file: it opens at the same distance, angle and aim (from its middle);
 *   2. ← back: the same again;
 *   3. in 1st person, the next file opens in 1st person too;
 *   4. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/keepzoom.mjs http://localhost:3276
 *
 * Covers: src/features/models/viewer.ts, src/features/models/float/store.ts, src/features/models/float/FloatModels.tsx
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { rigGlb } from "./viewer-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3276").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/keepzoom-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: rigGlb({ fps: 24 }) }));

const list = ["zoom_a", "zoom_b", "zoom_c"].map((n) => ({ name: n, url: `/keepzoom-test/${n}.glb` }));
const inView = () => page.evaluate(() => window.__floatModels.focused());
const cam = (id) => page.evaluate((x) => window.__floatModels.camera(x), id);
const waitNew = (old) => page.waitForFunction((o) => { const f = window.__floatModels.focused(); return f && f !== o && !!window.__floatModels.camera(f) && document.querySelector(`[data-split-host="${f}"] [data-float-ready]`); }, old, { timeout: 60_000 }).catch(() => {});
const same = (a, b) => !!a && !!b && Math.abs(a.distance - b.distance) < 0.05 && Math.abs(a.azimuth - b.azimuth) < 1 && Math.abs(a.polar - b.polar) < 1;

try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels; }, null, { timeout: 300_000, polling: 1000 }); /* Home opens on every Builder load: leave it once it is there */
  await page.evaluate((l) => sessionStorage.setItem("models.cycle", JSON.stringify(l)), list);
  const first = await page.evaluate((s) => window.__floatModels.view({ ...s, ext: "glb" }), list[0]);
  await page.waitForFunction((x) => !!document.querySelector(`[data-split-host="${x}"] [data-float-ready]`), first, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(800);

  /* 1. Zoom in and turn, then →. */
  await page.evaluate((x) => { window.__floatModels.spin(x, 35); }, first);
  const box = await page.locator(`[data-split-host="${first}"]`).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -120);
  await page.waitForTimeout(500);
  const before = await cam(first);
  await page.keyboard.press("ArrowRight");
  await waitNew(first);
  await page.waitForTimeout(800);
  const second = await inView(), after = await cam(second);
  check("1. → to the next file keeps J's zoom, angle and aim", second !== first && same(before, after), JSON.stringify({ before, after }));

  /* 2. ← back. */
  await page.keyboard.press("ArrowLeft");
  await waitNew(second);
  await page.waitForTimeout(800);
  const third = await inView(), back = await cam(third);
  check("2. ← back keeps it too", third !== second && same(before, back), JSON.stringify({ back }));

  /* 3. 1st person carries over. */
  await page.locator(`[data-split-host="${third}"] [data-model-follow="1P"]`).evaluate((e) => e.click());
  await page.keyboard.press("ArrowRight");
  await waitNew(third);
  await page.waitForTimeout(800);
  const fourth = await inView();
  const follow = await page.evaluate((x) => window.__floatModels.take?.(x)?.follow ?? null, fourth);
  check("3. in 1st person, the next file opens in 1st person", follow === "1P", String(follow));
  check("4. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
