#!/usr/bin/env node
/**
 * 📍 MARKTIME (J, 1 Dec 2026; brief Pleo/handovers/open/marktime-brief.md):
 *   1. A mark drawn on a moving model, paused on a frame, is a tagged pin on the play bar's timeline at that frame.
 *   2. Pointed at, the pin opens a card with the mark's picture and words.
 *   3. Pressed, the take goes back to that frame, paused.
 *   4. The coordinator's box no longer lists that mark as a line above its console.
 *   5. A reload keeps the mark and its pin.
 *   6. A picture of the screen leaves out the board's cloud ground (it covered the page: J's 20:24 Mark up was strokes
 *      on clouds) and keeps the model's view.
 *   7. No page errors.
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3321
 *   node tests/marktime.mjs http://localhost:3321
 *
 * Covers: src/features/markup/model/MarkPins.tsx, src/features/markup/model/session.ts, src/features/models/PlayBar.tsx,
 * src/features/markup/model/ModelLines.tsx, src/features/markup/canvasShots.ts
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3321").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const MODEL = "marktime_bob.glb";

/** A box that bobs up and down for 2 s, keyed at 24 a second: the smallest model with a timeline. */
function bobGlb() {
  const P = [-1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1];
  const I = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
  const N = 49, T = Array.from({ length: N }, (_, i) => i / 24), M = T.flatMap((t) => [0, Math.sin(t * Math.PI) * 2, 0]);
  const parts = [new Float32Array(P), new Uint16Array(I), new Float32Array(T), new Float32Array(M)].map((a) => Buffer.from(a.buffer));
  const offs = []; let at = 0; for (const p of parts) { offs.push(at); at += Math.ceil(p.length / 4) * 4; }
  const bin = Buffer.alloc(at); parts.forEach((p, i) => p.copy(bin, offs[i]));
  const views = parts.map((p, i) => ({ buffer: 0, byteOffset: offs[i], byteLength: p.length }));
  const json = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "bob" }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: bin.length }], bufferViews: views,
    accessors: [
      { bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] },
      { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" },
      { bufferView: 2, componentType: 5126, count: N, type: "SCALAR", min: [0], max: [T[N - 1]] },
      { bufferView: 3, componentType: 5126, count: N, type: "VEC3" },
    ],
    animations: [{ name: "bob", channels: [{ sampler: 0, target: { node: 0, path: "translation" } }], samplers: [{ input: 2, output: 3 }] }],
  };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + bin.length, 8);
  const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.write(type, 4); return b; };
  return [...Buffer.concat([head, ch(j.length, "JSON"), j, ch(bin.length, "BIN\0"), bin])];
}
try {
  const id = await page.evaluate(([raw, name]) => {
    const bytes = new Uint8Array(raw);
    return window.__floatModels.add([{ name, files: [new File([bytes], name, { type: "model/gltf-binary" })] }])[0];
  }, [bobGlb(), MODEL]);
  await page.waitForFunction((m) => window.__floatModels.ready(m), id, { timeout: 120000 });
  await page.evaluate((m) => window.__floatModels.focus(m), id);
  await page.waitForTimeout(1200);
  const hasTake = await page.evaluate((m) => !!window.__floatModels.takeTime(m), id);
  check("0. the test model moves (it has a timeline)", hasTake);
  const half = await page.evaluate((m) => { const t = window.__floatModels.takeTime(m); return t ? t.duration * 0.6 : 0; }, id);
  await page.evaluate(([m, s]) => window.__floatModels.takeTo(m, s), [id, half]);
  await page.waitForTimeout(300);
  const take0 = await page.evaluate((m) => window.__floatModels.takeTime(m), id);

  /* ------------------------------------------------------------ 1. a mark is a pin on the timeline */
  await page.locator("[data-model-board-markup-open]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  const b = await page.locator(`[data-float-model="${id}"]`).boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height * 0.45, R = Math.min(b.width, b.height) * 0.1;
  await page.mouse.move(cx + R, cy); await page.mouse.down();
  for (let i = 1; i <= 40; i++) await page.mouse.move(cx + R * Math.cos((i / 40) * 2 * Math.PI), cy + R * Math.sin((i / 40) * 2 * Math.PI));
  await page.mouse.up();
  await page.waitForTimeout(900);
  await page.locator(`[data-float-model="${id}"] [data-mark-words-input]`).first().fill("glow brighter here");
  const pin = page.locator(`[data-float-model="${id}"] [data-model-play-track] [data-mark-pin]`).first();
  const pinN = await pin.count();
  check("1. the mark is a pin on the play bar's timeline", pinN === 1);
  const pinFrame = pinN ? Number(await pin.getAttribute("data-mark-pin-frame")) : -1;
  check("1. …at the frame it was drawn on", take0 && pinFrame === take0.frame, `pin ${pinFrame} vs drawn ${take0?.frame}`);
  if (pinN) {
    const tr = await page.locator(`[data-float-model="${id}"] [data-model-play-track]`).boundingBox();
    const pr = await pin.boundingBox();
    const want = tr.x + 7 + (tr.width - 14) * ((take0.frame - 1) / Math.max(1, take0.frames - 1));
    check("1. …in the right place along the scrubber", Math.abs(pr.x + pr.width / 2 - want) <= 3, `${Math.round(pr.x + pr.width / 2)} vs ${Math.round(want)}`);
    check("1. …above the scrubber, not on the model", pr.y + pr.height <= tr.y + tr.height / 2 + 1, `${Math.round(pr.y + pr.height)} vs ${Math.round(tr.y + tr.height / 2)}`);
  }

  /* ------------------------------------------------------------ 4. no line above the coordinator's console */
  const lines = await page.locator("[data-agents-left] [data-model-line]").count();
  check("4. the coordinator's box lists no line for a moving model's mark", lines === 0, `${lines} lines`);

  /* Close Mark up's layer so the pin takes the pointer. */
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);

  /* ------------------------------------------------------------ 2. the card */
  if (pinN) {
    await pin.hover({ force: true });
    const card = page.locator(`[data-float-model="${id}"] [data-mark-pin-card]`);
    await card.waitFor({ timeout: 5000 }).catch(() => {});
    check("2. pointed at, the pin opens a card", (await card.count()) === 1);
    await page.locator(`[data-float-model="${id}"] [data-mark-pin-pic]`).waitFor({ timeout: 8000 }).catch(() => {});
    const src = await page.locator(`[data-float-model="${id}"] [data-mark-pin-pic]`).getAttribute("src").catch(() => "");
    check("2. …with the mark's picture", /^data:image\//.test(src ?? "") && (src ?? "").length > 2000, `${(src ?? "").length} chars`);
    check("2. …and its words", ((await page.locator(`[data-float-model="${id}"] [data-mark-pin-words]`).textContent().catch(() => "")) ?? "").includes("glow brighter here"));
    await shoot("1-pin-card");

    /* ------------------------------------------------------------ 3. press: back to the frame */
    await page.evaluate((m) => window.__floatModels.takeTo(m, 0.05), id);
    await page.waitForTimeout(300);
    await pin.click({ force: true });
    await page.waitForTimeout(500);
    const take1 = await page.evaluate((m) => window.__floatModels.takeTime(m), id);
    check("3. pressed, the take goes back to the mark's frame, paused", take1 && take1.frame === take0.frame && take1.paused, `frame ${take1?.frame} vs ${take0.frame}`);
  }

  /* ------------------------------------------------------------ 6. the screen's picture keeps the page */
  const shots = await page.evaluate(() => window.__canvasShots?.taken());
  check("6. the cloud ground is left out of a picture of the screen", !!shots && shots.filter((s) => s.ground && s.big).length > 0 && shots.filter((s) => s.ground && s.shown).length === 0, JSON.stringify(shots?.filter((s) => s.ground)));
  check("6. …and the model's view is kept", !!shots && shots.some((s) => s.model && s.shown), JSON.stringify(shots?.filter((s) => s.model)));

  /* ------------------------------------------------------------ 5. kept across a reload */
  await page.waitForTimeout(800);
  await page.reload();
  const back = await page.waitForFunction((m) => window.__floatModels?.ready?.(m), id, { timeout: 120000 }).then(() => true).catch(() => false);
  if (back) {
    await page.evaluate((m) => window.__floatModels.focus(m), id).catch(() => {});
    await page.waitForTimeout(1500);
    const again = page.locator(`[data-float-model="${id}"] [data-mark-pin]`);
    check("5. after a reload the pin is back at its frame", (await again.count()) === 1 && Number(await again.first().getAttribute("data-mark-pin-frame")) === take0.frame);
  } else check("5. after a reload the model is back (to show its pin)", false, "model not back");
  await shoot("2-after-reload");

  check("7. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
