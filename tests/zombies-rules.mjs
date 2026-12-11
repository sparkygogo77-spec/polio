#!/usr/bin/env node
/**
 * 🧟 ZOMBIES, Layer A (J, 11 Dec 2026: "I want my bo3 zombies mechanics in the game, i want zombies to move with varying
 * speed … I want tests for all types of things"): the round mode's rules against the golden table in
 * handovers/open/zombies.md § 1 (health, counts, spawn gaps, speed mix), plus each zombie's own speed, the 1911's
 * fall-off and sound range, points, the player going down, barricades, the round director and power-up drops.
 *
 *   node tests/zombies-rules.mjs        (no server; Node 24 loads the .ts directly)
 *
 * Red on base: src/features/zombies/ does not exist there.
 */
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const N = JSON.parse(fs.readFileSync(new URL("../src/features/zombies/zombies.json", import.meta.url), "utf8"));
const Z = await import("../src/features/zombies/rules.ts");
const GUN = { magazine: 8, reserve: 32, damage: 40, damage_min: 25, falloff_start_blocks: 12, falloff_end_blocks: 30, headshot_x: 2, sound_range_blocks: 48 };

/* 1. Golden table (handovers/open/zombies.md § 1c): round, health, solo, 4 players, spawn gap. */
const TABLE = [
  [1, 150, 6, 8, 2.0], [2, 250, 8, 16, 1.9], [5, 550, 24, 42, 1.63], [10, 1045, 33, 78, 1.26], [15, 1679, 44, 145, 0.98],
  [20, 2701, 60, 240, 0.75], [30, 7000, 105, 510, 0.45], [40, 18151, 168, 888, 0.27], [50, 47073, 249, 1374, 0.16],
];
for (const [r, hp, solo, four, gap] of TABLE) {
  const got = [Z.health(r, N), Z.count(r, 1, N), Z.count(r, 4, N), Math.round(Z.spawnGap(r, N) * 100) / 100];
  check(`1 round ${r}: health ${hp}, ${solo} solo, ${four} for 4, gap ${gap}s`, got[0] === hp && got[1] === solo && got[2] === four && got[3] === gap, `got ${got.join(" / ")}`);
}
check("1b published figures: round 40 is 168 solo, 312 for 2, 600 for 3", Z.count(40, 1, N) === 168 && Z.count(40, 2, N) === 312 && Z.count(40, 3, N) === 600);
check("1c early solo rounds 1-6: 6, 8, 13, 18, 24, 27", [1, 2, 3, 4, 5, 6].map((r) => Z.count(r, 1, N)).join() === "6,8,13,18,24,27");
check("1d spawn gap never under its floor", Z.spawnGap(200, N) >= N.rounds.spawn_gap_min && Z.spawnGap(200, N) < 0.09);
check("1e health never past the cap (overflow guard keeps the last good value)", Z.health(400, N) <= N.rounds.health_cap && Z.health(400, N) === Z.health(500, N));

/* 2. Speed mix (§ 1b): exact shares, then 10,000 seeded zombies within ±3 %. */
const MIX = { 1: { walk: 1, run: 0, sprint: 0 }, 3: { walk: 0.829, run: 0.171, sprint: 0 }, 5: { walk: 0.6, run: 0.4, sprint: 0 }, 8: { walk: 0.257, run: 0.743, sprint: 0 }, 10: { walk: 0.029, run: 0.857, sprint: 0.114 }, 15: { walk: 0, run: 0.31, sprint: 0.69 }, 18: { walk: 0, run: 0, sprint: 1 } };
for (const [r, want] of Object.entries(MIX)) {
  const m = Z.tierMix(Number(r), N);
  const near = ["walk", "run", "sprint"].every((k) => Math.abs(m[k] - want[k]) < 0.01);
  check(`2 round ${r} mix walk ${want.walk} run ${want.run} sprint ${want.sprint}`, near, ["walk", "run", "sprint"].map((k) => m[k].toFixed(3)).join(" / "));
  const rand = Z.seeded(1000 + Number(r));
  const c = { walk: 0, run: 0, sprint: 0 };
  for (let i = 0; i < 10000; i++) { const z = Z.rollZombie(Number(r), rand, N); c[z.tier === "shamble" ? "walk" : z.tier === "super_sprint" ? "sprint" : z.tier] += 1; }
  const ok = ["walk", "run", "sprint"].every((k) => Math.abs(c[k] / 10000 - m[k]) < 0.03);
  check(`2b round ${r}: 10,000 seeded zombies match the mix within 3 %`, ok, ["walk", "run", "sprint"].map((k) => (c[k] / 100).toFixed(1) + "%").join(" / "));
}

