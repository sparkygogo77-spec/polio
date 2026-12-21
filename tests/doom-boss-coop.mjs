#!/usr/bin/env node
/**
 * 👑 DOOM_BOSS_COOP_LAB, headless:
 *   - phase 1→2→3 at 65% and 30% HP, and one huge hit can't skip a phase;
 *   - phase 1: 0.6 s green crackle telegraph on two separate targets, beams chip iron cover 100→70→40→10 and it breaks at 10%,
 *     then the beam goes through into the player; the cape eases cloak ↔ billow;
 *   - phase 2: seeded 7x7x5 chunk, two anchor nodes; break both → implosion on Doom + underbelly double damage; ignore them →
 *     thrown at the top-threat player when the implosion timer runs out;
 *   - phase 3: 4 s pull, 1.8 s vent; both capacitors → 5 s grounded stagger (2.5x); miss → nova, softened by Lantern shield / cover;
 *   - the AI partner pulls threat and breaks the OTHER anchor / capacitor so J can do the co-op break solo;
 *   - snapshots: full and delta round-trip, stepping stays identical, stale/foreign versions are refused; the Unreal sim-spec.
 *   node tests/doom-boss-coop.mjs
 */
import { register } from "node:module";
register("./lib/ts-resolve.mjs", import.meta.url);

const D = await import("../src/features/play/doomBossCoop.ts");
const { DoomBossFight, exportBossSnapshot, applyBossSnapshot, DOOM_BOSS_SIM_SPEC, TIMINGS, DAMAGE, MULT, WINGMAN_ID, phaseFor } = D;

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
const DT = 0.05; // 20 ticks a second, the Minecraft server rate
const run = (f, secs) => { const ev = []; for (let i = 0; i < Math.round(secs / DT); i++) ev.push(...f.step(DT)); return ev; };
const runUntil = (f, pred, max = 30) => { const ev = []; for (let i = 0; i < max / DT && !pred(f.s); i++) ev.push(...f.step(DT)); return ev; };

/* ───────── phase transitions ───────── */
{
  const f = new DoomBossFight({ seed: 7 });
  ok(f.s.phase === 1 && f.s.mode === "hover" && f.s.hover === 1.5, "starts in phase 1, The Iron Sovereign, low hover", JSON.stringify([f.s.phase, f.s.mode]));
  let ev = f.damageBoss("J", 340);
  ok(f.s.phase === 1 && f.s.hp === 660, "66% HP: still phase 1", f.s.hp);
  ev = f.damageBoss("J", 900);
  ok(f.s.phase === 2 && f.s.hp === 650, "a 900 hit stops at the 65% line (can't skip phase 2)", `${f.s.phase} ${f.s.hp}`);
  ok(ev.some((e) => e.type === "phase" && e.phase === 2) && f.s.mode === "lift_rip", "phase 2 opens with the Mountain-Lift rip", f.s.mode);
  run(f, TIMINGS.liftRip + DT);
  f.damageBoss("J", 2000); // quartered while anchored (500), still enough to reach the 30% line
  ok(f.s.phase === 3 && Math.abs(f.s.hp - 300) < 1e-9, "into phase 3 at 30%, not past it", `${f.s.phase} ${f.s.hp}`);
  ok(f.s.mode === "nova_pull", "phase 3 opens with the Monarch Nova pull", f.s.mode);
  ev = f.damageBoss("J", 400);
  ok(f.s.mode === "defeated" && f.s.hp === 0 && ev.some((e) => e.type === "defeated"), "and down at 0", f.s.mode);
  ok(phaseFor(651, 1000) === 1 && phaseFor(650, 1000) === 2 && phaseFor(300, 1000) === 3, "phaseFor lines: >65% / >30% / rest");
}

