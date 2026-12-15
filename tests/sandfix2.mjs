#!/usr/bin/env node
/**
 * 🧱 SANDFIX2 (J, 6-7 Dec sends): the sandbox's panels never overlap, its prompt box keeps a real size, marks can be deleted.
 *   node --import ../shared/pw-args.mjs tests/sandfix2.mjs http://localhost:3631
 *
 *  1. With the lab (Charge) and the take panel and Mark up open, at 1100 / 1500 / 2000 px wide, no two panels share pixels
 *     (`tests/lib/no-overlap.mjs`, which other lanes call for their own panels).
 *  2. The Mark up bar's prompt box is at least 320 px wide at each of those widths.
 * Needs J's takes on LanternLive and the Helper on 47821 (it skips without them).
 *
 * Covers: src/features/models/hub/pane/charge.tsx, src/features/models/float/FloatModels.tsx, src/features/play/PlayBar.tsx, src/features/markup/model/Mark3dPanel.tsx
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { panelBoxes, overlaps, describe } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3631").replace(/\/$/, "");
if (!fs.existsSync("C:/Users/Josh/Documents/LanternLive/creatures/croc/croc_r1_t1.glb")) { console.log("SKIP: J's takes are not on this PC (LanternLive)"); process.exit(0); }
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 850 } });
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
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 }); /* Home opens on every Builder load: leave it once it is there */
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "croc_r1_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/croc/croc_r1_t1.glb"), ext: "glb" }]));
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
await page.waitForTimeout(3000);
await page.locator("[data-model-game]").click();
await page.waitForTimeout(1500);
await page.locator("[data-model-board-markup-open]").click();
await page.waitForTimeout(1500);

for (const w of [1100, 1500, 2000]) {
  await page.setViewportSize({ width: w, height: 850 });
  await page.waitForTimeout(1200);
  const boxes = await panelBoxes(page);
  const names = boxes.map((b) => b.name);
  check(`1. at ${w} px the take panel, the lab and both bars are open`, ["take panel", "lab (Charge)", "mark bar", "model bar"].every((n) => names.includes(n)), names.join(", "));
  const bad = overlaps(boxes);
  check(`1. at ${w} px no two panels share pixels`, bad.length === 0, describe(bad) || "none");
  const ta = await page.evaluate(() => { const t = document.querySelector("[data-model-board-markup]>textarea"); const r = t?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null; });
  check(`2. at ${w} px the prompt box is at least 320 px wide`, !!ta && ta.w >= 318, JSON.stringify(ta));
}
await page.setViewportSize({ width: 1500, height: 850 });
await page.waitForTimeout(1000);

/* 5. no red axis line across the sandbox */
const floor = await page.evaluate((i) => window.__floatModels.floor(i), id);
check("5. the Blender floor axes (the long red line) are not drawn in the sandbox", !!floor && floor.on === false, JSON.stringify(floor));

/* 4. in the sandbox's own Mark up, the Builder's tool row stays away */
check("4. Mark models (the sandbox's own) shows no Builder tool row", (await page.locator("[data-markup-bar]").count()) === 0);

/* 3. draw a mark on the sandbox, then delete it from its chip and from its timeline card */
const draw = async () => {
  /* 🎯 SANDSELECT: Mark models in the sandbox opens on Select; the pen is under Draw */
  const pen = page.locator('[data-sandselect-mode="draw"]');
  if (await pen.count() && (await pen.getAttribute("aria-pressed")) !== "true") { await pen.click(); await page.waitForTimeout(400); }
  const c = await page.locator("[data-float-canvas] canvas").first().boundingBox();
  const x = c.x + c.width * 0.45, y = c.y + c.height * 0.4;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let k = 1; k <= 16; k++) await page.mouse.move(x + 50 * Math.cos(k / 2.5), y + 30 * Math.sin(k / 2.5), { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(800);
};
await draw();
const chips = () => page.locator("[data-mark-words-3d]").count();
check("3. a stroke on the sandbox makes a mark chip", (await chips()) >= 1, String(await chips()));
await page.locator("[data-mark-words-delete]").first().click();
await page.waitForTimeout(500);
check("3. the chip's delete takes the mark away (chip and Send count)", (await chips()) === 0 && (await page.locator("[data-mark3d-send]").first().getAttribute("data-mark3d-send")) === "0");
await draw();
const pin = page.locator("[data-mark-pin]").first();
await pin.hover();
await page.waitForTimeout(400);
await page.locator("[data-mark-pin-delete]").first().hover();
await page.locator("[data-mark-pin-delete]").first().click();
await page.waitForTimeout(500);
check("3. the timeline card's Delete takes the mark away", (await page.locator("[data-mark-pin]").count()) === 0 && (await chips()) === 0);

/* 4. the Builder's own Mark up, in the strip under the sandbox pane */
const stripBox = await page.locator("[data-model-builder-strip]").boundingBox();
const paneBox = await page.locator("[data-model-focus-stage]").boundingBox();
check("4. a strip for the Builder's Mark up sits under the sandbox pane", !!stripBox && !!paneBox && stripBox.y >= paneBox.y + paneBox.height - 1, JSON.stringify({ stripBox, paneBox }));
await page.locator("[data-builder-markup-open]").first().evaluate((e) => e.click());
await page.waitForTimeout(1200);
const bar = await page.locator("[data-markup-bar]").first().boundingBox().catch(() => null);
check("4. pressing it puts the Builder's tool row in that strip, and the models' panel steps back",
  !!bar && !!stripBox && bar.y >= stripBox.y - 2 && bar.y + bar.height <= stripBox.y + stripBox.height + 4 && (await page.locator("[data-model-board-markup]").count()) === 0, JSON.stringify({ bar, stripBox }));
await page.screenshot({ path: "tests/sandfix2-last.png" });
await browser.close();
done();
