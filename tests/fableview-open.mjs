#!/usr/bin/env node
/**
 * 🔮 FABLEVIEW live (J, 2 Dec: "everything is taking a long time to load into the sandbox"). Opens a sandbox with the
 * spider crab and a titanoboa. The graphics card's programs are compiled beside the page before the first frame (the page
 * was frozen 6.6 s of 11.4 s while they compiled one by one), so the page keeps answering while it opens.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/fableview-open.mjs [http://localhost:3362]
 *   (needs the Helper on :47821 for the models; SHOTS=<folder> saves a picture)
 *
 * Red on base: no `warmState` hook (every program is compiled on the first frame, with the page held).
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3362").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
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
const ok = await page.evaluate(() => typeof window.__floatModels.warmState === "function");
check("1. The sandbox compiles its programs ahead of the frame (hook)", ok);
if (!ok) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
/* The page's heartbeat while the sandbox opens: the longest time it could not answer. */
await page.evaluate(() => { const w = window; w.__beat = { worst: 0, last: performance.now() }; w.__beatT = setInterval(() => { const n = performance.now(); w.__beat.worst = Math.max(w.__beat.worst, n - w.__beat.last); w.__beat.last = n; }, 20); });
const t = Date.now();
const id = await F("sandbox", [take("spidercrab_clips", "creatures/spidercrab/spidercrab_clips.glb"), take("titanoboa_r1_t1", "creatures/titanoboa/titanoboa_r1_t1.glb")]);
const st = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 100 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The spider crab's sandbox opens with the titanoboa", !!st);
const d0 = (await F("warmState", id))?.drawn ?? 0;
const w = await page.waitForFunction(([i, d]) => { const x = window.__floatModels.warmState(i); return x && !x.warming && x.drawn >= d + 3 ? x : null; }, [id, d0], { timeout: 120_000, polling: 50 }).then((h) => h.jsonValue()).catch(() => null);
const beat = await page.evaluate(() => { clearInterval(window.__beatT); return Math.round(window.__beat.worst); });
console.log(`opened and drawn in ${Date.now() - t} ms; the page's longest silence ${beat} ms; ${JSON.stringify(w)}`);
check("3. Its programs were compiled ahead, and frames are drawn again once they are ready", !!w && w.warmed >= 1 && !w.warming, JSON.stringify(w));
/* A software-drawn browser compiles on the page whatever is asked; with a graphics card the page was held 6.6 s on base. */
const soft = /swiftshader/i.test(process.env.CHROMIUM_ARGS ?? "");
check("4. The page kept answering while it opened (no silence over 2.5 s; 6.6 s on base)", soft || beat < 2500, `${beat} ms${soft ? " (software drawing: not judged)" : ""}`);
const a = (await F("warmState", id)).drawn;
await page.waitForTimeout(1500);
const b = await F("warmState", id);
check("5. It keeps drawing afterwards, with nothing more to compile", b.drawn > a && !b.warming, JSON.stringify({ a, b }));
const row = await page.evaluate(() => {
  const pane = document.querySelector("[data-behaviour-pane]")?.getBoundingClientRect();
  const parts = ["[data-place-seed]", "[data-place-random]", "[data-place-size]"].map((s) => [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0)?.getBoundingClientRect());
  return pane && parts.every(Boolean) ? { right: Math.round(pane.right), parts: parts.map((r) => [Math.round(r.left), Math.round(r.right)]) } : null;
});
check("7. Load place: the seed box, Random and the size are all inside the pane (Random was cut off, the size out of sight)", !!row && row.parts.every(([l, r]) => l >= 0 && r <= row.right + 1), JSON.stringify(row));
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/open.png`, timeout: 90_000, animations: "disabled" }).catch(() => {});
check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