/* ───────── phase 1: twin beams, telegraph and cover ───────── */
{
  const f = new DoomBossFight({ seed: 2, players: ["J", "Sam"] });
  f.s.players[1].aggro = 50; // Sam is the bigger threat
  let ev = runUntil(f, (s) => s.mode === "beam_telegraph");
  ok(f.s.beams.crackle && f.s.beams.leftTarget === "Sam" && f.s.beams.rightTarget === "J", "telegraph: left beam on the top threat, right beam on the other player", JSON.stringify(f.s.beams));
  const tTele = f.s.time;
  ev = runUntil(f, (s) => s.mode === "beam_fire");
  const tele = f.s.time - tTele;
  ok(Math.abs(tele - 0.6) < DT + 1e-9, `the green crackle lasts 0.6 s (${tele.toFixed(2)} s)`);
  ok(ev.some((e) => e.type === "beam_fire") && !f.s.beams.crackle && f.s.beams.firing, "then both beams fire");
  ok(f.coverOf("J").integrity === 70 && f.coverOf("Sam").integrity === 70, "each beam chips its target's iron cover by 30", `${f.coverOf("J").integrity} ${f.coverOf("Sam").integrity}`);
  const hits = [];
  for (let v = 0; v < 3; v++) { hits.push(...runUntil(f, (s) => s.mode === "hover")); hits.push(...runUntil(f, (s) => s.mode === "beam_fire")); }
  ok(hits.some((e) => e.type === "cover_break" && e.id === "cover_J"), "cover at 10% breaks (100 → 70 → 40 → 10 → broken)");
  ok(f.coverOf("J").broken && f.coverOf("J").integrity === 10, "broken right at the 10% line", JSON.stringify(f.coverOf("J")));
  ok(hits.some((e) => e.type === "player_hit" && e.id === "J" && e.source === "air_beam") && f.player("J").hp === 100 - DAMAGE.beam, "the next beam goes through into J", f.player("J").hp);

  // solo: both beams on J
  const g = new DoomBossFight({ seed: 2 });
  runUntil(g, (s) => s.mode === "beam_telegraph");
  ok(g.s.beams.leftTarget === "J" && g.s.beams.rightTarget === "J", "solo, both beams come for J");
  runUntil(g, (s) => s.mode === "beam_fire");
  ok(g.coverOf("J").integrity === 40, "two beams = two chips", g.coverOf("J").integrity);

  // lantern shield
  const h = new DoomBossFight({ seed: 2 });
  h.coverOf("J").broken = true; h.setShield("J", true);
  runUntil(h, (s) => s.mode === "beam_fire");
  ok(h.player("J").hp === 100 - 2 * DAMAGE.beam * DAMAGE.shieldKeeps, "a Green Lantern shield keeps a quarter of each beam", h.player("J").hp);

  // cape eases
  ok(g.s.cape === "regal_cloak", "the regal cloak while hovering low");
}

/* ───────── phase 2: mountain-lift, anchors and implosion ───────── */
{
  const f = new DoomBossFight({ seed: 11 });
  f.jumpToPhase(2);
  const seed1 = f.s.chunk.seed;
  ok(f.s.mode === "lift_rip" && f.s.chunk.size.join("x") === "7x7x5" && Number.isInteger(seed1), `a 7x7x5 chunk, liftedChunkSeed ${seed1}`);
  const again = new DoomBossFight({ seed: 11 }); again.jumpToPhase(2);
  ok(again.s.chunk.seed === seed1, "same seed → same chunk (deterministic for every client)");
  let ev = runUntil(f, (s) => s.mode === "lift_carry");
  ok(f.s.anchors.length === 2 && f.s.anchors.every((a) => a.alive) && ev.some((e) => e.type === "anchors_spawn"), "two floating anchor nodes spawn");
  ok(f.s.chunk.underbellyExposed && f.s.chunk.implosionT > 3.9, "raw underbelly shows, implosion timer starts at 4 s", f.s.chunk.implosionT);
  run(f, 0.6);
  ok(f.s.cape === "flight_billow", "cape billows while he lifts", `${f.s.cape} ${f.s.capeBlend}`);
  ok(f.damageMult() === MULT.anchoredChunk, "while anchored, Doom only takes a quarter");
  const hp0 = f.s.hp;
  f.shootAnchor("anchor_a", "J");
  ok(f.s.mode === "lift_carry" && f.s.anchors.filter((a) => a.alive).length === 1, "one anchor down: still holding");
  ev = f.shootAnchor("anchor_b", "Sam");
  ok(ev.some((e) => e.type === "implode") && f.s.chunk === null && f.s.mode === "lift_recover", "both anchors down → the chunk implodes on him");
  ok(Math.abs(hp0 - f.s.hp - 1000 * DAMAGE.implodeOnDoom) < 1e-9, `implosion hits Doom for 8% (${hp0} → ${f.s.hp})`);
  ok(f.damageMult() === MULT.underbelly, "and his underbelly takes double for a while");
  run(f, TIMINGS.underbelly + DT);
  ok(f.s.underbellyT === 0, "the opening closes after 4 s");
  runUntil(f, (s) => s.mode === "lift_rip");
  ok(f.s.chunk && f.s.chunk.seed !== seed1, "then he rips a fresh chunk", f.s.chunk?.seed);

  // ignore the anchors: thrown at the top threat
  const g = new DoomBossFight({ seed: 11, players: ["J", "Sam"] });
  g.jumpToPhase(2);
  g.s.players[1].aggro = 99;
  runUntil(g, (s) => s.mode === "lift_carry");
  ev = runUntil(g, (s) => s.mode === "lift_recover", 10);
  ok(ev.some((e) => e.type === "throw" && e.at === "Sam"), "timer runs out: thrown at the top-threat player (Sam)", JSON.stringify(ev.filter((e) => e.type === "throw")));
  ok(g.coverOf("Sam").broken && g.player("Sam").hp === 100 - DAMAGE.chunkThrow / 2, "it smashes Sam's cover and half gets through", g.player("Sam").hp);
  ok(g.player("J").hp === 100, "J untouched");
}

