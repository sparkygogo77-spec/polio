#!/usr/bin/env node
/**
 * 💡 LIGHTLOOP: marks that read as drawn, a floating model lit like its Blender render, the Dark Lantern's G3 charge
 * on a seamless loop (J, 26 Nov 2026: "Now make lighting animations and loops true accurate", then: "The marks are
 * most necessarily for the angle it was drawn from ... making sure they stay as read from the same camera angle i
 * drew it from for most accurate interpretation for changes"; brief Pleo/handovers/open/lightloop-brief.md).
 *
 * Red on the base (no way of sitting, no checks, Neutral tone, no charge in the file; the companion's "Phone" window
 * over a model); green with src/features/models/float/{light,charge}.ts, viewer.ts, markup/model/session.ts:
 *
 *   1. Marks. Dark Lantern L1 floats; one Mark up loop is drawn partly past its outline.
 *      a. it sits "as drawn" by default, and the head shows the three ways (as drawn, hug the outline, on the surface);
 *      b. from the camera it was drawn from, every point of every way lands within 1 px of where it was drawn
 *         (on the surface: points drawn past the outline land on the outline instead; counted and reported);
 *      c. "as drawn" is flat on its pane (no point off it), so turned it is a tilted card, never jutting lines;
 *      d. turned 60..300 degrees it fades and offers its way back; the way back puts the camera where it was drawn;
 *      e. "on the surface", turned 0..300 degrees: every ink point within 1% of the model's size of the surface and
 *         none outside the model's outline on the screen;
 *   2. The companion preview's "Phone" window never draws over a floating model: a model moved under it is on top.
 *   3. Light. dark_lantern.glb floats lit like Blender: Standard view (no tone curve), the review scene's Bloom
 *      (threshold 1.2, strength 0.35, size 0.6); a small glTF with a turning animation plays it by itself and loops.
 *   4. Charge. dark_lantern_g3.glb carries the G3 charge baked from charge_g3b.blend and plays it by itself:
 *      12 s seated to full, 2 s climax, 7.5 s fade (each within 5%), time runs at the clock's speed (within 5%), and
 *      the loop's last frame is its first (glow and picture).
 *   5. No page errors.
 *
 *   npx next dev --webpack -p 3123
 *   node tests/light-loop.mjs http://localhost:3123 [--shots <dir>]
 *   (--shots: the six-angle sheet in each way of sitting, the charge strip, and the stills + camera for Blender)
 *
 * Covers: src/features/models/float/*, src/features/models/viewer.ts, src/features/markup/model/{session,ink,correction}.ts,
 * src/features/studio/board/DesktopCanvas.tsx (the float layer), public/models/dark_lantern_g3.glb
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const SHOTS = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const W = 1600, H = 1000;
let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const near = (a, b, share) => Math.abs(a - b) <= Math.abs(b) * share;

const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(String(e.message ?? e).slice(0, 200)));
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.removeItem("polio.float-models.v1"));
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.locator("[data-board-tool]").waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);

  /* Zoomed out so bare ground shows beside the page (as coordinator 31's six-angle sheet did). */
  const fr0 = await page.locator("[data-frame]").first().boundingBox();
  await page.mouse.move(fr0.x + 40, fr0.y + 40);
  await page.keyboard.down("Control"); for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(80); } await page.keyboard.up("Control");
  await page.waitForTimeout(500);

  const drop = async (url, name, x, y) => {
    const before = await page.evaluate(() => document.querySelectorAll("[data-float-model]").length);
    await page.evaluate(async ({ url, name, x, y }) => {
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], name, { type: name.endsWith(".gltf") ? "model/gltf+json" : "model/gltf-binary" }));
      const el = document.elementFromPoint(x, y);
      el.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }));
      el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }));
    }, { url, name, x, y });
    await page.waitForFunction((n) => document.querySelectorAll("[data-float-model][data-float-ready]").length > n, before, { timeout: 120000 });
    const id = await page.evaluate(() => window.__floatModels.list().at(-1).id);
    await page.waitForFunction((id) => window.__floatModels.ready(id), id, { timeout: 120000 });
    return id;
  };
  const boxOf = (id) => page.evaluate((id) => { const r = document.querySelector(`[data-float-model="${id}"]`).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, id);
  const has = (fn) => page.evaluate((fn) => typeof window.__floatModels?.[fn] === "function", fn);

  /* ------------------------------------------------------------------ 1. marks */
  const fr = await page.locator("[data-frame]").first().boundingBox();
  const L1 = await drop(`${BASE}/models/dark_lantern_L1.glb`, "dark_lantern_L1.glb", Math.min(1350, fr.x + fr.width + 260), 230);
  let b = await boxOf(L1);
  await page.keyboard.down("Control");
  for (let i = 0; i < 8; i++) { b = await boxOf(L1); if (b.w > 600 || b.h > 600 || b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H) break; await page.mouse.move(b.x + b.w / 2, b.y + b.h / 2); await page.mouse.wheel(0, -120); await page.waitForTimeout(150); }
  await page.keyboard.up("Control");
  await page.waitForTimeout(600);
  b = await boxOf(L1);
  if (b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H) { await page.keyboard.down("Control"); await page.mouse.move(Math.min(W - 100, Math.max(100, b.x + b.w / 2)), Math.min(H - 100, Math.max(100, b.y + b.h / 2))); await page.mouse.wheel(0, 120); await page.keyboard.up("Control"); await page.waitForTimeout(500); b = await boxOf(L1); }

  await page.locator("[data-markup-button]").first().click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  const cx = b.x + b.w / 2, cy = b.y + b.h * 0.45, R = Math.min(b.w, b.h) * 0.12;
  await page.mouse.move(cx + R, cy); await page.mouse.down();
  for (let i = 1; i <= 40; i++) await page.mouse.move(cx + R * Math.cos((i / 40) * 2 * Math.PI), cy + R * Math.sin((i / 40) * 2 * Math.PI));
  await page.mouse.up();
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  const c0 = await page.evaluate((id) => window.__floatModels.corrections(id), L1);
  const s0 = c0[0]?.strokes?.[0];
  const missed = s0 ? s0.anchors.filter((a) => a.edge || !a.on).length : 0;
  console.log(`  loop: ${s0?.shape}, ${s0?.anchors.length ?? 0} anchors, ${missed} drawn past the outline`);
  const marks = await has("strokes");
  const strokes = marks ? await page.evaluate((id) => window.__floatModels.strokes(id), L1) : [];
  const sid = strokes[0]?.id;
  ok("1a. a loop sits \"as drawn\" by default", strokes[0]?.adhere === "drawn", strokes[0]?.adhere ?? "no way of sitting");
  await page.locator(`[data-float-model="${L1}"]`).hover();
  await page.waitForTimeout(300);
  ok("1a. the head offers the three ways of sitting", (await page.locator(`[data-float-model="${L1}"] [data-adhere-chip]`).count()) === 3);
  await page.mouse.move(5, 5);

  const dc = marks && sid ? await page.evaluate(({ id, s }) => window.__floatModels.drawnCheck(id, s), { id: L1, s: sid }) : null;
  if (dc) console.log(`  drawn view: ${Object.entries(dc).map(([m, v]) => `${m} ${v.points} pts worst ${v.worstPx}px${v.moved ? `, ${v.moved} to the outline (up to ${v.movedPx}px)` : ""}`).join(" · ")}`);
  ok("1b. from the drawn camera, every way lands within 1 px of the drawn points", !!dc && dc.drawn.worstPx <= 1 && dc.hug.worstPx <= 1 && dc.surface.worstPx <= 1, dc ? `drawn ${dc.drawn.worstPx}, hug ${dc.hug.worstPx}, surface ${dc.surface.worstPx} px` : "no check");
  const pane = marks && sid ? await page.evaluate(({ id, s }) => window.__floatModels.paneCheck(id, s), { id: L1, s: sid }) : null;
  ok("1c. \"as drawn\" is flat on its pane", pane !== null && pane <= 1e-4, `off the pane ${pane}`);

  const start = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  const ANGLES = [0, 60, 120, 180, 240, 300];
  const MODES = ["drawn", "hug", "surface"];
  const sheet = [];
  let awayAll = true, surf = { worst: 0, outside: 0, points: 0 }, hugInk = { worst: 0, outside: 0 };
  for (const mode of MODES) {
    if (marks) await page.evaluate(({ id, m }) => window.__floatModels.setAdhere(id, m), { id: L1, m: mode });
    let done = 0;
    for (const a of ANGLES) {
      await page.evaluate(({ id, d }) => window.__floatModels.spin(id, d), { id: L1, d: a - done });
      done = a;
      await page.waitForTimeout(350);
      if (marks && mode === "drawn" && a > 0) awayAll &&= (await page.evaluate((id) => window.__floatModels.away(id).length, L1)) === 1;
      if (marks && mode !== "drawn") {
        const k = await page.evaluate((id) => window.__floatModels.inkCheck(id), L1);
        const t = mode === "surface" ? surf : hugInk;
        t.worst = Math.max(t.worst, k.worstShare); t.outside += k.outside; if (mode === "surface") t.points = k.points;
      }
      if (SHOTS) {
        b = await boxOf(L1);
        const pad = 16, clip = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad - 24), width: Math.min(W, b.x + b.w + pad) - Math.max(0, b.x - pad), height: Math.min(H, b.y + b.h + pad) - Math.max(0, b.y - pad - 24) };
        const file = path.join(SHOTS, `loop-${mode}-${String(a).padStart(3, "0")}.png`);
        await page.screenshot({ path: file, clip });
        sheet.push({ mode, a, file });
      }
    }
    await page.evaluate(({ id, d }) => window.__floatModels.spin(id, d), { id: L1, d: 360 - done });
    await page.waitForTimeout(200);
  }
  ok("1d. turned 60..300, \"as drawn\" fades and offers its way back", marks && awayAll);
  if (marks) {
    await page.evaluate(({ id, m }) => window.__floatModels.setAdhere(id, m), { id: L1, m: "drawn" });
    await page.evaluate(({ id }) => window.__floatModels.spin(id, 130), { id: L1 });
    await page.waitForTimeout(400);
    const back = page.locator(`[data-float-model="${L1}"] [data-float-back]`).first();
    await back.waitFor({ timeout: 10000 }).catch(() => {});
    if (await back.count()) await back.click({ force: true });
    await page.waitForTimeout(400);
  }
  const after = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  ok("1d. the way back puts the camera where the loop was drawn", marks && Math.abs(((after.azimuth - start.azimuth + 540) % 360) - 180) <= 0.5 && Math.abs(after.polar - start.polar) <= 0.5, `azimuth ${start.azimuth} -> ${after.azimuth}`);
  console.log(`  on the surface: ${surf.points} ink points, worst ${(surf.worst * 100).toFixed(3)}% of the model's size off the surface, ${surf.outside} outside the outline over 6 angles; hug the outline: worst ${(hugInk.worst * 100).toFixed(2)}%, ${hugInk.outside} beside the outline (by design)`);
  ok("1e. \"on the surface\": every ink point on the surface and inside the outline from every angle", marks && surf.points > 0 && surf.worst <= 0.01 && surf.outside === 0, `worst ${(surf.worst * 100).toFixed(3)}%, outside ${surf.outside}`);

  /* ------------------------------------------------------------------ 2. the Phone window */
  const win = await page.locator("[data-preview-window]").first().boundingBox().catch(() => null);
  if (win) {
    b = await boxOf(L1);
    await page.mouse.move(b.x + b.w / 2, b.y + b.h / 2);
    await page.waitForTimeout(200);
    const head = await page.locator(`[data-float-model="${L1}"] [data-float-model-head]`).boundingBox();
    const dx = win.x + win.width / 2 - (b.x + b.w / 2), dy = win.y + win.height / 2 - (b.y + b.h / 2);
    await page.mouse.move(head.x + 30, head.y + head.height / 2); await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(head.x + 30 + (dx * i) / 10, head.y + head.height / 2 + (dy * i) / 10);
    await page.mouse.up();
    await page.waitForTimeout(500);
    const w2 = await page.locator("[data-preview-window]").first().boundingBox();
    const onTop = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest("[data-float-model]"), { x: w2.x + w2.width / 2, y: w2.y + 14 });
    ok("2. the \"Phone\" window does not draw over a floating model", onTop);
  } else ok("2. the \"Phone\" window does not draw over a floating model (no window on this board)", true);
  await page.evaluate((id) => window.__floatModels.remove(id), L1);
  await page.waitForTimeout(300);

  /* ------------------------------------------------------------------ 3. light */
  const fr2 = await page.locator("[data-frame]").first().boundingBox();
  const DL = await drop(`${BASE}/models/dark_lantern.glb`, "dark_lantern.glb", Math.min(1300, fr2.x + fr2.width + 220), 260);
  await page.waitForTimeout(800);
  const rig = (await has("rig")) ? await page.evaluate((id) => window.__floatModels.rig(id), DL) : null;
  ok("3. Standard view transform (no tone curve), as the Lantern renders", rig?.view === "Standard", rig?.view ?? "no rig");
  ok("3. the review scene's Bloom (threshold 1.2, strength 0.35, size 0.6)", !!rig?.bloom && rig.bloom.threshold === 1.2 && rig.bloom.strength === 0.35 && rig.bloom.size === 0.6);
  if (SHOTS) {
    const cam = await page.evaluate((id) => window.__floatModels.camera(id), DL);
    const canvas = await page.evaluate((id) => { const c = document.querySelector(`[data-float-model="${id}"] canvas`); return { w: c.width, h: c.height, url: c.toDataURL("image/png") }; }, DL);
    fs.writeFileSync(path.join(SHOTS, "compare-browser.png"), Buffer.from(canvas.url.split(",")[1], "base64"));
    fs.writeFileSync(path.join(SHOTS, "compare-view.json"), JSON.stringify({ camera: cam, size: [canvas.w, canvas.h], rig, model: "dark_lantern.glb" }, null, 1));
  }
  /* A turning cube with its last key the same as its first: it plays by itself and loops. */
  const gltf = (() => {
    const pos = [-.5, -.5, -.5, .5, -.5, -.5, .5, .5, -.5, -.5, .5, -.5, -.5, -.5, .5, .5, -.5, .5, .5, .5, .5, -.5, .5, .5];
    const idx = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3];
    const times = [0, 1, 2];
    const q = [0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1];
    const f32 = (a) => Buffer.from(new Float32Array(a).buffer), u16 = (a) => Buffer.from(new Uint16Array(a).buffer);
    const parts = [f32(pos), u16(idx), f32(times), f32(q)];
    const offs = []; let o = 0; for (const p of parts) { offs.push(o); o += p.length; }
    const buf = Buffer.concat(parts);
    return JSON.stringify({
      asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: "spinner", mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
      buffers: [{ byteLength: buf.length, uri: `data:application/octet-stream;base64,${buf.toString("base64")}` }],
      bufferViews: parts.map((p, i) => ({ buffer: 0, byteOffset: offs[i], byteLength: p.length })),
      accessors: [
        { bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-.5, -.5, -.5], max: [.5, .5, .5] },
        { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" },
        { bufferView: 2, componentType: 5126, count: 3, type: "SCALAR", min: [0], max: [2] },
        { bufferView: 3, componentType: 5126, count: 3, type: "VEC4" },
      ],
      animations: [{ name: "turn", channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }], samplers: [{ input: 2, output: 3, interpolation: "LINEAR" }] }],
    });
  })();
  const url = `data:model/gltf+json;base64,${Buffer.from(gltf).toString("base64")}`;
  const SP = await drop(url, "spinner.gltf", Math.min(1440, fr2.x + fr2.width + 520), 260);
  /* ⚙ ENGINE: a model out of frame no longer plays (it landed past the window's right edge): brought into view for this check. */
  await page.evaluate((id) => window.__floatModels.focus?.(id), SP);
  await page.waitForTimeout(900);
  const p1 = (await has("playing")) ? await page.evaluate((id) => window.__floatModels.playing(id), SP) : null;
  await page.waitForTimeout(2600);
  const p2 = p1 ? await page.evaluate((id) => window.__floatModels.playing(id), SP) : null;
  const clip = p2?.clips?.[0];
  await page.evaluate(() => window.__floatModels.focus?.(null));
  ok("3. the file's own animation plays by itself and loops (past its end, back inside it)", !!clip && clip.duration === 2 && clip.time >= 0 && clip.time < 2 && p1.clips[0].time !== clip.time, clip ? `${clip.name} ${clip.time.toFixed(2)} of ${clip.duration} s` : "nothing plays");

  /* ------------------------------------------------------------------ 4. the charge */
  /* On the base there is no such file: it never floats. */
  const g3ok = (await page.evaluate(async (u) => (await fetch(u, { method: "HEAD" })).ok, `${BASE}/models/dark_lantern_g3.glb`));
  const G3 = g3ok ? await drop(`${BASE}/models/dark_lantern_g3.glb`, "dark_lantern_g3.glb", Math.min(1250, fr2.x + fr2.width + 220), 640) : null;
  await page.waitForTimeout(500);
  const ch = G3 && (await has("playing")) ? (await page.evaluate((id) => window.__floatModels.playing(id), G3))?.charge : null;
  const m = ch?.marks;
  if (m) console.log(`  charge: loop ${ch.duration} s; seat ${m.seat}, full ${m.full}, climax ${m.climax}, fade ${m.fade}..${m.idle}`);
  ok("4. 12 s from seated to full (5%)", !!m && near(m.full - m.seat, 12, 0.05), m ? `${(m.full - m.seat).toFixed(3)} s` : "no charge");
  ok("4. 2 s climax (5%)", !!m && near(m.climax - m.full, 2, 0.05), m ? `${(m.climax - m.full).toFixed(3)} s` : "");
  ok("4. 7.5 s fade (5%)", !!m && near(m.idle - m.fade, 7.5, 0.05), m ? `${(m.idle - m.fade).toFixed(3)} s` : "");
  if (ch) {
    /* The charge's time and the clock at the frame that set it, read together, 5 s apart. */
    const read = () => page.evaluate((id) => { const c = window.__floatModels.playing(id).charge; return { t: c.time, at: c.stamp }; }, G3);
    const t0 = await read();
    await page.waitForTimeout(5000);
    const t1 = await read();
    const ran = ((t1.t - t0.t + ch.duration) % ch.duration), wall = (t1.at - t0.at) / 1000;
    ok("4. the charge runs at the clock's speed in the browser (5%)", near(ran, wall, 0.05), `${ran.toFixed(3)} s in ${wall.toFixed(3)} s`);
    await page.evaluate((id) => window.__floatModels.hold(id, true), G3);
    const first = await page.evaluate((id) => window.__floatModels.seek(id, 0), G3);
    const a0 = await page.evaluate((id) => window.__floatModels.still(id), G3);
    const last = await page.evaluate(({ id, t }) => window.__floatModels.seek(id, t), { id: G3, t: ch.duration - 1e-4 });
    const a1 = await page.evaluate((id) => window.__floatModels.still(id), G3);
    const diff = await page.evaluate(async ([u0, u1]) => {
      const px = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
      const [d0, d1] = [await px(u0), await px(u1)];
      let s = 0; for (let i = 0; i < d0.length; i++) s += Math.abs(d0[i] - d1[i]);
      return s / d0.length;
    }, [a0, a1]);
    ok("4. the loop's last frame is its first (glow and picture)", Math.abs(first.glow - last.glow) < 1e-3 && diff < 0.5, `glow ${first.glow} / ${last.glow}, picture ${diff.toFixed(3)} levels apart`);
    if (SHOTS) {
      const T = [["idle", 1.0], ["seating", m.seat + 0.3], ["4 s", m.seat + 4], ["8 s", m.seat + 8], ["12 s full", m.full], ["climax", m.climax], ["mid-fade", (m.fade + m.idle) / 2], ["idle again", m.idle + 1.5]];
      /* The picture is the lantern alone: the companion window beside it is hidden for the shot only. */
      await page.addStyleTag({ content: "[data-preview-window]{visibility:hidden!important}" });
      b = await boxOf(G3);
      const strip = [];
      for (const [label, t] of T) {
        await page.evaluate(({ id, t }) => window.__floatModels.seek(id, t), { id: G3, t });
        await page.waitForTimeout(250);
        const file = path.join(SHOTS, `charge-${strip.length}.png`);
        const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y);
        await page.screenshot({ path: file, clip: { x: x0, y: y0, width: Math.min(W, b.x + b.w) - x0, height: Math.min(H, b.y + b.h) - y0 } });
        strip.push({ label: `${label} (${t.toFixed(1)} s)`, file });
      }
      fs.writeFileSync(path.join(SHOTS, "charge-strip.json"), JSON.stringify(strip));
    }
    await page.evaluate((id) => window.__floatModels.hold(id, false), G3);
  } else ok("4. the charge plays in the browser", false, "no charge in the file");

  if (SHOTS && sheet.length) fs.writeFileSync(path.join(SHOTS, "loop-sheet.json"), JSON.stringify(sheet));
  ok("5. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
