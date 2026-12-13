#!/usr/bin/env node
/**
 * 🎭 DOOMPERFECT: the Iron Monarch. First the cape's cloth with no browser: it hangs when he stands, lifts with speed,
 * settles after he stops, never stretches like rubber and never goes through his back; Dye keeps shading. Then, given an
 * address, the live stage: he loads, runs, the cape answers, all four powers fire and break stone, nothing overlaps.
 *
 *   node tests/doomperfect.mjs
 *   node --import ../shared/pw-args.mjs tests/doomperfect.mjs http://localhost:3777 [picture folder]
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { CLIPS, solve, stand, stride, skirt, unplace } from "../src/features/skins/doom/rig.ts";
import { COLS, Cape, LENGTH, N, ROWS } from "../src/features/skins/doom/cape.ts";
import { dye, toHsl } from "../src/features/skins/dye.ts";

const BASE = process.argv[2], SHOTS = process.argv[3] || "";
let fail = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fail++; };

/* ---- cloth ---- */
{
  const cape = new Cape(), lift = () => { const a = (N - 8) * 3, b = 7 * 3, x = cape.x; return (Math.atan2(Math.hypot(x[a] - x[b], x[a + 2] - x[b + 2]), x[b + 1] - x[a + 1]) * 180) / Math.PI; };
  let z = 0, phase = 0, worst = 0, deep = 0, M;
  const go = (seconds, speed) => { for (let i = 0; i < seconds * 60; i++) { z += speed / 60; phase += speed / 69 / 60; const p = skirt(speed ? stride(phase, speed > 80 ? 1 : 0) : stand(0)); M = solve({ ...p, root: { p: [0, p.root?.p?.[1] ?? 0, z], r: [0, 0, 0] } }); cape.step(1 / 60, M); check(); } };
  const check = () => { for (let c = 0; c < COLS; c++) { let l = 0; for (let r = 1; r < ROWS; r++) { const a = (r * COLS + c) * 3, b = a - COLS * 3; l += Math.hypot(cape.x[a] - cape.x[b], cape.x[a + 1] - cape.x[b + 1], cape.x[a + 2] - cape.x[b + 2]); } worst = Math.max(worst, l / LENGTH); } for (let i = COLS * 3; i < N; i++) { const v = unplace(M.body, [cape.x[i * 3], cape.x[i * 3 + 1], cape.x[i * 3 + 2]]); if (Math.abs(v[0]) < 4 && v[1] > 12.5 && v[1] < 22 && v[2] > -2.9) deep = Math.max(deep, v[2] + 2.9); } };
  go(3, 0); const still = lift(); go(3, 69); const walk = lift(); go(3, 96); const run = lift(); go(4, 0); const after = lift();
  ok(still < 16, `standing, it hangs (${still.toFixed(0)}°)`); ok(walk > still + 10, `walking lifts it (${walk.toFixed(0)}°)`); ok(run > walk + 5, `running lifts it more (${run.toFixed(0)}°)`); ok(after < 18, `it settles when he stops (${after.toFixed(0)}°)`);
  ok(worst < 1.12, `it never stretches like rubber (${((worst - 1) * 100).toFixed(1)}% at most)`); ok(deep < 1.2, `it stays out of his back (${deep.toFixed(2)} pixels at most)`); ok(cape.x.every(Number.isFinite), "every point is a real place");
  const a = new Cape(), b = new Cape({ ...a.feel, gravity: 300 }); for (const [c, w] of [[a, 0], [b, 0]]) for (let i = 0; i < 240; i++) c.step(1 / 60, solve(stand(0)), [0, 0, -90 + w]); const h = (c) => c.x[(N - 8) * 3 + 1]; ok(h(b) < h(a) - 1, "a heavier cape hangs lower in the same wind");
  ok(CLIPS.every((c) => Object.values(c.pose(0.37)).every((m) => [...(m.r ?? []), ...(m.p ?? [])].every(Number.isFinite))), `${CLIPS.length} moves are whole`);
}
{
  const px = new Uint8ClampedArray([0x1f, 0x4c, 0x2b, 255, 0x36, 0x75, 0x45, 255, 0x69, 0x78, 0x85, 255, 0xdb, 0xa6, 0x3a, 255]), n = dye(px, "#296037", "#7a1f8f"), a = toHsl(px[0], px[1], px[2]), b = toHsl(px[4], px[5], px[6]);
  ok(n === 2 && Math.abs(a[0] - 289) < 4 && b[2] > a[2] && px[8] === 0x69 && px[12] === 0xdb, "Dye recolours his greens, keeps light and dark, leaves steel and gold");
}