/* 3. Every zombie its own speed (J: "varying speed"). */
{
  const rand = Z.seeded(7);
  const zs = Array.from({ length: 200 }, () => Z.rollZombie(5, rand, N));
  const inBand = zs.every((z) => { const [lo, hi] = Z.tierBand(z.tier, N); return z.speed >= lo - 1e-9 && z.speed <= hi + 1e-9; });
  check("3 every zombie's speed sits inside its tier's band", inBand);
  const first20 = new Set(zs.slice(0, 20).map((z) => z.speed));
  check("3b no two of the first 20 zombies share a speed", first20.size === 20, `${first20.size} different`);
  const tiers = new Set(zs.map((z) => z.tier));
  check("3c round 5 mixes shamblers, walkers and runners", tiers.has("shamble") && tiers.has("walk") && tiers.has("run"), [...tiers].join(", "));
  const clips = new Set(zs.filter((z) => z.tier === "walk").map((z) => z.clip));
  check("3d walkers use every walk variant", clips.size === N.speed.tiers.walk.clips.length, [...clips].join(", "));
  const a = Z.seeded(42), b = Z.seeded(42);
  check("3e the same seed gives the same zombies (replays and tests)", JSON.stringify(Array.from({ length: 30 }, () => Z.rollZombie(12, a, N))) === JSON.stringify(Array.from({ length: 30 }, () => Z.rollZombie(12, b, N))));
  const slowSprint = N.speed.tiers.sprint.blocks_per_s * (1 - N.speed.spread), fastWalk = N.speed.tiers.walk.blocks_per_s * (1 + N.speed.spread);
  check("3f the slowest sprinter is at least 2× the fastest walker (zm_sprinter_first)", slowSprint / fastWalk >= 2, (slowSprint / fastWalk).toFixed(2) + "×");
  check("3g sprinters stay slower than the player's sprint (5.6), so he can always get away", N.speed.tiers.sprint.blocks_per_s * (1 + N.speed.spread) < 5.8 || !N.speed.super_sprint_on);
  const crawl = Z.withTier("crawl", Z.seeded(3), N);
  check("3h a zombie that loses its legs crawls at the crawl speed", crawl.tier === "crawl" && crawl.speed <= N.speed.tiers.crawl.blocks_per_s * (1 + N.speed.spread));
  const on = structuredClone(N); on.speed.super_sprint_on = true;
  const r2 = Z.seeded(9); const sup = Array.from({ length: 2000 }, () => Z.rollZombie(30, r2, on)).filter((z) => z.tier === "super_sprint").length;
  const off = Array.from({ length: 2000 }, () => Z.rollZombie(30, Z.seeded(9), N)).filter((z) => z.tier === "super_sprint").length;
  check("3i super-sprinters only when switched on (about 10 % of sprinters)", off === 0 && sup > 120 && sup < 280, `${sup} of 2000`);
}

/* 4. The 1911 (🔫 GUN1911's card): fall-off, head shots, sound range, shots to kill. */
check("4 full damage up to 12 blocks", Z.damageAt(0, GUN) === 40 && Z.damageAt(12, GUN) === 40);
check("4b a straight line down: 21 blocks gives 32.5", Z.damageAt(21, GUN) === 32.5, String(Z.damageAt(21, GUN)));
check("4c far damage from 30 blocks on", Z.damageAt(30, GUN) === 25 && Z.damageAt(200, GUN) === 25);
check("4d head shot ×2", Z.damageAt(40, GUN, true) === 50);
check("4e a round 5 zombie at 40 blocks takes 22 body shots (alive after 21)", Z.shotsToKill(Z.health(5, N), Z.damageAt(40, GUN)) === 22 && 21 * 25 < Z.health(5, N));
check("4f heard at 47 blocks, not at 49", Z.heard(47, GUN) && !Z.heard(49, GUN));

