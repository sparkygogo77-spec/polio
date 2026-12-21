// Covers: src/features/play/recoilAndPellets.ts
import assert from "node:assert/strict";
import {
  simulateShot, generateKickSequence, chipCells, weapons, exportSimSpec, RECOIL_PELLETS_SIM_SPEC,
} from "../src/features/play/recoilAndPellets.ts";

/** @param {ReturnType<typeof simulateShot>} shot */
const spread = shot => Math.max(...shot.hits.map(({ x, y }) => Math.hypot(x, y)));
for (let seed = 0; seed < 32; seed++) {
  const close = simulateShot("olympia", 1, seed);
  assert.deepEqual(close, simulateShot("olympia", 1, seed));
  assert.equal(close.hits.length, 10);
  assert.ok(close.cells.length >= 5);
  assert.equal(close.cells.reduce((sum, cell) => sum + cell.damagePercent, 0), 100);
  assert.ok(spread(simulateShot("olympia", 15, seed)) > spread(close) * 4);
}
assert.equal(simulateShot("trench", 2).hits.length, 8);
for (const name of /** @type {const} */ (["m1911", "awm", "m16_burst", "deagle", "ak74u", "rifle", "pistol"])) {
  assert.equal(simulateShot(name, 4).hits.length, 1);
}
const point = { x: 1, y: 1 };
assert.equal(chipCells([point, point])[0]?.damagePercent, 20);
assert.equal(chipCells(Array(15).fill(point))[0]?.damagePercent, 100);
const frag = simulateShot("frag", 3);
assert.equal(frag.hits.length, 18);
assert.ok(frag.cells.length >= 16);
assert.ok(spread(frag) <= 12 + 38 * 3);
assert.ok(spread(simulateShot("frag", 6)) > spread(frag));
assert.equal(new Set(frag.hits.map(h => [h.x > 0, h.y > 0].join())).size, 4);
const ring = simulateShot("raygun", 5);
assert.ok(ring.hits.length >= 8 && ring.hits.every(h => Math.abs(Math.hypot(h.x,h.y) - 28) < 1e-8));

/** @param {number[]} values */
function variance(values) {
  const mean = values.reduce((a,b) => a+b) / values.length;
  return values.reduce((s,v) => s + (v/mean - 1)**2, 0) / values.length;
}
const spec = JSON.parse(exportSimSpec(42));
assert.deepEqual(spec.weapons, RECOIL_PELLETS_SIM_SPEC.weapons);
assert.equal(spec.chipPercent, 10);
/** @type {Record<string, number>} */
const variations = {};
for (const name of /** @type {(keyof typeof weapons)[]} */ (Object.keys(weapons))) {
  const kicks = generateKickSequence(name, 42);
  assert.deepEqual(kicks, generateKickSequence(name, 42));
  assert.notDeepEqual(kicks, generateKickSequence(name, 43));
  assert.ok(new Set(kicks.map(k => JSON.stringify(k.frames.map(f => f.pitch)))).size >= 24);
  const baked = spec.library.find(/** @param {{weapon:string}} row */ row => row.weapon === name).kicks;
  assert.equal(baked.length, kicks.length);
  for (const { index, frames, durationMs } of kicks) {
    assert.deepEqual(baked[index].frames, frames);
    assert.equal(frames.at(-1)?.timeMs, durationMs);
    assert.ok(frames.every((f,i) => !i || f.timeMs > (frames[i-1]?.timeMs ?? Infinity)));
    for (const axis of /** @type {const} */ (["pitch", "yaw", "roll", "zKickback", "muzzleClimb"])) {
      assert.equal(frames[0]?.[axis], 0);
      assert.equal(frames.at(-1)?.[axis], 0);
      assert.ok(frames.some(f => f[axis] !== 0));
    }
    const radius = weapons[name].radiusCm + 3 * weapons[name].spreadCmPerM;
    assert.deepEqual(baked[index].unitOffsets.map(/** @param {{x:number,y:number}} h */ h => ({x:h.x*radius,y:h.y*radius})),
      simulateShot(name, 3, 42 + index).hits);
  }
  variations[name] = variance(kicks.map(k => Math.max(...k.frames.map(f => f.pitch))));
}
for (const light of ["m1911","awm","m16_burst"]) {
  for (const heavy of ["olympia","deagle","ak74u","raygun","rpg"]) {
    assert.ok((variations[light] ?? Infinity) < (variations[heavy] ?? 0));
  }
}
console.log("Passed patterns, cell damage, kick timelines, variance and Unreal JSON replay.");

