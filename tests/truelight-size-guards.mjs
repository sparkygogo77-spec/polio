#!/usr/bin/env node
/**
 * LIVE-60: a broken picture size or bloom setting cannot stop the floating model's light, or resize it every frame.
 * The real `TrueLight` with a stand-in renderer that only writes down what it is asked to draw (no canvas).
 * Covers: src/features/models/float/light.ts
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/truelight-size-guards.mjs
 */
import * as THREE from "three";
import { REVIEW_BLOOM, TrueLight } from "../src/features/models/float/light.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/** Every size any render target was given. */
const sizes = [];
const real = THREE.WebGLRenderTarget.prototype.setSize;
THREE.WebGLRenderTarget.prototype.setSize = function (w, h, d) { sizes.push([w, h]); return real.call(this, w, h, d); };
const whole = (v) => Number.isInteger(v) && v >= 1;

const rig = (w = 640, h = 480, bloom) => {
  const r = {
    size: [w, h], target: null, passes: [], cleared: null,
    getDrawingBufferSize(v) { return v.set(...this.size); },
    getClearAlpha: () => 0.5, getClearColor: (c) => c.set(0x123456),
    setClearColor(c, a) { this.cleared = [new THREE.Color(c).getHex(), a]; },
    setRenderTarget(t) { this.target = t; }, clear() {},
    render(what) { this.passes.push({ to: this.target, uniforms: what.material?.uniforms ?? null }); },
  };
  const light = new TrueLight(r, bloom), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  let resized = 0;
  const set = light.setSize.bind(light);
  light.setSize = (a, b) => { resized++; set(a, b); };
  /** One frame: what it drew, how often it resized, and what it threw. */
  const frame = () => {
    r.passes = []; resized = 0;
    let error = "";
    try { light.render(scene, camera); } catch (e) { error = `${e.name}: ${e.message}`; }
    const last = r.passes.at(-1);
    return { error, resized, passes: r.passes.length, on: last?.uniforms?.on?.value, strength: last?.uniforms?.strength?.value, toScreen: last?.to === null };
  };
  return { r, light, frame };
};
const sound = (l) => whole(l.levels) && l.levels <= 9 && l.down.length === l.levels && l.up.length === l.levels
  && [l.scene, ...l.down, ...l.up].every((t) => whole(t.width) && whole(t.height));
const shape = (l) => `${l.scene.width}x${l.scene.height}, ${l.levels} levels`;

/* 1: broken sizes */
{
  const { light, frame } = rig();
  light.setSize(NaN, 512);
  check("setSize(NaN, 512): the good side is taken, the broken one kept", sound(light) && light.scene.width === 1 && light.scene.height === 512, shape(light));
  light.setSize(800, 600);
  const levels = light.levels;
  check("a real size as before", sound(light) && levels === Math.round(0.6 * Math.log2(600)) && light.scene.width === 800, shape(light));
  light.setSize(Infinity, -5);
  check("setSize(Infinity, -5): the width is kept, the height is 1", sound(light) && light.scene.width === 800 && light.scene.height === 1, shape(light));
  light.setSize(undefined, NaN);
  check("setSize(undefined, NaN): both kept", sound(light) && light.scene.width === 800 && light.scene.height === 1, shape(light));
  const f = frame();
  check("a frame after them draws, at the canvas's own size", !f.error && f.toScreen && f.on === 1 && light.scene.width === 640 && light.scene.height === 480, f.error || shape(light));
  light.dispose();
}

/* 2: broken bloom sizes */
for (const bad of [NaN, Infinity, undefined, -2]) {
  const { light, frame } = rig(640, 480, { ...REVIEW_BLOOM, size: bad });
  light.setSize(640, 480);
  const want = bad === -2 ? 1 : Math.round(REVIEW_BLOOM.size * Math.log2(480));
  check(`a bloom size of ${bad}: ${want} level${want === 1 ? "" : "s"}, all there`, sound(light) && light.levels === want, shape(light));
  const f = frame();
  check("…and it draws its glow", !f.error && f.on === 1 && f.passes === 1 + 1 + want + (want - 1) + 1, f.error || `${f.passes} passes`);
  light.dispose();
}

/* 3: frames */
{
  const { r, light, frame } = rig();
  const first = frame(), second = frame(), third = frame();
  check("the size is set once, on the first frame", first.resized === 1 && second.resized === 0 && third.resized === 0, `${first.resized}, ${second.resized}, ${third.resized}`);
  check("strength is shared over the levels as before", Math.abs(first.strength - REVIEW_BLOOM.strength / light.levels) < 1e-12);
  r.size = [NaN, NaN];
  const a = frame(), b = frame();
  check("a canvas with no real size: the last one is kept, and not set again", !a.error && !b.error && a.resized + b.resized === 0 && light.scene.width === 640 && b.on === 1, a.error || `${a.resized}, ${b.resized}`);
  r.size = [0, 0];
  const c = frame(), d = frame();
  check("a hidden canvas (0 by 0) sets the size once, not every frame", !c.error && c.resized === 1 && d.resized === 0 && sound(light), `${c.resized}, ${d.resized}`);
  r.size = [1024, 768];
  const e = frame(), g = frame();
  check("a real size again: set once, right", e.resized === 1 && g.resized === 0 && light.scene.width === 1024 && light.scene.height === 768, shape(light));
  check("the clear colour is handed back", r.cleared[0] === 0x123456 && r.cleared[1] === 0.5);
  light.dispose();
}
{
  const { r, light, frame } = rig(NaN, NaN);
  const a = frame(), b = frame();
  check("no real size from the start: it still draws, and settles", !a.error && !b.error && a.resized === 1 && b.resized === 0 && sound(light), a.error || shape(light));
  light.dispose();
}

/* 4: broken strengths */
{
  const { light, frame } = rig();
  for (const bad of [NaN, Infinity, -1, undefined, 0]) {
    light.bloom.strength = bad;
    const f = frame();
    check(`a bloom strength of ${bad}: the picture with no glow`, !f.error && f.on === 0 && f.strength === 0 && f.passes === 2, f.error || `on ${f.on}, strength ${f.strength}, ${f.passes} passes`);
  }
  light.bloom.strength = 0.7;
  const f = frame();
  check("a real strength brings the glow back", f.on === 1 && Math.abs(f.strength - 0.7 / light.levels) < 1e-12);
  light.down.length = 0; light.up.length = 0;
  const e = frame();
  check("no levels at all: the picture with no glow, no throw", !e.error && e.on === 0 && e.passes === 2, e.error);
  light.dispose();
}
check("no target was ever given a broken size", sizes.length > 0 && sizes.every(([w, h]) => whole(w) && whole(h)), `${sizes.length} sizes, broken ${sizes.filter(([w, h]) => !whole(w) || !whole(h)).length}`);

const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
