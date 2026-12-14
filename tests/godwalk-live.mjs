#!/usr/bin/env node
/**
 * 🌋 GODWALK: the whole walk in a real Builder: one press of K, every biome, the T-rex hunted, the village wrecked.
 *
 *   DEV=1 node --import ../shared/pw-args.mjs tests/godwalk-live.mjs http://localhost:3823      SHOTS=<dir> saves pictures
 *
 * Covers: src/features/creatures/godwalk/walk.ts, src/features/creatures/godwalk/scorch.ts, src/features/creatures/godwalk/view.ts
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, openSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3823").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
/* 🧠 SMARTMOBS2: a full PC is slow, not broken: 10 min to start the browser, 15 for a page or the sandbox. */
const browser = await chromium.launch({ timeout: 600_000 });
if (process.env.DEV) {
  const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, ""), port = new URL(BASE).port, log = openSync(join(tmpdir(), "godwalk-dev.log"), "w");
  const dev = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", root, "--webpack", "-p", port], { stdio: ["ignore", log, log], windowsHide: true });
  const label = join(root, "..", "agents", "running", `${dev.pid}.json`);
  try { writeFileSync(label, JSON.stringify({ pid: dev.pid, session: "GODWALK", purpose: "dev server for tests/godwalk-live.mjs", port: Number(port), keep: true, keepUntil: Date.now() + 3_600_000, created: Date.now() })); } catch { /* no harness here */ }
  process.on("exit", () => { try { spawnSync("taskkill", ["/pid", String(dev.pid), "/t", "/f"], { windowsHide: true }); rmSync(label, { force: true }); } catch { /* gone */ } });
  for (const p of ["/api/version", "/builder"]) for (let i = 0; i < 100; i++) { try { if ((await fetch(BASE + p, { signal: AbortSignal.timeout(240_000) })).status < 500) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 3000)); }
}
const watchdog = setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 5_400_000);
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
page.setDefaultTimeout(900_000);
/* React's developer timing cost most of a frame on the dev server (a visitor's build has none): off, so the frame rate means something */
await page.addInitScript(() => { try { console.timeStamp = undefined; } catch { /* fixed */ } });
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 900_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 900_000 });
/* home can come up after the page loads: wait for it (or the Builder) before leaving it */
let up = false;
for (let k = 0; k < 300 && !up; k++) {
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
const GOD = take("Godzilla", "creatures/godzilla/rn_godzilla_d02_t6_kept.glb"), TREX = take("T-rex", "creatures/trex/rn_trex_a101_kept.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [GOD, TREX]);
/* both loaded: a slow PC takes minutes over the T-rex */
const ready = await page.waitForFunction((i) => (window.__floatModels.smart(i)?.smartState?.()?.mobs.some((m) => m.kind === "trex") ? true : null), id, { timeout: 900_000, polling: 2000 }).then(() => true).catch(() => false);
const S = (f, x) => page.evaluate(([src, i, x]) => (0, eval)(src)(window.__floatModels.smart(i), x), [f.toString(), id, x]);
check("1. Godzilla and the T-rex are in the sandbox", ready);
if (ready) {
  await page.waitForTimeout(4000);
  const spot = await S((st) => { const r = st.renderer.domElement.getBoundingClientRect(); return [r.left + r.width * 0.5, r.top + r.height * 0.45]; });
  await page.mouse.move(spot[0], spot[1]); await page.keyboard.press("k");
  await page.evaluate(() => { const ts = (window.__ft = []); let was = performance.now(); const f = (t) => { ts.push(t - was); was = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  /* the page's own work a frame (ms): steadier than the frame rate on a PC that is busy with other things */
  await S((st) => { const f = st.stepTurn; window.__turn = [0, 0]; st.stepTurn = function (...a) { const x = performance.now(); f.apply(this, a); window.__turn[0] += performance.now() - x; window.__turn[1]++; }; });
  const work = []; const seen = new Set(), log = []; let last = null, shots = 0, most = 0, flat = new Set();
  for (let k = 0; k < Number(process.env.STEPS ?? 130); k++) {
    await page.waitForTimeout(2500);
    last = await S((st) => { const s = st.smartState(), ft = window.__ft.splice(0), m = s.mobs.map((q) => [q.kind, q.say, q.at.map(Math.round).join()]), gl = st.renderer.getContext(), x = gl.getExtension("WEBGL_debug_renderer_info"), g = s.god; ft.sort((a, b) => a - b);
      const w = window.__turn.splice(0, 2, 0, 0); return { work: Math.round((w[0] / Math.max(1, w[1])) * 10) / 10, god: g, mobs: m.filter((q) => q[0] === "godzilla" || q[0] === "trex"), r: [st.mainR * st.sized, ...st.guests.map((q) => q.radius)].map(Math.round), fps: ft.length ? Math.round(1000 / (ft.reduce((a, b) => a + b, 0) / ft.length)) : 0, slow: Math.round(ft[Math.floor(ft.length * 0.95)] ?? 0), calls: Math.round((st.life?.base?.getEffectiveTimeScale?.() ?? 0) * 100) / 100, loop: st.life?.base?.loop, card: x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : "" }; });
    const g = last.god; most = Math.max(most, g?.flying ?? 0); for (const q of g?.flat ?? []) flat.add(q[1]);
    if (g?.show) seen.add(`${g.show.phase}:${g.show.square}`);
    if (k === 0) console.log("   card:", last.card, "radius:", last.r.join());
    log.push(last.fps); work.push([last.work, g?.burning ?? 0]);
    if (k % 3 === 0) console.log(`   ${k} ${g?.show?.phase} ${g?.show?.square} fps ${last.fps} work ${last.work}ms slow ${last.slow}ms legs ${last.calls}x burning ${g?.burning} ${JSON.stringify(g?.done)} flying ${g?.flying} ${JSON.stringify(g?.caught)} | ${last.mobs.map((q) => q.join(" ")).join(" | ")}`);
    if (SHOTS && (k % Number(process.env.EVERY ?? 6) === 1)) await page.screenshot({ path: `${SHOTS}/walk${String(shots++).padStart(2, "0")}.jpg`, quality: 60, type: "jpeg", timeout: 90_000 }).catch(() => {});
    if (g?.show?.phase === "over") break;
  }
  const g = last.god, squares = new Set([...seen].map((x) => x.split(":")[1]));
  check("2. K starts the walk and it ends by itself", g?.show?.phase === "over", [...seen].join(" "));
  check("2b. his walk goes round and round (2201), never stopping on its last frame", last.loop === 2201 || last.loop === undefined, String(last.loop));
  check("3. he crosses the biomes", squares.size >= 13, `${squares.size} squares`);
  check("4. plants burn to ash and the ground is scorched", (g?.done?.burnt ?? 0) > 2000 && g.done.scorched > 1000, JSON.stringify(g?.done));
  check("5. the T-rex is caught, breaks free, is caught again and crushed", (g?.caught?.[0]?.[1] ?? 0) >= 2 && flat.has("pinned"), JSON.stringify(g?.caught));
  /* farm animals set down under him while he walks: crushed flat */
  const under = await S(async (st) => {
    const w = st.world, prey = st.scene.getObjectByName("sim_prey"); if (!prey) return "no animals here";
    const tall = () => prey.children.filter((c) => c.scale.y < 0.2 && c.scale.y > 0).length; const before = tall();
    for (const c of prey.children.slice(0, 4)) c.position.set(w.base.x + (Math.random() - 0.5) * 6, w.base.y, w.base.z + (Math.random() - 0.5) * 6);
    st.walkTo("main", w.base.x * 0.3, w.base.z * 0.3); const ways = new Set();
    for (let k = 0; k < 40; k++) { await new Promise((r) => setTimeout(r, 200)); for (const f of st.smartState().god.flat) if (f[1] !== "pinned") ways.add(f[0].split(/[:#-]/)[0] + " " + f[1]); if (tall() > before) return { flat: tall() - before, ways: [...ways] }; for (const c of prey.children.slice(0, 4)) if (c.scale.y > 0.4) c.position.set(w.base.x, w.base.y, w.base.z); }
    return { flat: tall() - before, ways: [...ways], n: prey.children.length };
  });
  check("5b. small animals under his feet are crushed flat", under?.flat > 0, JSON.stringify(under));
  check("6. the village comes apart and its blocks fly, never more than the cap", (g?.done?.broken ?? 0) > 150 && most > 20 && most <= 420, `${g?.done?.broken} broken, ${most} flying at most`);
  const mid = (l) => l.map((x) => x[0]).sort((a, b) => a - b)[Math.floor(l.length / 2)]; console.log("   work a frame, middle: nothing much burning", mid(work.filter((x) => x[1] < 200)), "ms · 1000 or more burning", mid(work.filter((x) => x[1] >= 1000)), "ms (60 frames a second leaves 16.7)");
  log.sort((a, b) => a - b); console.log("   frames a second, middle of the run:", log[Math.floor(log.length / 2)], "slowest:", log[0]);
}
check("7. no page errors", !errors.length, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog); await browser.close(); process.exit(done());
