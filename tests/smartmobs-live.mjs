#!/usr/bin/env node
/**
 * 🧠 SMARTMOBS: the brains in a real Builder: a croc's sandbox with a T-rex in it.
 *
 *   DEV=1 node --import ../shared/pw-args.mjs tests/smartmobs-live.mjs http://localhost:3779      SHOTS=<dir> saves pictures
 *   (DEV=1: starts this checkout's own dev server on that port, once its turn at the browser has come, and stops it after)
 *
 * Covers: src/features/models/stage/smart.ts, src/features/creatures/smart/SmartPane.tsx, src/features/creatures/smart/view.ts
 */
import { spawn, spawnSync } from "node:child_process";
import { openSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3779").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
if (process.env.DEV) {
  const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, ""), port = new URL(BASE).port, log = openSync(join(tmpdir(), "smartmobs-dev.log"), "w");
  const dev = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", root, "--webpack", "-p", port], { stdio: ["ignore", log, log], windowsHide: true });
  const label = join(root, "..", "agents", "running", `${dev.pid}.json`);
  try { writeFileSync(label, JSON.stringify({ pid: dev.pid, session: "SMARTMOBS", purpose: "dev server for tests/smartmobs-live.mjs", port: Number(port), keep: true, keepUntil: Date.now() + 3_600_000, created: Date.now() })); } catch { /* no harness here */ }
  process.on("exit", () => { try { spawnSync("taskkill", ["/pid", String(dev.pid), "/t", "/f"], { windowsHide: true }); rmSync(label, { force: true }); } catch { /* gone */ } });
  for (const p of ["/api/version", "/builder"]) for (let i = 0; i < 100; i++) { try { if ((await fetch(BASE + p, { signal: AbortSignal.timeout(240_000) })).status < 500) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 3000)); }
}
const watchdog = setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 2_700_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on("pageerror", (e) => errors.push(e.message));
/* reads only: every write to the Helper is answered here and never sent */
await page.route("http://127.0.0.1:47821/**", async (route) => {
  if (route.request().method() !== "GET") { await route.fulfill({ status: 200, body: "{}", headers: { "content-type": "application/json", "access-control-allow-origin": "*" } }); return; }
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
/* home can come up after the page loads: wait for it (or the Builder) before leaving it */
let up = false;
for (let k = 0; k < 80 && !up; k++) {
  up = await page.evaluate(() => { if (window.__floatModels?.view) return true; if (window.__home?.state?.().open) window.__home.leave(); return false; }).catch(() => false);
  if (!up) await page.waitForTimeout(3000);
}
if (!up) {
  const what = await page.evaluate(() => ({ url: location.href, title: document.title, text: (document.body?.innerText ?? "").slice(0, 400) })).catch(() => null);
  console.log("no float hooks:", JSON.stringify(what), "errors:", errors.slice(0, 5).join(" | "));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/no-hooks.png` }).catch(() => {});
  check("0. The Builder opens", false); clearTimeout(watchdog); await browser.close(); process.exit(done());
}
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CROC = take("croc_r3_t1", "creatures/croc/croc_r3_t1.glb");
const CROC2 = take("croc_r3_t2", "creatures/croc/croc_r3_t2.glb");
const TREX = take("trex_r3_t3a_a100", "creatures/trex/trex_r3_t3a_a100.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90_000 }).catch(() => {});


const id = await F("sandbox", [CROC, TREX]);
const up2 = await page.waitForFunction((i) => (window.__floatModels.smart(i)?.smartState?.()?.mobs.length >= 2 ? true : null), id, { timeout: 400_000, polling: 2000 }).then(() => true).catch(() => false);
const S = (f) => page.evaluate(([src, i]) => (0, eval)(src)(window.__floatModels.smart(i)), [f.toString(), id]);
const a = up2 ? await S((st) => st.smartState()) : null;
check("1. The sandbox's creatures think: each has an order", !!a && a.on && a.mobs.some((m) => m.id === "main") && a.mobs.some((m) => m.kind === "trex"), a ? a.mobs.slice(0, 4).map((m) => `${m.kind}: ${m.act} ${m.say}`).join(" · ") : `no brains in ${id}`);
if (a) {
  await page.waitForTimeout(8000);
  const b = await S((st) => ({ t: st.smartState(), why: st.smartReport("main") }));
  check("2. It says what it does, wants and senses", !!b.why?.does && !!b.why?.wants && b.why.senses.length > 0, JSON.stringify(b.why).slice(0, 300));
  const pane = async () => page.evaluate(() => { const p = document.querySelector("[data-smart]"); return p ? p.textContent : null; });
  if (!(await pane())) { await page.evaluate(() => [...document.querySelectorAll("button")].find((x) => /mind|thinks/i.test((x.title || "") + (x.getAttribute("aria-label") || "")))?.click()); await page.waitForTimeout(3000); }
  const txt = await pane();
  check("3. The Mind panel shows why, and its switches", /Wants/.test(txt ?? "") && /Show senses/.test(txt ?? ""), (txt ?? "no panel").slice(0, 200));
  if (txt) { await page.locator("[data-smart-switch=show]").first().click({ timeout: 120_000 }); await page.waitForTimeout(6000); }
  const drawn = await S((st) => ["smart_sight", "smart_sound", "smart_scent"].map((n) => !!st.scene.getObjectByName(n)?.visible));
  check("4. Show senses draws sight, sound and scent", drawn.every(Boolean), drawn.join());
  const spot = await S((st) => { const w = st.world.base.clone(); w.y += st.mainR * st.sized * 0.6; w.project(st.camera); const r = st.renderer.domElement.getBoundingClientRect(); return [r.left + ((w.x + 1) / 2) * r.width, r.top + ((1 - w.y) / 2) * r.height]; });
  await page.mouse.move(spot[0], spot[1]); await page.waitForTimeout(6000);
  const card = await page.evaluate(() => { const c = document.querySelector("[data-smart-card]"); return c && c.style.display !== "none" ? c.textContent : null; });
  check("5. Pointing at one brings up its card", /Does/.test(card ?? "") && /Senses/.test(card ?? ""), card ?? "no card");
  await shot("senses");
}
check("6. No page error", !errors.length, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog); await browser.close(); process.exit(done());