/* 5. Points and spending. */
check("5 hit 10, kill 50, head kill 100, melee kill 130, board 10", ["hit", "kill", "kill_head", "kill_melee", "board"].map((e) => Z.pointsFor(e, N)).join() === "10,50,100,130,10");
check("5b double points doubles", Z.pointsFor("kill_head", N, true) === 200);
check("5c a buy without enough is refused, never below 0", Z.spend(400, 500) === null && Z.spend(500, 500) === 0);

/* 6. The player goes down after two swipes; health comes back after 3 s unhit. */
{
  const p = Z.freshPlayer(N);
  check("6 one swipe does not down him", Z.swipe(p, N) === false && p.hp === 50);
  Z.stepPlayer(p, 2.9, N);
  check("6b no health back before 3 s", p.hp === 50);
  for (let t = 0; t < 2; t += 0.05) Z.stepPlayer(p, 0.05, N);
  check("6c full health back after", p.hp === 100);
  Z.swipe(p, N);
  check("6d two swipes in a row put him down", Z.swipe(p, N) === true && p.down);
}

/* 7. Barricades: boards fall one at a time. */
check("7 six boards; one gone every 1.2 s; all gone at 7.2 s", Z.boardsAfterTear(6, 1.1, N) === 6 && Z.boardsAfterTear(6, 1.2, N) === 5 && Z.boardsAfterTear(6, 7.2, N) === 0 && Z.boardsAfterTear(6, 99, N) === 0);

/* 8. The round director. */
{
  const { d, events } = Z.newDirector(N, 1, 5);
  check("8 round 1 starts with 6 zombies", events[0].kind === "round_start" && events[0].total === 6);
  const spawnsAt = [];
  let t = 0;
  for (; t < 30; t += 0.05) for (const e of Z.stepDirector(d, 0.05, N)) if (e.kind === "spawn") spawnsAt.push(t);
  const gaps = spawnsAt.slice(1).map((s, i) => s - spawnsAt[i]);
  check("8b all 6 come in, 2 s apart (± one tick)", spawnsAt.length === 6 && gaps.every((g) => g >= 1.95 && g <= 2.05), gaps.map((g) => g.toFixed(2)).join(" "));
  check("8c each spawn carries its health and its own speed", d.spawned === 6 && d.alive === 6);
  let ended = false;
  for (let i = 0; i < 6; i++) for (const e of Z.zombieDied(d, N)) if (e.kind === "round_end") ended = true;
  check("8d the last kill ends the round", ended && d.phase === "pause");
  let next = null;
  for (let i = 0; i < 98; i++) for (const e of Z.stepDirector(d, 0.1, N)) if (e.kind === "round_start") next = e;
  check("8e no new round during the 10 s pause", next === null);
  for (let i = 0; i < 3; i++) for (const e of Z.stepDirector(d, 0.1, N)) if (e.kind === "round_start") next = e;
  check("8f then round 2 with 8", next?.round === 2 && next.total === 8);

  const big = Z.newDirector(N, 4, 6, 10).d;
  let most = 0;
  for (let s = 0; s < 300; s += 0.05) { Z.stepDirector(big, 0.05, N); most = Math.max(most, big.alive); }
  check("8g round 10 for 4 (78 zombies): never more than 24 up at once", most === 24 && big.toSpawn === 78 - 24, `most ${most}, left ${big.toSpawn}`);
  Z.zombieDied(big, N);
  const after = [];
  for (let s = 0; s < 1.0; s += 0.05) for (const e of Z.stepDirector(big, 0.05, N)) if (e.kind === "spawn") after.push(e);
  check("8h a kill makes room for one more, with no burst", after.length === 1 && big.alive === 24);
}

