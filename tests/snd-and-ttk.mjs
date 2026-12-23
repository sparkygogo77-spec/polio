// Covers: src/features/play/sndMatch.ts, src/features/play/mpCombatRules.ts
// Run with node tests/snd-and-ttk.mjs. No server or wall clock required.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SND_MAPS, DEFAULT_SND_RULES, createSndMatch, stepSnd, sndConfigError,
} from "../src/features/play/sndMatch.ts";
import {
  DEFAULT_COMBAT, HARD_BLOCKS, SOFT_BLOCKS, HIT_ZONES, SKILL_PRESETS, applyHit, bulletDamage,
  canTurnOnAmbush, penetration, simulateAmbush, spawnCombatant, strafeBoost,
} from "../src/features/play/mpCombatRules.ts";

const copy = x => JSON.parse(JSON.stringify(x));
const roster = (size = 3) => ["A", "B"].flatMap(team => Array.from({ length: size }, (_, i) => {
  const id = team + (i + 1);
  return {
    id, team, currency: 50, wagerWeaponId: id,
    inventory: [{ instanceId: id, gunId: i ? "AWM" : "M4", camoId: "gold-" + id, attachments: ["optic", "grip"] }],
  };
}));
const tick = (m, ms) => stepSnd(m, { type: "tick", ms });
const act = (m, type, id, extra = {}) => stepSnd(m, { type, id, ...extra });
const move = (m, id, position) => act(m, "move", id, { position });
const start = m => stepSnd(m, { type: "start" });
function live(rules = {}, map = SND_MAPS.nuketown) {
  const m = start(createSndMatch(map, rules, roster(rules.teamSize)));
  return tick(m, m.remainingMs);
}
function wipe(m, team) {
  return m.players.filter(p => p.team === team).reduce((s, p) => act(s, "eliminate", p.id), m);
}
function plant(m, site = "A") {
  const id = m.bomb.id;
  return act(move(m, id, m.map.sites[site].center), "plant", id, { site });
}
const defuse = (m, id = "B1") => act(move(m, id, m.bomb.position), "defuse", id);
const stakes = { currencyPerPlayer: 11, requireWeapon: true };

test("lobby requires two full teams, countdown freezes players, tick is deterministic", () => {
  const empty = createSndMatch();
  assert.equal(empty.phase, "lobby");
  assert.throws(() => start(empty), /Fill/);
  let m = empty;
  for (const player of roster()) m = stepSnd(m, { type: "join", player });
  assert.equal(empty.players.length, 0);
  assert.equal(act(m, "leave", "B1").players.length, 5);
  assert.throws(() => stepSnd(m, { type: "join", player: roster()[0] }), /team full/);
  const prep = start(m);
  assert.equal(prep.phase, "countdown");
  assert.deepEqual(move(prep, "A1", prep.map.sites.A.center), prep);
  assert.deepEqual(act(prep, "eliminate", "B1"), prep);
  assert.equal(tick(prep, 4999).phase, "countdown");
  assert.deepEqual(tick(copy(prep), 5000), live());
  assert.throws(() => tick(prep, -5), RangeError);
  assert.throws(() => tick(prep, NaN), RangeError);
  assert.deepEqual(tick(prep, 125000), tick(tick(prep, 5000), 120000));
  assert.equal(tick(prep, 125000).lastRound.reason, "timeout");
});

