#!/usr/bin/env node
/**
 * 🚀 RENDERFIX probe (prints, no checks): what the Builder spends each second on J's pages, and the colour picker's drag.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/renderfix-probe.mjs <base url> [--gpu] [--glb <file>] [--only home,builder,model,picker]
 *
 * Per page, a 5 s window: frames a second, the 95th and worst frame, rAF callbacks a second (beyond the probe's own),
 * React commits a second, WebGL contexts made and canvases alive, main-thread busy / script / style ms a second
 * (CDP Performance.getMetrics), and the model view's draw calls. Picker: 60 colour moves at frame pace on a picked part,
 * the frames while dragging and how long each move took.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3344").replace(/\/$/, "");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const GPU = process.argv.includes("--gpu");
const GLB = arg("--glb", "C:/Users/Josh/Documents/LanternLive/creatures/spidercrab/takes_r3/crab3r2_stilt.glb");
const ONLY = (arg("--only", "home,builder,model,picker")).split(",");
const args = GPU ? ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ headless: true, args });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  try { localStorage.setItem("polio.helper.seen", "1"); } catch {}
  const rf = (window.__rf = { raf: 0, frames: [], ctx: 0, commits: 0 });
  const oR = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { rf.raf++; return oR(cb); };
  const oG = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = oG.call(this, t, ...a); if (c && /webgl/.test(String(t)) && !this.__rfgl) { this.__rfgl = 1; rf.ctx++; } return c; };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject() { return 1; }, onCommitFiberRoot() { rf.commits++; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {}, checkDCE() {}, isDisabled: false };
  let last = 0;
  const loop = (t) => { if (last) rf.frames.push(t - last); last = t; oR(loop); };
  oR(loop);
});
/* J's Helper stays out of it (both runs the same; the local page otherwise never goes network-idle). */
await page.route("http://127.0.0.1:47821/**", (r) => r.abort());
await page.route("**/renderfix-probe/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(GLB) }));
const cdp = await page.context().newCDPSession(page);
await cdp.send("Performance.enable");
const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));

