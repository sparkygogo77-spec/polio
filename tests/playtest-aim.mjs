#!/usr/bin/env node
/**
 * 🎮 PLAYTEST parts 1-3 in the page (J, 28 Nov 2026: "a crosshair in the model for where the actual center would be for
 * the game … can I test the physics like im playing the game myself").
 *
 * Red on the base, green with this lane:
 *   1. 1st person on a take draws the game's crosshair dead centre; Free hides it;
 *   2. a web take's shots are measured against it: the 1st web dead on (0°), the 2nd 20° off with the view turning
 *      about 450°/s (the test take is made so), and the words for J show on the view after the 2nd shot;
 *   3. Play opens the playable swing: its own crosshair, the numbers in the corner; a scripted click-hold-release
 *      shoots a web, holds a line (its length shows), and letting go drops it; ✕ closes it;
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

try {
  await page.goto(`${BASE}/models?model=${encodeURIComponent("/playtest-test/web.glb")}&name=web`);
  await page.waitForFunction(() => window.__polioModels?.model().meshes > 0, null, { timeout: 90_000 }).catch(() => {});
  await page.waitForSelector('[data-model-follow="1P"]', { timeout: 20_000 }).catch(() => {});

  /* 1 */
  await page.locator('[data-model-follow="1P"]').click();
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
  await page.locator('[data-model-follow="free"]').click();
  await page.waitForTimeout(200);
  const hidden = await page.evaluate(() => getComputedStyle(document.querySelector("[data-model-crosshair]")).display === "none");
  check("1. …Free hides the crosshair", hidden, String(hidden));

  /* 3 */
  await page.locator("[data-model-game]").click();
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 20_000 }).catch(() => {});
  const opened = await page.evaluate(() => !!document.querySelector("[data-playtest] [data-playtest-canvas]") && !!document.querySelector("[data-playtest-crosshair]") && !!document.querySelector("[data-playtest-numbers]"));
  check("3. Play opens the playable swing with its crosshair and the numbers", opened, String(opened));
  /* Scripted: on the roof, aim under the beam's end, click and hold, run off, then let go. */
  await page.evaluate(() => {
    const st = window.__playtest; st.reset();
    const e = [st.player.pos[0], st.player.pos[1] + 1.62];
    st.script = { yaw: Math.PI / 2, pitch: Math.atan2(22 - e[1], e[0] - 14), fire: true };
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => { const st = window.__playtest; st.script = { ...st.script, forward: true, sprint: true }; });
  await page.waitForTimeout(700);
  const mid = await page.evaluate(() => ({ held: window.__playtest.player.line?.kind ?? null, line: document.querySelector('[data-n="line"]')?.textContent, speed: document.querySelector('[data-n="speed"]')?.textContent }));
  await shot("3-swing");
  check("3. …a held click shoots a web and holds the line; the corner shows its length and the speed", mid.held === "held" && /^\d+\.\d$/.test(mid.line ?? "") && Number(mid.speed) > 0, JSON.stringify(mid));
  await page.evaluate(() => { const st = window.__playtest; st.script = { ...st.script, fire: false, forward: false }; });
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__playtest.player.line);
  check("3. …letting go drops the line", after === null, JSON.stringify(after));
  await page.locator("[data-playtest-close]").click();
  await page.waitForTimeout(200);
  check("3. …✕ closes it", (await page.locator("[data-playtest]").count()) === 0);
} catch (e) {
  check("ran without throwing", false, String(e).slice(0, 300));
}
check("4. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
done();
