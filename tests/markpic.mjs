#!/usr/bin/env node
/**
 * ✏ MARKPROMPT follow-up (J, 29 Nov 2026, 19:26: "I should be able to markup and place an image on the screen or most
 * places really ( not model views or questions or other pages ofc"):
 *   1. Mark up open, the pointer over a chat pane: a pasted picture is placed there, at the pointer.
 *   2. Its grip sits over Mark up (the pointer reaches it, not Mark up's layer); dragging the grip moves the picture.
 *   3. Pressed, the picture is picked: its corners and tools show over Mark up, and ✕ deletes it.
 *   4. With the caret in a box that holds no pictures (Mark up's own words), a paste still places the picture.
 *   5. Over a model view a paste places nothing (the model view keeps its own).
 *   6. No page errors.
 *
 * Red on the base (the picture is placed under Mark up: the pointer over it reaches Mark up's layer, no grip; a paste
 * with the caret in a box places nothing). Green with pasteup/PasteLayer.tsx.
 *
 *   npx next dev --webpack -p 3278
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/markpic.mjs http://localhost:3278
 *
 * Covers: src/features/pasteup/PasteLayer.tsx, src/features/pasteup/compose.ts
 */
import { checker, markUp, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3278").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const paste = (at) => page.evaluate(async (at) => {
  const c = document.createElement("canvas"); c.width = 60; c.height = 40; const g = c.getContext("2d"); g.fillStyle = "#3c3"; g.fillRect(0, 0, 60, 40);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
  const dt = new DataTransfer(); dt.items.add(new File([blob], "snip.png", { type: "image/png" }));
  (document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
}, at);
const count = async () => Number((await page.locator("[data-pasteup-layers]").getAttribute("data-pasteup-layers").catch(() => "0")) ?? 0);
try {
  const pane = await page.locator("[data-manager-pane]").first().boundingBox();
  await markUp(page);
  const at = { x: Math.round(pane.x + pane.width / 2), y: Math.round(pane.y + pane.height / 2) };
  await page.mouse.move(at.x, at.y);
  const n0 = await count();
  await paste(at);
  await page.waitForTimeout(1000);
  const layer = page.locator("[data-pasteup-layer]").last();
  const r = await layer.boundingBox();
  check("1. in Mark up, a picture pasted over a chat pane is placed at the pointer", (await count()) === n0 + 1 && !!r && at.x >= r.x && at.x <= r.x + r.width && at.y >= r.y && at.y <= r.y + r.height, r ? `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}×${Math.round(r.height)} around ${at.x},${at.y}` : "none");

  const grip = page.locator("[data-pasteup-grip]").last();
  const g = await grip.boundingBox();
  const top = g ? await page.evaluate((p) => { const t = document.elementFromPoint(p.x, p.y); return t?.closest("[data-pasteup-grip]") ? "grip" : t?.closest("[data-markup-layer]") ? "markup" : t?.tagName; }, { x: g.x + g.width / 2, y: g.y + g.height / 2 }) : "none";
  check("2. its grip sits over Mark up", top === "grip", top);
  await shoot("markpic-1-placed");
  if (g) { await page.mouse.move(g.x + 9, g.y + 9); await page.mouse.down(); await page.mouse.move(g.x + 89, g.y + 49, { steps: 6 }); await page.mouse.up(); }
  await page.waitForTimeout(300);
  const r2 = await layer.boundingBox();
  check("2. dragging the grip moves the picture", !!r2 && Math.abs(r2.x - r.x - 80) < 4 && Math.abs(r2.y - r.y - 40) < 4, r2 ? `moved ${Math.round(r2.x - r.x)},${Math.round(r2.y - r.y)}` : "gone");

  const tools = page.locator("[data-pasteup-grips] [data-pasteup-tools]");
  const corners = await page.locator("[data-pasteup-grips] [data-pasteup-corner]").count();
  check("3. picked, its corners and tools show over Mark up", (await tools.count()) === 1 && corners === 4, `tools ${await tools.count()}, corners ${corners}`);
  await shoot("markpic-2-picked");
  await page.locator("[data-pasteup-grips] [data-pasteup-tool=delete]").click();
  await page.waitForTimeout(400);
  check("3. ✕ deletes it", (await count()) === n0);

  /* 4: the caret in a text box that holds no pictures. */
  await page.evaluate(() => { const i = document.createElement("input"); i.id = "markpic-box"; i.style.cssText = "position:fixed;left:4px;top:4px;z-index:99"; document.body.appendChild(i); i.focus(); });
  await page.mouse.move(at.x, at.y);
  await paste(at);
  await page.waitForTimeout(1000);
  check("4. with the caret in a box, the paste still places the picture", (await count()) === n0 + 1);
  await page.locator("[data-pasteup-grip]").last().click();
  await page.locator("[data-pasteup-grips] [data-pasteup-tool=delete]").click();
  await page.evaluate(() => document.getElementById("markpic-box")?.remove());

  /* 5: over a model view, nothing is placed. */
  const id = await page.evaluate(async (base) => {
    const bytes = new Uint8Array(await (await fetch(`${base}/models/dark_lantern_L1.glb`)).arrayBuffer());
    return window.__floatModels.add([{ name: "dark_lantern_L1.glb", files: [new File([bytes], "dark_lantern_L1.glb", { type: "model/gltf-binary" })] }])[0];
  }, BASE);
  await page.waitForFunction((m) => window.__floatModels.ready(m), id, { timeout: 120000 });
  await page.evaluate((m) => window.__floatModels.focus(m), id);
  await page.waitForTimeout(1200);
  const mb = await page.locator(`[data-float-model="${id}"]`).boundingBox();
  if (!(await page.locator("[data-markup-layer]").count())) await markUp(page);
  const over = { x: Math.round(mb.x + mb.width / 2), y: Math.round(mb.y + mb.height / 2) };
  await page.mouse.move(over.x, over.y);
  const n5 = await count();
  await paste(over);
  await page.waitForTimeout(1000);
  check("5. over a model view, a paste places nothing", (await count()) === n5, `${n5} → ${await count()}`);

  check("6. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
