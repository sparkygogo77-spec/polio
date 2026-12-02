#!/usr/bin/env node
/**
 * 🔮 FABLEVIEW profile: where the time goes while a sandbox opens and while it runs (a probe, not a test).
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/fableview-profile.mjs [base] [open|run]
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3362").replace(/\/$/, "");
const WHAT = process.argv[3] ?? "open";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const browser = await chromium.launch();
setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 840_000);
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 200)));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => !!window.__home || !!window.__floatModels, null, { timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(3000);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const cdp = await page.context().newCDPSession(page);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
const report = (profile, label, ms) => {
  const self = new Map();
  const dt = profile.timeDeltas, ids = profile.samples, byId = new Map(profile.nodes.map((n) => [n.id, n]));
  let total = 0;
  for (let i = 0; i < ids.length; i++) {
    const n = byId.get(ids[i]); const f = n.callFrame; const d = dt[i] / 1000; total += d;
    const k = `${f.functionName || "(anon)"} ${f.url.split("/").slice(-2).join("/").split("?")[0]}:${f.lineNumber}`;
    self.set(k, (self.get(k) ?? 0) + d);
  }
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 28).map(([k, v]) => `${Math.round(v)} ms  ${k}`);
  console.log(`== ${label}: wall ${ms} ms, sampled ${Math.round(total)} ms`); console.log(top.join("\n"));
};
const models = [take("spidercrab_clips", "creatures/spidercrab/spidercrab_clips.glb"), take("titanoboa_r1_t1", "creatures/titanoboa/titanoboa_r1_t1.glb")];
let t = Date.now();
if (WHAT === "open") await cdp.send("Profiler.start");
const id = await F("sandbox", models);
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 600_000, polling: 100 });
const ready = Date.now() - t;
/* The first frames with both creatures in: not waiting on programs, and three more frames drawn since. */
const d0 = (await F("warmState", id).catch(() => null))?.drawn ?? null;
if (d0 !== null) await page.waitForFunction(([i, d]) => { const w = window.__floatModels.warmState(i); return w && !w.warming && w.drawn >= d + 3; }, [id, d0], { timeout: 600_000, polling: 50 });
else await page.waitForTimeout(1500);
console.log("ready", ready, "ms; drawn", Date.now() - t, "ms; warm", JSON.stringify(await F("warmState", id).catch(() => null)));
const longest = await page.evaluate(() => new Promise((res) => { let worst = 0, last = performance.now(), n = 0; const f = (t) => { worst = Math.max(worst, t - last); last = t; if (++n < 120) requestAnimationFrame(f); else res(Math.round(worst)); }; requestAnimationFrame(f); }));
console.log("worst frame gap in the next 120 frames", longest, "ms");
if (WHAT === "open") report((await cdp.send("Profiler.stop")).profile, "sandbox open (spider crab + titanoboa)", Date.now() - t);
else {
  await page.waitForTimeout(4000);
  t = Date.now();
  await cdp.send("Profiler.start");
  await page.waitForTimeout(10_000);
  report((await cdp.send("Profiler.stop")).profile, "sandbox running 10 s", Date.now() - t);
}
console.log("memory", JSON.stringify(await F("memory").catch(() => null))?.slice(0, 400));
await browser.close();
process.exit(0);
