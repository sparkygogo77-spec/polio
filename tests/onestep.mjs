#!/usr/bin/env node
/**
 * 🏃 ONESTEP (J, 6 Dec 2026: "the running is different from thsi play mode to the sandbox, the sprinting stomping feels
 * more real in the play area"). No server, no browser:
 *   1. one 10 s input script (walk, sprint, sprint-jump, run off a ledge and land hard, swing on a web) through Play's
 *      `step()` and through the sandbox player (`world/player.ts`) on the same blocks: the same speed and place every
 *      second (within 1%);
 *   2. the landing's note ("landing slide 3.8 blocks (DISSOLVE)") is gone 1 s after the landing ends;
 *   3. the lab's tick (Play's `catchUp`) covers the same game time at 5 fps as at 60 fps;
 *   4. a hard landing at a run digs a crater too (J, 29 Nov: "no crater formed on my landing in the play area");
 *   5. the sandbox's view bob is Play's (`bobView`), at full strength and tipping down; the landing shake is shown in both;
 *   6. the lab's own arm reaches up to the web line.
 * Red on base: world/player.ts has its own physics (no catchUp, flat ×1.3 sprint, no air drag), PlayStage caps a frame
 * at 0.1 s, the note stays, a sliding landing digs nothing, the sandbox bob is ×0.6 tipping up.
 *
 *   node tests/onestep.mjs
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");
const P = await import(new URL("src/features/playtest/physics.ts", ROOT).href);
const { Player, EYE } = await import(new URL("src/features/world/player.ts", ROOT).href);

/* The blocks: a platform 8 high to run off, a beam high up ahead to swing from. */
const boxes = [
  { min: [-6, 0, -6], max: [6, 8, 6] },
  { min: [-20, 20, -40], max: [20, 22, -36] },
];
const play = P.worldOf(boxes);
/* The same blocks as a sandbox World: heightAt from the top down, as a loaded scene's mesh would answer it. */
const sandbox = {
  solid: (x, y, z) => play.solid(Math.floor(x), Math.floor(y), Math.floor(z)),
  heightAt(x, z) { for (let y = 40; y >= -1; y--) if (play.solid(Math.floor(x), y, Math.floor(z))) return y + 1; return 0; },
  waterAt: () => null,
};

/* The script: [seconds from, keys, yaw, pitch]. */
const SCRIPT = [
  [0, ["KeyW"], 0, 0],                         // walk
  [1.5, ["KeyW", "ControlLeft"], 0, 0],        // sprint (super speed builds)
  [2.2, ["KeyW", "ControlLeft", "Space"], 0, 0], // sprint-jump off the edge, land hard below
  [3.5, [], 0, 0],                             // stand (the landing holds)
  [5.0, ["KeyW"], 0, 0],                       // walk on
  [6.0, ["KeyW", "Mouse0"], 0, 0.7],           // swing on the beam
  [8.5, [], 0, 0],                             // let go, fall, land
];
const keysAt = (t) => { let row = SCRIPT[0]; for (const r of SCRIPT) if (t >= r[0] - 1e-9) row = r; return row; };
const inputOf = (row) => {
  const k = new Set(row[1]);
  return { forward: k.has("KeyW"), sprint: k.has("ControlLeft"), jump: k.has("Space"), fire: k.has("Mouse0"), yaw: row[2], pitch: row[3] };
};

/* Super speed is opt-in in the sandbox (f759a75e) and on in Play when nothing is said: the same setting on both sides, both ways. */
for (const superSpeed of [true, false]) {
  const a = P.newPlayer([0.5, 8, 0.5]);
  const b = new Player();
  b.superSpeed = superSpeed;
  b.place(0.5, 8 + EYE, 0.5, 0, 0);
  b.setMode("walk");
  let worst = 0, worstAt = "", fired = false, landed = false;
  const FPS = 60, N = 10 * FPS;
  for (let f = 0; f < N; f++) {
    const t = f / FPS, row = keysAt(t);
    /* Play: whole 480 Hz steps, as PlayStage runs them. */
    for (let i = 0; i < P.STEPS_PER_SECOND / FPS; i++) P.step(play, a, { ...inputOf(row), ...(superSpeed ? {} : { superSpeed }) }, 1 / P.STEPS_PER_SECOND);
    /* The sandbox: one 60 fps frame. */
    b.held = new Set(row[1]); b.yaw = row[2]; b.pitch = row[3];
    b.step(1 / FPS, sandbox);
    if (a.line) fired = true;
    if (a.landing) landed = true;
    if ((f + 1) % FPS === 0) {
      const sa = P.length(a.vel), sb = P.length(b.body.vel);
      const dp = Math.hypot(a.pos[0] - b.x, a.pos[1] - (b.y - EYE), a.pos[2] - b.z), far = Math.max(1, P.length(a.pos));
      const err = Math.max(Math.abs(sa - sb) / Math.max(1, sa), dp / far);
      if (err > worst) { worst = err; worstAt = `t ${t + 1}s: speed ${sa.toFixed(3)}/${sb.toFixed(3)}, place ${a.pos.map((v) => v.toFixed(2))} / ${[b.x, b.y - EYE, b.z].map((v) => v.toFixed(2))}`; }
    }
  }
  check(`1. Super speed ${superSpeed ? "on" : "off"}: one 10 s script (walk, sprint, sprint-jump, hard landing, swing) gives Play and the sandbox the same speed and place every second (within 1%)`, worst <= 0.01 && fired && landed, `worst ${(worst * 100).toFixed(3)}% ${worstAt}; web held ${fired}, hard landing ${landed}; end ${a.pos.map((v) => v.toFixed(1))}`);
}

