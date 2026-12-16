#!/usr/bin/env node
/**
 * 🌍 SANDWORLD (J, 15-16 Dec 2026): the sandbox world like his game, seen once in the real Builder.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/sandworld.mjs http://localhost:3866
 *
 * In a sandbox (J's croc take as the main model, through the Helper; skipped without it), at midnight, with a browser that
 * had kept the old "game sky only in Play" switch:
 *  1. The game sky is up on the board too, and its stars and moon are out (night near 1).
 *  2. Water is squares on wet columns only, each at that column's water top: no plane riding under the whole world.
 *  3. The villager is something your gun hits: a round to his head brings him down (he gets up later).
 *  4. Zombies (the foot bar's switch): a huge round to the body leaves one standing, shoved back; one to the head ends it.
 * Pictures (the night sky, the water) go to SHOTS=<folder> when asked.
 *
 * Covers: src/features/models/gameLook.ts, src/features/models/engine/day.ts, src/features/models/genWorld.ts, src/features/models/stage/targets.ts, src/features/models/stage/zombies.ts, src/features/creatures/companion/companion.ts
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(skipped: no Builder URL)"); process.exit(done()); }
const LIVE = "C:/Users/Josh/Documents/LanternLive/creatures/croc/croc_a100.glb";
if (!fs.existsSync(LIVE)) { console.log("SKIP: J's croc take is not on this PC (LanternLive)"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const HELPER = "http://127.0.0.1:47821";
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(180_000);
const errs = [];
page.on("pageerror", (e) => { if (errs.length < 6) errs.push(e.message.slice(0, 300)); });
await page.route(`${HELPER}/**`, async (route) => {
  const req = route.request();
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  if (req.method() === "POST") return route.fulfill({ status: 200, headers: cors, body: '{"ok":true}' });
  try {
    const r = await fetch(req.url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
const shot = (n) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }).catch(() => {}) : null);
try {
  for (let t = Date.now(); ; ) { try { await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); break; } catch (e) { if (Date.now() - t > 240_000) throw e; await page.waitForTimeout(3000); } }
  await page.evaluate(() => {
    localStorage.setItem("polio.sandbox.day.v1", JSON.stringify({ hour: 0, run: false }));
    localStorage.setItem("polio.sandbox.look.v1", JSON.stringify({ on: true, sky: "play", sway: true, glow: false, beamDark: true }));
    localStorage.removeItem("polio.sandbox.zombies.v1");
  });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate((u) => window.__floatModels.sandbox([{ name: "croc_a100", url: u, ext: "glb" }]), `${HELPER}/projects/model?project=lanterns&path=${encodeURIComponent("creatures/croc/croc_a100.glb")}`);
  const up = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt && window.__floatModels.smart(i)?.gen ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then(() => true).catch(() => false);
  if (!up) console.log("  sandbox not up:", id, JSON.stringify(await page.evaluate((i) => window.__floatModels.sandboxState(i), id)));
  await page.waitForTimeout(4000);

  /* 1. the night sky */
  const sky = await page.evaluate((i) => { const st = window.__floatModels.smart(i), s = st?.shade; if (!s) return null; const u = s.sky.material.uniforms; return { when: s.state().sky, shown: s.sky.visible, night: Math.round(u.night.value * 100) / 100 }; }, id);
  check("1 the game sky is up on the board, stars and moon out at midnight", !!sky && sky.when === "always" && sky.shown && sky.night > 0.9, JSON.stringify(sky));
  await page.evaluate((i) => { const st = window.__floatModels.smart(i), c = st.controls.target; window.__floatModels.lookFrom(i, [c.x - 6, c.y + 3, c.z - 6], [c.x + 20, c.y + 22, c.z + 20]); }, id);
  await page.waitForTimeout(2500);
  await shot("sandworld-1-night-sky");

  /* 2. water only on wet columns */
  const water = await page.evaluate((i) => {
    const g = window.__floatModels.smart(i)?.gen; if (!g) return null;
    let squares = 0, off = 0, plane = 0;
    g.group.traverse((o) => {
      if (o.name !== "gen_water") return;
      if (!o.isInstancedMesh) { plane++; return; }
      const a = o.instanceMatrix.array;
      for (let k = 0; k < o.count; k++) { squares++; const x = a[k * 16 + 12], y = a[k * 16 + 13], z = a[k * 16 + 14], w = g.waterAt(x, z); if (w === null || Math.abs(w - y) > 1e-3 || g.groundAt(x, z) >= w) off++; }
    });
    return { squares, off, plane };
  }, id);
  check("2 water is a square on each wet column at its top, no plane under the whole world", !!water && water.plane === 0 && water.squares > 0 && water.off === 0, JSON.stringify(water));
  await page.evaluate((i) => { const st = window.__floatModels.smart(i), c = st.controls.target; window.__floatModels.lookFrom(i, [c.x - 4, c.y + 26, c.z + 30], [0, -1, 50]); }, id);
  await page.waitForTimeout(2500);
  await shot("sandworld-2-water");

  /* 3. the villager goes down to a round in the head */
  const t3 = await page.evaluate((i) => window.__floatModels.targets(i), id);
  const v = t3?.find((t) => t.id === "villager");
  if (!v) console.log("  (no villager in this sandbox:", JSON.stringify(t3), ")");
  else {
    await page.evaluate(([i, d]) => window.__floatModels.hitTarget(i, "villager", d, "head"), [id, 90]);
    await page.waitForTimeout(1200);
    const p = await page.evaluate((i) => window.__floatModels.personState(i), id);
    check("3 a round to the villager's head brings him down", p?.down === true && p.hp === 0, JSON.stringify({ down: p?.down, hp: p?.hp }));
  }

  /* 4. zombies: the body takes anything, the head ends it */
  await page.waitForSelector("[data-zombies-toggle]", { timeout: 120_000 });
  await page.evaluate(() => document.querySelector("[data-zombies-toggle]").click());
  await page.waitForFunction(() => !!window.__zombies?.state(), null, { timeout: 60_000 });
  await page.evaluate(() => window.__zombies.tune({ gameSpeed: 2 }));
  const z = await page.waitForFunction((i) => window.__floatModels.targets(i)?.find((t) => t.id.startsWith("zombie_")) ?? null, id, { timeout: 120_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
  if (!z) check("4 a zombie came up to shoot", false, "none in 2 minutes");
  else {
    await page.evaluate(() => window.__zombies.tune({ gameSpeed: 0.05 }));
    const zid = Number(z.id.slice(7));
    const before = await page.evaluate((n) => window.__zombies.state().zombies.find((x) => x.id === n), zid);
    await page.evaluate(([i, t, dir]) => window.__floatModels.hitTarget(i, t, 5000, "body", dir), [id, z.id, [1, 0]]);
    await page.waitForTimeout(2500);
    const after = await page.evaluate((n) => window.__zombies.state().zombies.find((x) => x.id === n) ?? null, zid);
    check("4 a huge round to the body leaves the zombie standing (1 hp), shoved back along the shot", !!after && after.hp >= 1 && after.x > before.x + 0.02, JSON.stringify({ before: before && { hp: before.hp, x: before.x }, after: after && { hp: after.hp, x: after.x } }));
    await page.evaluate(([i, t]) => window.__floatModels.hitTarget(i, t, 200, "head"), [id, z.id]);
    await page.waitForTimeout(800);
    const gone = await page.evaluate((n) => !window.__zombies.state().zombies.some((x) => x.id === n), zid);
    check("4b a round to the head ends it", gone, String(gone));
  }
  check("no page errors", errs.length === 0, errs.join(" | "));
} catch (e) {
  check("ran to the end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(done());
