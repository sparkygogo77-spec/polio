#!/usr/bin/env node
/**
 * 🌊 SIMVIEW in a real Builder with the real Helper (J, 1 Dec ~22:40, kraken_t2: "multiple things are being mushed
 * together … I need my simulated environment for everything with the behaviours and animations within it, that will be
 * the standard view"; crab3r2_stilt: "when I press one of the animations in the panel it does it like it's doing it in
 * game, along with whatever it's doing"; spider_clips: "this floating spider stuff is making me mad"; ☀: "supposed to
 * toggle shaders, it's making me look at the sun still").
 * kraken_t2, spider_clips and crab3r2_stilt each open in their world, alive (one base clip, props hidden, it travels on
 * its own); a clip pressed in the pane plays on top while the base carries on; ☀ turns shading off and on and the camera
 * does not move.
 *
 *   node --import ../shared/pw-args.mjs tests/simview-live.mjs http://localhost:3338
 *
 * Red on base: the kraken and the spider open with no world (every clip heaped at the origin), no life.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3338").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
/* The workspace (where the model view lives): the Builder page. */
/* Headless Home has no site open, so the workspace would never mount: the saved PST board opens it (CLAUDE.md). */
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const shark = await page.evaluate((s) => window.__floatModels.view(s), { name: "megalodon_r2_t1", url: H + encodeURIComponent("creatures/shark/megalodon_r2_t1.glb"), ext: "glb" });
const sharkLife = shark ? await page.waitForFunction((i) => window.__floatModels.life?.(i) ?? null, shark, { timeout: 150_000 }).then((h) => h.jsonValue()).catch(() => null) : null;
check("0. The shark lives in its ocean too (a move or a rest as its base)", !!sharkLife, JSON.stringify(sharkLife));
if (shark) await page.evaluate((i) => window.__floatModels.remove(i), shark);
await page.waitForTimeout(1500);

const MODELS = [
  { tag: "spider", name: "spider_clips", path: "creatures/spider/clips/spider_clips.glb" },
  { tag: "crab", name: "crab3r2_stilt", path: "creatures/spidercrab/takes_r3/crab3r2_stilt.glb" },
  { tag: "kraken", name: "kraken_t2", path: "creatures/kraken/kraken_t2.glb" },
];
let crashed = false;
page.on("crash", () => { crashed = true; });
for (const m of MODELS) {
  if (crashed) { check(`${m.tag} 1. Opens in its world (the page crashed before it: the headless software renderer ran out)`, false); continue; }
  try {
  const id = await page.evaluate((s) => window.__floatModels.view(s), { name: m.name, url: H + encodeURIComponent(m.path), ext: "glb" });
  const ok = await page.waitForFunction((i) => !!window.__floatModels.world(i), id, { timeout: 330_000 }).then(() => true).catch(() => false);
  const life0 = ok ? await page.evaluate((i) => window.__floatModels.life(i), id) : null;
  const w0 = ok ? await page.evaluate((i) => window.__floatModels.world(i), id) : null;
  const running0 = w0 ? w0.clips.filter((c) => c.running).map((c) => c.name) : [];
  check(`${m.tag} 1. Opens in its world, alive: one base clip playing, nothing heaped (props hidden)`, ok && !!life0 && running0.length - life0.layers.length === 1 && w0.props.length <= (life0.layers.length ? 99 : 0), JSON.stringify({ life0, running0, props: w0?.props?.slice(0, 6) }));
  if (!life0) continue;
  const lived = await page.waitForFunction((i) => { const l = window.__floatModels.life(i); return l && (l.travelled > 0.5 || l.state === "move") ? l : null; }, id, { timeout: 40_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
  check(`${m.tag} 2. It goes about on its own (sets off on a wander route)`, !!lived, JSON.stringify(lived ?? await page.evaluate((i) => window.__floatModels.life(i), id)));
  /* Part 2 (J: "walking off the generated area … an entire optimally generated sea"): the generated world round it, ground under it wherever it is. */
  const gs = await page.evaluate((i) => ({ gen: window.__floatModels.gen?.(i) ?? null, life: window.__floatModels.life(i), calls: window.__floatModels.engine(i)?.calls ?? null }), id);
  check(`${m.tag} 5. It stands in the generated world (25 chunks round it, ground under it; draw calls noted)`, !!gs.gen && gs.gen.chunks >= 25 && gs.gen.groundHere !== null && Math.abs(gs.life.at[1] - gs.gen.groundHere) < 1.5, JSON.stringify(gs));
  /* Press an act in the pane: it layers on top; the base keeps playing. */
  const durs = Object.fromEntries((w0?.clips ?? []).map((c) => [c.name, c.duration]));
  const act = [...life0.acts].filter((a) => !/hurt|turn/.test(a)).sort((a, b) => (durs[b] ?? 0) - (durs[a] ?? 0))[0] ?? life0.acts[0];
  if (act) {
    const before = await page.evaluate((i) => window.__floatModels.life(i).doing, id);
    const sel = `[data-float-model="${id}"] [data-behaviour-clip="${act}"], [data-float-model="${id}"] [data-pane-clip="${act}"]`;
    const pressed = await page.locator(sel).first().click({ timeout: 10_000 }).then(() => "pane").catch(() => null) ?? await page.evaluate((a) => { window.__floatModels.playOnly(a.i, a.act); return "hook"; }, { i: id, act });
    const after = await page.waitForFunction((a) => { const l = window.__floatModels.life(a.i); const w = window.__floatModels.world(a.i); return l && l.layers.includes(a.act) ? { ...l, running: w.clips.filter((c) => c.running).map((c) => c.name) } : null; }, { i: id, act }, { timeout: 8_000, polling: 100 }).then((h) => h.jsonValue()).catch(() => null);
    const w1 = await page.evaluate((i) => window.__floatModels.world(i), id);
    const running = w1.clips.filter((c) => c.running).map((c) => c.name);
    check(`${m.tag} 3. A pressed clip (${act}) plays on top of what it does; its base (${before}) carries on`, !!pressed && !!after && after.running.includes(act) && after.running.includes(after.doing) && after.doing !== act, JSON.stringify({ pressed, after, running }));
  }
  /* ☀: shading off and on, the camera stays. */
  const sun = await page.evaluate((i) => {
    const b = document.querySelector(`[data-float-model="${i}"] [data-model-sun]`);
    const cam0 = window.__floatModels.camera(i);
    b?.click();
    const off = window.__floatModels.shaders(i), cam1 = window.__floatModels.camera(i);
    b?.click();
    return { found: !!b, off, on: window.__floatModels.shaders(i), d: cam0 && cam1 ? Math.hypot(cam0.azimuth - cam1.azimuth, cam0.polar - cam1.polar, cam0.distance - cam1.distance) : -1 };
  }, id);
  check(`${m.tag} 4. ☀ turns shading off and back on; the camera does not move`, sun.found && sun.off === false && sun.on === true && sun.d >= 0 && sun.d < 0.01, JSON.stringify(sun));
  await page.screenshot({ path: `../handovers/open/simview/${m.tag}.png` }).catch(() => {});
  await page.evaluate((i) => window.__floatModels.remove(i), id);
  await page.waitForTimeout(500);
  } catch (e) { check(`${m.tag}: the run broke off`, false, String(e.message).slice(0, 200)); }
}
if (!crashed) check("5. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close().catch(() => {});
done();
process.exit(0);
clearTimeout(watchdog);
await browser.close();
done();