for (const [name, preset] of Object.entries(SND_MAPS)) {
  test(name + " and custom map edits, lock boundary, correct site radius on all axes", () => {
    const map = copy(preset);
    map.id = name + "-custom";
    for (const team of ["A", "B"]) {
      map.spawns[team][0].x += 1;
      map.sites[team] = { center: { ...map.sites[team].center, y: 3 }, radius: 2 };
    }
    const m = live({}, map);
    assert.deepEqual(m.map, map);
    for (const team of ["A", "B"]) {
      assert.deepEqual(m.players.find(p => p.team === team).position, map.spawns[team][0]);
      const center = map.sites[team].center;
      const at = y => act(move(m, "A1", { ...center, y }), "plant", "A1", { site: team });
      assert.equal(at(5.01).hold, null);
      assert.equal(at(5).hold.site, team);
      assert.equal(tick(plant(m, team), 5000).bomb.site, team);
    }
    const outside = { ...map.bounds.max, x: map.bounds.max.x + 1 };
    assert.deepEqual(move(m, "A1", outside), m);
    assert.deepEqual(move(live({ lockIn: false }, map), "A1", outside).players[0].position, outside);
    map.spawns.A[0] = outside;
    assert.match(sndConfigError(map, DEFAULT_SND_RULES), /boundary/);
    assert.notDeepEqual(m.map, map);
  });
}

test("reject invalid settings, repeated spawns and impossible team sizes", () => {
  for (const overrides of [{ teamSize: 4 }, { defuseMs: 45000 }, { roundMs: 0 },
    { swapEvery: 0 }, { currencyPerPlayer: -1 }, { plantMs: NaN }])
    assert.throws(() => createSndMatch(undefined, overrides), RangeError);
  const map = copy(SND_MAPS.nuketown);
  map.spawns.A[0] = map.spawns.B[0];
  assert.throws(() => createSndMatch(map), /own position/);
});

test("single carrier, plant interruption, bomb drop, recovery and restart", () => {
  const m = live();
  assert.equal(act(m, "plant", "A1", { site: "A" }).hold, null);
  assert.equal(act(move(m, "A2", m.map.sites.A.center), "plant", "A2", { site: "A" }).hold, null);
  const held = tick(plant(m), 4999);
  assert.equal(held.phase, "live");
  assert.equal(held.hold.remainingMs, 1);
  assert.equal(act(held, "cancel", "A1").hold, null);
  assert.equal(move(held, "A1", m.map.sites.B.center).hold, null);
  assert.deepEqual(act(held, "cancel", "B1"), held);
  const dropped = act(held, "eliminate", "A1");
  assert.equal(dropped.hold, null);
  assert.equal(dropped.bomb.kind, "dropped");
  assert.equal(act(dropped, "pickup", "A2").bomb.kind, "dropped");
  const pickup = id => act(move(dropped, id, dropped.bomb.position), "pickup", id);
  assert.equal(pickup("B1").bomb.kind, "dropped");
  assert.equal(pickup("A1").bomb.kind, "dropped");
  assert.equal(pickup("A2").bomb.id, "A2");
  assert.equal(tick(plant(pickup("A2")), 5000).phase, "planted");
});

for (const defuseMs of [5000, 7500]) {
  test("plant at B, interrupt and complete " + defuseMs + "ms defuse", () => {
    const m = tick(plant(live({ defuseMs }), "B"), 5000);
    assert.equal(m.phase, "planted");
    assert.equal(m.remainingMs, 45000);
    assert.equal(act(m, "defuse", "B1").hold, null);
    assert.equal(defuse(m, "A2").hold, null);
    const almost = tick(defuse(m), defuseMs - 1);
    assert.equal(almost.phase, "planted");
    assert.equal(move(almost, "B1", m.map.sites.A.center).hold, null);
    assert.equal(act(almost, "eliminate", "B1").hold, null);
    const done = tick(almost, 1);
    assert.equal(done.phase, "round_end");
    assert.deepEqual(done.lastRound, { winner: "B", reason: "defused" });
    assert.deepEqual(done.score, { A: 0, B: 1 });
  });
}