/* ───────── phase 3: capacitors stagger vs Monarch Nova ───────── */
{
  const f = new DoomBossFight({ seed: 5 });
  f.jumpToPhase(3);
  const d0 = f.player("J").dist;
  let ev = runUntil(f, (s) => s.mode === "nova_vent");
  ok(Math.abs(f.s.time - TIMINGS.novaPull) < DT + 1e-9 && ev.some((e) => e.type === "vent_open"), `4 s pull, then the palms open (${f.s.time.toFixed(2)} s)`);
  ok(f.player("J").dist < d0, `the pull drags J inward (${d0} → ${f.player("J").dist.toFixed(1)})`);
  ok(f.shootCapacitor("left", "J").length > 0 && f.s.capacitors.left === 0, "left capacitor broken");
  ev = f.shootCapacitor("right", "J");
  ok(f.s.mode === "staggered" && f.s.hover === 0 && ev.some((e) => e.type === "stagger"), "both → grounded stagger");
  ok(f.damageMult() === MULT.staggered, "punish window: 2.5x");
  const hp = f.s.hp; f.damageBoss("J", 40);
  ok(hp - f.s.hp === 100, "a 40 hit lands for 100", hp - f.s.hp);
  ev = run(f, TIMINGS.stagger - 0.1);
  ok(f.s.mode === "staggered", "still down at 4.9 s");
  ev = run(f, 0.2);
  ok(f.s.mode === "nova_recover" && !ev.some((e) => e.type === "nova_detonate"), "back up after 5 s, and no nova went off");
  ok(f.player("J").hp === 100, "J took nothing");
  ok(f.shootCapacitor("left", "J").length === 0, "capacitors can't be shot outside the vent window");

  // miss the window
  const g = new DoomBossFight({ seed: 5, players: ["J", "Sam", "Ann"] });
  g.jumpToPhase(3);
  g.setShield("J", true); g.coverOf("Ann").broken = true;
  runUntil(g, (s) => s.mode === "nova_vent");
  g.shootCapacitor("left", "J");
  ev = runUntil(g, (s) => s.mode === "nova_recover", 5);
  ok(ev.some((e) => e.type === "nova_detonate"), "one capacitor isn't enough: the nova detonates");
  ok(g.player("J").hp === 100 - DAMAGE.nova * DAMAGE.novaShieldKeeps, `Lantern shield: J takes ${100 - g.player("J").hp}`);
  ok(g.player("Sam").hp === 100 - DAMAGE.nova * DAMAGE.coverKeepsNova, `cover: Sam takes ${100 - g.player("Sam").hp}`);
  ok(g.player("Ann").hp === 100 - DAMAGE.nova, `in the open: Ann takes ${100 - g.player("Ann").hp}`);
  ok(g.s.stats.novas === 1 && g.s.stats.staggers === 0, "counted: 1 nova, 0 staggers");
}

/* ───────── AI co-op partner ───────── */
{
  const f = new DoomBossFight({ seed: 3, wingman: true });
  ok(f.player(WINGMAN_ID)?.bot && f.coverOf(WINGMAN_ID), "the wingman joins with its own cover");
  runUntil(f, (s) => s.mode === "beam_telegraph");
  ok(f.s.beams.leftTarget === WINGMAN_ID && f.s.beams.rightTarget === "J", "it pulls aggro: the left beam goes to the wingman", JSON.stringify(f.s.beams));
  ok(f.s.hp < 1000, `and it chips Doom while waiting (${f.s.hp})`);

  f.jumpToPhase(2);
  runUntil(f, (s) => s.mode === "lift_carry");
  f.shootAnchor("anchor_a", "J", 10); // J commits to A
  let ev = runUntil(f, (s) => !s.anchors.find((a) => a.id === "anchor_b")?.alive, 3);
  ok(ev.some((e) => e.type === "anchor_break" && e.id === "anchor_b" && e.by === WINGMAN_ID), "it breaks the OTHER anchor (B)");
  ok(f.s.anchors.find((a) => a.id === "anchor_a").alive, "and leaves J's anchor to J");
  ev = f.shootAnchor("anchor_a", "J");
  ok(ev.some((e) => e.type === "implode"), "J finishes A: co-op implosion, solo");

  f.jumpToPhase(3);
  runUntil(f, (s) => s.mode === "nova_vent");
  f.shootCapacitor("left", "J");
  ev = runUntil(f, (s) => s.mode !== "nova_vent", 3);
  ok(ev.some((e) => e.type === "capacitor_break" && e.side === "right" && e.by === WINGMAN_ID) && f.s.mode === "staggered", "it takes the right capacitor in the 1.8 s window → stagger");

  const g = new DoomBossFight({ seed: 3, wingman: true });
  g.jumpToPhase(3); runUntil(g, (s) => s.mode === "nova_vent");
  ev = runUntil(g, (s) => s.mode !== "nova_vent", 3);
  ok(g.s.capacitors.right === 0 && g.s.capacitors.left > 0 && ev.some((e) => e.type === "nova_detonate"), "alone it only ever takes one: J still has to play");
  g.setWingman(false);
  ok(!g.player(WINGMAN_ID) && !g.coverOf(WINGMAN_ID), "toggle off removes it");
}

