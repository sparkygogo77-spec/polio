#!/usr/bin/env node
/**
 * ✏️ MARKBOX Part 2 (coordinator 37 for J, 28 Nov 2026; brief Pleo/handovers/open/markbox-brief.md "## Part 2"):
 *
 *   A. A Mark up stroke over a 3D canvas reaches the chat with the 3D view under it (not a bare line on a blank
 *      background): the edit's picture holds the model's own colours.
 *   B. Two Ctrl+V pictures stack in ONE prompt as small removable thumbnails in its row; the typed words stay, nothing
 *      is folded or saved, and no "picture goes with your words" / "Saved: that line is folded" line shows.
 *   C. A model mark sent (Helper mocked) leaves the model: its ink is gone.
 *   D. Each model mark keeps where the take was when it was drawn (paused, frame and time), and says it in its sentence;
 *      a second line drawn later in the take has its own, later frame.
 *   E. No page errors.
 *
 *   npx next dev --webpack -p 3254
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/markbox-part2.mjs http://localhost:3254 [shots-dir]
 *
 * Covers: src/features/markup/{canvasShots.ts,MarkupLayer.tsx,kept.ts}, src/features/markup/model/{session.ts,correction.ts},
 * src/features/agents/panel/MessageVoid.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
import { rigGlb } from "./viewer-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3254").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const float = (name, bytes) => page.evaluate(async ([n, b]) => window.__floatModels.add([{ name: n, files: [new File([new Uint8Array(b)], n, { type: "model/gltf-binary" })] }])[0], [name, bytes]);
try {
  /* ------------------------------------------------------------------ A. the 3D view under a board stroke */
  const L1bytes = await page.evaluate(async (base) => [...new Uint8Array(await (await fetch(`${base}/models/dark_lantern_L1.glb`)).arrayBuffer())], BASE);
  const L1 = await float("dark_lantern_L1.glb", L1bytes);
  await page.waitForFunction((id) => window.__floatModels.ready(id), L1, { timeout: 120000 });
  await page.waitForTimeout(800);
  const box = await page.locator(`[data-float-model="${L1}"]`).boundingBox();
  await page.locator("[data-markup-button]").first().click();
  await page.locator("[data-markup-layer]").waitFor();
  await page.waitForTimeout(500);
  /* Mostly off the model's box, so it stays a board stroke, crossing the model's middle. */
  const y = box.y + box.height * 0.5;
  await page.mouse.move(box.x - box.width * 1.2, y); await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, y, { steps: 30 }); await page.mouse.up();
  await page.waitForTimeout(400);
  await page.waitForFunction(() => { const k = JSON.parse(localStorage.getItem("polio.markup.kept.v1") ?? "{}"); const e = k.edits?.at(-1); return !!(e && k.pics?.[e.id]?.picture?.data); }, null, { timeout: 30000 }).catch(() => {});
  const lantern = await page.evaluate(async () => {
    const k = JSON.parse(localStorage.getItem("polio.markup.kept.v1") ?? "{}");
    const e = k.edits?.at(-1), p = e ? k.pics?.[e.id]?.picture : null;
    if (!p?.data) return { edits: k.edits?.length ?? 0, px: -1 };
    const img = new Image(); img.src = `data:${p.mime};base64,${p.data}`; await img.decode();
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    /* The lantern's gold and teal: saturated, not the white ink, not the dark board. */
    let n = 0;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); if (mx > 70 && mx - mn > 45) n++; }
    return { edits: k.edits.length, px: n, w: c.width, h: c.height };
  });
  check("A. a board stroke over a 3D model carries the model under it in its picture", lantern.px > 5000, `${lantern.edits} edit(s), ${lantern.px} model-coloured px in a ${lantern.w}×${lantern.h} picture`);

  /* ------------------------------------------------------------------ B. pasted pictures stack */
  await page.keyboard.press("Escape").catch(() => {});
  const box2 = page.locator("[data-void-text-input]").first();
  await box2.click();
  await page.keyboard.type("look at these", { delay: 10 });
  const pngOf = (col) => page.evaluate(async (c) => { const k = document.createElement("canvas"); k.width = 40; k.height = 30; const g = k.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, 40, 30); return [...new Uint8Array(await (await new Promise((r) => k.toBlob(r, "image/png"))).arrayBuffer())]; }, col);
  for (const col of ["#e33", "#3a3"]) {
    const bytes = await pngOf(col);
    await box2.evaluate((el, b) => { const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(b)], "p.png", { type: "image/png" })); el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }, bytes);
    await page.waitForTimeout(500);
  }
  const stack = await page.evaluate(() => ({
    inRow: document.querySelectorAll("[data-void-type] [data-void-picture]").length,
    text: document.querySelector("[data-void-text-input]")?.value,
    said: /picture goes|pictures go|folded above with its pictures/.test(document.body.innerText),
  }));
  const remove = page.locator("[data-void-type] [data-void-picture]").first(); /* 💬 CARDLINE: a press on the picture deletes it */
  if (await remove.count()) await remove.click();
  await page.waitForTimeout(200);
  const left = await page.locator("[data-void-type] [data-void-picture]").count();
  check("B. two pasted pictures stack in the prompt's row, the words stay, nothing folds, no 'goes with your words' line; a press on one deletes it", stack.inRow === 2 && stack.text === "look at these" && !stack.said && left === 1, `${stack.inRow} in the row, text "${stack.text}", words line ${stack.said}, after a press ${left}`);
  await shoot("part2-paste");

  /* ------------------------------------------------------------------ D. the take's time, per stroke */
  await page.evaluate(() => { localStorage.setItem("polio.markup.kept.v1", JSON.stringify({ edits: [], pics: {}, focus: null, zoom: false, failed: "", first: 1 })); });
  const walk = await float("walk.glb", [...rigGlb({ fps: 24 })]);
  await page.waitForFunction((id) => window.__floatModels.ready(id), walk, { timeout: 120000 });
  await page.evaluate((id) => window.__floatModels.focus(id), walk);
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-markup-layer]").count())) await page.locator("[data-model-board-markup-open]").click();
  else { await page.locator("[data-model-board-markup-open]").click(); if (!(await page.locator("[data-markup-layer]").count())) await page.locator("[data-model-board-markup-open]").click(); }
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 });
  const wb = await page.locator(`[data-float-model="${walk}"]`).boundingBox();
  const stroke = async (yy) => { await page.mouse.move(wb.x + wb.width * 0.35, yy); await page.mouse.down(); await page.mouse.move(wb.x + wb.width * 0.65, yy, { steps: 14 }); await page.mouse.up(); await page.waitForTimeout(600); };
  await page.evaluate((id) => window.__floatModels.pause(id, true), walk);
  await page.waitForTimeout(300);
  await stroke(wb.y + wb.height * 0.3);
  await page.evaluate((id) => window.__floatModels.pause(id, false), walk);
  await page.waitForTimeout(700);
  await page.evaluate((id) => window.__floatModels.pause(id, true), walk);
  await page.waitForTimeout(300);
  await stroke(wb.y + wb.height * 0.7);
  const rec = await page.evaluate((id) => window.__floatModels.payload(id), walk);
  const t1 = rec?.corrections?.[0]?.strokes?.[0]?.take, t2 = rec?.corrections?.[1]?.strokes?.[0]?.take;
  const made1 = rec?.corrections?.[0]?.made ?? "";
  console.log(`  take 1 ${JSON.stringify(t1)}; take 2 ${JSON.stringify(t2)}; sentence 1 "${made1}"`);
  check("D. each mark keeps the take's paused frame and time, says it, and a line drawn later in the take has its own frame", !!t1 && !!t2 && t1.fps === 24 && t1.frames === 48 && t1.paused && t2.frame !== t1.frame && made1.includes(`frame ${t1.frame}`) && made1.includes(`${Number(t1.time.toFixed(2))} s`), "");

  /* ------------------------------------------------------------------ C. a sent mark leaves the model */
  const inkBefore = await page.evaluate((id) => window.__floatModels.overlay(id), walk);
  await page.locator("[data-mark3d-send]").first().click();
  await page.waitForFunction((id) => window.__floatModels.corrections(id).length === 0, walk, { timeout: 30000 }).catch(() => {});
  const inkAfter = await page.evaluate((id) => window.__floatModels.overlay(id), walk);
  const sent = posts.filter((p) => p.kind === "markup-model").length;
  check("C. a sent model mark leaves the model (its ink is gone)", sent === 1 && inkAfter < inkBefore && (await page.evaluate((id) => window.__floatModels.corrections(id).length, walk)) === 0, `sent ${sent}, overlay ${inkBefore} → ${inkAfter}`);
} catch (e) {
  check("the run finished", false, String(e?.message ?? e).split(String.fromCharCode(10))[0].slice(0, 240));
} finally {
  check("E. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  done();
}
