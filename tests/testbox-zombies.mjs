#!/usr/bin/env node
/**
 * 🧟 ZOMBIESAND (J, 11 Dec 2026: "i want my bo3 zombies mechanics in the game … I want tests for all types of things"):
 * the 15 zombies scenario tests (🧟 ZOMBIEMOD's `zm_*.json`, the same files the game runs as gametests and with /lrtest)
 * replayed by the Test box's simulation, with no browser and no game.
 *
 *   node tests/testbox-zombies.mjs
 *
 *  1. Every one of the 15 passes its own checks in the replay, with a frame per tick.
 *  2. A broken copy fails (a wrong points value, a zombie that must be dead left alive, a round that never comes).
 *  3. The frames carry the game: round, points, health, ammo, boards; zombies with tier and facing; crawlers lie down.
 *  4. The Test box's copy is the same as the mod's files (when the mod's checkout is on this PC; skipped, not passed, if not).
 *
 * Covers: src/features/testbox/sim.ts, src/features/testbox/zombieSim.ts, src/features/testbox/zombieSamples.ts
 */
import fs from "node:fs";
import path from "node:path";
import { checker } from "./header-lib.mjs";
import { simulate } from "../src/features/testbox/sim.ts";
import { ZOMBIE_TESTS } from "../src/features/testbox/zombieSamples.ts";

const { check, done } = checker();
const N = JSON.parse(fs.readFileSync(new URL("../src/features/zombies/zombies.json", import.meta.url), "utf8"));

/* 1. All 15 pass. */
check("1 fifteen zombies tests in the Test box", ZOMBIE_TESTS.length === 15, ZOMBIE_TESTS.map((t) => t.name).join(" "));
const runs = {};
for (const t of ZOMBIE_TESTS) {
  const run = simulate(t.script, N);
  runs[t.name] = run;
  const bad = run.checks.filter((c) => !c.ok);
  const all = (t.script.checks ?? []).length;
  check(`1 ${t.name} passes (${run.checks.length} of ${all} checks)`, run.result === "pass" && run.checks.length === all, bad.map((c) => `t${c.tick} ${c.why}: ${c.saw}`).join("; ") || run.checks.map((c) => c.saw).join(" · "));
  check(`1 ${t.name} has a frame per tick`, run.frames.length === t.script.ticks + 1);
}

/* 2. Broken copies fail. */
const broken = (name, fix) => { const s = structuredClone(ZOMBIE_TESTS.find((t) => t.name === name).script); fix(s); return simulate(s, N); };
check("2 points_is 520 where it is 510 fails", broken("zm_points", (s) => { s.checks.find((c) => c.what === "points_is" && c.at === 25).value = 520; }).result === "fail");
check("2b alive after 21 shots, so dead at 46 fails", broken("zm_shots_r5", (s) => { delete s.checks.find((c) => c.at === 46).not; }).result === "fail");
check("2c round 2 checked too soon fails", broken("zm_next_round", (s) => { s.checks.find((c) => c.at === 455 && c.what === "round_is").at = 300; }).result === "fail");
check("2d a walker that must beat the sprinter fails", broken("zm_sprinter_first", (s) => { const c = s.checks[0]; [c.mob, c.other] = [c.other, c.mob]; }).result === "fail");
check("2e without the numbers the zombies checks say so (fail)", simulate(ZOMBIE_TESTS[0].script).result === "fail");

/* 3. What a frame shows. */
{
  const f = runs.zm_points.frames.at(-1);
  check("3 a frame carries the game: round, points, health, ammo", f.zm && f.zm.round === 1 && f.zm.points === 690 && f.zm.hp === 100 && f.zm.mag === 8, JSON.stringify(f.zm));
  const z = runs.zm_legs_off.frames[30].mobs.find((m) => m.name === "z");
  check("3b a zombie in a frame has its tier, facing and lies down once its legs are gone", z && z.tier === "crawl" && z.crawl === true && typeof z.yaw === "number", JSON.stringify(z));
  const rising = runs.zm_down.frames[5].mobs.find((m) => m.name === "a");
  check("3c a new zombie is still rising its first second", rising && rising.rise > 0, JSON.stringify(rising));
  const b = runs.zm_barricade.frames;
  check("3d the window's boards in the frames: 6, then fewer, then 0", b[40].zm.boards[0].boards === 6 && b.at(-1).zm.boards[0].boards === 0, `${b[40].zm.boards[0].boards} → ${b.at(-1).zm.boards[0].boards}`);
  const r1 = runs.zm_speed_mix_r1.frames.at(-1).mobs;
  check("3e two zombies at their own speeds", r1.length === 2 && r1[0].speed !== r1[1].speed, r1.map((m) => m.speed).join(" vs "));
}

/* 4. The same files as the game's. */
const MOD = "C:/Users/Josh/Documents/LanternLive/mc-zombiemod/src/main/resources/data/lanternring/livetests";
if (!fs.existsSync(MOD)) console.log("4 skipped: the mod's checkout is not on this PC");
else {
  const diff = ZOMBIE_TESTS.filter((t) => { const f = path.join(MOD, `${t.name}.json`); return !fs.existsSync(f) || JSON.stringify(JSON.parse(fs.readFileSync(f, "utf8"))) !== JSON.stringify(t.script); }).map((t) => t.name);
  check("4 the Test box's 15 are the same as the game's", diff.length === 0, diff.join(" "));
}

done();
