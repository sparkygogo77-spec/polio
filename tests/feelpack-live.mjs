#!/usr/bin/env node
/**
 * 🫨 FEELPACK live: the constructs and the new feel in the Builder (a dev server; no Helper).
 *   BASE=http://localhost:3873 SHOTS=<folder> node tests/feelpack-live.mjs
 * 1. The sandbox (the Dark Lantern from public/models: the Helper refuses a lane's port) → its 🐂 tool opens the construct lab over it, with six chips; each one's view draws its pieces and runs form → hold →
 *    shatter → gone; a picture of each held, and of one forming and one shattering.
 * 2. No panel of the lab covers another, wide and narrow.
 * 3. Play (/fplab): the view's feel knows the new events and lands from 1.2 blocks; Doom's held beam widens the real
 *    view and blows wind streaks; a gun shot nods it a little (picture of the beam's feel).
 */
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { panelBoxes, overlaps, describe, CONSTRUCTLAB_PANELS } from "./lib/no-overlap.mjs";

const BASE = process.env.BASE ?? "http://localhost:3873";
const SHOTS = process.env.SHOTS ?? "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, n = 0;
const ok = (c, w) => { n++; console.log(`${c ? "  ok  " : " FAIL "} ${w}`); if (!c) bad++; };
const shot = async (el, name) => { if (SHOTS) await el.screenshot({ path: join(SHOTS, name) }); };
const browser = await chromium.launch({ args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
try {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  /* the lab opens over the sandbox (🧰 SANDPANELS), as tests/sandpanels.mjs opens it */
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await page.evaluate(() => { for (const k of ["polio.sandbox.v1", "polio.sandbox.panels.v1"]) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); for (const k of Object.keys(localStorage)) if (k.startsWith("polio.constructlab.")) localStorage.removeItem(k); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  /* Home's hook comes first; leaving Home lets the sandbox's view load */
  for (let i = 0; i < 120; i++) {
    const v = await page.evaluate(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; });
    if (v) break;
    await page.waitForTimeout(2500);
  }
  await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 10_000 });
  await page.evaluate((b) => window.__floatModels.sandbox([{ name: "dark_lantern", url: `${b}/models/dark_lantern.glb`, ext: "glb" }]), BASE);
  await page.waitForSelector('[data-sandbox-panel-icon="bull"]', { timeout: 300_000 });
  await page.click('[data-sandbox-panel-icon="bull"]', { timeout: 60_000 });
  await page.locator("[data-sandbox-wide] [data-construct-lab]").waitFor({ timeout: 60_000 });
  const chips = await page.locator("[data-cl-pick]").evaluateAll((els) => els.map((e) => e.getAttribute("data-cl-pick")));
  ok(chips.length === 6, `six construct chips (${chips.join(", ")})`);
  const phaseOf = () => page.locator("[data-cl-forming-canvas]").evaluate((c) => ({ phase: c.dataset.phase, drawn: Number(c.dataset.drawn), light: Number(c.dataset.light) }));
  const waitPhase = async (want, ms = 12_000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const p = await phaseOf().catch(() => null); if (p?.phase === want && p.drawn > 0) return p; await page.waitForTimeout(40); } return null; };
  for (const id of chips) {
    await page.locator(`[data-cl-pick="${id}"]`).click();
    await page.locator(`[data-cl-forming="${id}"]`).waitFor({ timeout: 20_000 });
    const box = await page.locator(`[data-cl-forming="${id}"]`).boundingBox();
    ok(!!box && box.y >= 0 && box.y + box.height <= 1000, `${id}: its forming view is on screen as the lab opens (top ${Math.round(box?.y ?? -1)}px)`);
    const seen = [];
    const t0 = Date.now();
    while (Date.now() - t0 < 9000 && seen.length < 4) { const p = await phaseOf(); if (p.phase && seen.at(-1) !== p.phase) seen.push(p.phase); await page.waitForTimeout(50); }
    const held = await waitPhase("hold");
    if (held) await shot(page.locator(`[data-cl-forming="${id}"]`), `construct-${id}-hold.png`);
    ok(!!held && held.drawn > 100 && seen.includes("form") && seen.includes("shatter"), `${id}: ${held?.drawn ?? 0} pieces drawn while it holds; it went ${seen.join(" → ")}`);
  }
  /* one forming and one shattering, mid-way */
  await page.locator(`[data-cl-pick="wall_barrier"]`).click();
  const forming = await waitPhase("form");
  if (forming) { await page.waitForTimeout(350); await shot(page.locator("[data-cl-forming]"), "construct-wall-forming.png"); }
  const breaking = await waitPhase("shatter");
  if (breaking) { await page.waitForTimeout(300); await shot(page.locator("[data-cl-forming]"), "construct-wall-shatter.png"); }
  ok(!!forming && !!breaking, "the wall caught forming and shattering");
  await page.locator(`[data-cl-pick="rage_bull"]`).click();
  await page.locator("[data-cl-strip]").waitFor({ timeout: 20_000 });
  ok(await page.locator("[data-cl-loop]").count() > 0, "the bull keeps its run strip and ram loop under its form");
  for (const w of [1500, 1000]) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(400);
    const o = overlaps(await panelBoxes(page, CONSTRUCTLAB_PANELS));
    ok(!o.length, `no lab panel covers another at ${w}px${o.length ? ": " + describe(o) : ""}`);
  }
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "constructlab-page.png") });

  /* 3. Play's feel */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${BASE}/fplab`, { waitUntil: "load", timeout: 300_000 });
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 300_000 });
  await page.waitForTimeout(1500);
  const table = await page.evaluate(() => { const F = window.__playtest.feel.feel; return { kinds: ["doom_beam_start", "doom_beam_hold", "doom_beam_impact", "doom_cast", "gun_fire", "gun_ads", "gun_reload", "gun_empty", "construct_form", "construct_shatter", "boss_roar"].filter((k) => !F.event(k)), min: F.num("land.min_blocks", 3) }; });
  ok(table.kinds.length === 0 && Math.abs(table.min - 1.2) < 1e-6, `Play's feel knows the 11 new events${table.kinds.length ? ` (missing ${table.kinds})` : ""} and lands from ${table.min} blocks`);
  const beam = await page.evaluate(async () => {
    const st = window.__playtest, F = st.feel.feel, base = st.camera.fov;
    F.post("doom_beam_start", 1); F.post("doom_beam_hold", 1);
    for (let i = 0; i < 5; i++) { F.tick(); await new Promise((r) => requestAnimationFrame(() => r())); }
    return { base, ...st.feelReadout() };
  });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "play-doom-beam-feel.png") });
  ok(beam.live.includes("doom_beam_hold") && beam.viewFov > beam.base * 1.005 && beam.streak > 0.1, `Doom's held beam widens the view (${beam.base.toFixed(1)}° → ${beam.viewFov.toFixed(1)}°) and blows wind streaks (${beam.streak})`);
  const gun = await page.evaluate(async () => {
    const st = window.__playtest, F = st.feel.feel;
    for (let i = 0; i < 40; i++) F.tick();
    F.post("gun_fire", 1); F.tick(); F.tick();
    return st.feelReadout();
  });
  ok(gun.live.includes("gun_fire") && gun.pitch < 0 && Math.abs(gun.pitch) < 1.2, `a gun shot nods the view up a little (${gun.pitch}°), no big shake`);
} finally {
  await browser.close();
}
console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`);
process.exit(bad ? 1 : 0);
