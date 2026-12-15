#!/usr/bin/env node
/**
 * ⚡ SANDPERF probe: the main sandbox (the model view's world) against the old one (Play's block world, and its
 * 🕷 Creatures room), same page size, same crab, then five creatures. Prints one JSON line per case.
 *
 *   CHROMIUM_ARGS="--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist" node --import ../shared/pw-args.mjs tests/sandperf-probe.mjs http://localhost:3638 [main|old|both]
 *
 * Counts every WebGL draw call and triangle per animation frame (all canvases), the frame times, and the page's
 * script / style / layout time per frame (CDP Performance.getMetrics deltas).
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3638").replace(/\/$/, "");
const WHICH = process.argv[3] ?? "both";
const SECS = Number(process.env.SECS ?? 10);
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CRAB = take("crab5_stilt", "creatures/spidercrab/takes_r5/crab5_stilt.glb");
const FIVE = [
  take("kraken_t6", "creatures/kraken/kraken_t6.glb"),
  take("spider_orb", "creatures/spider/orb/spider_orb.glb"),
  take("titanoboa_r1_t1", "creatures/titanoboa/titanoboa_r1_t1.glb"),
  take("mammoth_r3_t4", "creatures/mammoth/mammoth_r3_t4.glb"),
];
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 1_500_000);

/* Counts draws per rAF tick, for every WebGL context on the page. */
const COUNTER = () => {
  const s = { calls: 0, tris: 0, ticks: [], on: false };
  window.__perf = s;
  for (const P of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype].filter(Boolean)) {
    for (const [fn, inst] of [["drawElements", false], ["drawArrays", false], ["drawElementsInstanced", true], ["drawArraysInstanced", true]]) {
      const was = P[fn]; if (!was) continue;
      P[fn] = function (mode, a, b, c, d) {
        s.calls++;
        const n = fn.startsWith("drawArrays") ? b : a;
        const k = inst ? (fn.startsWith("drawArrays") ? c : d) : 1;
        if (mode === 4) s.tris += (n / 3) * (k || 1);
        return was.apply(this, arguments);
      };
    }
  }
  const loop = (t) => { if (s.on) s.ticks.push([t, s.calls, s.tris]); s.calls = 0; s.tris = 0; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  /* Which React components render, counted per commit (a stand-in devtools hook). */
  s.renders = {};
  let fid = 0;
  const nameOf = (f) => { const t = f.type; return typeof t === "function" ? t.displayName || t.name || "anon" : t && typeof t === "object" ? (t.displayName || t.render?.name || t.type?.name || null) : null; };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, renderers: new Map(), inject() { return ++fid; }, onScheduleFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
    onCommitFiberRoot(_id, root) {
      /* A component rendered since the last commit when its props or state object is not the one seen then (kept
         per fiber pair, so stale copies in untouched subtrees do not count). */
      const seen = (s.seen ??= new WeakMap());
      s.commits = (s.commits ?? 0) + (s.on ? 1 : 0);
      const walk = (f) => {
        for (let c = f; c; c = c.sibling) {
          const n = nameOf(c);
          if (n) {
            const key = seen.has(c) ? c : c.alternate && seen.has(c.alternate) ? c.alternate : c;
            const was = seen.get(key);
            if (s.on && was && (was[0] !== c.memoizedProps || was[1] !== c.memoizedState)) {
              s.renders[n] = (s.renders[n] ?? 0) + 1;
              if (was[0] === c.memoizedProps) s.renders["STATE " + n] = (s.renders["STATE " + n] ?? 0) + 1;
            }
            seen.set(key, [c.memoizedProps, c.memoizedState]);
          }
          if (c.child) walk(c.child);
        }
      };
      walk(root.current.child);
    },
  };
};

