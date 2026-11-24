#!/usr/bin/env node
/**
 * THE BUILDER AT REST (⚡ PERF, 23 Nov 2026): what the Builder costs while nobody touches it.
 *
 *   node tests/perf-rest.mjs <base url> [seconds=60] [states=closed,dock,manager] [--hidden]
 *
 * Opens the saved board solface, then for each state (Agents dock closed, dock open, the full manager with its orrery)
 * waits 5 s and sits still for <seconds>, reading:
 *   - CPU: CDP Performance.getMetrics deltas (TaskDuration, ScriptDuration, LayoutCount/Duration, RecalcStyleCount/Duration);
 *   - JS heap used at the end;
 *   - timers: every setInterval / setTimeout / requestAnimationFrame callback that fired, by the line that scheduled it,
 *     with its count and the time it took (ranked);
 *   - network: requests per minute, by path;
 *   - paint: a 10 s devtools trace, time in Paint / Layerize / RasterTask / UpdateLayerTree.
 * --hidden: the same with the tab hidden (document.visibilityState "hidden"), to see what runs off-screen.
 * The Helper (127.0.0.1:47821) is a stand-in here: the test browser never reaches J's real one.
 * Prints one JSON line per state.
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const HIDDEN = process.argv.includes("--hidden");
const BASE = (args[0] ?? "https://polio-two.vercel.app").replace(/\/$/, "");
const SECONDS = Number(args[1] ?? 60);
const STATES = (args[2] ?? "closed,dock,manager").split(",");
const HELPER = "http://127.0.0.1:47821";

/* Count each timer callback by where it was scheduled, and how long it ran. */
const INIT = () => {
  const stats = (window.__perfTimers = new Map());
  const now = () => performance.now();
  const site = () => {
    const lines = (new Error().stack ?? "").split("\n").slice(3, 6).map((l) => l.trim().replace(/^at /, "").replace(/\?[^:)]*/, "").replace(/https?:\/\/[^/]+/, ""));
    return lines.find((l) => !/perf|<anonymous>/.test(l)) ?? lines[0] ?? "?";
  };
  const wrap = (kind, fn, where) => function (...a) {
    const t = now();
    try { return typeof fn === "function" ? fn.apply(this, a) : undefined; } finally {
      if (window.__perfOn) { const k = `${kind} ${where}`; const s = stats.get(k) ?? { n: 0, ms: 0 }; s.n++; s.ms += now() - t; stats.set(k, s); }
    }
  };
  const si = window.setInterval, st = window.setTimeout, raf = window.requestAnimationFrame;
  window.setInterval = function (fn, ms, ...r) { return si.call(window, wrap(`interval(${ms ?? 0})`, fn, site()), ms, ...r); };
  window.setTimeout = function (fn, ms, ...r) { return st.call(window, wrap("timeout", fn, site()), ms, ...r); };
  window.requestAnimationFrame = function (fn) { return raf.call(window, wrap("raf", fn, site())); };
};
const HIDE = () => {
  Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true });
  Object.defineProperty(document, "hidden", { get: () => true, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
};

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const chat = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), code: name.toUpperCase(), emoji: "⚡", turns: 2, ...extra });
const FEED = { decisions: [], checks: [], iterations: [], coordinators: [{ ...chat(1, "Coordinator 25", "work", { kind: "coordinator", turns: 9 }), chats: [chat(2, "Perf", "work"), chat(3, "Header", "work"), chat(4, "Bezel", "need"), chat(5, "Rings", "done")] }] };

async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    if (u.pathname.startsWith("/lanes/file/")) return r.fulfill({ status: 200, contentType: "image/png", headers: cors, body: PNG });
    return json({ ok: true });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}

const AT = process.env.PLAYWRIGHT_CHROMIUM;
const browser = await chromium.launch({ ...(AT && existsSync(AT) ? { executablePath: AT } : {}) });
try {
  for (const state of STATES) {
    const ctx = await browser.newContext({ viewport: { width: 1523, height: 1000 } });
    await standIn(ctx, new URL(BASE).origin);
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    await page.addInitScript(INIT);
    await openBoard(page, BASE, "solface");
    await page.waitForTimeout(4000);
    if (state === "dock" || state === "manager") {
      await page.locator("[data-agents-button]").first().click();
      if (state === "manager") {
        await page.locator("[data-agents-manager-open]").click({ timeout: 15000 });
        await page.locator("[data-agents-manager]").waitFor({ timeout: 15000 });
      }
    }
    if (HIDDEN) await page.evaluate(HIDE);
    await page.waitForTimeout(5000);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Performance.enable");
    const m = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
    const reqs = new Map();
    page.on("request", (r) => { const u = new URL(r.url()); const k = `${r.method()} ${u.host === new URL(BASE).host ? "" : u.host}${u.pathname}`; reqs.set(k, (reqs.get(k) ?? 0) + 1); });
    await page.evaluate(() => { window.__perfTimers.clear(); window.__perfOn = true; });
    const a = await m();
    await page.waitForTimeout(SECONDS * 1000);
    const b = await m();
    await page.evaluate(() => { window.__perfOn = false; });
    const timers = await page.evaluate(() => [...window.__perfTimers].map(([k, s]) => ({ k, n: s.n, ms: Math.round(s.ms) })).sort((x, y) => y.ms - x.ms || y.n - x.n).slice(0, 25));
    /* Paint: a 10 s trace. */
    const events = [];
    cdp.on("Tracing.dataCollected", (d) => events.push(...d.value));
    const done = new Promise((ok) => cdp.once("Tracing.tracingComplete", ok));
    await cdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline", transferMode: "ReportEvents" });
    await page.waitForTimeout(10_000);
    await cdp.send("Tracing.end");
    await done;
    const paint = {};
    for (const e of events) if (e.ph === "X" && /^(Paint|Layerize|RasterTask|UpdateLayerTree|PrePaint|Layout|UpdateLayoutTree|FireAnimationFrame|TimerFire|FunctionCall)$/.test(e.name)) paint[e.name] = (paint[e.name] ?? 0) + (e.dur ?? 0) / 1000;
    const per = (k) => Math.round(((b[k] - a[k]) * 1000) / SECONDS);
    console.log(JSON.stringify({
      state, hidden: HIDDEN, base: BASE, seconds: SECONDS,
      cpuMsPerSec: { task: per("TaskDuration"), script: per("ScriptDuration"), layout: per("LayoutDuration"), style: per("RecalcStyleDuration") },
      perSec: { layouts: +((b.LayoutCount - a.LayoutCount) / SECONDS).toFixed(1), styleRecalcs: +((b.RecalcStyleCount - a.RecalcStyleCount) / SECONDS).toFixed(1) },
      heapMB: Math.round(b.JSHeapUsedSize / 1e6), nodes: b.Nodes,
      requestsPerMin: Object.fromEntries([...reqs].sort((x, y) => y[1] - x[1]).map(([k, n]) => [k, +(n * 60 / SECONDS).toFixed(1)])),
      paintMsPer10s: Object.fromEntries(Object.entries(paint).map(([k, v]) => [k, Math.round(v)])),
      timers,
    }));
    await ctx.close();
  }
} finally { await browser.close(); }