/* 2. A sliding landing's note goes 1 s after the landing ends. */
{
  const p = P.newPlayer([0, 12, 0]);
  p.vel = [0, -30, -20];
  const still = { yaw: 0, pitch: 0 };
  let started = false, endedAt = -1, t = 0, dt = 1 / P.STEPS_PER_SECOND;
  for (let i = 0; i < 6 * P.STEPS_PER_SECOND; i++) {
    P.step(play, p, still, dt); t += dt;
    if (p.landing) started = true;
    if (started && !p.landing && endedAt < 0) endedAt = t;
    if (endedAt > 0 && t > endedAt + 1) break;
  }
  check("2. The landing's note is empty 1 s after the landing ends (it said 'landing slide 3.8 blocks' standing still)", started && endedAt > 0 && p.note === "", `note "${p.note}", landing ran ${started}`);
}

/* 3. The lab's tick: 2 s of frames at 5 fps and at 60 fps cover the same game time. */
{
  const time = (fps) => { let acc = 0, ran = 0; for (let f = 0; f < 2 * fps; f++) acc = P.catchUp(acc, 1 / fps, (dt) => { ran += dt; }); return ran; };
  const slow = time(5), fast = time(60);
  const stage = read("src/features/playtest/PlayStage.ts");
  check("3. The lab's tick keeps time at 5 fps as at 60 fps (a frame is capped at 0.25 s, not 0.1 s)", Math.abs(slow - fast) < 2 / P.STEPS_PER_SECOND && P.FRAME_CAP >= 0.2 && /catchUp\(this\.acc/.test(stage) && !/this\.acc \+= Math\.min\(0\.1/.test(stage), `5 fps ${slow.toFixed(4)} s, 60 fps ${fast.toFixed(4)} s`);
}

/* 4. A hard landing at a run digs a crater where it touched down. */
{
  const p = P.newPlayer([0, 10, 0]);
  p.vel = [0, -30, -20];
  let l = null;
  for (let i = 0; i < 2 * P.STEPS_PER_SECOND && !l; i++) { P.step(play, p, { yaw: 0, pitch: 0 }, 1 / P.STEPS_PER_SECOND); l = p.landing; }
  const stage = read("src/features/playtest/PlayStage.ts");
  check("4. A hard landing at a run (the DISSOLVE slide) digs a crater too", l?.kind === "slide" && (l.dig ?? 0) > 0.5 && /l\.kind === "slide" \? l\.dig/.test(stage), `landing ${l?.kind}, dig ${l?.dig?.toFixed?.(2)}`);
}

/* 5. One bob, one shake. */
{
  const kit = read("src/features/play/kit.ts"), stage = read("src/features/playtest/PlayStage.ts");
  const bob = P.bobView(0.4, 0.1);
  check("5. The sandbox bobs as Play does (bobView: full strength, tipping down) and both show the landing shake",
    bob.rx < 0 && /bobView\(this\.motion\.walk, this\.motion\.bob\)/.test(kit) && !/p\.bob\.\w+ \* 0\.6/.test(kit) && /shakeView/.test(kit) && /bobView\(this\.bob\.walk/.test(stage) && /shakeView\(p\.time, p\.shakeNow( \* comfortAmount\(\))?\)/.test(stage), // BUILDERBITS: the shake follows motion comfort
    `tip ${(bob.rx * 180 / Math.PI).toFixed(2)}°`);
}

/* 6. The lab's arm reaches to the line. */
{
  const lab = read("src/features/fplab/stage.ts");
  check("6. The lab's own arm reaches up to the web line (Play's arm is hidden in the lab)", /this\.play\.player\.line \? 0\.75 : 0/.test(lab) && /this\.armR\.matrix\.premultiply/.test(lab));
}

process.exit(done());
