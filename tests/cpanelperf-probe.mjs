#!/usr/bin/env node
/**
 * ⚡ CPANELPERF probe: what the C-Panel costs the workspace (J, 1 Dec 2026: "opening the C-Panel in the Builder is
 * massively impacting my performance for the viewing in my workspace"). Prints; no checks.
 *
 * The Builder with a floating 3D model on the board, measured for MS ms with the C-Panel shut, then open:
 * frame gaps (rAF), main-thread time by kind (CDP Performance metrics: script, style, layout, task), DOM mutations
 * per second, running animations by name, and (with --profile) the top self-time functions.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/cpanelperf-probe.mjs http://localhost:3304 [--gpu] [--profile]
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3304").replace(/\/$/, "");
const GPU = process.argv.includes("--gpu");
const PROFILE = process.argv.includes("--profile");
const MS = Number(process.env.MS ?? 6000);

function glb() {
  const s = 0.6, h = 1.3, t = [0, h, 0], a = [-s, 0, s], b = [s, 0, s], c = [s, 0, -s], d = [-s, 0, -s];
  const tris = [[a, b, t], [b, c, t], [c, d, t], [d, a, t], [a, d, c], [a, c, b]];
  const pos = [], nor = [];
  for (const [p, q, r] of tris) {
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    for (const x of [p, q, r]) { pos.push(...x); nor.push(n[0] / l, n[1] / l, n[2] / l); }
  }
  const count = pos.length / 3;
  const P = Buffer.from(new Float32Array(pos).buffer), N = Buffer.from(new Float32Array(nor).buffer);
  const bin = Buffer.concat([P, N]);
  const min = [0, 1, 2].map((k) => Math.min(...pos.filter((_, i) => i % 3 === k)));
  const max = [0, 1, 2].map((k) => Math.max(...pos.filter((_, i) => i % 3 === k)));
  const json = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.25, 0.55, 0.95, 1] } }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: P.length }, { buffer: 0, byteOffset: P.length, byteLength: N.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count, type: "VEC3", min, max }, { bufferView: 1, componentType: 5126, count, type: "VEC3" }],
  };
  let js = Buffer.from(JSON.stringify(json));
  if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - (js.length % 4), 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c0 = Buffer.alloc(8); c0.writeUInt32LE(js.length, 0); c0.writeUInt32LE(0x4e4f534a, 4);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(bin.length, 0); c1.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c0, js, c1, bin]).toString("base64");
}

const args = GPU ? ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ headless: true, args });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.evaluate(() => { localStorage.removeItem("polio.float-models.v1"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.locator("[data-board-tool]").waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  if (await page.locator("[data-agents-left]").count()) { await page.locator("[data-agents-key]").first().click(); await page.waitForTimeout(800); }
  const frame = await page.locator("[data-frame]").first().boundingBox();
  await page.evaluate(({ b64, x, y }) => {
    const dt = new DataTransfer();
    dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], "probe_take1.glb", { type: "model/gltf-binary" }));
    const el = document.elementFromPoint(x, y);
    el.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }));
    el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }));
  }, { b64: glb(), x: frame.x + 300, y: frame.y + 300 });
  const model = await page.waitForFunction(() => document.querySelectorAll("[data-float-model][data-float-ready]").length >= 1, null, { timeout: 30000 }).then(() => true).catch(() => false);
  console.log(`model floating: ${model}`);

  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const measure = async (label) => {
    await page.waitForTimeout(3000);
    if (PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 }); await cdp.send("Profiler.start"); }
    const m0 = await metrics();
    const res = await page.evaluate((ms) => new Promise((done) => {
      let muts = 0, attrs = 0, inPanel = 0;
      const mo = new MutationObserver((list) => { for (const r of list) { muts++; if (r.type === "attributes") attrs++; if (r.target instanceof Element ? r.target.closest("[data-agents-left]") : r.target.parentElement?.closest("[data-agents-left]")) inPanel++; } });
      mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      const gaps = []; let last = performance.now(); const t0 = last;
      const f = () => { const now = performance.now(); gaps.push(now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else {
        mo.disconnect(); gaps.sort((a, b) => a - b);
        const anims = {}; for (const a of document.getAnimations()) { if (a.playState !== "running") continue; const n = a.animationName ?? a.transitionProperty ?? a.constructor.name; const el = a.effect?.target; const where = el?.closest?.("[data-agents-left]") ? "panel" : "else"; const k = `${where}:${n}`; anims[k] = (anims[k] ?? 0) + 1; }
        done({ fps: Math.round(gaps.length / ((now - t0) / 1000)), p50: +gaps[Math.floor(gaps.length * 0.5)].toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), worst: +gaps[gaps.length - 1].toFixed(1), mutsPerSec: Math.round(muts / (ms / 1000)), panelMutsPerSec: Math.round(inPanel / (ms / 1000)), nodes: document.getElementsByTagName("*").length, panelNodes: document.querySelector("[data-agents-left]")?.getElementsByTagName("*").length ?? 0, anims });
      } };
      requestAnimationFrame(f);
    }), MS);
    const m1 = await metrics();
    const per = (k) => +(((m1[k] - m0[k]) * 1000) / (MS / 1000)).toFixed(1);
    const main = { scriptMsPerSec: per("ScriptDuration"), styleMsPerSec: per("RecalcStyleDuration"), layoutMsPerSec: per("LayoutDuration"), taskMsPerSec: per("TaskDuration"), styleRecalcsPerSec: Math.round((m1.RecalcStyleCount - m0.RecalcStyleCount) / (MS / 1000)), layoutsPerSec: Math.round((m1.LayoutCount - m0.LayoutCount) / (MS / 1000)), heapMB: Math.round(m1.JSHeapUsedSize / 1e6) };
    console.log(`\n== ${label}\n` + JSON.stringify({ ...res, anims: undefined }) + "\n" + JSON.stringify(main) + "\nrunning animations: " + JSON.stringify(res.anims));
    if (PROFILE) {
      const { profile } = await cdp.send("Profiler.stop");
      const self = new Map(); const byId = new Map(profile.nodes.map((n) => [n.id, n]));
      const dt = profile.timeDeltas; const counts = new Map();
      profile.samples.forEach((id, i) => counts.set(id, (counts.get(id) ?? 0) + (dt[i] ?? 0)));
      for (const [id, us] of counts) { const n = byId.get(id); const cf = n.callFrame; if (["(idle)", "(program)", "(garbage collector)"].includes(cf.functionName) && cf.url === "") { self.set(cf.functionName, (self.get(cf.functionName) ?? 0) + us); continue; } const k = `${cf.functionName || "(anon)"} ${cf.url.split("/").pop()}:${cf.lineNumber}`; self.set(k, (self.get(k) ?? 0) + us); }
      console.log("top self time (ms over the window):"); [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([k, us]) => console.log(`  ${(us / 1000).toFixed(0).padStart(6)}  ${k}`));
    }
  };
  await measure("C-Panel shut");
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left]").waitFor({ timeout: 15000 });
  await measure("C-Panel open");
  if (process.argv.includes("--literal")) {
    await page.evaluate(() => {
      const p = getComputedStyle(document.documentElement).getPropertyValue("--nebula-period").trim() || "180px";
      const s = document.createElement("style");
      s.textContent = `@keyframes molten-drift{from{transform:translate3d(0,0,0)}to{transform:translate3d(${p},0,0)}}@keyframes molten-ebb{from{transform:translate3d(0,0,0)}to{transform:translate3d(calc(-1.7 * ${p}),0,0)}}`;
      document.head.appendChild(s); window.__p = p;
    });
    console.log("period", await page.evaluate(() => window.__p));
    await measure("C-Panel open, keyframes with a literal period (experiment)");
  }
  if (process.argv.includes("--byname")) {
    for (const name of ["molten-swell", "molten-drift", "molten-ebb"]) {
      await page.evaluate((name) => { for (const a of document.getAnimations()) { const t = a.effect?.target; if (!t?.closest?.("[data-agents-left]")) continue; if (a.animationName === name) a.pause(); else a.play(); } }, name);
      await measure(`C-Panel open, only ${name} paused (experiment)`);
    }
  }
  if (process.argv.includes("--split")) {
    await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.target?.closest?.("[data-agents-left]")) a.pause(); });
    await measure("C-Panel open, its animations paused (experiment)");
  }
} finally {
  await browser.close();
}
