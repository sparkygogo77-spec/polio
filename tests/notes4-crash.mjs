#!/usr/bin/env node
/**
 * 📝 NOTES4 repro: J (11 Dec 08:01, 08:09): "trying to draw and markup my dinosaur crashed the builder"; "marking up drawing
 * in the sandbox and then clicking the prompt in the console is crashing my builder".
 *
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/notes4-crash.mjs http://localhost:3313 [shots]
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3313").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const consoleErr = [];
page.on("console", (m) => { if (m.type() === "error") consoleErr.push(m.text().slice(0, 400)); });
try {
  await page.evaluate(() => window.__home?.leave?.());
  await page.waitForFunction(() => !!window.__floatModels?.add, null, { timeout: 180_000 });
  const L1 = await page.evaluate(async (base) => {
    const bytes = new Uint8Array(await (await fetch(`${base}/models/dark_lantern_L1.glb`)).arrayBuffer());
    return window.__floatModels.add([{ name: "dark_lantern_L1.glb", files: [new File([bytes], "dark_lantern_L1.glb", { type: "model/gltf-binary" })] }])[0];
  }, BASE);
  await page.waitForFunction((id) => window.__floatModels.ready(id), L1, { timeout: 120000 });
  await page.evaluate((id) => window.__floatModels.focus(id), L1);
  await page.waitForTimeout(1200);
  await page.locator("[data-model-board-markup-open]").click();
  await page.waitForTimeout(800);
  const pen = page.locator('[data-sandselect-mode="draw"]');
  if (await pen.count() && (await pen.first().getAttribute("aria-pressed")) !== "true") { await pen.first().click(); await page.waitForTimeout(400); }
  const b = await page.locator(`[data-float-model="${L1}"]`).boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height * 0.45, R = Math.min(b.width, b.height) * 0.12;
  await page.mouse.move(cx - R, cy); await page.mouse.down();
  for (let i = 1; i <= 16; i++) await page.mouse.move(cx - R + (2 * R * i) / 16, cy + Math.sin((i / 16) * Math.PI) * 8);
  await page.mouse.up();
  await page.waitForTimeout(900);
  await shoot("1-drawn");
  const before = errors.length;
  await page.locator("[data-agents-left] [data-terminal-line]").first().click();
  await page.waitForTimeout(2500);
  await shoot("2-line-pressed");
  const alive = await page.locator("[data-agents-left] [data-terminal-line]").count();
  check("C1. pressing the C-Panel line after drawing on a model keeps the Builder up", alive > 0 && errors.length === before, JSON.stringify({ alive, errors: errors.slice(before), consoleErr: consoleErr.slice(-4) }));
} catch (e) {
  check("ran", false, String(e?.stack ?? e).slice(0, 600));
} finally {
  console.log("page errors:", JSON.stringify(errors.slice(0, 6)));
  await browser.close();
  done();
}
