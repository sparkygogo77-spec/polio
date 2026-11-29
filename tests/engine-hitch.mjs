#!/usr/bin/env node
/**
 * ⚙ ENGINE: dropped frames in Play at the screen's rate on the real graphics card: SECS seconds (45) of running,
 * turning and jumping; counts every frame over 25 ms and every long task. PROFILE=1 adds where the time went.
 * Prints; no checks. Skips without J's takes (LanternLive on this PC).
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/engine-hitch.mjs http://localhost:3277
 *
 * Covers: src/features/playtest/PlayStage.ts, src/features/playtest/shaders.ts
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
if (!fs.existsSync("C:/Users/Josh/Documents/LanternLive/creatures/spider/round-1/spider_r1_n4.glb") || !fs.existsSync("C:/Users/Josh/Documents/LanternLive/movement/moon/moon_r3_p1.glb")) { console.log("SKIP: J's takes are not on this PC (LanternLive)"); process.exit(0); }
const BASE = (process.argv[2] ?? "http://localhost:3277").replace(/\/$/, "");
const SECS = Number(process.env.SECS ?? 45);
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-precise-memory-info"] });
const page = await browser.newPage({ viewport: { width: 1700, height: 1100 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const SPIDER = "C:/Users/Josh/Documents/LanternLive/creatures/spider/round-1/spider_r1_n4.glb";
await page.route("**/engine-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(SPIDER) }));
await page.goto(`${BASE}/models?model=${encodeURIComponent("/engine-test/spider.glb")}&name=spider`);
await page.waitForSelector("[data-model-game]", { timeout: 120_000 });
await page.locator("[data-model-game]").click();
await page.waitForFunction(() => !!window.__playtest, null, { timeout: 30_000 });
await page.waitForTimeout(3000);
await page.evaluate(() => { const st = window.__playtest; let t = 0; st.script = { yaw: 0, pitch: 0, forward: true, sprint: true }; window.__turn = setInterval(() => { t += 0.05; st.script = { yaw: t, pitch: Math.sin(t) * 0.3, forward: true, sprint: true, jump: Math.sin(t * 3) > 0.9 }; }, 50); });
const cdp = await page.context().newCDPSession(page);
if (process.env.PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
const out = await page.evaluate((secs) => new Promise((res) => {
  const slow = [], tasks = [], heap = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) tasks.push([Math.round(e.startTime - t0), Math.round(e.duration)]); }).observe({ entryTypes: ["longtask"] });
  let last = performance.now(), n = 0; const t0 = last;
  const f = (now) => { n++; const d = now - last; if (d > 25) slow.push([Math.round(now - t0), Math.round(d)]); last = now; if (n % 60 === 0 && performance.memory) heap.push(Math.round(performance.memory.usedJSHeapSize / 1e5) / 10); if (now - t0 < secs * 1000) requestAnimationFrame(f); else res({ frames: n, fps: Math.round(n / secs), slow, tasks, heap: heap.join(" ") }); };
  requestAnimationFrame(f);
}), SECS);
if (process.env.PROFILE) {
  const { profile } = await cdp.send("Profiler.stop");
  const self = new Map(); const dt = profile.timeDeltas; const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = byId.get(id); const k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").slice(-2).join("/").slice(-60)}:${n.callFrame.lineNumber}`; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0) / 1000); });
  const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 32);
  for (const [k, v] of top) console.log(v.toFixed(0).padStart(6), "ms", k);
}
out.slow = out.slow.length + " slow frames, worst " + Math.max(0, ...out.slow.map((x) => x[1])); out.tasks = out.tasks.length + " long tasks, worst " + Math.max(0, ...out.tasks.map((x) => x[1]));
console.log(JSON.stringify(out));
console.log("errors", errors.slice(0, 3));
await browser.close();