/* ---- the stage ---- */
if (BASE) {
  const { chromium } = await import("playwright-core"), { describe, overlaps, panelBoxes } = await import("./lib/no-overlap.mjs"); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 760 } }); await ctx.route(/127\.0\.0\.1:47821|localhost:47821/, (r) => r.abort());
    const page = await ctx.newPage(), errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => { if (m.type() === "error" && /shader|WebGL|THREE/i.test(m.text())) errs.push(m.text().slice(0, 500)); });
    await page.goto(`${BASE}/builder/skins?full=1&live=1`, { waitUntil: "load", timeout: 240000 }); await page.waitForSelector('[data-doom="ready"]', { timeout: 240000 });
    const out = (k) => page.$eval("[data-doom-out]", (e, k) => Number(e.dataset[k] ?? 0), k), frames = async (n) => { const f = await out("frame"); await page.waitForFunction((t) => Number(document.querySelector("[data-doom-out]").dataset.frame ?? 0) >= t, f + n, { timeout: 240000, polling: 200 }); };
    const v = await page.locator("[data-doom-view]").boundingBox(), shot = async (n) => { if (SHOTS) await page.locator("[data-doom-view]").screenshot({ path: join(SHOTS, `${n}.png`), timeout: 120000 }).catch((e) => console.log(`     (no picture ${n}: ${String(e).split("\n")[0]})`)); };
    const t0 = Date.now(); await frames(30); console.log(`     (${((Date.now() - t0) / 30).toFixed(0)} ms a frame on the processor)`); ok(true, "he loads and stands there"); const rest = await out("lift"); await shot("stand");
    await page.focus("[data-doom-view]"); await page.keyboard.press("KeyW"); await page.evaluate(() => { const e = document.querySelector("[data-doom-view]"); e.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", bubbles: true })); }); await frames(36);
    ok(await out("speed") > 3, `he moves (${await out("speed")} blocks a second)`); const moving = await out("lift"); ok(moving > rest + 8, `and the cape answers (${rest}° to ${moving}°)`); await shot("move"); await page.keyboard.up("KeyW"); await frames(24);
    const at = [v.x + v.width * 0.36, v.y + v.height * 0.36];
    for (const p of ["gauntlet", "twin", "sphere", "nova"]) {
      await page.click(`[data-doom-power="${p}"]`); await page.mouse.move(...at); await page.mouse.down(); await frames(p === "sphere" || p === "nova" ? 30 : 18); ok(await out("power") > 0.9, `${p}: he holds it`); await shot(p); await page.mouse.up(); if (p === "sphere" || p === "nova") { await frames(p === "nova" ? 6 : 8); await shot(`${p}-go`); } await frames(22); ok(await out("power") < 0.2, `${p}: and lets it go`);
    }
    await page.click("[data-doom-hood]"); await frames(30); await shot("hood");
    await page.fill('[data-doom-colour="Cloth"]', "#7a1f8f"); await frames(4); await shot("dyed");
    for (const w of [1400, 900, 640]) { await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(900); const over = overlaps(await panelBoxes(page, ["stage", "settings"].map((n) => [n, `[data-doom-panel="${n}"]`]))), spill = await page.$$eval("[data-doom-panel]", (e) => e.filter((x) => x.scrollWidth > x.clientWidth + 2).map((x) => x.dataset.doomPanel)); ok(!over.length && !spill.length, `no overlap at ${w} ${describe(over)} ${spill}`); }
    if (SHOTS) await page.screenshot({ path: join(SHOTS, "page-640.png") }).catch(() => {});
    ok(!errs.length, `no errors ${errs.slice(0, 2).join(" | ")}`);
  } finally { await browser.close(); }
}
console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
