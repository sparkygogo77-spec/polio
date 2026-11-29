#!/usr/bin/env node
/**
 * 🪐 FLOATMODEL: Blender models floating alone in the Builder, their takes side by side, marked up on the model
 * (J, 26 Nov 2026: "Lets then work on importing blender models ALONE floating in the builder not over an imported
 * background or nothing. floating iterations are displayed in the builder for some models where we will make the
 * markups"; brief Pleo/handovers/open/floatmodel-brief.md).
 *
 * Red on the base (a .glb dropped on the board does nothing, there is no `__floatModels`); green with
 * src/features/models/float:
 *
 *   1. pure: a row of takes dropped over the page lands right of it, side by side, steps past models already there;
 *   2. two small .glb fixtures (made here, a box and a pyramid) dropped together on the page float as two takes of
 *      one model, side by side, beside the page and not over it;
 *   3. each canvas is clear round the model (alpha 0 in its corner) and drawn where the model is (alpha > 0 in its
 *      middle), and nothing of the page or a part is under it;
 *   4. it zooms with the board (Ctrl + wheel) and moves by its head;
 *   5. a Mark up loop drawn over take 1 lands on its surface as a MARK3D correction (anchors on the model, ink in
 *      its scene); take 2 has none;
 *   6. a reload keeps both, where they were;
 *   7. no page errors.
 *
 *   npx next dev --webpack -p 3122
 *   node tests/float-model.mjs http://localhost:3122 [--shot <png>]   (the picture: cropped to the floating models)
 *
 * Covers: src/features/models/float/*, src/features/models/viewer.ts, src/features/studio/board/DesktopCanvas.tsx (drop, mount), src/features/markup/MarkupLayer.tsx (one line)
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3122").replace(/\/$/, "");
const SHOT = process.argv.includes("--shot") ? process.argv[process.argv.indexOf("--shot") + 1] : null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ------------------------------------------------------------------ fixtures: a tiny .glb from triangles */
function glb(tris, rgba) {
  const pos = [], nor = [];
  for (const [a, b, c] of tris) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    for (const p of [a, b, c]) { pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); }
  }
  const count = pos.length / 3;
  const P = Buffer.from(new Float32Array(pos).buffer), N = Buffer.from(new Float32Array(nor).buffer);
  const bin = Buffer.concat([P, N]);
  const min = [0, 1, 2].map((k) => Math.min(...pos.filter((_, i) => i % 3 === k)));
  const max = [0, 1, 2].map((k) => Math.max(...pos.filter((_, i) => i % 3 === k)));
  const json = {
    asset: { version: "2.0", generator: "float-model test" },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "Body" }],
    meshes: [{ name: "Body", primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: rgba, metallicFactor: 0, roughnessFactor: 0.6 } }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: P.length }, { buffer: 0, byteOffset: P.length, byteLength: N.length }],
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: "VEC3", min, max },
      { bufferView: 1, componentType: 5126, count, type: "VEC3" },
    ],
  };
  let js = Buffer.from(JSON.stringify(json));
  if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - (js.length % 4), 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c0 = Buffer.alloc(8); c0.writeUInt32LE(js.length, 0); c0.writeUInt32LE(0x4e4f534a, 4);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(bin.length, 0); c1.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c0, js, c1, bin]);
}
function box(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2;
  const v = (i) => [i & 1 ? x : -x, i & 2 ? y : -y, i & 4 ? z : -z];
  const quad = (a, b, c, d2) => [[v(a), v(b), v(c)], [v(a), v(c), v(d2)]];
  return [...quad(4, 5, 7, 6), ...quad(1, 0, 2, 3), ...quad(5, 1, 3, 7), ...quad(0, 4, 6, 2), ...quad(6, 7, 3, 2), ...quad(0, 1, 5, 4)];
}
function pyramid(s, h) {
  const t = [0, h, 0], a = [-s, 0, s], b = [s, 0, s], c = [s, 0, -s], d = [-s, 0, -s];
  return [[a, b, t], [b, c, t], [c, d, t], [d, a, t], [a, d, c], [a, c, b]];
}
const takes = [
  { name: "crate_take1.glb", b64: glb(box(1, 1.2, 0.8), [0.85, 0.35, 0.2, 1]).toString("base64") },
  { name: "crate_take2.glb", b64: glb(pyramid(0.6, 1.3), [0.25, 0.55, 0.95, 1]).toString("base64") },
];

/* ------------------------------------------------------------------ 1. pure */
let S = null;
try { S = await import("../src/features/models/float/store.ts"); } catch (e) { check("float/store.ts loads", false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); }
if (S) {
  const page = { x: 0, y: 0, w: 1200, h: 3000 };
  const row = S.rowAt(2, { x: 600, y: 400 }, page);
  check("a row dropped over the page lands right of it", row.every((r) => r.x >= page.x + page.w), JSON.stringify(row));
  check("the takes sit side by side, one height, apart", row[0].y === row[1].y && row[1].x >= row[0].x + row[0].w, JSON.stringify(row));
  const again = S.rowAt(2, { x: 600, y: 400 }, page, row);
  check("a second row steps past the first", again.every((r) => row.every((o) => r.x >= o.x + o.w || r.y >= o.y + o.h)), JSON.stringify(again));
  const off = S.rowAt(1, { x: 2000, y: 400 }, page);
  check("a drop on the bare ground lands where it was let go", Math.abs(off[0].x + off[0].w / 2 - 2000) <= 1, JSON.stringify(off));
}

