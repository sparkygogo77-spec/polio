/**
 * LIVE-16: swimming fish ask for a new picture without asking for the sun's shadow map again (they cast no shadow),
 * and `placeFish` puts every fish where it is, facing the way it swims, without new vectors per fish.
 * Runs the real life.ts on a small stand-in stage that carries viewer.ts's own redraw flags.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/fish-shadow.mjs
 *
 * Covers: src/features/models/stage/life.ts
 * Red on base: every fish step set `sun.stale`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import * as T from "three";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });

const life = await import("../src/features/models/stage/life.ts");

/* The flags as viewer.ts has them, so a change there is seen here. */
const viewer = readFileSync(new URL("../src/features/models/viewer.ts", import.meta.url), "utf8");
const line = (re) => { const m = viewer.match(re); assert.ok(m, `viewer.ts lost ${re}`); return m[0].replace("v: boolean", "v"); };
const Flags = new Function(`return class { isDirty = false; ${line(/get dirty\(\) \{.*\}/)} ${line(/isDirtyNow\(\) \{.*\}/)} ${line(/set dirty\(v: boolean\) \{.*\}/)} }`)();

function stage() {
  const st = Object.assign(new Flags(), {
    sun: { stale: false }, fish: null, guests: [], world: null, scene: new T.Scene(), controls: { target: new T.Vector3() },
    gen: { onMap: () => true, waterAt: () => 0, groundAt: () => -12 },
  });
  for (const k of ["spawnFish", "placeFish", "stepFishNow"]) st[k] = (...a) => life[k].apply(st, a);
  st.spawnFish(0, 0);
  assert.ok(st.fish?.list.length > 0, "no fish to test with");
  st.isDirty = false; st.sun.stale = false;
  return st;
}

test("a fish step draws again and leaves the shadow map alone", () => {
  const st = stage(), before = st.fish.mesh.instanceMatrix.array.slice();
  assert.equal(st.fish.mesh.castShadow, false);
  for (let i = 0; i < 20; i++) {
    st.isDirty = false;
    st.stepFishNow(0.05);
    assert.equal(st.isDirty, true, "the fish moved but nothing is drawn");
    assert.equal(st.sun.stale, false, "a fish step must not redraw the sun's shadows");
  }
  assert.notDeepEqual(st.fish.mesh.instanceMatrix.array, before, "the fish did not move");
  st.dirty = true;
  assert.equal(st.sun.stale, true, "a moved body still redraws the shadows");
});

test("every fish is drawn at its own place, facing the way it swims", () => {
  const st = stage(), m = new T.Matrix4();
  st.stepFishNow(0.05);
  st.fish.list.forEach((f, i) => {
    st.fish.mesh.getMatrixAt(i, m);
    const want = new T.Matrix4().makeRotationY(Math.atan2(f.v[0], f.v[2])).setPosition(...f.p);
    m.elements.forEach((v, k) => assert.ok(Math.abs(v - want.elements[k]) < 1e-5, `fish ${i} element ${k}: ${v} vs ${want.elements[k]}`));
  });
});
