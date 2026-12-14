#!/usr/bin/env node
/**
 * 🎮 PLAYTEST parts 1-3 in the page (J, 28 Nov 2026: "a crosshair in the model for where the actual center would be for
 * the game … can I test the physics like im playing the game myself").
 *
 * Red on the base, green with this lane:
 *   1. 1st person on a take draws the game's crosshair dead centre; Free hides it;
 *   2. a web take's shots are measured against it: the 1st web dead on (0°), the 2nd 20° off with the view turning
 *      about 450°/s (the test take is made so), and the words for J show on the view after the 2nd shot;
 *   3. Play opens the sandbox inside the model workspace (not the whole screen); the controls are in its settings menu;
 *      a held click swings; a double-tap of W sprints; a move line's slider changes its value live; moon flight starts;
 *   4. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/playtest-aim.mjs http://localhost:3252 [shots-dir]
 *
 * Covers: src/features/playtest/aim.ts, src/features/models/aimOverlay.ts, src/features/models/viewer.ts, src/features/models/ViewBar.tsx, src/features/playtest/Playtest.tsx, src/features/playtest/PlayStage.ts, src/features/playtest/physics.ts
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";
import { webTakeGlb, SHOT2_OFF, SHOT2_TURN } from "./playtest-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3252").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const { page, errors, close } = await open(BASE);
await page.route("**/playtest-test/*.glb", (route) => route.fulfill({ status: 200, contentType: "model/gltf-binary", body: webTakeGlb() }));
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };

/* 🌈 SHADERS: the moves are checked with the shaders off. The headless browser draws without a GPU (about 200 ms a
   frame with every effect on), which makes the timed key checks miss; the looks have tests/playtest-shaders.mjs. */
