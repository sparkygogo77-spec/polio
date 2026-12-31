#!/usr/bin/env node
/**
 * ✏ MARKPROMPT (J, 29 Nov 2026; brief Pleo/handovers/open/markprompt-brief.md):
 *   1. A mark's words box sits in the 3D view beside its ink and moves with it when the model turns; its key brings
 *      back the view as drawn: the camera, and the take on the frame it was drawn at.
 *   2. A picture pasted in the typing box lands at the caret, between words, drawn as the picture; Backspace on it
 *      takes it out.
 *   3. Iterations drops its icon chip at the caret; pressed again the count changes in place.
 *   4. No page errors.
 *
 * Red on the base (no words box in the scene, the way back leaves the frame, a picture goes to the line's end and no
 * chip); green with markup/model/{session.ts,MarkWords3d.tsx}, agents/panel/{MessageVoid.tsx,inlineTokens.ts}.
 *
 *   npx next dev --webpack -p 3278
 *   node tests/markprompt.mjs http://localhost:3278
 *
 * Covers: src/features/markup/model/session.ts, src/features/markup/model/MarkWords3d.tsx,
 * src/features/models/float/FloatModels.tsx, src/features/agents/panel/MessageVoid.tsx, src/features/agents/panel/inlineTokens.ts
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3278").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const LINE = "[data-agents-left] [data-terminal-line]";
try {
  /* ------------------------------------------------------------ 2. a picture in the words */
  await page.locator(LINE).click();
  await page.keyboard.type("make the fur like  but darker");
  await page.evaluate((sel) => { const el = document.querySelector(sel); el.setSelectionRange(18, 18); }, LINE);
  await page.evaluate(async (sel) => {
    const el = document.querySelector(sel);
    const c = document.createElement("canvas"); c.width = 40; c.height = 30; const g = c.getContext("2d"); g.fillStyle = "#e33"; g.fillRect(0, 0, 40, 30);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
    const dt = new DataTransfer(); dt.items.add(new File([blob], "fur.png", { type: "image/png" }));
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, LINE);
  await page.waitForTimeout(700);
  const v1 = (await page.locator(LINE).inputValue()).replace(/\u00a0/g, " ");
  check("2. the picture lands at the caret, between the words", /^make the fur like \[pic \d+\] but darker$/.test(v1.replace(/ {2,}/g, " ")), JSON.stringify(v1));
  const drawn = await page.evaluate(() => { const e = document.querySelector("[data-agents-left] [data-void-inline=pic] span"); return e ? getComputedStyle(e).backgroundImage.slice(0, 30) : ""; });
  check("2. the box draws the picture in that place", drawn.startsWith('url("data:image'), drawn);
  await shoot("1-picture-in-words");
  check("2. it is not also at the line's end", (await page.locator("[data-agents-left] [data-void-picture-line]").count()) === 0);
  const end = v1.indexOf("]") + 1;
  await page.evaluate(([sel, at]) => document.querySelector(sel).setSelectionRange(at, at), [LINE, end]);
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(300);
  const v2 = await page.locator(LINE).inputValue();
  check("2. Backspace on it takes the whole picture", !/\[|pic/.test(v2) && v2.includes("like") && v2.includes("but darker"), JSON.stringify(v2));

  /* ------------------------------------------------------------ 3. the Iterations chip */
  await page.locator(LINE).fill("redo the roof");
  await page.evaluate((sel) => document.querySelector(sel).setSelectionRange(4, 4), LINE);
  const key = page.locator("[data-agents-left] [data-void-iter]:visible").first();
  await key.click();
  await page.locator("[data-agents-left] [data-void-iter-step='3']:visible").first().dispatchEvent("click"); /* 💬 QHUB6's menu opens under the question card here: a real click is caught by the card. */
  await page.waitForTimeout(300);
  const v3 = await page.locator(LINE).inputValue();
  check("3. Iterations drops its chip at the caret", /^redo \[iterations \d+\] the roof$/.test(v3), JSON.stringify(v3));
  await shoot("2-iterations-chip");
  check("3. the chip is drawn with the key's own icon", (await page.locator("[data-agents-left] [data-void-inline=iterations] [data-iter-glyph]").count()) === 1);
  await key.click();
  await page.locator("[data-agents-left] [data-void-iter-step='6']:visible").first().dispatchEvent("click"); /* 💬 QHUB6's menu opens under the question card here: a real click is caught by the card. */
  await page.waitForTimeout(300);
  const v4 = await page.locator(LINE).inputValue();
  check("3. pressed again, the count changes in place (one chip)", v4 === "redo [iterations 6] the roof", JSON.stringify(v4));
  await page.locator(LINE).fill("");

  /* ------------------------------------------------------------ 1. the words box in 3D */
  const id = await page.evaluate(async (base) => {
    const bytes = new Uint8Array(await (await fetch(`${base}/models/dark_lantern_L1.glb`)).arrayBuffer());
    return window.__floatModels.add([{ name: "dark_lantern_L1.glb", files: [new File([bytes], "dark_lantern_L1.glb", { type: "model/gltf-binary" })] }])[0];
  }, BASE);
  await page.waitForFunction((m) => window.__floatModels.ready(m), id, { timeout: 120000 });
  await page.evaluate((m) => window.__floatModels.focus(m), id);
  await page.waitForTimeout(1200);
  const hasTake = await page.evaluate((m) => !!window.__floatModels.takeTime(m), id);
  if (hasTake) await page.evaluate((m) => window.__floatModels.takeTo(m, 1.5), id);
  const take0 = await page.evaluate((m) => window.__floatModels.takeTime(m), id);
  await page.locator("[data-model-board-markup-open]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  const b = await page.locator(`[data-float-model="${id}"]`).boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height * 0.45, R = Math.min(b.width, b.height) * 0.1;
  await page.mouse.move(cx + R, cy); await page.mouse.down();
  for (let i = 1; i <= 40; i++) await page.mouse.move(cx + R * Math.cos((i / 40) * 2 * Math.PI), cy + R * Math.sin((i / 40) * 2 * Math.PI));
  await page.mouse.up();
  await page.waitForTimeout(900);
  const box = page.locator(`[data-float-model="${id}"] [data-mark-words-3d]`).first();
  const r0 = await box.boundingBox();
  check("1. the mark's words box sits in the view, beside its ink", !!r0 && Math.abs(r0.y + r0.height / 2 - cy) < R * 1.6 && r0.x > cx, r0 ? `${Math.round(r0.x)},${Math.round(r0.y)} vs ink ${Math.round(cx)},${Math.round(cy)}` : "none");
  await page.locator(`[data-float-model="${id}"] [data-mark-words-input]`).first().fill("brighter glass");
  await shoot("3-words-box-in-3d");
  const drawnCam = await page.evaluate((m) => window.__floatModels.camera(m), id);
  await page.evaluate((m) => window.__floatModels.spin(m, 120), id);
  if (hasTake) await page.evaluate((m) => window.__floatModels.takeTo(m, 0.2), id);
  await page.waitForTimeout(800);
  const r1 = await box.boundingBox();
  check("1. turned, the box moves with the ink and dims", !!r1 && (Math.abs(r1.x - r0.x) > 4 || Math.abs(r1.y - r0.y) > 4) && (await box.getAttribute("data-mark-words-away")) === "1", r1 ? `${Math.round(r0.x)},${Math.round(r0.y)} → ${Math.round(r1.x)},${Math.round(r1.y)}` : "gone");
  /* 🖍 MARKNOTES: its key is gone (J, 13 Dec); the way back itself stays (the timeline pins use it) */
  await page.evaluate((m) => window.__floatModels.backTo(m, window.__floatModels.strokes(m)[0].id), id);
  await page.waitForTimeout(600);
  const back = await page.evaluate((m) => window.__floatModels.camera(m), id);
  const take1 = await page.evaluate((m) => window.__floatModels.takeTime(m), id);
  const az = (a, c) => Math.abs(((a - c + 540) % 360) - 180);
  check("1. the way back brings the view back as drawn", az(back.azimuth, drawnCam.azimuth) <= 0.5, `${back.azimuth} vs ${drawnCam.azimuth}`);
  check("1. …and the frame it was drawn at", !hasTake || (take1 && take1.frame === take0.frame && take1.paused), hasTake ? `frame ${take1?.frame} vs ${take0?.frame}` : "still model: no take");
  check("1. the words stayed", (await page.locator(`[data-float-model="${id}"] [data-mark-words-input]`).first().inputValue()) === "brighter glass");
  const rec = await page.evaluate((m) => window.__floatModels.payload(m), id);
  const st = rec?.corrections?.[0]?.strokes?.[0] ?? rec?.corrections?.[0];
  check("1. the send carries the camera (and the take when it moves)", !!JSON.stringify(rec ?? {}).match(/"camera"/) && (!hasTake || /"frame"/.test(JSON.stringify(rec))), Object.keys(st ?? {}).join(","));

  check("4. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
