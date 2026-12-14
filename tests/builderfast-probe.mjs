#!/usr/bin/env node
/**
 * ⚡ BUILDERFAST probe: what the Builder costs while nobody touches it, page by page (prints, no checks).
 *
 *   PW_DEV=3767 node --import ../shared/pw-args.mjs tests/builderfast-probe.mjs http://localhost:3767 [secs=12] [states] [--profile]
 *   states: home,cpanel,sandbox,showcase,under (a page over Home), each also with the tab hidden (home-hidden, …)
 *
 * `cpu` is what the whole test browser used (every process, % of one core: `SystemInfo.getProcessInfo`), so drawing counts too;
 * `main` is the page's own thread, ms a second. `timers` and `raf` name who ran, by the line that asked for it.
 * The Helper's answers are read once from J's real one (reads only) and kept in BF_CACHE, so a run before and a run after
 * a change see the same chats, at the same time of day.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const BASE = (args[0] ?? "http://localhost:3767").replace(/\/$/, "");
const SECS = Number(args[1] ?? 12);
const STATES = (args[2] ?? "home,cpanel,sandbox,showcase,under,home-hidden,cpanel-hidden,sandbox-hidden").split(",");
const PROFILE = process.argv.includes("--profile");
const CACHE = process.env.BF_CACHE;
const HELPER = "http://127.0.0.1:47821";
if (CACHE) fs.mkdirSync(CACHE, { recursive: true });

/* The time the Helper's answers were kept: the page's clock starts there every run. */
const stampAt = CACHE && join(CACHE, "at.txt");
if (stampAt && !fs.existsSync(stampAt)) fs.writeFileSync(stampAt, String(Date.now()));
const SHIFT = stampAt ? Number(fs.readFileSync(stampAt, "utf8")) - Date.now() : 0;

const INIT = (shift) => {
  if (shift) {
    const D = Date;
    const F = function (...a) { return new.target ? (a.length ? new D(...a) : new D(D.now() + shift)) : new D(D.now() + shift).toString(); };
    F.prototype = D.prototype; F.now = () => D.now() + shift; F.parse = D.parse; F.UTC = D.UTC; window.Date = F;
  }
  const bf = (window.__bf = { on: false, by: new Map(), commits: 0, muts: new Map(), gl: 0 });
  const site = () => (new Error().stack ?? "").split("\n").slice(3, 9).map((l) => l.trim().replace(/^at /, "").replace(/webpack-internal:\/\/\/(\(.*?\)\/)?\.\//, "").replace(/https?:\/\/[^/]+/, ""))
    .find((l) => !/node_modules|<anonymous>/.test(l)) ?? "library";
  const wrap = (kind, fn, where) => function (...a) {
    const t = performance.now();
    try { return typeof fn === "function" ? fn.apply(this, a) : undefined; } finally {
      if (bf.on) { const k = `${kind} ${where}`; const s = bf.by.get(k) ?? { n: 0, ms: 0 }; s.n++; s.ms += performance.now() - t; bf.by.set(k, s); }
    }
  };
  const si = window.setInterval, st = window.setTimeout, raf = window.requestAnimationFrame;
  window.setInterval = function (fn, ms, ...r) { return si.call(window, wrap(`every ${ms ?? 0}`, fn, site()), ms, ...r); };
  window.setTimeout = function (fn, ms, ...r) { return st.call(window, wrap("timeout", fn, site()), ms, ...r); };
  window.requestAnimationFrame = function (fn) { return raf.call(window, wrap("raf", fn, site())); };
  for (const k of ["drawElements", "drawArrays"]) for (const P of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!P) continue; const o = P.prototype[k]; P.prototype[k] = function (...a) { if (bf.on) bf.gl++; return o.apply(this, a); };
  }
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject() { return 1; }, onCommitFiberRoot() { if (bf.on) bf.commits++; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {}, checkDCE() {}, isDisabled: false };
  document.addEventListener("DOMContentLoaded", () => {
    const name = (e) => { for (let n = e, i = 0; n && i < 8; n = n.parentElement, i++) { const a = [...(n.attributes ?? [])].find((x) => x.name.startsWith("data-") && !/state|slot|ctx/.test(x.name)); if (a) return a.name; } return e?.nodeName ?? "?"; };
    new MutationObserver((l) => { if (bf.on) for (const m of l) { const k = `${name(m.target.nodeType === 1 ? m.target : m.target.parentElement)} ${m.attributeName ?? m.type}`; bf.muts.set(k, (bf.muts.get(k) ?? 0) + 1); } }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
  });
};
const HIDE = () => {
  Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true });
  Object.defineProperty(document, "hidden", { get: () => true, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
};

async function helper(route) {
  const r = route.request(), m = r.method(), cors = { "access-control-allow-origin": new URL(BASE).origin, "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-allow-private-network": "true" };
  if (m === "OPTIONS") return route.fulfill({ status: 204, headers: cors, body: "" });
  /* The Helper holds this one open until a chat presses something; answered at once, the page asks again thousands of times. */
  if (m === "GET" && /\/drive\/next/.test(route.request().url())) return;
  if (m !== "GET") return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: "{}" });
  const u = new URL(r.url()); for (const k of ["t", "at", "now", "_"]) u.searchParams.delete(k);
  const f = CACHE && join(CACHE, createHash("sha1").update(u.href).digest("hex"));
  try {
    if (!f || !fs.existsSync(f)) {
      const x = await fetch(r.url(), { headers: { Origin: "https://polio-two.vercel.app" }, signal: AbortSignal.timeout(180_000) });
      const body = Buffer.from(await x.arrayBuffer()), type = x.headers.get("content-type") ?? "application/octet-stream";
      if (!f) return route.fulfill({ status: x.status, headers: cors, contentType: type, body });
      fs.writeFileSync(f, body); fs.writeFileSync(f + ".json", JSON.stringify({ status: x.status, type, url: u.href }));
    }
    const h = JSON.parse(fs.readFileSync(f + ".json", "utf8"));
    return route.fulfill({ status: h.status, headers: cors, contentType: h.type, body: fs.readFileSync(f) });
  } catch { return route.abort().catch(() => {}); }
}