async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message.slice(0, 160)));
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    try {
      const r = await route.fetch({ headers: { ...route.request().headers(), origin: "https://polio-two.vercel.app" } });
      await route.fulfill({ response: r, headers: { ...r.headers(), "access-control-allow-origin": "*" } });
    } catch { await route.abort(); }
  });
  await page.addInitScript(COUNTER);
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => localStorage.clear());
  await seedBoard(page, readBoard("pst"));
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 300_000 });
  await page.evaluate(() => window.__home?.leave?.());
  await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
  await page.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  return { page, cdp, ctx };
}

const metrics = async (cdp) => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : null; };

async function measure(label, { page, cdp }, extra) {
  await page.waitForTimeout(4000);
  const m0 = await metrics(cdp);
  if (process.env.PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 }); await cdp.send("Profiler.start"); }
  await page.evaluate(() => { window.__perf.ticks = []; window.__perf.renders = {}; window.__perf.commits = 0; window.__perf.on = true; });
  await page.waitForTimeout(SECS * 1000);
  const ticks = await page.evaluate(() => { window.__perf.on = false; return window.__perf.ticks; });
  const m1 = await metrics(cdp);
  if (process.env.RENDERS) { const r = await page.evaluate(() => ({ COMMITS: window.__perf.commits, ...window.__perf.renders })); console.log(JSON.stringify({ renders: label, top: Object.entries(r).filter(([k]) => !process.env.ONLYSTATE || k.startsWith("STATE")).sort((a, b) => b[1] - a[1]).slice(0, 25) })); }
  if (process.env.PROFILE) {
    const { profile } = await cdp.send("Profiler.stop");
    const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
    const dt = (profile.endTime - profile.startTime) / 1000 / Math.max(1, profile.samples.length);
    for (const s of profile.samples) { const n = byId.get(s); const cf = n.callFrame; const k = `${cf.functionName || "(anon)"} ${cf.url.split("/").slice(-2).join("/").split("?")[0]}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + dt); }
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => `${(v / Math.max(1, ticks.length)).toFixed(2)}ms/frame ${k}`);
    console.log(JSON.stringify({ profile: label, top }));
    /* ⚡ SANDPERF2: who calls updateMatrixWorld (its whole time, children included, by the first caller outside three). */
    const kids = new Map(profile.nodes.map((n) => [n.id, n.children ?? []]));
    const parent = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const hits = new Map(); for (const s of profile.samples) hits.set(s, (hits.get(s) ?? 0) + 1);
    const total = (id) => (hits.get(id) ?? 0) + kids.get(id).reduce((a, c) => a + total(c), 0);
    const umw = new Map();
    for (const n of profile.nodes) {
      if (n.callFrame.functionName !== "updateMatrixWorld") continue;
      let p = parent.get(n.id); if (p && byId.get(p).callFrame.functionName === "updateMatrixWorld") continue;
      while (p && /three\.core|three\.module/.test(byId.get(p).callFrame.url)) p = parent.get(p);
      const cf = p ? byId.get(p).callFrame : { functionName: "?", url: "", lineNumber: -1 };
      const k = `${cf.functionName || "(anon)"} ${cf.url.split("/").slice(-2).join("/").split("?")[0]}:${cf.lineNumber + 1}`;
      umw.set(k, (umw.get(k) ?? 0) + total(n.id) * dt);
    }
    console.log(JSON.stringify({ updateMatrixWorldBy: label, top: [...umw].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${(v / Math.max(1, ticks.length)).toFixed(2)}ms/frame ${k}`) }));
  }
  const gaps = ticks.slice(1).map((t, i) => t[0] - ticks[i][0]);
  const drawn = ticks.filter((t) => t[1] > 0);
  const frames = ticks.length || 1;
  const per = (k) => +(((m1[k] - m0[k]) * 1000) / frames).toFixed(2);
  const out = {
    case: label, seconds: SECS, ticks: ticks.length, drawnFrames: drawn.length,
    fps: +(ticks.length / SECS).toFixed(1),
    frameMs: { median: +pct(gaps, 0.5)?.toFixed(1), p95: +pct(gaps, 0.95)?.toFixed(1) },
    callsPerDrawn: drawn.length ? Math.round(drawn.reduce((s, t) => s + t[1], 0) / drawn.length) : 0,
    trisPerDrawn: drawn.length ? Math.round(drawn.reduce((s, t) => s + t[2], 0) / drawn.length) : 0,
    msPerTick: { script: per("ScriptDuration"), style: per("RecalcStyleDuration"), layout: per("LayoutDuration"), task: per("TaskDuration") },
    heapMB: +(m1.JSHeapUsedSize / 1e6).toFixed(0), nodes: m1.Nodes, layoutCount: m1.LayoutCount - m0.LayoutCount, styleCount: m1.RecalcStyleCount - m0.RecalcStyleCount,
    ...(await page.evaluate(extra ?? (() => ({})))),
  };
  console.log(JSON.stringify(out));
  return out;
}

