#!/usr/bin/env node
/**
 * 🔮 FABLEVIEW walk: uses the sandbox the way J does and prints measurements as JSON lines (a probe, not a test).
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/fableview-walk.mjs [base] [shots dir]
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "https://polio-two.vercel.app").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const out = (k, v) => console.log(JSON.stringify({ [k]: v }));
const browser = await chromium.launch();
setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 840_000);
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [], warns = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") warns.push(m.text().slice(0, 160)); });
let bytes = 0, reqs = 0;
page.on("response", async (r) => { reqs++; const l = Number(r.headers()["content-length"] ?? 0); bytes += l; });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90_000, animations: "disabled" }).catch((e) => console.log("no picture", e.message.split("\n")[0])); } };
const ui = () => page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== "hidden"; };
  const all = [...document.querySelectorAll("button, [role=button], input, select, a[href]")].filter(vis);
  const small = all.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length;
  const unnamed = all.filter((e) => !(e.textContent ?? "").trim() && !e.getAttribute("aria-label") && !e.getAttribute("title")).length;
  return { controls: all.length, small, unnamed, canvases: document.querySelectorAll("canvas").length, dom: document.querySelectorAll("*").length, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
});
const fps = (ms = 4000) => page.evaluate((ms) => new Promise((res) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else res({ fps: Math.round((n * 1000) / (t - t0) * 10) / 10, worstMs: Math.round(worst) }); }; requestAnimationFrame(f); }), ms);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);

let t = Date.now();
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForTimeout(6000);
out("home", { ms: Date.now() - t, ...(await ui()), MB: Math.round(bytes / 1e5) / 10, reqs, text: await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 600)) });
await shot("1-home");
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(2500);
out("builder", { ...(await ui()), hooks: await page.evaluate(() => Object.keys(window.__floatModels)), globals: await page.evaluate(() => Object.keys(window).filter((k) => k.startsWith("__") && !k.startsWith("__next") && !k.startsWith("__NEXT"))) });
await shot("2-builder");

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
t = Date.now();
const id = await F("sandbox", [take("spidercrab_clips", "creatures/spidercrab/spidercrab_clips.glb"), take("titanoboa_r1_t1", "creatures/titanoboa/titanoboa_r1_t1.glb")]);
const st = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
out("sandbox", { openMs: Date.now() - t, keys: st && Object.keys(st), ...(await ui()), ...(await fps()) });
out("sandboxText", await page.evaluate(() => [...document.querySelectorAll("[data-behaviour-pane], [data-split-host]")].map((e) => (e.innerText ?? "").replace(/\s+/g, " ").slice(0, 900))));
out("sandboxButtons", await page.evaluate(() => [...document.querySelectorAll("button")].filter((e) => e.getBoundingClientRect().width > 2).map((e) => (e.getAttribute("aria-label") || e.getAttribute("title") || e.textContent || "?").trim().slice(0, 28)).slice(0, 140)));
await shot("3-sandbox");

/* Play in the same world. */
t = Date.now();
await page.locator("[data-model-game]").first().click({ timeout: 20_000 }).catch((e) => out("playClick", e.message.split("\n")[0]));
await page.waitForFunction(() => !!document.querySelector("[data-playtest]") || !!window.__playtest, null, { timeout: 120_000 }).catch(() => {});
await page.waitForTimeout(5000);
out("play", { openMs: Date.now() - t, has: await page.evaluate(() => ({ el: !!document.querySelector("[data-playtest]"), hook: Object.keys(window.__playtest ?? {}), readout: window.__playtest?.readout ?? null })), ...(await ui()), ...(await fps()) });
out("playText", await page.evaluate(() => (document.querySelector("[data-playtest]")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 900)));
await shot("4-play");
out("errors", { errors: errors.slice(0, 8), warns: [...new Set(warns)].slice(0, 12), MB: Math.round(bytes / 1e5) / 10, reqs });
await browser.close();
process.exit(0);