/* ───────── multiplayer snapshots ───────── */
{
  const server = new DoomBossFight({ seed: 21, players: ["J", "Sam"], wingman: true });
  run(server, 3);
  server.damageBoss("J", 400);
  run(server, 1.7);
  const full = exportBossSnapshot(server);
  const wire = JSON.stringify(full);
  const client = new DoomBossFight({ seed: 999 });
  ok(applyBossSnapshot(client, wire).ok, `full snapshot over the wire (${wire.length} bytes)`);
  ok(JSON.stringify(client.s) === JSON.stringify(server.s), "client state identical to server");
  const evS = run(server, 6), evC = run(client, 6);
  ok(JSON.stringify(client.s) === JSON.stringify(server.s) && JSON.stringify(evS) === JSON.stringify(evC), "and they stay identical stepping 6 s on (rng + timers travel)");

  const base = JSON.parse(JSON.stringify(server.s));
  server.step(DT); server.damageBoss("Sam", 15); server.setShield("J", true);
  const delta = exportBossSnapshot(server, base);
  ok(!delta.full && "hp" in delta.d && "players" in delta.d && !("maxHp" in delta.d) && !("seed" in delta.d) && !("cover" in delta.d), `delta only sends what changed (${Object.keys(delta.d).join(", ")})`);
  ok(JSON.stringify(delta).length < wire.length, `delta smaller (${JSON.stringify(delta).length} vs ${wire.length} bytes)`);
  client.step(DT); // client predicted ahead, then gets the authoritative correction
  const c2 = new DoomBossFight(); applyBossSnapshot(c2, full); run(c2, 6);
  ok(applyBossSnapshot(c2, JSON.stringify(delta)).ok && JSON.stringify(c2.s) === JSON.stringify(server.s), "delta applied on top of the last state = server state");
  const old = exportBossSnapshot(server, base); old.tick = 1;
  ok(!applyBossSnapshot(c2, old).ok, "stale delta refused");
  ok(!applyBossSnapshot(c2, { ...full, v: 99 }).ok, "unknown snapshot version refused");
}

/* ───────── Unreal sim-spec ───────── */
{
  const S = DOOM_BOSS_SIM_SPEC;
  const j = JSON.parse(JSON.stringify(S));
  ok(j.schema === "polio.sim-spec/1" && j.authority === "server" && j.tickRate === 20, "sim-spec: schema, server authority, 20 tps");
  ok(j.phases.length === 3 && j.phases.map((p) => p.attack.id).join(",") === "twin_air_beam,mountain_lift,monarch_nova", "three phases with their attacks");
  ok(j.targets.unreal.dataAsset && j.targets.unreal.animBlueprint && j.targets.fabric.version === "26.3", "Unreal DataAsset/AnimBlueprint + Fabric 26.3 targets");
  const modes = ["hover", "beam_telegraph", "beam_fire", "lift_rip", "lift_carry", "lift_recover", "nova_pull", "nova_vent", "staggered", "nova_recover", "defeated"];
  ok(modes.every((m) => j.anim.states[m]), "every mode has an AnimBlueprint state");
  const f = new DoomBossFight();
  ok(Object.keys(f.s).sort().join() === [...j.snapshot.fields].sort().join(), "spec's snapshot fields match the real state");
  ok(j.phases[2].attack.ventWindow === 1.8 && j.phases[2].attack.onBothCapacitors.secs === 5 && j.phases[0].attack.telegraph === 0.6, "timings: 0.6 s telegraph, 1.8 s vent, 5 s stagger");
}

console.log(bad ? `\n${bad} FAILED` : "\nall passed");
process.exit(bad ? 1 : 0);
