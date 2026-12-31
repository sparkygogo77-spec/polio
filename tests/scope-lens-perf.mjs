/**
 * LIVE-28: the sniper's scope view makes nothing new per frame, draws nothing on a collapsed (0 px) panel, and bad
 * aim or reload numbers never open it.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/scope-lens-perf.mjs
 *
 * Covers: src/features/models/held/scope.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { ScopeLens, throughScope } from "../src/features/models/held/scope.ts";

const GUN = "DSR50";
/** Stands in for the WebGL renderer: hands out its viewport and notes each draw. */
const screen = (w, h) => ({
  autoClear: true, w, h, targets: new Set(), draws: [], fail: false,
  getViewport(v) { this.targets.add(v); return v.set(5, 6, this.w, this.h); },
  render(scene) {
    if (this.fail) throw new Error("lost context");
    const mesh = scene.children[0];
    this.draws.push({ mesh, clear: this.autoClear, size: mesh.material.uniforms.size.value.toArray() });
  },
});

test("throughScope opens only for a scoped sniper that is aimed and not reloading", () => {
  assert.equal(throughScope(GUN, 1, 0, true), true);
  assert.equal(throughScope(GUN, 0.85, 0, true), true);
  assert.equal(throughScope(GUN, 0.84, 0, true), false);
  assert.equal(throughScope(GUN, 1, 0.2, true), false);
  assert.equal(throughScope(GUN, 1, 0, false), false);
  /* the AWM, the Barrett and the Ballista looked down the inside of their own scope tube */
  for (const g of ["gun_awm_540_anim_v1.glb", "gun_barrett_classic_anim_v1.glb", "gun_ballista_combo_anim_v1.glb"]) {
    assert.equal(throughScope(g, 1, 0, true, true), true, g);
    assert.equal(throughScope(g, 1, 0, true), false, g + ": a model with no scope part");
    assert.equal(throughScope(g, 1, 0, false, true), false, g + " with its scope off");
  }
  assert.equal(throughScope("m1911", 1, 0, true), false);
  assert.equal(throughScope("", 1, 0, true), false);
});

test("bad aim or load is false; out-of-range values count as the nearest end", () => {
  for (const bad of [NaN, Infinity, -Infinity, undefined]) {
    assert.equal(throughScope(GUN, bad, 0, true), false, `aim ${bad}`);
    assert.equal(throughScope(GUN, 1, bad, true), false, `load ${bad}`);
  }
  assert.equal(throughScope(GUN, 5, 0, true), true);
  assert.equal(throughScope(GUN, 1, -3, true), true);
  assert.equal(throughScope(GUN, 5, 0.5, true), false, "aim past 1 cannot outweigh a reload");
  assert.equal(throughScope(GUN, 0.5, -3, true), false, "load below 0 cannot make up for a half aim");
  assert.equal(throughScope(GUN, -2, 3, true), false, "two negatives do not make a yes");
});

test("100 frames share one Vector4, follow the panel's size and put autoClear back", () => {
  const lens = new ScopeLens(), r = screen(800, 600);
  for (let i = 0; i < 100; i++) { r.w = 800 + i; lens.render(r); }
  assert.equal(r.targets.size, 1);
  assert.equal(r.draws.length, 100);
  assert.deepEqual(r.draws[99].size, [899, 600]);
  assert.ok(r.draws.every((d) => d.clear === false), "the world behind is kept");
  assert.equal(r.autoClear, true);
  r.fail = true;
  assert.throws(() => lens.render(r), /lost context/);
  assert.equal(r.autoClear, true, "also after a failed draw");
});

test("a collapsed panel is skipped, and drawing resumes when it opens again", () => {
  const lens = new ScopeLens(), r = screen(0, 0);
  for (const [w, h] of [[0, 0], [0, 600], [800, 0], [-1, 600], [NaN, 600]]) { r.w = w; r.h = h; lens.render(r); }
  assert.equal(r.draws.length, 0);
  assert.equal(r.autoClear, true);
  r.w = 800; r.h = 600;
  lens.render(r);
  assert.deepEqual(r.draws[0].size, [800, 600]);
});

test("the shader never divides by a zero radius, and the lens is freed", () => {
  const lens = new ScopeLens(), r = screen(800, 600);
  lens.render(r);
  const { mesh } = r.draws[0];
  assert.match(mesh.material.fragmentShader, /radius = max\(1\., min\(size\.x, size\.y\) \* \.44\);/);
  const freed = [];
  mesh.geometry.addEventListener("dispose", () => freed.push("geometry"));
  mesh.material.addEventListener("dispose", () => freed.push("material"));
  lens.dispose();
  assert.deepEqual(freed, ["geometry", "material"]);
  assert.doesNotThrow(() => lens.dispose());
});
