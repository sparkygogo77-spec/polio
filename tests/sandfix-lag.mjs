#!/usr/bin/env node
/**
 * 🧹 SANDFIX lag probe: frame cost of the sandbox with 1..N creatures. For each set it prints main-thread busy time per
 * second (CDP Performance.getMetrics: ScriptDuration, LayoutDuration, RecalcStyleDuration, TaskDuration), rAF fps, loop
 * turns, draw calls, and (for the last set) a one-by-one "who costs most" by removing each guest.
 *
 *   node --import ../shared/pw-args.mjs tests/sandfix-lag.mjs http://localhost:3444 [setName]
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3444").replace(/\/$/, "");
const ONLY = process.argv[3] ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Performance.enable");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
const src = (p) => ({ name: p.split("/").pop().replace(/\.glb$/, ""), url: H + encodeURIComponent(p), ext: "glb" });

const SETS = {
  one: ["creatures/spider/orb/spider_orb.glb"],
  three: ["creatures/spider/orb/spider_orb.glb", "creatures/mammoth/mammoth_r3_t1.glb", "creatures/mammoth/mammoth_r2_t1.glb"],
  five: ["creatures/spider/orb/spider_orb.glb", "creatures/mammoth/mammoth_r3_t1.glb", "creatures/croc/croc_r1_t1.glb", "creatures/titanoboa/titanoboa_r1_t1.glb", "creatures/spidercrab/crab2_spidercrab.glb"],
};
const measure = async (id, ms = 5000) => {
  await page.waitForTimeout(1500);
  const m0 = await metrics(), e0 = await F("engine", id).catch(() => null);
  const fps = await page.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); }), ms);
  const m1 = await metrics(), e1 = await F("engine", id).catch(() => null);
  const dt = m1.Timestamp - m0.Timestamp, per = (k) => +(((m1[k] - m0[k]) / dt) * 1000).toFixed(0);
  return { fps: +fps.toFixed(1), busyMsPerS: per("TaskDuration"), scriptMsPerS: per("ScriptDuration"), layoutMsPerS: per("LayoutDuration"), styleMsPerS: per("RecalcStyleDuration"), ticks: e0 && e1 ? e1.ticks - e0.ticks : null, frames: e0 && e1 ? e1.drawn - e0.drawn : null, calls: e1?.calls ?? null, shadowDraws: e0 && e1 ? e1.sun.shadowDraws - e0.sun.shadowDraws : null, heapMB: Math.round(m1.JSHeapUsedSize / 1e6) };
};
for (const [set, files] of Object.entries(SETS)) {
  if (ONLY && ONLY !== set) continue;
  const [first, ...rest] = files.map(src);
  const id = await F("sandbox", [first, ...rest]);
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt && s.guests && Object.keys(s.guests).length >= 0; }, id, { timeout: 300_000, polling: 1000 });
  await page.waitForTimeout(8000);
  console.log(set, JSON.stringify(await measure(id)));
  await F("pause", id, true);
  if (process.env.PAUSE) await F("pause", id, true);
  if (process.env.DT) {
    await page.evaluate(() => { window.__dt = {}; });
    await page.waitForTimeout(3000);
    console.log("DIRTY while paused", JSON.stringify(await page.evaluate(() => window.__dt), null, 1)); const fs = await F("fightState", id); console.log("fight", JSON.stringify({ waves: fs.waves, shake: fs.shakeNow, rings: fs.rings ?? Object.keys(fs) }));
  }
  if (process.env.PROF) {
    await cdp.send("Profiler.enable"); await cdp.send("Profiler.start");
    await page.waitForTimeout(5000);
    const { profile } = await cdp.send("Profiler.stop");
    const self = new Map(); const dts = profile.timeDeltas; const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((sid, i) => { const cf = byId.get(sid).callFrame; const k = `${cf.functionName || "(anon)"} ${cf.url.slice(-60)}:${cf.lineNumber}`; self.set(k, (self.get(k) ?? 0) + (dts[i] ?? 0)); });
    /* inclusive time per function (children summed up the tree), only our own code and React/three entry points */
    const parent = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const incl = new Map();
    profile.samples.forEach((sid, i) => { const seen = new Set(); for (let n = sid; n !== undefined; n = parent.get(n)) { const cf = byId.get(n).callFrame; const k = `${cf.functionName || "(anon)"} ${cf.url.replace(/^.*webpack-internal:\/\/\/\(app-pages-browser\)\/\.\//, "").slice(-55)}:${cf.lineNumber}`; if (seen.has(k)) continue; seen.add(k); incl.set(k, (incl.get(k) ?? 0) + (dts[i] ?? 0)); } });
    console.log("INCLUSIVE (ms over 5 s)");
    [...incl.entries()].filter(([k]) => /src\/|three\.module|react-dom/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 45).forEach(([k, v]) => console.log((v / 1000).toFixed(0).padStart(6), k));
    const tot = [...self.values()].reduce((a, b) => a + b, 0);
    console.log("PROFILE self time (total ms " + (tot / 1000).toFixed(0) + ")");
    [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).forEach(([k, v]) => console.log((v / 1000).toFixed(0).padStart(6), k));
  }
  console.log(set, "paused", JSON.stringify(await measure(id, 3000)));
  await F("pause", id, false);
}
console.log("errors", errors.slice(0, 3));
await browser.close();
