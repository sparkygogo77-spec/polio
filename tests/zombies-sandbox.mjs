#!/usr/bin/env node
/**
 * 🧟 ZOMBIESAND, Layer C (handovers/open/zombies.md § 4): the sandbox's Zombies mode seen once in the real Builder.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/zombies-sandbox.mjs http://localhost:3471
 *
 * In a sandbox (J's croc take as the main model, through the Helper; skipped without it):
 *  1. The foot bar's Zombies switch turns the mode on: round 1 starts (HUD "Round 1", the big "Round 1" words, 500 points).
 *  2. Six zombies come in over the round, each built from its feet up (the sandbox's teleport-in), never more than 24 up.
 *  3. At their own speeds: no two the same, walkers and shamblers by round 1's mix.
 *  4. A 1911 shot on a zombie gives a damage number over it (40 close up) and points (+10 a hit).
 *  5. Killing all six ends the round; after the pause the HUD says Round 2 and 8 are coming.
 *  6. No sandbox panel covers another with the HUD up (🧱 no-overlap), at two window widths.
 * The game speed slider is set to 2× through `window.__zombies.tune` (the same slider J has under ⚙), so it takes
 * seconds, not a minute; nothing else is sped up. A picture goes to SHOTS=<folder> when asked.
 *
 * Covers: src/features/models/stage/zombies.ts, src/features/zombies/ZombiesHud.tsx, src/features/zombies/flow.ts, src/features/zombies/figure.ts
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(skipped: no Builder URL)"); process.exit(done()); }
const LIVE = "C:/Users/Josh/Documents/LanternLive/creatures/croc/croc_a100.glb";
if (!fs.existsSync(LIVE)) { console.log("SKIP: J's croc take is not on this PC (LanternLive)"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const { panelBoxes, overlaps, SANDBOX_PANELS } = await import("./lib/no-overlap.mjs");
const HELPER = "http://127.0.0.1:47821";
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(180_000);
const errs = [];
page.on("pageerror", (e) => { if (errs.length < 6) errs.push(e.message.slice(0, 300)); });
/* The Helper, reached with the Builder's origin; nothing posts to the coordinator from here. */
await page.route(`${HELPER}/**`, async (route) => {
  const req = route.request();
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  if (req.method() === "POST") return route.fulfill({ status: 200, headers: cors, body: '{"ok":true}' });
  try {
    const r = await fetch(req.url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
const state = () => page.evaluate(() => window.__zombies?.state() ?? null);
const shot = (n) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }).catch(() => {}) : null);
try {
  for (let t = Date.now(); ; ) { try { await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); break; } catch (e) { if (Date.now() - t > 240_000) throw e; await page.waitForTimeout(3000); } }
  await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.zombies.v1"); } catch { /* fresh */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate((u) => window.__floatModels.sandbox([{ name: "croc_a100", url: u, ext: "glb" }]), `${HELPER}/projects/model?project=lanterns&path=${encodeURIComponent("creatures/croc/croc_a100.glb")}`);
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
  await page.waitForSelector("[data-zombies-toggle]", { timeout: 120_000 });
  await page.waitForTimeout(1500);

  /* 1. on (the game speed slider at ½× while shooting: test browsers draw on the processor, slowly; 4× through the pause) */
  await page.evaluate(() => document.querySelector("[data-zombies-toggle]").click());
  await page.waitForFunction(() => !!window.__zombies?.state(), null, { timeout: 60_000 });
  await page.evaluate(() => window.__zombies.tune({ gameSpeed: 0.5 }));
  const s0 = await state();
  await page.waitForFunction(() => document.querySelector("[data-zombies-round]")?.getAttribute("data-zombies-round") === "1", null, { timeout: 20_000 }).catch(() => {}); /* the round rides on the icon since SANDFACE */
  const hud = await page.evaluate(() => ({ round: `Round ${document.querySelector("[data-zombies-round]")?.getAttribute("data-zombies-round") ?? ""}`, moment: document.querySelector("[data-zombies-moment]")?.getAttribute("data-zombies-moment") ?? "" }));
  check("1 Zombies on: round 1 starts with 6 to come and 500 points", s0.round === 1 && s0.total === 6 && s0.points === 500, JSON.stringify({ round: s0.round, total: s0.total, points: s0.points }));
  check("1b the HUD says Round 1 and the big words say it too", /Round 1/.test(hud.round) && s0.moment?.text === "Round 1", JSON.stringify({ ...hud, words: s0.moment?.text }));
  await shot("zombies-1-on");

  /* 2-5. they come in; each is shot as it stands up (the first on the body, the rest in the head) until round 2 */
  const seen = new Map();
  let most = 0, first = null, firstAfter = null, firstBefore = 0, hudPoints = false, pictured = false;
  for (let t = Date.now(); Date.now() - t < 400_000; ) {
    const s = await state();
    if (s.round >= 2 || s.down) break;
    if (s.phase === "pause" && s.tune.gameSpeed < 4) await page.evaluate(() => window.__zombies.tune({ gameSpeed: 4 }));
    most = Math.max(most, s.alive);
    for (const z of s.zombies) if (!seen.has(z.id)) seen.set(z.id, z);
    if (!pictured && s.zombies.length >= 2) { pictured = true; await shot("zombies-2-coming"); }
    const up = s.zombies.some((z) => !z.rising);
    if (!first && up && s.mag > 0 && !s.reloading) {
      firstBefore = s.points;
      first = await page.evaluate(() => window.__zombies.shoot(0, "body"));
      firstAfter = await state();
      hudPoints = await page.waitForFunction(() => document.querySelector("[data-zombies-points]")?.getAttribute("data-zombies-points") === String(window.__zombies.state().points), null, { timeout: 20_000 }).then(() => true, () => false);
      await shot("zombies-3-shot");
    } else if (s.mag === 0 && !s.reloading) await page.evaluate(() => window.__zombies.reload());
    else if (up && !s.reloading) await page.evaluate(() => window.__zombies.shoot(0, "head"));
    await page.waitForTimeout(50);
  }
  const zs = [...seen.values()];
  check("2 six zombies come in over round 1", zs.length === 6, `${zs.length} seen`);
  check("2b each is built in from its feet up (the sandbox's teleport-in)", zs.length > 0 && zs.every((z) => z.beamed), zs.map((z) => (z.beamed ? "feet-up" : "no")).join(" "));
  check("2c never more than 24 up", most <= 24, `most ${most}`);
  const speeds = zs.map((z) => z.speed), tiers = new Set(zs.map((z) => z.tier));
  check("3 each its own speed (no two the same), round 1 walkers and shamblers", new Set(speeds).size === zs.length && [...tiers].every((t) => t === "walk" || t === "shamble"), `${speeds.join(", ")} · ${[...tiers].join(", ")}`);
  check("4 a 1911 shot hits for the card's damage (25 to 40 by distance) and +10", first && first.damage >= 25 && first.damage <= 40 && firstAfter.points === firstBefore + 10 && !first.killed, JSON.stringify(first));
  check("4b a damage number floats over it", !!firstAfter && firstAfter.damageMade.at(-1) === String(first?.damage), JSON.stringify(firstAfter?.damageMade));
  check("4c the HUD shows the points, and the 1911 has 7 left", hudPoints && firstAfter?.mag === 7, `mag ${firstAfter?.mag}`);
  await page.waitForFunction(() => window.__zombies.state().round >= 2 || window.__zombies.state().down, null, { timeout: 120_000 }).catch(() => {});
  const s2 = await state();
  const round2 = await page.waitForFunction(() => /Round 2/.test(`Round ${document.querySelector("[data-zombies-round]")?.getAttribute("data-zombies-round") ?? ""}`) && `Round ${document.querySelector("[data-zombies-round]").getAttribute("data-zombies-round")}`, null, { timeout: 20_000 }).then((h) => h.jsonValue(), () => "");
  check("5 all six down, then the pause, then round 2 with 8", s2.round === 2 && s2.total === 8 && /Round 2/.test(round2), JSON.stringify({ round: s2.round, total: s2.total, down: s2.down, hud: round2 }));
  check("5b points earned on the way (hits and head kills)", s2.points > 500 + 6 * 100, `${s2.points}`);
  await shot("zombies-4-round2");

  /* 6. no overlaps */
  for (const w of [1280, 900]) {
    await page.setViewportSize({ width: w, height: 760 });
    await page.waitForTimeout(800);
    const boxes = await panelBoxes(page, SANDBOX_PANELS);
    const bad = overlaps(boxes);
    check(`6 at ${w} px no sandbox panel covers another (the HUD among them)`, boxes.some((b) => b.name === "zombies HUD") && bad.length === 0, bad.map((p) => p.join(" × ")).join("; ") || `${boxes.length} panels`);
  }

  /* off: the mode goes */
  await page.evaluate(() => document.querySelector("[data-zombies-toggle]").click());
  await page.waitForTimeout(500);
  check("7 Zombies off: the HUD and the mode go", !(await page.evaluate(() => !!document.querySelector("[data-zombies-hud]") || !!window.__zombies)));
  if (errs.length) console.log("page errors:", errs.join(" | "));
} finally {
  await browser.close();
}
process.exit(done());
