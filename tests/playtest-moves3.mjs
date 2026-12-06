#!/usr/bin/env node
/**
 * 🎮 PLAYTEST3: J's in-game Lantern moves in Play (super speed, landings, take-off, slam), started at his game's
 * numbers. Red on the base (no superSprint / landHold in physics.ts), green with this lane.
 *
 *   node tests/playtest-moves3.mjs
 *
 * Covers: src/features/playtest/physics.ts, src/features/playtest/Playtest.tsx
 */
import { readFileSync, existsSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const P = await import("../src/features/playtest/physics.ts");
const D = P.DEFAULTS, flat = P.scene("flat");
const at = () => { const a = P.startPlayer(flat); P.run(flat.world, a, { yaw: 0, pitch: 0 }, 0.1); return a; };

/* 1. Super speed: sprinting builds to FAST over super_sprint_build. */
const s = at();
P.run(flat.world, s, { yaw: 0, pitch: 0, forward: true, sprint: true }, 0.3);
const early = P.length(s.vel);
P.run(flat.world, s, { yaw: 0, pitch: 0, forward: true, sprint: true }, D.superSprintBuild + 0.5);
check("1. super speed: a sprint builds from the sprint to FAST after the build-up", early < D.superSprint * 0.5 && Math.abs(P.length(s.vel) - D.superSprint) < 0.5, `${early.toFixed(1)} → ${P.length(s.vel).toFixed(1)} (FAST ${D.superSprint})`);

/* 2. A full super jump lands as E1 with a SURFACE crater, held for landHold. */
const j = at();
P.run(flat.world, j, { yaw: 0, pitch: 0, crouch: true }, D.superFull + 0.1);
P.run(flat.world, j, { yaw: 0, pitch: 0, crouch: true, jump: true }, 0.01);
let crater = null;
for (let i = 0; i < 480 * 6 && !crater; i++) { P.step(flat.world, j, { yaw: 0, pitch: 0 }, 1 / 480); if (j.landing) crater = { ...j.landing }; }
P.step(flat.world, j, { yaw: 0, pitch: 0 }, 1 / 480);
check("2. a full super jump lands as E1: crater sized by the drop, held, the view shakes", crater?.kind === "crater" && crater.crater > D.craterRadius * 0.7 && crater.crater <= D.craterRadius * 1.5 && j.shakeNow > 0, JSON.stringify(crater));
P.run(flat.world, j, { yaw: 0, pitch: 0, forward: true }, D.landHold * 0.5);
check("…and you cannot walk off while it holds", Math.hypot(j.vel[0], j.vel[2]) < 0.01, `${Math.hypot(j.vel[0], j.vel[2]).toFixed(2)}`);

/* 3. Landing fast along the ground is the DISSOLVE slide, at most slideMost long. */
const sl = at();
/* 🔁 SAMEFEEL: thrown as from a super jump (the mod's own air: the game's 0.91 a tick would stop a plain throw). */
sl.pos = [0, 30, 0]; sl.vel = [0, -30, -20]; sl.onGround = false; sl.peak = 30; sl.superAir = true;
let slideAt = null;
for (let i = 0; i < 480 * 4; i++) { P.step(flat.world, sl, { yaw: 0, pitch: 0 }, 1 / 480); if (!slideAt && sl.landing) slideAt = { kind: sl.landing.kind, z: sl.pos[2] }; }
const slid = slideAt ? slideAt.z - sl.pos[2] : 0;
check("3. a fast landing slides (DISSOLVE) and halts within slideMost blocks", slideAt?.kind === "slide" && slid > 0.5 && slid <= D.slideMost + 0.3, `${slideAt?.kind} slid ${slid.toFixed(2)}`);

/* 4. S2A take-off: flight on from the ground springs to takeoffHeight, not over. */
const t = at(); let topT = 0;
for (let i = 0; i < 480 * 0.5; i++) { P.step(flat.world, t, { yaw: 0, pitch: 0, fly: true }, 1 / 480); topT = Math.max(topT, t.pos[1]); }
check("4. take-off S2A: double-tap Space on the ground springs up to its height, never over", topT > D.takeoffHeight * 0.85 && topT <= D.takeoffHeight + 0.05, `top ${topT.toFixed(2)}`);

/* 5. L4 soft landing: flight off within softFrom drops you in about softTime with softCarry of carry. */
const so = at();
so.pos = [0, 4, 0]; so.vel = [0, 0, -30]; so.onGround = false; so.wasFly = true; so.flying = true;
let soft = null, tSoft = 0;
for (let i = 0; i < 480 && !so.onGround; i++) { P.step(flat.world, so, { yaw: 0, pitch: 0 }, 1 / 480); tSoft += 1 / 480; }
soft = so.landing;
check("5. soft landing L4: lands in about softTime, carried about softCarry", soft?.kind === "soft" && Math.abs(tSoft - D.softTime) < 0.05 && Math.abs(-so.pos[2] - D.softCarry) < 0.1, `${soft?.kind} in ${tSoft.toFixed(2)} s, carry ${(-so.pos[2]).toFixed(2)}`);

/* 6. H6 slam: a steep fast dive in flight near the ground ends the flight in a slam. */
const sm = at();
sm.pos = [0, 12, 0]; sm.onGround = false; sm.wasFly = true; let slam = null;
for (let i = 0; i < 480 * 3 && !slam; i++) { P.step(flat.world, sm, { yaw: 0, pitch: -1.3, fly: true, forward: true }, 1 / 480); if (sm.landing) slam = sm.landing.kind; }
check("6. flight slam H6: diving at the ground in flight slams, and the flight ends", slam === "slam" && sm.flightEnded, `${slam} ${sm.flightEnded}`);

/* 7. The first values are his game's numbers (read from his config when this PC has it). */
const cfg = "C:/Users/Josh/AppData/Roaming/.minecraft/config/lanternring-tuning.json";
if (existsSync(cfg)) {
  const g = JSON.parse(readFileSync(cfg, "utf8"));
  const pairs = [["superArmed", "super_jump_arm"], ["superFull", "super_jump_charge"], ["superSprintBuild", "super_sprint_build"], ["landHold", "super_landing"], ["slamLock", "flight_slam_lock"]];
  const off = pairs.filter(([k, c]) => D[k] !== g[c]);
  check("7. the sliders start at his game's numbers (lanternring-tuning.json)", off.length === 0, off.map(([k, c]) => `${k} ${D[k]} vs ${c} ${g[c]}`).join("; ") || "all equal");
} else check("7. the sliders start at his game's numbers (no config on this PC: the copied values)", D.superArmed === 0.45 && D.superFull === 1.75 && D.superSprintBuild === 1.5 && D.landHold === 1.15, "");

/* 8. Every new line has a "Reset to my game" button. */
const page = readFileSync(new URL("../src/features/playtest/Playtest.tsx", import.meta.url), "utf8");
const lines = P.MOVES.map((m) => m.id);
check("8. the new lines are there and each line can be put back to his game", ["superspeed", "landing", "takeoff"].every((id) => lines.includes(id)) && /data-playtest-mygame/.test(page) && /Reset to my game/.test(page), lines.join(","));
process.exit(done());
