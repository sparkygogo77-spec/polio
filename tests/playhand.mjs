#!/usr/bin/env node
/**
 * ✋ PLAYHAND (no server): the hand's motion, the moves, the hotbar and block picking, run as they are (Node 24 runs the
 * import-free .ts files), plus source checks that sandbox Play uses them.
 *   node tests/playhand.mjs
 * Red on base: there is no src/features/play.
 */
import { existsSync, readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ok = existsSync("src/features/play/hand.ts") && existsSync("src/features/play/hotbar.ts");
check("0. Play's hand, moves and hotbar exist (src/features/play)", ok);
if (!ok) process.exit(done());
const H = await import("../src/features/play/hand.ts");
const B = await import("../src/features/play/hotbar.ts");

/* Moves: double-tap forward. */
{
  const m = new H.Moves();
  m.press("KeyW", 1000); m.release("KeyW"); m.press("KeyW", 1500);
  const slow = m.sprint;
  m.release("KeyW"); m.press("KeyW", 2000); m.release("KeyW"); m.press("KeyW", 2200);
  const quick = m.sprint;
  m.press("KeyW", 2300, true);
  const held = m.sprint;
  m.release("KeyW");
  check("1. Double-tap W (within 350 ms) sprints; a slow second tap does not; letting go ends it", !slow && quick && held && !m.sprint, `slow ${slow} quick ${quick} held ${held} after ${m.sprint}`);
}
/* FOV: wider sprinting and flying, eased. */
{
  const walk = H.fovFor(70, { sprinting: false, flying: false, moving: true });
  const run = H.fovFor(70, { sprinting: true, flying: false, moving: true });
  const stand = H.fovFor(70, { sprinting: true, flying: false, moving: false });
  const fly = H.fovFor(70, { sprinting: false, flying: true, moving: true });
  const flyFast = H.fovFor(70, { sprinting: true, flying: true, moving: true });
  let f = 70, t = 0;
  while (Math.abs(f - run) > 0.1 && t < 2) { f = H.easeFov(f, run, 1 / 60); t += 1 / 60; }
  check("2. FOV widens 15% sprinting, 10% flying, more flying fast; eased in ~0.3 s (the game's half a tick)", walk === 70 && Math.abs(run - 80.5) < 0.01 && stand === 70 && Math.abs(fly - 77) < 0.01 && flyFast > fly && t > 0.15 && t < 0.5, `run ${run} fly ${fly} fast ${flyFast.toFixed(1)} eased in ${t.toFixed(2)} s`);
}
/* Sway: turning leaves the hand behind, and it catches up. */
{
  const h = new H.HandMotion();
  let p = h.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: 0 }, true);
  for (let i = 0; i < 6; i++) p = h.step(1 / 60, { yaw: -(i + 1) * 0.03, pitch: 0 }, { dx: 0, dz: 0 }, true);
  const turning = p.sway[1];
  for (let i = 0; i < 60; i++) p = h.step(1 / 60, { yaw: -0.18, pitch: 0 }, { dx: 0, dz: 0 }, true);
  check("3. Sway: turning right leaves the hand behind (look − lagging look) × 0.1, then it settles", turning < -0.003 && Math.abs(p.sway[1]) < 1e-4, `turning ${turning.toFixed(4)} settled ${p.sway[1].toExponential(1)}`);
}
/* Bob: walking on the ground bobs; in the air it fades. */
{
  const h = new H.HandMotion();
  let maxY = 0, maxRz = 0, p;
  for (let i = 0; i < 120; i++) { p = h.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: -4.317 / 60 }, true); maxY = Math.min(maxY, p.bob.y); maxRz = Math.max(maxRz, Math.abs(p.bob.rz)); }
  const walking = h.bob;
  for (let i = 0; i < 60; i++) p = h.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: -4.317 / 60 }, false);
  check("4. Bob: walking (4.317 b/s) bobs the game's size (0.1 a tick at most), dips and rolls; in the air it fades", walking > 0.09 && walking <= 0.1 && maxY < -0.05 && maxRz > 0.004 && h.bob < 0.01, `bob ${walking.toFixed(3)} dip ${maxY.toFixed(3)} roll ${maxRz.toFixed(4)} air ${h.bob.toFixed(4)}`);
}
/* Swing: 6 ticks, the arm goes in and comes back; it turns the way the look moved. */
{
  const h = new H.HandMotion();
  h.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: 0 }, true);
  for (let i = 1; i <= 6; i++) h.step(1 / 60, { yaw: i * 0.05, pitch: 0 }, { dx: 0, dz: 0 }, true);
  const started = h.swing();
  let deepest = 0, aimMax = 0, t = 0, p;
  do { p = h.step(1 / 60, { yaw: 0.3, pitch: 0 }, { dx: 0, dz: 0 }, true); deepest = Math.min(deepest, p.arm.z); aimMax = Math.max(aimMax, Math.abs(p.aim[0])); t += 1 / 60; } while (h.swinging() && t < 1);
  const h2 = new H.HandMotion();
  h2.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: 0 }, true);
  for (let i = 1; i <= 6; i++) h2.step(1 / 60, { yaw: -i * 0.05, pitch: 0 }, { dx: 0, dz: 0 }, true);
  h2.swing();
  const p2 = h2.step(0.1, { yaw: -0.3, pitch: 0 }, { dx: 0, dz: 0 }, true);
  const p1 = (() => { const h3 = new H.HandMotion(); h3.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: 0 }, true); for (let i = 1; i <= 6; i++) h3.step(1 / 60, { yaw: i * 0.05, pitch: 0 }, { dx: 0, dz: 0 }, true); h3.swing(); return h3.step(0.1, { yaw: 0.3, pitch: 0 }, { dx: 0, dz: 0 }, true); })();
  check("5. Swing: 6 ticks (0.3 s), the arm thrusts in (−0.4) and back; swung while turning it goes the way the look went", started && Math.abs(t - 0.3) < 0.05 && deepest < -0.38 && aimMax > 0.1 && Math.sign(p1.aim[0]) !== Math.sign(p2.aim[0]), `t ${t.toFixed(2)} deepest ${deepest.toFixed(3)} aim ${aimMax.toFixed(2)} left ${p1.aim[0].toFixed(2)} right ${p2.aim[0].toFixed(2)}`);
}
/* Lantern: turning and stopping swing it; it settles. */
{
  const h = new H.HandMotion();
  let p = h.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: 0 }, true), big = 0;
  for (let i = 0; i < 20; i++) { p = h.step(1 / 60, { yaw: -i * 0.06, pitch: 0 }, { dx: 0, dz: 0 }, true); big = Math.max(big, Math.abs(p.lantern[1])); }
  let swung = 0;
  for (let i = 0; i < 40; i++) { p = h.step(1 / 60, { yaw: -1.2, pitch: 0 }, { dx: 0, dz: 0 }, true); swung = Math.max(swung, Math.abs(p.lantern[1])); }
  for (let i = 0; i < 600; i++) p = h.step(1 / 60, { yaw: -1.2, pitch: 0 }, { dx: 0, dz: 0 }, true);
  check("6. Lantern: a turn swings it on its handle and it settles", big > 0.05 && swung > 0.02 && Math.abs(p.lantern[1]) < 0.01, `turning ${big.toFixed(3)} after ${swung.toFixed(3)} settled ${p.lantern[1].toFixed(4)}`);
}
/* Breaking and picking. */
{
  const crack = [0, 0.45, 0.89].map((t) => H.crackStage(t, 0.9));
  const ground = (x, y, z) => y < 10;
  const hit = H.rayBlocks([0.5, 11.62, 0.5], [0, -0.6, -0.8], 4.5, ground);
  const none = H.rayBlocks([0.5, 11.62, 0.5], [0, 0.6, -0.8], 4.5, ground);
  check("7. Breaking: grass 0.9 s, dirt 0.75 s, stone 1.15 s, crack stages 0 to 9; the look picks the block it meets and its face", H.breakSeconds("grass") === 0.9 && H.breakSeconds("dirt") === 0.75 && H.breakSeconds("stone") === 1.15 && crack.join() === "0,5,9" && hit && hit.at[1] === 9 && hit.face.join() === "0,1,0" && none === null, `crack ${crack} hit ${hit?.at} face ${hit?.face}`);
}
/* Hotbar. 🧠 SIMFABLE: nine item slots on 1..9; a key picks its slot (no cycling); the controls are letter keys. */
{
  const b = new B.Hotbar();
  const first = b.held.id;
  b.press(1); const second = b.held.id;
  b.press(1); const again = b.held.id;
  b.press(0); const back = b.held.id;
  let placeable = false;
  for (let i = 0; i < B.SLOTS.length; i++) { b.press(i); if (b.placeable()) { placeable = true; break; } }
  check("8. Hotbar: nine item slots on 1..9, a number picks its slot (pressing it again keeps it), M is Mark up, blocks are placeable", B.SLOTS.length === 9 && B.SLOTS.every((x) => x.control === "item") && B.SLOTS[8].key === "9" && second !== first && again === second && back === first && placeable && B.controlOfCode("KeyM") === "markup" && B.slotOfCode("Digit0") === -1 && B.slotOfCode("Numpad3") === 2, `first ${first} second ${second} again ${again} back ${back}`);
}
/* Wired in. */
{
  const fly = readFileSync("src/features/models/fly.ts", "utf8");
  const cam = readFileSync("src/features/models/stage/flycam.ts", "utf8");
  const bar = readFileSync("src/features/models/ViewBar.tsx", "utf8");
  const rightFirst = fly.indexOf("this.kit?.use(") > 0 && fly.indexOf("this.kit?.use(") < fly.indexOf("this.menu = true; this.freeMouse()");
  check("9. Sandbox Play uses them: the Flyer sprints on double-tap W, eases the FOV, keys 1..0, left swings, right places before the cursor menu", /this\.moves\.press/.test(fly) && /fovFor\(/.test(fly) && /slotOfCode\(/.test(fly) && /kit\.attack\(true\)/.test(fly) && rightFirst);
  check("10. The stage carries the play kit (hand, blocks) and the bar the hotbar and Mark up", /new PlayKit\(\)/.test(cam) && /<PlayHotbar/.test(bar) && /openMarkup\((["'][a-z]+["'])?\)/.test(bar)); // the sandbox's Mark up opens as openMarkup("model") since "Mark models vs Mark the Builder"
}
process.exit(done());
