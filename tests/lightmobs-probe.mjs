#!/usr/bin/env node
/**
 * 🪶 LIGHTMOBS probe: one and ten of each heavy mob in the real sandbox: faces and draws a frame, milliseconds a frame
 * (no frame cap), with the light files and (OFF=1) with the originals. One JSON line per case.
 *   PW_DEV=3850 node --import ../shared/pw-args.mjs tests/lightmobs-probe.mjs http://localhost:3850 [croc,megalodon,...]
 */
import { chromium } from "playwright-core";
import { existsSync, readFileSync } from "node:fs";
import { join, normalize } from "node:path";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3850").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const ALL = {
  croc: "creatures/croc/croc_a100.glb", megalodon: "creatures/shark/megalodon_a100.glb", kraken: "creatures/kraken/kraken_a101.glb",
  theropod: "creatures/theropods/theropod_t6sa_lab_hybrid.glb", spider: "creatures/spider/orb/spider_orb.glb",
};
const LIB = process.env.LANTERN ?? "C:/Users/Josh/Documents/LanternLive";
const WHICH = (process.argv[3] ?? Object.keys(ALL).join(",")).split(",");
const COUNTS = (process.env.COUNTS ?? "1,10").split(",").map(Number), SECS = Number(process.env.SECS ?? 6), CAP = process.env.CAP === "1";
const browser = await chromium.launch({ args: CAP ? [] : ["--disable-frame-rate-limit", "--disable-gpu-vsync"] });
const watchdog = setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, Number(process.env.LIMIT ?? 560_000));
const COUNTER = () => {
  const s = { calls: 0, tris: 0, ticks: [], on: false }; window.__perf = s;
  const P = window.WebGL2RenderingContext.prototype;
  for (const [fn, inst] of [["drawElements", false], ["drawArrays", false], ["drawElementsInstanced", true], ["drawArraysInstanced", true]]) {
    const was = P[fn];
    P[fn] = function (mode, a, b, c, d) { s.calls++; const n = fn.startsWith("drawArrays") ? b : a, k = inst ? (fn.startsWith("drawArrays") ? c : d) : 1; if (mode === 4) s.tris += (n / 3) * (k || 1); return was.apply(this, arguments); };
  }
  const loop = (t) => { if (s.on) s.ticks.push([t, s.calls, s.tris]); s.calls = 0; s.tris = 0; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
};
const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
try {
  for (const mob of WHICH) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage();
    page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 160)));
    const bytes = {};
    await page.route("http://127.0.0.1:47821/**", async (route) => {
      const u = new URL(route.request().url()), path = u.searchParams.get("path"), file = path && normalize(join(LIB, path));
      /* the files straight from the folder the Helper reads; nothing is written to J's Helper */
      if (u.pathname === "/projects/model" && file?.startsWith(normalize(LIB))) {
        if (!existsSync(file)) return route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
        const body = readFileSync(file); bytes[path.split("/").slice(-2).join("/")] = body.length;
        return route.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body });
      }
      if (route.request().method() !== "GET") return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: "{}" });
      try {
        const r = await route.fetch({ headers: { ...route.request().headers(), origin: "https://polio-two.vercel.app" } });
        await route.fulfill({ response: r, headers: { ...r.headers(), "access-control-allow-origin": "*" } });
      } catch { await route.abort(); }
    });
    await page.addInitScript(COUNTER);
    if (process.env.OFF) await page.addInitScript(() => { window.__lightMobsOff = true; window.__oneBodyOff = true; });
    await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
    await seedBoard(page, readBoard("pst"));
    await page.evaluate(() => localStorage.clear());
    await seedBoard(page, readBoard("pst"));
    await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 1000 });
    await page.waitForTimeout(1500);
    const t0 = Date.now(), take = (i) => ({ name: `${ALL[mob].split("/").pop().replace(".glb", "")}${i ? " " + i : ""}`, url: H + encodeURIComponent(ALL[mob]) + (i ? `&n=${i}` : ""), ext: "glb" });
    await page.evaluate((l) => { window.__sp = window.__floatModels.sandbox(l); }, [take(0)]);
    await page.waitForFunction(() => !!window.__floatModels.sandboxState(window.__sp)?.mainAt, null, { timeout: 200_000, polling: 500 });
    let have = 1;
    for (const want of COUNTS) {
      for (; have < want; have++) await page.evaluate((m) => window.__floatModels.sandboxAdd(m), take(have));
      await page.waitForFunction((n) => { const s = window.__floatModels.sandboxState(window.__sp); return s && s.guests.length >= n && s.guests.every((g) => g.at); }, want - 1, { timeout: 300_000, polling: 1000 }).catch(() => console.log("not all in"));
      await page.waitForTimeout(6000);
      /* how slow the PC is right now: the same small sum, timed 80 times (the middle one) */
      const busy = await page.evaluate(async () => { const a = []; for (let k = 0; k < 80; k++) { const t = performance.now(); let x = 1; for (let i = 0; i < 4e5; i++) x = (x * 16807) % 2147483647; a.push(performance.now() - t + (x < 0 ? 1 : 0)); if (k % 8 === 7) await new Promise((r) => setTimeout(r, 30)); } a.sort((p, q) => p - q); return { mid: +a[40].toFixed(2), best: +a[2].toFixed(2) }; });
      const cdp = process.env.PROFILE ? await ctx.newCDPSession(page) : null;
      if (cdp) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 300 }); await cdp.send("Profiler.start"); }
      const ticks = await page.evaluate(async (ms) => { const p = window.__perf; p.ticks = []; p.on = true; await new Promise((r) => setTimeout(r, ms)); p.on = false; return p.ticks; }, SECS * 1000);
      if (cdp) {
        const { profile: pr } = await cdp.send("Profiler.stop"), by = new Map(pr.nodes.map((n) => [n.id, n])), self = new Map(), dt = (pr.endTime - pr.startTime) / 1000 / pr.samples.length;
        for (const x of pr.samples) { const c = by.get(x).callFrame, k = `${c.functionName || "(anon)"} ${c.url.split("/").pop().split("?")[0].slice(-40)}:${c.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + dt); }
        if (process.env.PROFILE === "who") {
          /* who asks for the parts' places: whole time of each call, by the first caller outside three.js, with a piece of its source */
          const up = new Map(); for (const n of pr.nodes) for (const c of n.children ?? []) up.set(c, n.id);
          const hits = new Map(); for (const x of pr.samples) hits.set(x, (hits.get(x) ?? 0) + 1);
          const who = new Map(), three = (c) => /^(updateMatrixWorld|updateWorldMatrix|multiplyMatrices|traverse|traverseVisible|setFromObject|expandByObject|getWorldPosition|getWorldQuaternion)$/.test(c.functionName) || /updateMatrixWorld/.test(c.functionName);
          for (const n of pr.nodes) {
            let p = n.id, um = false; while (p && (three(by.get(p).callFrame) || /^(35860fdc|06661f02)/.test(by.get(p).callFrame.url.split("/").pop()))) { um ||= /updateMatrixWorld|updateWorldMatrix/.test(by.get(p).callFrame.functionName); p = up.get(p); }
            const anon = /:?194$/.test(String(n.callFrame.lineNumber + 1)) && !n.callFrame.functionName;
            if (!p || !(um || anon)) continue;
            const c = by.get(p).callFrame, k = `${um ? "M" : "A"} ${c.url}|${c.lineNumber}|${c.columnNumber}|${c.functionName}`; who.set(k, (who.get(k) ?? 0) + (hits.get(n.id) ?? 0) * dt);
          }
          const src = new Map();
          for (const [k, v] of [...who].sort((a, b) => b[1] - a[1]).slice(0, 12)) { const [u, l, c, f] = k.slice(2).split("|"); if (!src.has(u)) src.set(u, (await (await fetch(u)).text()).split("\n")); console.log("WHO", k[0], (v / ticks.length).toFixed(2), f, (src.get(u)[+l] ?? "").slice(+c, +c + 260).replace(/\s+/g, " ")); }
        }
        console.log(mob, want, "ms a frame:", [...self].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => `${(v / ticks.length).toFixed(2)} ${k}`).join(" | "));
      }
      const g = ticks.slice(1).map((t, i) => t[0] - ticks[i][0]), d = ticks.filter((t) => t[1]), avg = (k) => Math.round(d.reduce((s, t) => s + t[k], 0) / Math.max(1, d.length));
      console.log(JSON.stringify({ mob, off: !!process.env.OFF, count: want, fps: +(ticks.length / SECS).toFixed(1), ms: { median: +pct(g, 0.5).toFixed(2), p95: +pct(g, 0.95).toFixed(2) }, drawn: d.length, busy, calls: avg(1), tris: avg(2), loadS: +((Date.now() - t0) / 1000).toFixed(0), bytes: want === 1 ? bytes : undefined, ...(await page.evaluate(() => { const e = window.__floatModels.engine?.(window.__sp); return { ratio: e?.ratio, as: window.__oneBodies?.().slice(0, 10).map((b) => `${b.shown}:${b.faces}/${b.far}`).join(" ") }; })) }));
    }
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${mob}.png` });
    await ctx.close();
  }
} finally { clearTimeout(watchdog); await browser.close(); }
