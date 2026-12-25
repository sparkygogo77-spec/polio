/**
 * LIVE-42: what Godzilla burns and breaks (creatures/godwalk/scorch.ts) survives a bad frame time or a hit of no size,
 * and flags each drawn piece for the graphics card once a step, however many of its blocks are burning.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/godwalk-scorch-guards.mjs
 *
 * Covers: src/features/creatures/godwalk/scorch.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { Scorch } from "../src/features/creatures/godwalk/scorch.ts";

const W = 16, H = 8;
/** A small flat place: stone at the bottom, and `fill` at height 2 (the lowest course of a house stays) on the columns asked for, all drawn by two meshes. */
function land(fill, columns) {
  const cells = new Uint8Array(W * W * H), names = ["air", "stone", fill], id = (i, j, k) => (j * W + k) * W + i;
  for (let k = 0; k < W; k++) for (let i = 0; i < W; i++) cells[id(i, 0, k)] = 1;
  for (const [i, k] of columns) cells[id(i, 2, k)] = 2;
  const name = (i, j, k) => names[cells[id(i, j, k)]];
  const place = {
    w: W, d: W, h: H, ox: 0, oz: 0, cells, name, yOf: (j) => j,
    kind: (i, j, k) => (name(i, j, k) === "air" ? "air" : "solid"), groundAt: () => 1, waterAt: () => null,
  };
  const chunk = new THREE.Group(), group = new THREE.Group();
  chunk.name = "place_chunk_0_0"; group.add(chunk);
  const draw = (label, spots, y) => {
    const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), spots.length);
    mesh.name = label;
    spots.forEach(([i, k], n) => mesh.setMatrixAt(n, new THREE.Matrix4().makeTranslation(i + 0.5, y + 0.5, k + 0.5)));
    chunk.add(mesh);
    return mesh;
  };
  const all = []; for (let k = 0; k < W; k++) for (let i = 0; i < W; i++) all.push([i, k]);
  const floor = draw("blocks", all, 0), top = draw("house", columns, 2);
  return { scorch: new Scorch({ place, group }), floor, top, cells, id };
}
const debris = () => ({ list: [], add(...a) { this.list.push(a); return this.list.length - 1; } });
const finite = (a, why) => assert.ok(Array.from(a).every(Number.isFinite), why);
const row = [[6, 8], [7, 8], [8, 8], [9, 8], [10, 8]];
const smash = (l, out, r, speed = 5, mass = 1000) => l.scorch.smash(8.5, 8.5, r, [1, 0], speed, mass, out);

test("a hit of no size, or one that is not a number, breaks nothing", () => {
  const bad = [[0], [-1], [NaN], [Infinity], [2, NaN], [2, Infinity], [2, 5, NaN], [2, 5, Infinity]];
  for (const args of bad) {
    const l = land("oak_planks", row), out = debris(), before = l.cells.slice();
    assert.equal(smash(l, out, ...args), 0, `${args}`);
    assert.equal(out.list.length, 0, `${args}`);
    assert.deepEqual(l.cells, before, `${args}: the house still stands`);
    assert.equal(l.scorch.done.broken, 0);
  }
});

test("a real hit still breaks the house, and the piece is flagged with no step after it", () => {
  for (const [r, count] of [[1e-9, 1], [0.5, 1], [2, 5]]) {
    const l = land("oak_planks", row), out = debris(), was = l.top.instanceMatrix.version;
    assert.equal(smash(l, out, r), count, `r ${r}`);
    for (const piece of out.list) finite(piece, `r ${r}: ${piece}`);
    assert.ok(l.top.instanceMatrix.version > was, "sent to the card");
    assert.equal(l.cells[l.id(8, 2, 8)], 0);
  }
});

const timers = (s) => [...s.burning, ...s.hot].map((x) => x.t);
function alight() {
  const l = land("oak_log", row);
  l.scorch.heat(8.5, 8.5, 4, 2);
  assert.equal(l.scorch.burningNow, row.length);
  assert.ok(l.scorch.hot.length > 0);
  return l;
}

test("a bad frame time changes nothing, and the fire still burns out after it", () => {
  const l = alight();
  l.scorch.step(1 / 60);
  for (const dt of [NaN, Infinity, -Infinity, -1, 0]) {
    const was = timers(l.scorch), sent = l.floor.instanceColor?.version, frame = l.scorch.frame;
    l.scorch.step(dt);
    assert.deepEqual(timers(l.scorch), was, `dt ${dt}`);
    assert.equal(l.floor.instanceColor?.version, sent, `dt ${dt}`);
    assert.equal(l.scorch.frame, frame, `dt ${dt}`);
  }
  for (let i = 0; i < 60 * 15 && l.scorch.busy; i++) l.scorch.step(i % 5 ? 1 / 60 : NaN);
  assert.equal(l.scorch.busy, false, "burnt out and cooled");
  assert.equal(l.scorch.done.burnt, row.length);
  for (const mesh of [l.top, l.floor]) { finite(mesh.instanceMatrix.array, mesh.name); finite(mesh.instanceColor.array, mesh.name); }
});

test("a long frame counts as a tenth of a second", () => {
  const l = alight(), was = timers(l.scorch);
  l.scorch.step(10);
  assert.equal(timers(l.scorch).length, was.length, "nothing burns out in one long frame");
  timers(l.scorch).forEach((t, i) => assert.ok(Math.abs(t - was[i] - 0.1) < 1e-9, `${t} from ${was[i]}`));
});

test("many blocks burning on one mesh: one flag a step, whenever it changed and only then", () => {
  const l = alight();
  let most = 0, sends = 0;
  for (let i = 0; i < 60 * 15 && l.scorch.busy; i++) {
    const was = [l.top, l.floor].map((m) => ({ m, matrix: m.instanceMatrix.array.slice(), colour: m.instanceColor?.array.slice(), mv: m.instanceMatrix.version, cv: m.instanceColor?.version ?? 0 }));
    most = Math.max(most, l.scorch.burning.filter((b) => b.t > 0).length);
    l.scorch.step(1 / 60);
    for (const { m, matrix, colour, mv, cv } of was) {
      const moved = m.instanceMatrix.version - mv, painted = (m.instanceColor?.version ?? 0) - cv;
      assert.ok(moved <= 1 && painted <= 1, `${m.name} step ${i}: flagged ${moved} and ${painted} times`);
      if (m.instanceMatrix.array.some((v, n) => v !== matrix[n])) assert.equal(moved, 1, `${m.name} step ${i}: moved but not sent`);
      if (m.instanceColor?.array.some((v, n) => v !== (colour ? colour[n] : 1))) assert.equal(painted, 1, `${m.name} step ${i}: painted but not sent`);
      sends += moved;
    }
    assert.equal(l.scorch.dirtyMatrix.size + l.scorch.dirtyColor.size, 0, "nothing carried over");
  }
  assert.ok(most > 1 && sends > 0, `several burnt at once (${most})`);
  assert.equal(l.scorch.done.burnt, row.length);
  const m = new THREE.Matrix4();
  row.forEach(([i, k], n) => {
    l.top.getMatrixAt(n, m);
    assert.equal(m.determinant(), 0, "gone from the picture");
    assert.equal(l.cells[l.id(i, 2, k)], 0, "gone from the land");
  });
});
