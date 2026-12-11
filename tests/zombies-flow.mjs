#!/usr/bin/env node
/**
 * 🧟 ZOMBIESAND: the sandbox zombies' flow field toward the player (src/features/zombies/flow.ts), no page.
 *
 *   node tests/zombies-flow.mjs
 *
 *  1. Flat ground: every cell leads to the player; a zombie following it from 20 blocks gets to his cell.
 *  2. A wall 3 high with one gap: the way goes round through the gap (never through the wall).
 *  3. A step of 1 is climbed, a cliff of 2 is not (the way goes round by the ramp); a drop of 3 is taken, 4 is not.
 *  4. Water and a closed-off pit: no way (null), not a wrong one.
 *  5. Built again when the player crosses into another cell or a block under the field changes.
 *  6. A 48-block field builds in well under a frame (16 ms).
 *
 * Covers: src/features/zombies/flow.ts
 */
import { checker } from "./header-lib.mjs";
import { buildFlow, flowDir, flowSteps, flowStale, groundKey } from "../src/features/zombies/flow.ts";

const { check, done } = checker();
/** Walks a zombie along the field: unit steps of 0.25 until it is in the player's cell or stuck. */
const follow = (f, x, z, height, max = 600) => {
  const path = [[x, z]];
  for (let i = 0; i < max; i++) {
    if (Math.floor(x) === f.gx && Math.floor(z) === f.gz) return { arrived: true, path };
    const d = flowDir(f, x, z);
    if (!d) return { arrived: false, path };
    const nx = x + d[0] * 0.25, nz = z + d[1] * 0.25;
    const a = height(x, z), b = height(nx, nz);
    if (b === null || b - a > 1 + 1e-6 || a - b > 3 + 1e-6) return { arrived: false, path, blocked: [nx, nz] };
    x = nx; z = nz; path.push([x, z]);
  }
  return { arrived: false, path };
};

/* 1. flat */
{
  const flat = () => 0;
  const f = buildFlow(0.5, 0.5, 24, flat);
  check("1 flat: the player's cell is 0 steps, 20 out is 20", flowSteps(f, 0.5, 0.5) === 0 && flowSteps(f, 20.5, 0.5) === 20);
  const r = follow(f, 20.5, 7.5, flat);
  check("1b a zombie 20 out follows it to the player", r.arrived, `${r.path.length} steps`);
  const d = flowDir(f, 10.5, 0.5);
  check("1c it points at him", d && d[0] < -0.99, JSON.stringify(d));
}

/* 2. a wall with a gap */
{
  const wall = (x, z) => (Math.floor(x) === 5 && Math.floor(z) !== 8 ? 3 : 0);
  const f = buildFlow(0.5, 0.5, 20, wall);
  const r = follow(f, 12.5, 0.5, wall);
  check("2 a wall 3 high: the way goes round through the gap", r.arrived && r.path.some(([x, z]) => Math.floor(x) === 5 && Math.floor(z) === 8), `${r.arrived ? "arrived" : "stuck"} after ${r.path.length}`);
  check("2b never through the wall", r.path.every(([x, z]) => !(Math.floor(x) === 5 && Math.floor(z) !== 8)));
}

/* 3. steps, cliffs and drops */
{
  /* Ground 0 near the player, 1 from x 4, 3 from x 8 (a 2 cliff) except a ramp at z 10 (2 at x 8, then 3 at x 9). */
  const land = (x, z) => { const i = Math.floor(x), j = Math.floor(z); if (i < 4) return 0; if (i < 8) return 1; if (j === 10 && i === 8) return 2; return 3; };
  const f = buildFlow(0.5, 0.5, 20, land);
  check("3 a step of 1 is climbed down and up (x 4 reached)", flowSteps(f, 5.5, 0.5) > 0);
  const r = follow(f, 14.5, 0.5, land);
  check("3b from the high side a drop of 2 is taken straight down", r.arrived, `${r.path.length}`);
  /* The other way: the player up high, the zombie below a 2 cliff, with the ramp at z 10. */
  const g = buildFlow(14.5, 0.5, 20, land);
  const up = follow(g, 6.5, 0.5, land);
  check("3c up a 2 cliff it goes round by the ramp", up.arrived && up.path.some(([x, z]) => Math.floor(x) === 8 && Math.floor(z) === 10), `${up.arrived ? "arrived" : "stuck"}`);
  const pit = (x) => (Math.floor(x) >= 6 ? -4 : 0), p = buildFlow(10.5, 0.5, 12, pit);
  check("3d a drop of 4 is not taken (no way from the high ground into the pit)", flowSteps(p, 2.5, 0.5) === -1);
  const step3 = (x) => (Math.floor(x) >= 6 ? -3 : 0), s3 = buildFlow(10.5, 0.5, 12, step3);
  check("3e a drop of 3 is", flowSteps(s3, 2.5, 0.5) > 0);
}

/* 4. water and a closed pit */
{
  const flat = () => 0, wet = (x) => Math.floor(x) >= 4 && Math.floor(x) <= 6;
  const f = buildFlow(0.5, 0.5, 12, flat, { water: wet });
  check("4 across a river: no way (null), not a wrong one", flowDir(f, 10.5, 0.5) === null && flowSteps(f, 10.5, 0.5) === -1);
  const walled = (x, z) => (Math.abs(Math.floor(x) - 10) === 2 || Math.abs(Math.floor(z) - 0) === 2) && Math.abs(Math.floor(x) - 10) <= 2 && Math.abs(Math.floor(z)) <= 2 ? 5 : 0;
  const g = buildFlow(0.5, 0.5, 16, walled);
  check("4b a zombie walled in has no way", flowDir(g, 10.5, 0.5) === null);
}

/* 5. stale */
{
  let wallUp = false;
  const h = (x, z) => (wallUp && Math.floor(x) === 3 ? 4 : 0);
  const f = buildFlow(0.5, 0.5, 12, h);
  check("5 moving inside the cell keeps it; crossing builds it again", !flowStale(f, 0.9, 0.1) && flowStale(f, 1.1, 0.5));
  const k = groundKey(f, h);
  wallUp = true;
  check("5b a block placed under the field changes its ground key", groundKey(f, h) !== k);
}

/* 6. speed */
{
  const bumpy = (x, z) => Math.floor(Math.sin(x * 0.3) * 2 + Math.cos(z * 0.2) * 2);
  const t = performance.now();
  for (let i = 0; i < 10; i++) buildFlow(i, 0, 48, bumpy);
  const ms = (performance.now() - t) / 10;
  check("6 a 48-block field builds in under 16 ms", ms < 16, `${ms.toFixed(2)} ms`);
}

done();