const browser = await chromium.launch({});
/* BF_START=<port>: this folder's production build is served only while the probe has its turn (a server that waits in line is stopped). */
let server = null;
if (process.env.BF_START) {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", process.env.BF_START], { stdio: "ignore", windowsHide: true });
  for (let i = 0; i < 90; i++) { if (await fetch(`${BASE}/api/version`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
}
process.on("exit", () => server?.kill());
const sys = await browser.newBrowserCDPSession();
const cpu = async () => (await sys.send("SystemInfo.getProcessInfo")).processInfo.reduce((s, p) => s + p.cpuTime, 0);
const H = `${HELPER}/projects/model?project=lanterns&path=`;
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const open = {
  async home(page) { await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 240_000 }); await page.locator("[data-hub-rings]").waitFor({ timeout: 120_000 }).catch(() => console.log("no ring")); },
  async cpanel(page) {
    await openBoard(page, BASE, "solface");
    await page.evaluate(() => window.__home?.leave?.());
    await page.waitForTimeout(1500);
    if (!(await page.locator("[data-agents-left]").count())) await page.locator("[data-agents-key]").first().click({ timeout: 300_000 });
    await page.locator("[data-agents-left]").waitFor({ timeout: 60_000 });
  },
  async sandbox(page) {
    await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 240_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.__home?.leave?.());
    await page.waitForFunction(() => !!window.__floatModels?.sandbox, null, { timeout: 180_000 });
    const id = await page.evaluate((t) => window.__floatModels.sandbox(t), [take("spider_clips", "creatures/spider/clips/spider_clips.glb"), take("croc_r1_t1", "creatures/croc/croc_r1_t1.glb")]);
    await page.waitForFunction((i) => window.__floatModels.sandboxState(i)?.mainAt, id, { timeout: 700_000, polling: 1000 });
  },
  async showcase(page) { await page.goto(`${BASE}/showcase`, { waitUntil: "load", timeout: 240_000 }); },
  async under(page) { await open.home(page); await page.evaluate(() => localStorage.setItem("polio.workspace.pages", JSON.stringify({ tabs: [{ path: "/showcase", title: "Showcase" }], active: "/showcase", shown: true }))); await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" }); await page.locator("[data-workspace-page]").waitFor({ timeout: 120_000 }); },
};

try {
  for (const state of STATES) {
    const [name, hidden] = state.split("-");
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    try {
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.log("PAGEERROR", String(e.message).slice(0, 200)));
      page.setDefaultTimeout(120_000);
      await page.addInitScript(INIT, SHIFT);
      /* As on J's PC: this browser has met the Helper. BF_REST=1: resting after 5 s, as the Builder does by itself once
         nobody touches it (a test browser never rests unless asked, `core/lib/atRest.ts`). */
      await page.addInitScript((rest) => {
        try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.home.projects", "P2"); } catch { /* a frame with no store */ }
        if (rest) window.__restMs = { calm: 5000, still: 5000 };
      }, !!process.env.BF_REST);
      await ctx.route("**/*", (r) => {
        if (r.request().url().startsWith(HELPER)) return helper(r);
        if (["GET", "HEAD", "OPTIONS"].includes(r.request().method())) return r.continue();
        return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      });
      await open[name](page);
      await page.mouse.move(1590, 990);
      if (hidden) await page.evaluate(HIDE);
      await page.waitForTimeout(12_000);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Performance.enable");
      const met = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
      const reqs = {};
      page.on("request", (r) => { const u = new URL(r.url()); const k = `${u.host === new URL(BASE).host ? "" : "helper"}${u.pathname}`; reqs[k] = (reqs[k] ?? 0) + 1; });
      if (PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 1000 }); await cdp.send("Profiler.start"); }
      await page.evaluate(() => { const b = window.__bf; b.by.clear(); b.muts.clear(); b.commits = b.gl = 0; b.on = true; });
      const t0 = Date.now(), c0 = await cpu(), a = await met();
      await page.waitForTimeout(SECS * 1000);
      const b = await met(), c1 = await cpu(), s = (Date.now() - t0) / 1000;
      const r = await page.evaluate((s) => {
        const bf = window.__bf; bf.on = false;
        const run = document.getAnimations().filter((x) => x.playState === "running"), an = {};
        for (const x of run) { const t = x.effect?.target; let n = t, w = ""; for (let i = 0; n && i < 8 && !w; n = n.parentElement, i++) w = [...n.attributes].find((q) => q.name.startsWith("data-"))?.name ?? ""; const k = `${x.animationName ?? "waapi"} in ${w}`; an[k] = (an[k] ?? 0) + 1; }
        const top = (m, f) => Object.fromEntries([...m].sort((p, q) => f(q[1]) - f(p[1])).slice(0, 16).map(([k, v]) => [k, typeof v === "number" ? +(v / s).toFixed(1) : `${(v.n / s).toFixed(1)}/s ${(v.ms / s).toFixed(1)}ms/s`]));
        return { commits: +(bf.commits / s).toFixed(1), draws: Math.round(bf.gl / s), nodes: document.getElementsByTagName("*").length, timers: top(bf.by, (v) => v.ms + v.n / 50), muts: top(bf.muts, (v) => v), anims: an, tabs: [...document.querySelectorAll("[data-workspace-page],[data-page-tab]")].map((e) => (e.textContent ?? "").slice(0, 20)).slice(0, 8) };
      }, s);
      const per = (k) => Math.round(((b[k] - a[k]) * 1000) / s);
      console.log(`\n## ${state}: cpu ${Math.round(((c1 - c0) / s) * 100)}% of one core · main ${per("TaskDuration")} ms/s (script ${per("ScriptDuration")}, style ${per("RecalcStyleDuration")}, layout ${per("LayoutDuration")}) · commits ${r.commits}/s · draws ${r.draws}/s · nodes ${r.nodes}`);
      console.log(JSON.stringify({ timers: r.timers, muts: r.muts, anims: r.anims, reqs, tabs: r.tabs }, null, 1));
      if (PROFILE) {
        const { profile } = await cdp.send("Profiler.stop");
        const self = new Map(), by = new Map(profile.nodes.map((n) => [n.id, n]));
        profile.samples.forEach((id, i) => { const f = by.get(id).callFrame; const k = `${f.functionName || "(anon)"} ${f.url.replace(/^.*\/(src|node_modules)\//, "$1/").slice(0, 90)}:${f.lineNumber}`; self.set(k, (self.get(k) ?? 0) + profile.timeDeltas[i] / 1000); });
        console.log([...self].filter(([k]) => !/^\((idle)\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 22).map(([k, v]) => `  ${(v / s).toFixed(1)} ms/s ${k}`).join("\n"));
      }
    } catch (e) { console.log(`## ${state}: FAILED ${String(e.message).slice(0, 400)}`); }
    await ctx.close().catch(() => {});
  }
} finally { await browser.close(); server?.kill(); }
process.exit(0);