test("fuse and round clock win ties, large ticks carry over; planted bomb survives attackers", () => {
  const m = live();
  assert.equal(tick(plant(tick(m, 115000)), 5000).lastRound.reason, "timeout");
  const armed = tick(plant(m), 5000);
  assert.equal(wipe(armed, "A").phase, "planted");
  assert.equal(wipe(armed, "B").lastRound.winner, "A");
  assert.deepEqual(tick(plant(m), 50000), tick(armed, 45000));
  const late = defuse(tick(wipe(armed, "A"), 37500));
  assert.deepEqual(tick(late, 7500).lastRound, { winner: "A", reason: "exploded" });
  assert.equal(tick(defuse(tick(armed, 37499)), 7500).lastRound.reason, "defused");
});

test("elimination, side swap, respawn, reversed objectives and first-to-two", () => {
  let m = wipe(live({ swapEvery: 1, roundsToWin: 2 }), "B");
  assert.deepEqual(m.lastRound, { winner: "A", reason: "elimination" });
  m = tick(m, 3000);
  assert.equal(m.phase, "side_swap");
  assert.equal(m.attacking, "B");
  m = tick(m, 3000);
  assert.equal(m.phase, "countdown");
  assert.equal(m.round, 2);
  assert.ok(m.players.every(p => p.alive));
  assert.deepEqual(m.players[0].position, m.map.spawns.B[0]);
  assert.equal(m.bomb.id, "B1");
  m = tick(defuse(tick(plant(tick(m, 5000)), 5000), "A2"), 7500);
  assert.equal(tick(m, 3000).winner, "A");
  assert.equal(wipe(live({ teamSize: 1 }), "A").lastRound.winner, "B");
});

test("escrow is atomic and pays original unique guns, attachments and coins exactly once", () => {
  const players = roster();
  const before = copy(players);
  const lobby = createSndMatch(undefined, { ...stakes, roundsToWin: 1 }, players);
  const m = start(lobby);
  assert.deepEqual(players, before);
  assert.equal(m.escrow.length, 6);
  assert.ok(m.players.every(p => p.currency === 39 && p.inventory.length === 0));
  assert.ok(lobby.players.every(p => p.currency === 50 && p.inventory.length === 1));
  const done = tick(wipe(tick(copy(m), 5000), "A"), 3000);
  assert.equal(done.phase, "match_end");
  assert.equal(done.winner, "B");
  assert.equal(done.escrow.length, 0);
  const winners = done.players.filter(p => p.team === "B");
  assert.ok(winners.every(p => p.currency === 61 && p.inventory.length === 2));
  assert.deepEqual(winners.flatMap(p => p.inventory).sort((a,b) => a.instanceId.localeCompare(b.instanceId)),
    players.flatMap(p => p.inventory));
  assert.equal(done.players.reduce((sum, p) => sum + p.currency, 0), 300);
  assert.deepEqual(copy(done), done);
  assert.deepEqual(tick(done, 100000), done);
  assert.deepEqual(act(done, "leave", "B1"), done);
  players[5].wagerWeaponId = "A1";
  assert.throws(() => start(createSndMatch(undefined, stakes, players)), /owned/);
  players[5].inventory = players[0].inventory;
  assert.throws(() => createSndMatch(undefined, stakes, players), /duplicate weapon/);
  assert.throws(() => start(createSndMatch(undefined, { currencyPerPlayer: 51 }, roster())), /funds/);
});

test("leave disabled, forced disconnect, voluntary forfeit and lose-stake mode", () => {
  const locked = live({ ...stakes, allowLeave: false });
  assert.deepEqual(act(locked, "leave", "A1"), locked);
  assert.equal(act(locked, "disconnect", "A1").winner, "B");
  const lost = act(live(stakes), "leave", "B2");
  assert.equal(lost.winner, "A");
  assert.equal(lost.forfeitedBy, "B2");
  assert.equal(lost.payouts.filter(p => p.weapon).length, 6);
  const short = act(live({ ...stakes, leavePenalty: "lose_stake", roundsToWin: 1 }), "leave", "A1");
  assert.equal(short.phase, "live");
  assert.equal(short.bomb.kind, "dropped");
  const won = tick(wipe(short, "B"), 3000);
  assert.ok(won.payouts.every(p => ["A2", "A3"].includes(p.playerId)));
  assert.equal(won.players[0].currency, 39);
  assert.equal(won.players[1].currency, 72);
  assert.equal(won.players[1].inventory.length, 3);
  assert.equal(act(act(short, "leave", "A2"), "leave", "A3").winner, "B");
});

