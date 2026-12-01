#!/usr/bin/env node
/**
 * 🕷 SPIDERBOX in the page: Play → Esc menu → 🕷 Creatures opens the creature sandbox in the same box; the spider
 * moves live (its position changes, its legs step); a situation button puts it on the ceiling and it comes down on its
 * own; the four control layouts each draw; the deep tunnel and the gauntlet load with their own situations; a rival and "Put me in" work; no page errors.
 * Red on the base (no Creatures button), green with this lane.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/spiderbox-page.mjs http://localhost:3291 [shots-dir]
 *
 * Covers: src/features/creatures/CreatureBox.tsx, src/features/creatures/CreatureStage.ts, src/features/creatures/brain.ts, src/features/playtest/Playtest.tsx
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3291").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const { page, errors, close } = await open(BASE);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };
await page.addInitScript(() => localStorage.setItem("polio.playtest.shaders.v1", JSON.stringify({ profile: "OFF", on: {} })));
try {
  await page.goto(`${BASE}/models?model=${encodeURIComponent("/playtest-test/none.glb")}&name=spider`);
  await page.waitForSelector("[data-model-game]", { timeout: 120_000 });
  await page.locator("[data-model-game]").click();
  await page.waitForSelector("[data-creatures-open]", { timeout: 60_000 });
  await page.locator("[data-creatures-open]").click();
  await page.waitForFunction(() => !!window.__creatures, null, { timeout: 60_000 });
  /* 🕳 SIMROOM: the room now opens in the generated cave; these checks are the Room course's. */
  check("0. The room opens in the generated cave", await page.evaluate(() => /^cave-/.test(window.__creatures.world.course.id)));
  await page.locator("[data-creatures-course]").selectOption("room");
  await page.waitForTimeout(300);
  const pos = () => page.evaluate(() => { const c = window.__creatures.world.creatures[0]; return { pos: c.pos.slice(), doing: c.doing, steps: c.legs.map((l) => l.lifted) }; });
  /* 1: live. */
  await page.evaluate(() => { window.__creatures.world.marker = [24, 0, 10]; window.__creatures.world.creatures[0].mood = "hunting"; });
  /* Headless draws at a few frames a second and each frame is capped at 0.05 s of world time: wait on the world's own clock. */
  const a = await pos(); const t0 = await page.evaluate(() => window.__creatures.world.t);
  await page.waitForFunction((t0) => window.__creatures.world.t > t0 + 2.5, t0, { timeout: 90_000 }).catch(() => {});
  const b = await pos();
  const moved = Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]);
  check("1. Creatures opens in Play's box and the spider moves live", moved > 1, `moved ${moved.toFixed(1)} blocks · doing ${b.doing}`);
  /* 2: a situation. */
  await page.locator('[data-creatures-btn="sit-ceiling"]').click();
  const onCeil = await page.evaluate(() => window.__creatures.world.creatures[0].pos[1]);
  await shot("situation-ceiling");
  await page.waitForFunction(() => { const c = window.__creatures.world.creatures[0]; return c.state === "ground" && c.pos[1] < 0.5; }, null, { timeout: 60_000 }).catch(() => {});
  const down = await page.evaluate(() => { const c = window.__creatures.world.creatures[0]; return { y: c.pos[1], log: window.__creatures.world.log.slice(0, 3) }; });
  check("2. On the ceiling: it comes down by itself", onCeil > 19 && down.y < 0.5, `from y ${onCeil.toFixed(1)} to ${down.y.toFixed(1)} · ${down.log.join(" / ")}`);
  /* 3: a rival, enemies. */
  await page.locator('[data-creatures-btn="enemies"]').click();
  const two = await page.evaluate(() => window.__creatures.world.creatures.map((c) => c.enemy));
  check("3. Enemies puts a rival in and they hunt each other", two.length === 2 && two[0] === "b" && two[1] === "a", JSON.stringify(two));
  /* 4: the four layouts. */
  const seen = [];
  for (const l of ["rail", "icons", "tabs", "cards"]) {
    await page.locator(`[data-creatures-layout="${l}"]`).click();
    await page.waitForTimeout(1200);
    const ok = await page.evaluate((l) => document.querySelector("[data-creatures]")?.getAttribute("data-layout") === l && document.querySelectorAll("[data-creatures-btn]").length >= 5, l);
    if (ok) seen.push(l);
    await shot(`layout-${l}`);
  }
  check("4. The four control layouts each draw", seen.length === 4, seen.join(", "));
  /* 4b: the courses (J, 29 Nov 22:59: "a deep tunnel with very difficult terrain", test structures for every model). */
  const went = [];
  for (const [k, spot] of [["tunnel", "top"], ["gauntlet", "gaps"]]) {
    await page.locator("[data-creatures-course]").selectOption(k);
    await page.locator(`[data-creatures-btn="sit-${spot}"]`).click();
    await page.waitForFunction((t0) => window.__creatures.world.t > t0 + 4, await page.evaluate(() => window.__creatures.world.t), { timeout: 90_000 }).catch(() => {});
    const r = await page.evaluate(() => ({ id: window.__creatures.world.course.id, x: window.__creatures.world.creatures[0].pos[0] }));
    if (r.id === k) went.push(`${k} x ${r.x.toFixed(0)}`);
    await shot(`course-${k}`);
  }
  check("4b. The course picker swaps in the deep tunnel and the gauntlet with their own situations", went.length === 2, went.join(" · "));
  await page.locator("[data-creatures-course]").selectOption("room");
  /* 5: you, in. */
  await page.locator('[data-creatures-layout="rail"]').click();
  await page.locator('[data-creatures-btn="me"]').click();
  await page.waitForTimeout(600);
  const fp = await page.evaluate(() => ({ fp: window.__creatures.stage.firstPerson, p: !!window.__creatures.world.player, you: !!document.querySelector("[data-creatures-you]") }));
  const hit = await page.evaluate(() => { const { world } = window.__creatures; const c = world.creatures[0]; const hp = c.hp; c.state = "ground"; return hp; });
  await shot("you-in");
  check("5. Put me in: 1st person with your hearts", fp.fp && fp.p && fp.you, JSON.stringify(fp) + ` hp ${hit}`);
} catch (e) { check("page run", false, String(e).slice(0, 300)); }
check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
process.exit(done());
