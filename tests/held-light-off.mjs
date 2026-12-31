/**
 * "In your hands": a gun's light brings the night by itself, and the next thing without a light gets its day back; a gun's
 * torch and silencer do not stay on the next thing when that is not a gun. Runs the real methods on a stand-in stage.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/held-light-off.mjs
 *
 * Covers: src/features/models/held/view.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { HeldStage } from "../src/features/models/held/view.ts";
import { HandLamp } from "../src/features/play/gunSet.ts";

const LIGHT = { values: {}, words: "rail light" };
function stage() {
  const st = Object.assign(Object.create(HeldStage.prototype), {
    yard: new T.Scene(), sky: new T.HemisphereLight(), sun: new T.DirectionalLight(), lavaLight: new T.PointLight(), sunDisc: null, rt: false,
    night: false, nightSet: false, worn: null, model: null, lamp: new HandLamp(), partCan: false, wordsCan: false, silenced: false, hasLaser: false, alone: null, hands: {}, man: {}, onChange() {}, wake() {},
  });
  st.yard.fog = new T.Fog(0xffffff, 1, 10);
  return st;
}
const next = (st, light) => { st.worn = light ? { light, tune: {} } : null; st.nightForLight(); };

test("night comes with a gun's light and goes with it", () => {
  const st = stage();
  next(st, LIGHT); assert.equal(st.night, true, "a light brings the night");
  next(st, null); assert.equal(st.night, false, "the next gun has none: day again");
});
test("Night or Day pressed by hand stays, light or not", () => {
  const st = stage();
  st.setNight(true); next(st, null); assert.equal(st.night, true);
  st.setNight(false); next(st, LIGHT); assert.equal(st.night, false);
});
test("a ring after a gun with a torch and a silencer: neither stays on", () => {
  const st = stage(), sounds = [];
  st.sound = () => sounds.push(st.silenced);
  st.lamp.set(st.yard, LIGHT); assert.equal(st.lamp.on, true);
  Object.assign(st, { model: { kind: "ring" }, worn: { light: LIGHT }, partCan: true, silenced: true, hasLaser: true });
  st.dress();
  assert.equal(st.lamp.on, false, "the torch is out"); assert.equal(st.silenced, false, "no silencer"); assert.equal(st.hasLaser, false);
  assert.deepEqual(sounds, [false], "and the sounds were chosen again");
});