const c = DEFAULT_COMBAT;
const hit = (target, atMs, zone = "upper_chest", rules = c, path) =>
  applyHit(rules, target, { atMs, gunId: "M4", zone, path });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("body target is exact, including fractional damage, HP and hearts", () => {
  assert.deepEqual(bulletDamage(c, "M4"), { hp: 20, hearts: 4, shots: 5 });
  for (let n = 1; n <= 12; n++) {
    const r = { ...c, bulletsToKillBody: n, playerMaxHp: 127, playerMaxHearts: 23, skill: SKILL_PRESETS.classic };
    const shot = bulletDamage(r, "M4");
    assert.equal(shot.shots, n);
    close(shot.hp * n, 127);
    close(shot.hearts * n, 23);
    let target = spawnCombatant(r);
    for (let i = 0; i < n; i++) {
      assert.ok(target.hp > 0);
      target = hit(target, i * 100, "upper_chest", r).target;
    }
    assert.equal(target.hp, 0);
  }
  assert.equal(bulletDamage(c, "AWM").shots, 4);
  assert.equal(bulletDamage(c, "M1911").shots, 6);
  assert.throws(() => bulletDamage({ ...c, bulletsToKillBody: 0 }, "M4"), RangeError);
  assert.throws(() => bulletDamage(c, "Unknown"), /Unknown/);
});

test("all hit zones, severity, flinch and movement are tunable", () => {
  const fresh = spawnCombatant(c);
  assert.deepEqual(HIT_ZONES.map(z => bulletDamage(c, "M4", z).hp), [37.5, 20, 19, 15, 16]);
  const head = hit(fresh, 0, "head");
  assert.equal(head.severity, "critical");
  assert.equal(head.heartsLost, 7.5);
  assert.equal(head.boostUntilMs, 450);
  close(head.speedMultiplier, 1.125);
  const r = { ...c, flinchKick: 2, movementSlowOnHit: 0.25, hitZones: { ...c.hitZones, arm: 0.5 } };
  const arm = hit(fresh, 0, "arm", r);
  assert.equal(arm.severity, "minor");
  assert.equal(arm.flinchKick, 1);
  assert.equal(arm.movementSlowOnHit, 0.125);
  assert.equal(fresh.firstTagMs, null);
});

test("body budget is shared across a burst and expires exactly 250 ms from first tag", () => {
  const r = copy(c);
  r.guns.M4.bulletPowerScale = 10;
  const first = hit(spawnCombatant(r), 101, "upper_chest", r);
  assert.equal(first.damage, 65);
  assert.equal(first.target.hp, 35);
  const second = applyHit(r, first.target, { atMs: 350, gunId: "AWM", zone: "arm" });
  assert.equal(second.damage, 0);
  assert.equal(second.flinchKick, 0);
  assert.equal(hit(second.target, 350, "head", r).severity, "fatal");
  assert.equal(hit(second.target, 351, "leg", r).target.hp, 0);
  assert.equal(strafeBoost(r, first.target, 550), 0.25);
  assert.equal(strafeBoost(r, first.target, 551), 0);
  assert.equal(hit(first.target, 351, "arm").boostUntilMs, 551);
});