await page.addInitScript(() => localStorage.setItem("polio.playtest.shaders.v1", JSON.stringify({ profile: "OFF", on: { bloom: false, tonemap: false, light: false, fog: false, shadows: false, ao: false, vignette: false, dof: false, chroma: false, sharpen: false, outline: false, fxaa: false } })));
try {
  await page.goto(`${BASE}/models?model=${encodeURIComponent("/playtest-test/web.glb")}&name=web`);
  await page.waitForFunction(() => window.__polioModels?.model().meshes > 0, null, { timeout: 90_000 }).catch(() => {});
  await page.waitForSelector('[data-model-follow="1P"]', { timeout: 20_000 }).catch(() => {});

  /* 1 */
  await page.locator('[data-model-follow="1P"]').evaluate((e) => e.click());
  await page.waitForTimeout(300);
  const cross = await page.evaluate(() => {
    const el = document.querySelector("[data-model-crosshair]"), c = document.querySelector("[data-crosshair-centre]"), cv = document.querySelector("[data-model-canvas]");
    if (!el || !c || !cv) return null;
    const a = c.getBoundingClientRect(), b = cv.getBoundingClientRect();
    return { shown: getComputedStyle(el).display !== "none", dx: a.x + a.width / 2 - (b.x + b.width / 2), dy: a.y + a.height / 2 - (b.y + b.height / 2) };
  });
  check("1. 1st person draws the game's crosshair dead centre of the view", !!cross && cross.shown && Math.abs(cross.dx) < 2 && Math.abs(cross.dy) < 2, JSON.stringify(cross));
  await shot("1-crosshair");

  /* 2 */
  const report = await page.evaluate(() => JSON.parse(document.querySelector("[data-model-crosshair]")?.getAttribute("data-aim-report") ?? "null"));
  const s1 = report?.[0], s2 = report?.[1];
  check("2. the take's two webs are found and measured against the crosshair", report?.length === 2 && Math.abs(s1.t - 0.5) < 0.05 && Math.abs(s2.t - 1.5) < 0.05, JSON.stringify(report));
  check("…1st web dead on (under 2°)", !!s1 && s1.offDeg < 2, JSON.stringify(s1));
  check(`…2nd web ${SHOT2_OFF}° off, the view turning about ${SHOT2_TURN}°/s just before`, !!s2 && Math.abs(s2.offDeg - SHOT2_OFF) < 2 && Math.abs(s2.turnDegPerS - SHOT2_TURN) < 60, JSON.stringify(s2));
  await page.evaluate(() => window.__polioModels.hold(1.6));
  await page.waitForTimeout(300);
  const words = await page.evaluate(() => { const w = document.querySelector("[data-aim-words]"); return w && getComputedStyle(w).display !== "none" ? w.textContent : null; });
  check("…just after the 2nd shot the view says how far off and how fast it turned", !!words && /2nd web: 2\d° off the crosshair/.test(words) && /°\/s/.test(words), String(words));
  await shot("2-aim");
  await page.locator('[data-model-follow="free"]').evaluate((e) => e.click());
  await page.waitForTimeout(200);
  const hidden = await page.evaluate(() => getComputedStyle(document.querySelector("[data-model-crosshair]")).display === "none");
  check("1. …Free hides the crosshair", hidden, String(hidden));

  /* 3: round 2, the sandbox in the model workspace. */
  await page.locator("[data-model-game]").click();
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 20_000 }).catch(() => {});
  const where = await page.evaluate(() => {
    const b = document.querySelector("[data-playtest]")?.getBoundingClientRect(), w = document.querySelector("[data-model-stage]")?.getBoundingClientRect();
    return b && w ? { same: Math.abs(b.left - w.left) + Math.abs(b.top - w.top) + Math.abs(b.width - w.width) + Math.abs(b.height - w.height) < 4, full: b.width >= innerWidth - 2 && b.height >= innerHeight - 2, crosshair: !!document.querySelector("[data-playtest-crosshair]"), numbers: !!document.querySelector("[data-playtest-numbers]") } : null;
  });
  check("3. Play opens inside the model workspace (its box, not the whole screen), with the crosshair and the numbers", !!where && where.same && !where.full && where.crosshair && where.numbers, JSON.stringify(where));
  const menu = await page.evaluate(() => ({ menu: !!document.querySelector("[data-playtest-menu]"), rules: /cannot walk off a block edge/.test(document.querySelector("[data-playtest-rules]")?.textContent ?? ""), strip: !!document.querySelector("[data-playtest-help]"), moves: [...document.querySelectorAll("[data-playtest-move]")].map((e) => e.getAttribute("data-playtest-move")) }));
  check("3. …the controls are in the settings menu (with the crouch rules), no strip at the bottom; a slim line per move", menu.menu && menu.rules && !menu.strip && ["move", "swing", "zip", "flip", "superjump", "flight", "moon"].every((m) => menu.moves.includes(m)), JSON.stringify(menu));
  await shot("3-sandbox");
  /* A web swing still works (scripted). */
  await page.evaluate(() => {
    const st = window.__playtest; st.reset();
    const e = [st.player.pos[0], st.player.pos[1] + 1.62];
    st.script = { yaw: Math.PI / 2, pitch: Math.atan2(22 - e[1], e[0] - 14), fire: true };
  });
  await page.waitForTimeout(400);
  const mid = await page.evaluate(() => ({ held: window.__playtest.player.line?.kind ?? null, line: document.querySelector('[data-n="line"]')?.textContent }));
  check("3. …a held click shoots a web and holds the line; the corner shows its length", mid.held === "held" && /^\d+\.\d$/.test(mid.line ?? ""), JSON.stringify(mid));
  await page.evaluate(() => { window.__playtest.script = null; });
  /* Double-tap W sprints (the flat scene, keys on the page). */
  await page.locator('[data-playtest-scene="flat"]').click();
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.down("KeyW"); await page.waitForTimeout(600);
  const walk = await page.evaluate(() => ({ v: Math.hypot(...window.__playtest.player.vel), s: window.__playtest.player.sprinting }));
  await page.keyboard.up("KeyW"); await page.waitForTimeout(60); await page.keyboard.down("KeyW"); await page.waitForTimeout(600);
  const sprint = await page.evaluate(() => ({ v: Math.hypot(...window.__playtest.player.vel), s: window.__playtest.player.sprinting }));
  await page.keyboard.up("KeyW"); await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__playtest.sprintOn);
  check("3. …one press of W walks; a double-tap sprints (faster) until W is let go", !walk.s && Math.abs(walk.v - 4.317) < 0.2 && sprint.s && Math.abs(sprint.v - 5.612) < 0.2 && after === false, JSON.stringify({ walk, sprint, after }));
  /* A move's slider changes its value live. */
  const live = await page.evaluate(() => {
    const el = document.querySelector('[data-playtest-slider="flySpeed"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "90");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return new Promise((r) => setTimeout(() => r({ shown: document.querySelector('[data-playtest-value="flySpeed"]')?.textContent, kept: JSON.parse(localStorage.getItem("polio.playtest.v2") ?? "{}").tune?.flySpeed }), 150));
  });
  /* Moon: double-tap Space starts flight; W straight up climbs at the slider's speed. */
  await page.locator('[data-playtest-scene="moon"]').click();
  await page.evaluate(() => { document.activeElement?.blur?.(); window.__playtest.input.pitch = 1.5; });
  await page.keyboard.press("Space"); await page.waitForTimeout(60); await page.keyboard.press("Space");
  await page.keyboard.down("KeyW"); await page.waitForTimeout(1200);
  const fly = await page.evaluate(() => ({ flying: window.__playtest.player.flying, v: Math.hypot(...window.__playtest.player.vel), y: window.__playtest.player.pos[1] }));
  await page.keyboard.up("KeyW");
  await shot("3-moon");
  check("3. …the Flight line's speed slider changes the value live (60 → 90) and is kept", live.shown === "90" && live.kept === 90, JSON.stringify(live));
  check("3. …moon flight starts: double-tap Space, W up: climbing at the slider's 90 blocks/s", fly.flying && Math.abs(fly.v - 90) < 2 && fly.y > 40, JSON.stringify(fly));
  await page.evaluate(() => localStorage.removeItem("polio.playtest.v2"));
  await page.locator("[data-playtest-close]").click();
  await page.waitForTimeout(200);
  check("3. …✕ in the menu closes it and the model is back", (await page.locator("[data-playtest]").count()) === 0 && (await page.evaluate(() => getComputedStyle(document.querySelector("[data-model-stage]")).visibility)) === "visible");
} catch (e) {
  check("ran without throwing", false, String(e).slice(0, 300));
}
check("4. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
done();