/* ------------------------------------------------------------------ 2-7. the Builder */
const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on("pageerror", (e) => { errors.push(String(e.message ?? e)); if (process.env.FLOAT_DEBUG) console.log(e.stack); });
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.evaluate(() => { localStorage.removeItem("polio.float-models.v1"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.locator("[data-board-tool]").waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  /* Zoomed out a little, so the page and the ground beside it both show. */
  const frame0 = await page.locator("[data-frame]").first().boundingBox();
  await page.mouse.move(frame0.x + 40, frame0.y + 40);
  await page.keyboard.down("Control"); for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(80); } await page.keyboard.up("Control");
  await page.waitForTimeout(500);
  const frame = await page.locator("[data-frame]").first().boundingBox();

  /* 2. Both fixtures dropped together on the middle of the page. */
  await page.evaluate(({ takes, x, y }) => {
    const dt = new DataTransfer();
    for (const t of takes) dt.items.add(new File([Uint8Array.from(atob(t.b64), (c) => c.charCodeAt(0))], t.name, { type: "model/gltf-binary" }));
    const el = document.elementFromPoint(x, y);
    el.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }));
    el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }));
  }, { takes, x: frame.x + Math.min(frame.width, 1000) / 2, y: frame.y + 300 });
  const ready = await page.waitForFunction(() => document.querySelectorAll("[data-float-model][data-float-ready]").length === 2, null, { timeout: 30000 }).then(() => true).catch(() => false);
  check("two .glb files dropped together float as two models", ready, `${await page.locator("[data-float-model]").count()} floating`);
  const list = (await page.evaluate(() => window.__floatModels?.list?.() ?? [])) ?? [];
  check("they are one model's takes, numbered 1 and 2", list.length === 2 && list[0].set === list[1].set && list.map((m) => m.take).join() === "1,2" && list.every((m) => m.takes === 2), JSON.stringify(list.map((m) => [m.name, m.take, m.takes])));

  const rects = await page.evaluate(() => [...document.querySelectorAll("[data-float-model]")].map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-float-model"), x: r.x, y: r.y, w: r.width, h: r.height }; }));
  const [a, b] = rects;
  check("side by side: one height, take 2 right of take 1", !!a && !!b && Math.abs(a.y - b.y) < 1 && b.x >= a.x + a.w, JSON.stringify(rects));
  const fr = await page.locator("[data-frame]").first().boundingBox();
  const over = (r) => r.x < fr.x + fr.width && fr.x < r.x + r.w && r.y < fr.y + fr.height && fr.y < r.y + r.h;
  check("dropped on the page, they float beside it, not over it", !!a && !!b && !over(a) && !over(b), `page ${Math.round(fr.x)}..${Math.round(fr.x + fr.width)}, models from ${Math.round(a?.x)}`);

  /* 3. Clear round the model, nothing of the site under it. */
  if (a && b) {
    const alpha = await page.evaluate((ids) => ids.map((id) => ({ corner: window.__floatModels.alphaAt(id, 0.03, 0.03), middle: window.__floatModels.alphaAt(id, 0.5, 0.5) })), [a.id, b.id]);
    check("each canvas is clear round the model and drawn in its middle", alpha.every((x) => x.corner === 0 && x.middle > 200), JSON.stringify(alpha));
    const under = await page.evaluate((rs) => rs.map((r) => document.elementsFromPoint(r.x + r.w / 2, r.y + r.h / 2).filter((e) => e.closest("[data-frame], [data-node-id], [data-page-window]")).length), rects);
    check("nothing of the page, its background or a part is under them", under.every((n) => n === 0), JSON.stringify(under));
    const bg = await page.evaluate((id) => { const el = document.querySelector(`[data-float-model="${id}"]`); const out = []; for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== "none" || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor)) out.push(e.tagName + (e.getAttribute("data-float-model") ? "[model]" : "")); if (e.hasAttribute("data-board-tool")) break; } return out; }, a.id);
    check("no backdrop painted on the model or the layer it floats in", bg.length === 0, bg.join(", "));
  }

  /* 4. It zooms with the board, and moves by its head. */
  if (a) {
    const z0 = await page.evaluate(() => { const f = document.querySelector("[data-frame]").getBoundingClientRect(); return f.width; });
    await page.mouse.move(fr.x + 40, fr.y + 40);
    await page.keyboard.down("Control"); for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(80); } await page.keyboard.up("Control");
    await page.waitForTimeout(500);
    const z1 = await page.evaluate(() => document.querySelector("[data-frame]").getBoundingClientRect().width);
    const w1 = await page.evaluate((id) => document.querySelector(`[data-float-model="${id}"]`).getBoundingClientRect().width, a.id);
    check("it zooms with the board, like a part", z1 !== z0 && Math.abs(w1 / a.w - z1 / z0) < 0.03, `page ×${(z1 / z0).toFixed(3)}, model ×${(w1 / a.w).toFixed(3)}`);
    const before = (await page.evaluate(() => window.__floatModels.list()))[0];
    const head = await page.evaluate((id) => { const el = document.querySelector(`[data-float-model="${id}"]`); el.dispatchEvent(new PointerEvent("pointerover", { bubbles: true })); const h = el.querySelector("[data-float-model-head]").getBoundingClientRect(); return { x: h.x + 30, y: h.y + h.height / 2 }; }, a.id);
    await page.mouse.move(head.x, head.y); await page.mouse.down(); await page.mouse.move(head.x + 60, head.y + 40, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(200);
    const after = (await page.evaluate(() => window.__floatModels.list()))[0];
    check("its head moves it on the board", after.x > before.x && after.y > before.y, `${before.x},${before.y} → ${after.x},${after.y}`);
  }

  /* 5. A Mark up loop over take 1 lands on it. */
  /* Zoomed back out, so both takes are on screen again. */
  await page.mouse.move(fr.x + 40, fr.y + 40);
  await page.keyboard.down("Control"); for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(80); } await page.keyboard.up("Control");
  await page.waitForTimeout(500);
  const rs = await page.evaluate(() => [...document.querySelectorAll("[data-float-model]")].map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-float-model"), x: r.x, y: r.y, w: r.width, h: r.height }; }));
  if (rs.length === 2) {
    await page.locator("[data-markup-button]").first().click();
    const layer = await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(600);
    const cx = rs[0].x + rs[0].w / 2, cy = rs[0].y + rs[0].h / 2, R = Math.min(rs[0].w, rs[0].h) * 0.14;
    await page.mouse.move(cx + R, cy); await page.mouse.down();
    for (let i = 1; i <= 36; i++) await page.mouse.move(cx + R * Math.cos((i / 36) * 2 * Math.PI), cy + R * Math.sin((i / 36) * 2 * Math.PI));
    await page.mouse.up();
    await page.waitForTimeout(800);
    const c1 = await page.evaluate((id) => window.__floatModels.corrections(id), rs[0].id);
    const c2 = await page.evaluate((id) => window.__floatModels.corrections(id), rs[1].id);
    const s = c1[0]?.strokes?.[0];
    check("Mark up is open over the board", layer);
    check("a loop drawn over take 1 lands on it as one correction", c1.length === 1 && s?.shape === "loop", `${c1.length} on take 1, shape ${s?.shape}`);
    check("its points are on the model's surface, and it names faces inside it", !!s && s.anchors.filter((x) => x.on).length >= s.anchors.length * 0.8 && s.faces.length > 0, s ? `${s.anchors.filter((x) => x.on).length}/${s.anchors.length} on, ${s.faces.length} faces` : "no stroke");
    check("the stroke is drawn in the model's scene (it turns with it)", (await page.evaluate((id) => window.__floatModels.overlay(id), rs[0].id)) >= 1);
    check("take 2 has no correction", c2.length === 0, `${c2.length}`);
    const rows = await page.locator("[data-markup-stroke]").count();
    check("Mark up keeps its own stroke too", rows >= 1, `${rows} strokes`);
    await page.keyboard.press("Escape");
    await page.mouse.move(5, 5);
    await page.waitForTimeout(600);
    /* The picture for J: the two takes alone, Mark up put away, the loop on take 1's surface. */
    if (SHOT) {
      const pad = 40, x0 = Math.min(...rs.map((r) => r.x)) - pad, y0 = Math.min(...rs.map((r) => r.y)) - pad - 24;
      const x1 = Math.max(...rs.map((r) => r.x + r.w)) + pad, y1 = Math.max(...rs.map((r) => r.y + r.h)) + pad;
      await page.screenshot({ path: SHOT, clip: { x: Math.max(0, x0), y: Math.max(0, y0), width: Math.min(1600, x1) - Math.max(0, x0), height: Math.min(1000, y1) - Math.max(0, y0) } });
      console.log(`  picture: ${SHOT}`);
    }
  }

  /* 6. A reload keeps them. */
  const was = await page.evaluate(() => (window.__floatModels?.list() ?? []).map((m) => `${m.take}:${m.x},${m.y}`).join(" "));
  await page.reload({ waitUntil: "networkidle" });
  const back = await page.waitForFunction(() => document.querySelectorAll("[data-float-model][data-float-ready]").length === 2, null, { timeout: was ? 30000 : 3000 }).then(() => true).catch(() => false);
  const now = await page.evaluate(() => window.__floatModels?.list().map((m) => `${m.take}:${m.x},${m.y}`).join(" ") ?? "");
  check("a reload keeps both takes, where they were", back && now === was, `${was} → ${now}`);
  await page.evaluate(() => { for (const m of window.__floatModels?.list() ?? []) window.__floatModels.remove(m.id); });
} finally {
  await browser.close();
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | ").slice(0, 300));

const ok = results.filter(Boolean).length;
console.log(`\n${ok}/${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);
