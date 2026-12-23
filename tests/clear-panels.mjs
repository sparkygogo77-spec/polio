#!/usr/bin/env node
/**
 * CLEARPANELS (J, 6 Dec: one panel over another is "an instant no no"; 22 Dec: "when i drag the builder tab the sandbox
 * goes black and seems to reaload on every move"), in the model view with a gun in the sandbox:
 *
 *   1. the window is resized in small steps: the 3D view is never blank at the moment the browser paints it, and it is
 *      the same view all along (nothing is built again);
 *   2. in each mode and at three window sizes, every button on screen can be pressed: the middle of it is not under
 *      something else. Buttons scrolled out of a list, or under a menu the test did not open, do not count.
 *
 * Reads J's Helper, never writes: every POST and the drive queue are blocked. PROBE=1 prints and never fails.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/clear-panels.mjs http://localhost:3907
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { rigGlb } from "./viewer-rig.mjs";
import { blockedButtons, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3907").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821", SHOTS = process.env.SHOTS ?? "", PROBE = !!process.env.PROBE;
const { check, done } = checker();
const LL = "C:/Users/Josh/Documents/LanternLive/rdtest/";
const opt = (key) => ({ key, label: key, picture: "x.png", model: `cp_gun_m16_${key.toLowerCase()}`, glb: `${LL}cp_gun_m16_${key.toLowerCase()}.glb` });
const FEED = { decisions: [], merges: [], checks: [], coordinators: [], iterations: [
  { id: "cp-2", lane: "clearpanels", title: "M16 round 2", at: "2026-12-21T01:00:00Z", options: [opt("C"), opt("D")] },
  { id: "cp-1", lane: "clearpanels", title: "M16 round 1", at: "2026-12-20T01:00:00Z", options: [opt("A"), opt("B")] }] };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const glb = rigGlb({ fps: 24 });
await page.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" };
  const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-polio-preview" }, body: "" });
  if (method === "POST") return json({ ok: true, at: new Date().toISOString() });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  if (u.pathname === "/projects/model") return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: cors, body: glb });
  return r.fulfill({ status: 404, headers: cors, body: "" });
});
await page.route(/\/api\/lanes(\/file)?(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));

let code = 1;
try {
  await page.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch { /* fine */ } });
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
  const url = `${HELPER}/projects/model?project=lanterns&path=${encodeURIComponent("rdtest/cp_gun_m16_d.glb")}`;
  const id = await page.evaluate((u) => window.__floatModels.view({ name: "cp_gun_m16_d", url: u, ext: "glb" }), url);
  await page.waitForSelector(`[data-float-model="${id}"] canvas`, { timeout: 120_000 });
  await page.waitForTimeout(6000);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/start.png` });

  /* 1. what the browser is about to paint, read after the view's own size watcher has run */
  await page.evaluate((id) => {
    const box = document.querySelector(`[data-float-model="${id}"]`), cv = [...box.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height)[0];
    const small = document.createElement("canvas"); small.width = small.height = 16;
    const g = small.getContext("2d", { willReadFrequently: true });
    const w = (window.__cp = { cv, seen: [], first: null });
    const read = () => { g.clearRect(0, 0, 16, 16); g.drawImage(cv, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += ((d[i] + d[i + 1] + d[i + 2]) / 3) * (d[i + 3] / 255); return s / 256; };
    w.first = read();
    let n = 0;
    new ResizeObserver(() => { if (n++) w.seen.push(+read().toFixed(1)); }).observe(cv.parentElement);
  }, id);
  for (let i = 1; i <= 14; i++) { await page.setViewportSize({ width: 1600 - i * 14, height: 900 - i * 6 }); await page.waitForTimeout(60); }
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ first: window.__cp.first, seen: window.__cp.seen, same: window.__cp.cv.isConnected, ratio: +(window.__cp.cv.width / window.__cp.cv.height).toFixed(2), box: +(window.__cp.cv.clientWidth / window.__cp.cv.clientHeight).toFixed(2) }));
  const blank = r.seen.filter((v) => v < r.first * 0.4).length;
  console.log("resize:", JSON.stringify(r));
  check("1. resizing the window never blanks the 3D view", r.seen.length >= 8 && blank === 0, `${blank} of ${r.seen.length} repaints blank`);
  check("1c. and it took the new size", Math.abs(r.ratio - r.box) <= 0.02, `${r.ratio} drawn, ${r.box} on screen`);
  check("1b. it is the same view all along", r.same);

  /* 2 */
  const press = (sel) => page.evaluate((s) => { const b = document.querySelector(s); b?.click(); return !!b; }, sel);
  const MODES = [["model", null, null], ["rating open", "[data-rate-drawer-open]", null], ["rig", "[data-model-rig]", "[data-model-rig]"], ["play", "[data-model-game]", "[data-model-game]"]];
  for (const [w, h] of [[1920, 1080], [1600, 900], [1366, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const [name, on, off] of MODES) {
      const already = name === "rating open" && await page.evaluate(() => !!document.querySelector('[data-rate-drawer="open"]'));
      const found = on && !already ? await press(on) : true;
      await page.waitForTimeout(1200);
      const bad = await blockedButtons(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${w}-${name.replace(/ /g, "-")}.png` });
      check(`2. ${w}x${h}, ${name}: every button can be pressed`, found && bad.length === 0, found ? `${bad.length} covered: ${JSON.stringify(bad.slice(0, 14))}` : `no ${on}`);
      if (name === "play") {
        const on = overlaps(await panelBoxes(page, [["map", "[data-minimap]"], ["play strip", "[data-mod-physics]"], ["Test Folder", "[data-sandui-edit-folder]"], ["gun bar", "[data-anvil-bar]"], ["rating", "[data-highlight-target=rating]"], ["rounds", "[data-sandrounds-bar]"]]));
        check(`2b. ${w}x${h}, play: the strip, map, bars and rating share no pixels`, on.length === 0, JSON.stringify(on));
      }
      if (off) { await press(off); await page.waitForTimeout(500); }
    }
    await press("[data-rate-drawer-fold]");
  }
  const lit = () => page.evaluate(() => !!document.querySelector("[data-light-panel]"));
  await press("[data-light-key]"); const opened = await page.waitForSelector("[data-light-panel]", { timeout: 20_000 }).then(() => true, () => false);
  await press("[data-light-key]"); await page.waitForTimeout(600);
  check("2c. the Light key opens its panel and shuts it again", opened && !(await lit()));
  check("3. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  code = done();
} catch (e) { console.log("stopped:", e.message); if (SHOTS) await page.screenshot({ path: `${SHOTS}/stopped.png` }).catch(() => {}); }
await browser.close();
process.exit(PROBE ? 0 : typeof code === "number" ? code : 0);
