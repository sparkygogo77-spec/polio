#!/usr/bin/env node
/**
 * 🎮 PLAYTAKE (J, 29 Nov 2026, spider_grid_g1: "i started this model stuck in the wall"): a still part that is not one
 * plain box becomes the blocks it really fills, not its whole box. No server:
 *   1. a closed 2×2×2 cube fills its 8 blocks;
 *   2. a hollow room (a 6×4×6 shell, walls one block thick) fills its walls, floor and roof, and the 4×2×4 inside is air;
 *   3. the room comes out as a few joined boxes, not one per block;
 *   4. a part over 128 blocks wide (a planet) is left as looks only (null).
 *
 *   node tests/playtake-fill.mjs
 *
 * Covers: src/features/playtest/takes.ts
 */
import { filledBlocks } from "../src/features/playtest/takes.ts";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
/** A closed box's 12 triangles (flip: faces turned in, for a hollow's inside). */
function box([x0, y0, z0], [x1, y1, z1]) {
  const v = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
  const quads = [[[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]];
  const out = [];
  for (const q of quads) { const [a, b, c, d] = q.map((p) => v(...p)); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
  return out;
}
const cells = (boxes) => { const s = new Set(); for (const b of boxes) for (let x = b.min[0]; x < b.max[0]; x++) for (let y = b.min[1]; y < b.max[1]; y++) for (let z = b.min[2]; z < b.max[2]; z++) s.add(`${x},${y},${z}`); return s; };

const cube = filledBlocks(new Float32Array(box([0, 0, 0], [2, 2, 2])));
check("1. a closed 2×2×2 cube fills its 8 blocks", cube && cells(cube).size === 8, JSON.stringify(cube));

const room = filledBlocks(new Float32Array([...box([10, 0, 10], [16, 4, 16]), ...box([11, 1, 11], [15, 3, 15])]));
const rc = cells(room ?? []);
let air = 0;
for (let x = 11; x < 15; x++) for (let y = 1; y < 3; y++) for (let z = 11; z < 15; z++) if (!rc.has(`${x},${y},${z}`)) air++;
check("2. a hollow room fills its shell (6×4×6 − 4×2×4 = 112 blocks) and its inside is air", rc.size === 112 && air === 32, `${rc.size} solid, ${air} of 32 inside air`);
check("3. the room comes out as a few joined boxes", room && room.length <= 20, `${room?.length} boxes`);

const planet = filledBlocks(new Float32Array(box([0, 0, 0], [300, 300, 300])));
check("4. a part over 128 blocks wide is left as looks only", planet === null, String(planet));
done();