test("collateral fractions are absolute and block losses compound per layer", () => {
  const gun = c.guns.M4;
  const layer = (block, thickness = 1) => ({ block, thickness });
  const through = (...layers) => penetration(gun, { layers });
  for (const [playersPassed, expected] of [1, 0.65, 0.35, 0].entries())
    close(bulletDamage(c, "M4", "upper_chest", { playersPassed }).hp, 20 * expected);
  assert.equal(through(layer("glass")), 0.9);
  assert.equal(through(layer("wood_planks")), 0.65);
  const path = { playersPassed: 2, layers: [layer("glass"), layer("wood_planks", 2)] };
  close(bulletDamage(c, "M4", "upper_chest", path).hp, 20 * 0.35 * 0.9 * 0.65 ** 2);
  for (const block of SOFT_BLOCKS) {
    const limit = gun.blocks[block].maxThickness;
    assert.ok(through(layer(block, limit)) > 0);
    assert.equal(through(layer(block, limit), layer(block)), 0);
  }
  for (const block of [...HARD_BLOCKS, "iron", "stone", "unknown"]) {
    const blocked = { layers: [layer("glass"), layer(block)] };
    assert.equal(penetration(gun, blocked), 0);
    assert.deepEqual(hit(spawnCombatant(c), 0, "head", c, blocked).target, spawnCombatant(c));
  }
  const tuned = copy(c);
  tuned.guns.M4.blocks.glass.enabled = false;
  assert.equal(penetration(tuned.guns.M4, { layers: [layer("glass")] }), 0);
  assert.ok(penetration(tuned.guns.AWM, { layers: [layer("glass")] }) > 0);
  assert.throws(() => through(layer("glass", -1)), RangeError);
});

test("four planks equal one log straight and angled, and iron stops every shot", () => {
  for (const [gunId, gun] of Object.entries(c.guns)) {
    const through = (...layers) => penetration(gun, { layers: layers.map(([block, thickness]) => ({ block, thickness })) });
    const planks = t => through(...Array.from({ length: 4 }, () => ["wood_planks", t]));
    assert.equal(gun.blocks.wood_planks.maxThickness, 6);
    assert.equal(gun.blocks.logs.maxThickness, 1.5);
    close(through(["logs", 1]), 0.65 ** 4);
    // Path length through one block is 1 / cos(angle); 1.5 is the last that passes.
    for (const t of [1, ...[15, 30, 45].map(deg => 1 / Math.cos(deg * Math.PI / 180)), 1.5]) {
      assert.ok(planks(t) > 0, `${gunId} at ${t}`);
      close(planks(t), through(["logs", t]));
    }
    for (const t of [1.51, 1 / Math.cos(Math.PI / 3)]) {
      assert.equal(planks(t), 0);
      assert.equal(through(["logs", t]), 0);
    }
    assert.equal(through(["logs", 1], ["logs", 1]), 0);
    for (const iron of ["iron_block", "iron", "reinforced_steel"]) for (const t of [0.01, 1, 1.4]) {
      assert.equal(through([iron, t]), 0);
      assert.equal(through(["wood_planks", 1], [iron, t]), 0);
      assert.equal(bulletDamage(c, gunId, "head", { layers: [{ block: iron, thickness: t }] }).hp, 0);
    }
  }
});

test("counter-fire can win through both evasion and accuracy, never a guaranteed comeback", () => {
  const duel = simulateAmbush();
  assert.equal(canTurnOnAmbush(), true);
  assert.equal(duel.winner, "defender");
  assert.equal(duel.defenderHp, 20);
  assert.equal(duel.elapsedMs, 600);
  assert.equal(duel.heads, 3);
  assert.deepEqual(duel, simulateAmbush(copy(c)));
  assert.equal(canTurnOnAmbush(c, "M4", { strafe: false }), false);
  assert.equal(canTurnOnAmbush(c, "M4", { counterHeadshots: 0 }), false);
  assert.equal(simulateAmbush(c, "M4", { ambusherAccuracy: 1 }).winner, "ambusher");
  assert.equal(simulateAmbush(c, "M4", { counterAccuracy: 0, ambusherAccuracy: 0 }).winner, "draw");
  assert.throws(() => simulateAmbush(c, "M4", { shotIntervalMs: 0 }), RangeError);
});
