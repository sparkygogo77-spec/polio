#!/usr/bin/env node
/**
 * 🌈 SHADERS in Play's Esc menu (J, 29 Nov 2026: "give me the option to choose settings and what to enable from the
 * shaders based on what you consider capable").
 *
 * Red on the base, green with this lane:
 *   1. Play's menu has a Shaders page with the pack's profiles and one switch per effect;
 *   2. each switch turns its pass (or scene effect) on and off;
 *   3. a slider's value is kept across a reload;
 *   4. profiles set the switches (Off = all off, Ultra = shadows quality 3 at 256); Reset to my game = his in-game settings;
 *   5. the frame-time line shows a number;
 *   6. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/playtest-shaders.mjs http://localhost:3252 [shots-dir]
 *
 * Covers: src/features/playtest/shaders.ts, src/features/playtest/Playtest.tsx, src/features/playtest/PlayStage.ts
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";
import { webTakeGlb } from "./playtest-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3252").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const { page, errors, close } = await open(BASE);
await page.route("**/playtest-test/*.glb", (route) => route.fulfill({ status: 200, contentType: "model/gltf-binary", body: webTakeGlb() }));
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };
const URL = `${BASE}/models?model=${encodeURIComponent("/playtest-test/web.glb")}&name=web`;
const openPlay = async () => {
  await page.goto(URL);
  await page.waitForSelector("[data-model-game]", { timeout: 90_000 });
  await page.locator("[data-model-game]").click();
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 20_000 });
  await page.locator('[data-playtest-page="shaders"]').click();
  await page.waitForTimeout(300);
};
const state = () => page.evaluate(() => window.__playtest.shaders.state());

try {
  await page.goto(BASE);
  await page.evaluate(() => localStorage.removeItem("polio.playtest.shaders.v1"));
  await openPlay();
  /* 1 */
  const ui = await page.evaluate(() => ({
    profiles: [...document.querySelectorAll("[data-shader-profile]")].map((e) => e.getAttribute("data-shader-profile")),
    effects: [...document.querySelectorAll("[data-shader-switch]")].map((e) => e.getAttribute("data-shader-switch")),
  }));
  check("1. the Shaders page has the pack's profiles and a switch per effect", ["POTATO", "LOW", "MEDIUM", "HIGH", "ULTRA", "GAME", "OFF"].every((p) => ui.profiles.includes(p)) && ["bloom", "tonemap", "fog", "shadows", "ao", "vignette", "dof", "fxaa", "outline"].every((e) => ui.effects.includes(e)), JSON.stringify(ui));
  await page.locator('[data-shader-profile="OFF"]').click(); await page.waitForTimeout(250);
  await shot("shaders-off");
  await page.locator('[data-shader-profile="GAME"]').click(); await page.waitForTimeout(400);
  await shot("shaders-lr");
  /* 2: each switch flips its pass. */
  const flips = {};
  for (const [id, key] of [["bloom", "bloom"], ["ao", "ao"], ["dof", "dof"], ["fxaa", "fxaa"], ["fog", "fog"], ["shadows", "shadows"]]) {
    const before = (await state())[key];
    await page.evaluate((i) => document.querySelector(`[data-shader-switch="${i}"]`).click(), id); await page.waitForTimeout(150);
    const after = (await state())[key];
    await page.evaluate((i) => document.querySelector(`[data-shader-switch="${i}"]`).click(), id); await page.waitForTimeout(150);
    const back = (await state())[key];
    flips[id] = before !== after && back === before;
  }
  check("2. each switch turns its pass on and off (bloom, AO, depth of field, FXAA, fog, shadows)", Object.values(flips).every(Boolean), JSON.stringify(flips));
  /* 3: slider kept across a reload. */
  await page.evaluate(() => {
    const el = document.querySelector('[data-shader-slider="TM_EXPOSURE"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "1.5");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  await openPlay();
  const kept = await page.evaluate(() => document.querySelector('[data-shader-value="TM_EXPOSURE"]')?.textContent);
  check("3. a slider's value is kept across a reload (exposure 1 → 1.5)", kept === "1.5", String(kept));
  /* 4: profiles. */
  await page.locator('[data-shader-profile="OFF"]').click(); await page.waitForTimeout(200);
  const off = await state();
  await page.locator('[data-shader-profile="ULTRA"]').click(); await page.waitForTimeout(400);
  const ultra = await state();
  const uv = await page.evaluate(() => ({ q: document.querySelector('[data-shader-value="SHADOW_QUALITY"]')?.textContent, d: document.querySelector('[data-shader-value="shadowDistance"]')?.textContent }));
  await shot("shaders-ultra");
  check("4. Off turns every effect off; Ultra turns them back on with shadows quality 3 at 256", !off.composer && !off.bloom && !off.shadows && ultra.composer && ultra.shadows && ultra.ao && uv.q === "3" && uv.d === "256", JSON.stringify({ off, ultra, uv }));
  /* 4b: Reset to my game. */
  await page.evaluate(() => document.querySelector("[data-shader-reset]").click()); await page.waitForTimeout(300);
  const game = await page.evaluate(() => ({ d: document.querySelector('[data-shader-value="shadowDistance"]')?.textContent, x: document.querySelector('[data-shader-value="TM_EXPOSURE"]')?.textContent, pressed: document.querySelector('[data-shader-profile="GAME"]')?.getAttribute("aria-pressed"), dof: window.__playtest.shaders.state().dof }));
  check("4. Reset to my game puts back your in-game settings (shadow distance 112, exposure 1, depth of field off) and marks My game", game.d === "112" && game.x === "1" && game.pressed === "true" && game.dof === false, JSON.stringify(game));
  /* 5 */
  await page.waitForTimeout(800);
  const ms = await page.evaluate(() => Number(document.querySelector("[data-shader-frame]")?.textContent));
  check("5. the frame-time line shows ms per frame", ms > 0 && ms < 1000, String(ms));
  await page.evaluate(() => localStorage.removeItem("polio.playtest.shaders.v1"));
} catch (e) {
  check("ran without throwing", false, String(e).slice(0, 300));
}
check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
done();