const mainInfo = () => {
  const fm = window.__floatModels; const id = window.__sp;
  const e = fm.engine?.(id); const l = fm.shadeLook?.(id);
  return { engine: e && { calls: e.calls, ratio: e.ratio, sun: e.sun }, worldSize: fm.worldSizeOf?.(id) ?? null, look: l && { quality: l.quality, ms: l.ms } };
};

if (WHICH === "main" || WHICH === "both") {
  const p = await newPage();
  const id = await p.page.evaluate((l) => (window.__sp = window.__floatModels.sandbox(l)), [CRAB]);
  await p.page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s?.mainAt ? true : null; }, id, { timeout: 300_000, polling: 1000 });
  await measure("main · 1 creature", p, mainInfo);
  if (process.env.ONE) { await p.ctx.close(); clearTimeout(watchdog); await browser.close(); process.exit(0); }
  for (const t of FIVE) await p.page.evaluate((m) => window.__floatModels.sandboxAdd(m), t);
  await p.page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 4 && s.guests.every((g) => g.clips?.length >= 0 && g.at) ? true : null; }, id, { timeout: 600_000, polling: 2000 }).catch(() => console.error("guests not all in"));
  await measure("main · 5 creatures", p, mainInfo);
  await p.ctx.close();
}

if (WHICH === "old") { console.log("old Play's own world is retired (SANDFACE, 13 Dec): nothing to measure"); }
if (false) {
  const p = await newPage();
  const id = await p.page.evaluate((l) => (window.__sp = window.__floatModels.sandbox(l)), [CRAB]);
  await p.page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s?.mainAt ? true : null; }, id, { timeout: 300_000, polling: 1000 });
  await p.page.locator(`[data-float-model="${id}"] [data-model-game]`).first().click();
  await p.page.locator(`[data-float-model="${id}"] [data-model-old-world]`).first().click({ timeout: 20_000 });
  await p.page.waitForFunction(() => window.__playtest?.take ? true : null, null, { timeout: 300_000, polling: 1000 });
  await p.page.waitForTimeout(6000);
  const oldInfo = () => { const s = window.__playtest; return { engine: s?.engineStats?.() ?? null }; };
  await measure("old Play · 1 creature (the take)", p, oldInfo);
  await p.page.keyboard.press("Escape");
  await p.page.locator("[data-creatures-open]").first().click({ timeout: 20_000 });
  await p.page.waitForFunction(() => window.__creatures?.stage ? true : null, null, { timeout: 120_000, polling: 1000 });
  await p.page.evaluate(async (list) => { for (const m of list) await window.__creatures.stage.addModel(m.url, m.name).catch(() => {}); }, [CRAB, ...FIVE]);
  const crInfo = () => { const s = window.__creatures?.stage; const r = s?.renderer; return { creatures: { calls: r?.info.render.calls, tris: r?.info.render.triangles, textures: r?.info.memory.textures, geometries: r?.info.memory.geometries, shadow: r?.shadowMap.enabled, ratio: r?.getPixelRatio() } }; };
  await measure("old Creatures room · 5 creatures (+its spider)", p, crInfo);
  await p.ctx.close();
}
clearTimeout(watchdog);
await browser.close();