const PROFILE = process.argv.includes("--profile");
/** --profile: the functions that took the most of the window (self time), with their file and line. */
async function top(profile, n = 14) {
  const self = new Map(), byId = new Map(profile.nodes.map((x) => [x.id, x]));
  const parent = new Map(); for (const x of profile.nodes) for (const c of x.children ?? []) parent.set(c, x);
  const name = (nd) => { const cf = nd.callFrame; return `${cf.functionName || "(anon)"} ${(cf.url.split("/").pop() || "").slice(0, 40)}:${cf.lineNumber}:${cf.columnNumber}`; };
  const dt = profile.timeDeltas; let total = 0;
  profile.samples.forEach((id, i) => { const nd = byId.get(id); const cf = nd.callFrame; if (cf.functionName === "(idle)" || cf.functionName === "(program)") return; let k = name(nd); if (!cf.url) { let p = parent.get(nd.id); const via = []; while (p && via.length < 3) { if (p.callFrame.url) via.push(name(p)); p = parent.get(p.id); } k += ' <- ' + via.join(' <- '); } self.set(k, (self.get(k) ?? 0) + dt[i] / 1000); total += dt[i] / 1000; });
  return { totalMs: Math.round(total), top: [...self].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)}ms ${k}`) };
}
async function windowOf(label, ms = 5000, extra = async () => ({})) {
  if (PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 }); await cdp.send("Profiler.start"); }
  await page.evaluate(() => { window.__rf.frames = []; window.__rf.raf = 0; window.__rf.commits = 0; });
  const a = await metrics();
  await page.waitForTimeout(ms);
  const b = await metrics();
  const s = ms / 1000;
  const r = await page.evaluate(() => {
    const f = [...window.__rf.frames].sort((x, y) => x - y);
    return { n: f.length, p95: f[Math.floor(f.length * 0.95)] ?? 0, worst: f.at(-1) ?? 0, raf: window.__rf.raf, commits: window.__rf.commits, ctx: window.__rf.ctx,
      canvases: document.querySelectorAll("canvas").length, anims: document.getAnimations().filter((x) => x.playState === "running").length, animBy: Object.entries(document.getAnimations().filter((x) => x.playState === "running").reduce((m, x) => { const t = x.effect?.target; const k = (x.animationName || x.constructor.name) + "@" + (t?.getAttributeNames?.().find((n) => n.startsWith("data-")) || t?.tagName || "?"); m[k] = (m[k] || 0) + 1; return m; }, {})).sort((p, q) => q[1] - p[1]).slice(0, 6), gl: [...document.querySelectorAll("canvas")].filter((c) => c.__rfgl).length };
  });
  const d = (k) => Math.round(((b[k] - a[k]) * 1000) / s);
  const row = { page: label, fps: Math.round(r.n / s), p95: Math.round(r.p95), worst: Math.round(r.worst), rafPerS: Math.round((r.raf - r.n) / s), commitsPerS: Math.round(r.commits / s),
    glMade: r.ctx, glAlive: r.gl, canvases: r.canvases, anims: r.anims, animBy: r.animBy, busy: d("TaskDuration"), script: d("ScriptDuration"), style: d("RecalcStyleDuration"), layout: d("LayoutDuration"), ...(await extra()) };
  console.log(JSON.stringify(row));
  if (PROFILE) { const { profile } = await cdp.send("Profiler.stop"); console.log(JSON.stringify(await top(profile), null, 1)); }
  return row;
}

if (ONLY.includes("home")) {
  await page.goto(`${BASE}/home`, { waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(4000);
  await windowOf("home");
}
if (ONLY.some((x) => x !== "home")) {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 120_000 });
  await page.waitForTimeout(3000);
  if (ONLY.includes("builder")) await windowOf("builder (workspace)");
}
if (ONLY.includes("model") || ONLY.includes("picker")) {
  const t0 = Date.now();
  const id = await page.evaluate(() => window.__floatModels.view({ name: "crab3r2_stilt", url: "/renderfix-probe/crab3r2_stilt.glb", ext: "glb" }));
  await page.waitForFunction((x) => !!document.querySelector(`[data-split-host="${x}"] [data-float-ready]`), id, { timeout: 120_000 }).catch(() => {});
  console.log(JSON.stringify({ modelOpenMs: Date.now() - t0 }));
  await page.waitForTimeout(2500);
  const eng = async () => { const e = await page.evaluate((x) => window.__floatModels.engine?.(x), id); return e ? { calls: e.calls, ratio: e.ratio, shadowMaps: e.sun?.drawn ?? e.sun } : {}; };
  if (ONLY.includes("model")) await windowOf("model view (crab3r2_stilt, playing)", 5000, eng);
  if (ONLY.includes("picker")) {
    await page.locator("[data-model-round-desk-open]").first().click().catch(() => {});
    await page.waitForSelector("[data-model-round-desk]", { timeout: 10_000 }).catch(() => {});
    const host = await page.locator(`[data-split-host="${id}"] canvas`).first().boundingBox();
    await page.evaluate((x) => window.__floatModels.holdAt(x, 0), id);
    let picked = null;
    const spots = [];
    for (let gy = 1; gy < 10; gy++) for (let gx = 1; gx < 10; gx++) spots.push([gx / 10, gy / 10]);
    spots.sort((p, q) => Math.hypot(p[0] - 0.5, p[1] - 0.55) - Math.hypot(q[0] - 0.5, q[1] - 0.55));
    for (const [fx, fy] of spots) {
      await page.mouse.click(host.x + host.width * fx, host.y + host.height * fy);
      await page.waitForTimeout(150);
      picked = await page.locator("[data-model-round-desk-part]").getAttribute("data-model-round-desk-part").catch(() => null);
      if (picked && !/chunk|ground|floor|rock|sand/i.test(picked)) break;
    }
    const swatches = await page.locator("[data-part-swatch]").count();
    console.log(JSON.stringify({ picked, partSwatches: swatches }));
    const drag = await page.evaluate(async () => {
      const el = document.querySelector("[data-model-round-desk-colour]");
      if (!el) return null;
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      const costs = [];
      window.__rf.frames = []; window.__rf.commits = 0;
      for (let i = 0; i < 60; i++) {
        const h = Math.round((i / 60) * 255).toString(16).padStart(2, "0");
        const t = performance.now();
        set.call(el, `#${h}40${(255 - i * 4).toString(16).padStart(2, "0")}`);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        costs.push(performance.now() - t);
        await new Promise((r) => requestAnimationFrame(() => r()));
      }
      await new Promise((r) => setTimeout(r, 600));
      const f = [...window.__rf.frames].sort((x, y) => x - y);
      costs.sort((x, y) => x - y);
      return { moves: 60, frames: f.length, p95: Math.round(f[Math.floor(f.length * 0.95)] ?? 0), worst: Math.round(f.at(-1) ?? 0), moveMsMedian: +costs[30].toFixed(2), moveMsWorst: +costs.at(-1).toFixed(2), commits: window.__rf.commits };
    });
    console.log(JSON.stringify({ picker: drag }));
  }
}
console.log(JSON.stringify({ errors: errors.slice(0, 5) }));
await browser.close();