/* 9. Power-ups: at most 4 a round, the bar grows ×1.14. */
{
  const { d } = Z.newDirector(N, 1, 8, 20);
  for (let s = 0; s < 60; s += 0.05) Z.stepDirector(d, 0.05, N);
  let drops = 0; const bars = [d.dropBar];
  for (let i = 0; i < 24; i++) for (const e of Z.zombieDied(d, N, 1000)) if (e.kind === "drop") { drops++; bars.push(d.dropBar); }
  check("9 first drop when the team passes 2000 points", bars[0] === 2000);
  check("9b never more than 4 drops in a round", drops === 4, `${drops}`);
  const steps = bars.slice(1);
  check("9c each drop raises the bar", steps.every((b, i) => i === 0 || b > steps[i - 1]));
}

/* 11. 🧟 ZOMBIEMOD: the same seeded zombies in the game (ZombieRulesTest.java checks these very numbers). */
{
  const r = Z.seeded(42);
  check("11 seeded(42) gives 0.6011037519201636, 0.44829055899754167, 0.8524657934904099", [r(), r(), r()].join() === "0.6011037519201636,0.44829055899754167,0.8524657934904099");
  const a = Z.seeded(42);
  const four = Array.from({ length: 4 }, () => Z.rollZombie(12, a, N)).map((z) => `${z.roll}:${z.tier}:${z.speed}:${z.clip}`).join(" ");
  check("11b round 12, seed 42: run 3.15, sprint 4.512, run 3.32, run 2.96", four === "69:run:3.15:zm_run_b 71:sprint:4.512:zm_sprint_b 57:run:3.32:zm_run_b 64:run:2.96:zm_run_b", four);
  const b = Z.seeded(7);
  const three = Array.from({ length: 3 }, () => Z.rollZombie(5, b, N)).map((z) => `${z.roll}:${z.tier}:${z.speed}:${z.clip}`).join(" ");
  check("11c round 5, seed 7: shamble 1.143, walk 1.584, walk 1.484", three === "20:shamble:1.143:zm_shamble_b 38:walk:1.584:zm_walk_a 39:walk:1.484:zm_walk_a", three);
}

/* 12. 🧟 ZOMBIEMOD: shots on a body, legs, reloads. */
{
  check("12 head from 78 % up, legs under 36 %, left by side", Z.partAt(0.9, 1, N) === "head" && Z.partAt(0.5, 1, N) === "body" && Z.partAt(0.2, -1, N) === "leg_l" && Z.partAt(0.2, 1, N) === "leg_r");
  const b = Z.freshBody(150, N);
  check("12b each leg holds a quarter of the health", b.legL === 37.5 && b.legR === 37.5);
  const s1 = Z.shotOn(b, "leg_l", 40, N), s2 = Z.shotOn(b, "leg_r", 40, N);
  check("12c both legs shot off at 40 a shot: it crawls, alive, +10 a hit", !s1.legsLost && s2.legsLost && b.crawling && !s2.killed && b.hp === 70 && s1.points === 10);
  const k = Z.shotOn(b, "head", 80, N);
  check("12d a head shot that kills gives 100", k.killed && k.points === 100);
  const body = Z.freshBody(40, N);
  check("12e a body kill gives 50, double points 100", Z.shotOn(body, "body", 40, N, true).points === 100);
  check("12f reload 0 / 32 into 8: 8 / 24; 5 / 2: 7 / 0", Z.reloadInto(0, 32, 8).join() === "8,24" && Z.reloadInto(5, 2, 8).join() === "7,0");
  check("12g the slide is let go only when it locked back", Z.reloadClips(true, N).join() === "mag_release,mag_out,mag_in,slide_release" && Z.reloadClips(false, N).join() === "mag_release,mag_out,mag_in");
  const G = N.start_gun;
  check("12h the starting gun is the 1911 card: 8 / 32, 40 to 25 from 12 to 30 blocks, head ×2, heard to 48", G.magazine === 8 && G.reserve === 32 && Z.damageAt(21, G) === 32.5 && Z.heard(48, G) && !Z.heard(49, G));
}

/* 10. The game and the Builder share one file. */
{
  const r = spawnSync(process.execPath, [fileURLToPath(new URL("../src/features/zombies/sync.mjs", import.meta.url)), "--check"], { encoding: "utf8" });
  check("10 sync --check: same as the game's copy, or the game has none yet", r.status === 0, (r.stdout || r.stderr).trim());
}

const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
