/**
 * LIVE-46, LIVE-46R, LIVE-46R2, LIVE-46R3: slides, web lines, black holes and slams (play/modPhysics.ts) survive bad and very long frames, and a steady
 * frame makes no new vectors; web lines and black holes take no memory at all. No page and no canvas.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/mod-physics-guards-alloc.mjs
 *
 * Covers: src/features/play/modPhysics.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import v8 from "node:v8";
import vm from "node:vm";
import { Group, Scene, Vector3 as V } from "three";
import { Player } from "../src/features/world/player.ts";
import { BlackHoleField, SlideMotion, VerletRope, WebPath, bindModPhysics, useModPhysics } from "../src/features/play/modPhysics.ts";
import { usePowerSlam } from "../src/features/play/powerSlam.ts";

const FT = 1 / 60, BAD = [NaN, Infinity, -Infinity, -1, 0];
const finite = v => v.toArray().every(Number.isFinite);

/** Counts every Vector3 made (new or clone) while `run` goes: the constructor's first write to x lands here. */
function made(run) {
  let n = 0;
  Object.defineProperty(V.prototype, "x", { configurable: true, set(value) {
    n++;
    Object.defineProperty(this, "x", { value, writable: true, enumerable: true, configurable: true });
  } });
  try { run(); } finally { delete V.prototype.x; }
  return n;
}
test("the counter sees new and cloned vectors", () => {
  assert.equal(made(() => { new V(1, 2, 3).clone(); }), 2);
});

v8.setFlagsFromString("--expose-gc");
const gc = vm.runInNewContext("gc");
/** Bytes of any kind (objects, arrays, Maps, stored numbers) a frame of `run` leaves on the heap once the engine has
 * settled, over goes of 1,000 frames. The smallest thing there is takes 12, so a frame that makes anything every time
 * reads 12 or more. Sweeping left over from before can pull one go down, so nothing counts as none until three goes in
 * a row say so; otherwise it is the middle one of 60. */
function bytes(run) {
  const goes = [];
  let clean = 0;
  while (goes.length < 60) {
    gc();
    const before = process.memoryUsage().heapUsed;
    for (let i = 0; i < 1000; i++) run();
    const took = (process.memoryUsage().heapUsed - before) / 1000;
    goes.push(took);
    clean = Math.abs(took) < 8 ? clean + 1 : 0;
    if (clean === 3) return Math.max(...goes.slice(-3));
  }
  return goes.sort((a, b) => a - b)[30];
}
test("the byte counter sees one small thing a frame, of any kind", () => {
  let keep;
  for (const make of [() => { keep = {}; }, () => { keep = [1]; }, () => { keep = new Map(); }, () => { keep = new V(); }]) {
    const n = bytes(make);
    assert.ok(n >= 8 && n < 1000, `${make}: ${n}`);
  }
  // Emptying a list and filling it again is a new store each time, though the list is the same.
  const list = [];
  assert.ok(bytes(() => { list.length = 0; list.push(keep); }) >= 8);
  assert.ok(bytes(() => { list[0] = keep; }) < 8);
});

/* ── slide ── */
const slide = { state: "slide", speed: .37, carry: 0, dir: [0, 0, -1] };
test("slide: a bad frame time shows the last frame again and changes nothing", () => {
  const m = new SlideMotion();
  for (let i = 0; i < 12; i++) m.step(FT, slide, 0);
  const shown = m.step(FT, slide, 0), was = { ...m };
  for (const dt of BAD) {
    for (const s of [slide, { ...slide, state: "carry" }, null]) assert.deepEqual(m.step(dt, s, 0), shown, `dt ${dt}`);
    assert.deepEqual({ ...m }, was, `dt ${dt}`);
  }
  assert.ok(m.step(FT, { ...slide, state: "carry" }, 0).hopActive, "the hop is still noticed on the next good frame");
  const fresh = new SlideMotion().step(NaN, slide, 0);
  assert.equal(fresh.active, false);
  assert.equal(fresh.fov, 0);
});
test("slide: no speed, backwards or broken speed is safe", () => {
  for (const speed of [0, -1, NaN, 1e-12]) {
    const m = new SlideMotion();
    for (let i = 0; i < 90; i++) {
      const f = m.step(FT, i < 60 ? { ...slide, speed } : null, 0);
      for (const [k, v] of Object.entries(f)) if (typeof v === "number") assert.ok(Number.isFinite(v), `speed ${speed} frame ${i}: ${k} ${v}`);
    }
    assert.ok(Number.isFinite(m.duration) && m.duration >= .5, `speed ${speed}: ${m.duration}`);
  }
});

/* ── rope and web ── */
test("rope: points fill the list they are given, and are fresh without one", () => {
  const rope = new VerletRope(), a = new V(), b = new V(6, 0, 0);
  for (let i = 0; i < 5; i++) rope.step(a, b, 10);
  const own = rope.points(.4, a, b), out = Array.from({ length: 17 }, () => new V());
  assert.equal(rope.points(.4, a, b, out), out);
  assert.deepEqual(out, own);
  assert.notEqual(rope.points()[3], rope.points()[3]);
  assert.equal(made(() => { rope.step(a, b, 10); rope.points(.4, a, b, out); }), 0);
});
const web = () => {
  const st = { scene: new Scene() }, w = new WebPath(), a = new V(0, 2, 0), b = new V(6, 5, 0);
  return { st, w, a, b, draw: (dt, on = true) => w.draw(st, dt, a, b, 9, on), at: () => [...w.line.geometry.attributes.position.array] };
};
test("web: a bad frame time draws nothing new", () => {
  const { st, w, draw, at } = web();
  draw(NaN);
  assert.equal(st.scene.children.length, 0);
  for (let i = 0; i < 20; i++) draw(FT);
  const acc = w.acc, was = at();
  for (const dt of BAD) { draw(dt); assert.equal(w.acc, acc, `dt ${dt}`); assert.deepEqual(at(), was, `dt ${dt}`); }
});
test("web: a huge frame takes at most 8 steps and owes none", () => {
  for (const dt of [100, 1e300, Number.MAX_VALUE]) {
    const { w, draw, at } = web();
    draw(FT);
    let steps = 0;
    const step = w.sim.step;
    w.sim.step = function (...args) { steps++; return step.apply(this, args); };
    draw(dt);
    assert.equal(steps, 8);
    assert.ok(w.acc >= 0 && w.acc < 1);
    assert.ok(at().every(Number.isFinite));
  }
});
test("web: a steady frame makes no vectors, bending or straight", () => {
  for (const on of [true, false]) {
    const { draw } = web();
    draw(FT, on);
    assert.equal(made(() => { for (let i = 0; i < 120; i++) draw(FT, on); }), 0);
  }
});
test("web: a steady frame takes no memory of any kind, bending or straight", () => {
  for (const on of [true, false]) {
    const { draw } = web(), n = bytes(() => draw(FT, on));
    assert.ok(n < 8, `${on ? "bending" : "straight"}: ${n} bytes a frame`);
  }
});

/* ── black hole ── */
const thing = (x = 3) => ({ position: new V(x, 0, 0), velocity: new V(), loose: true });
test("black hole: a bad frame time changes nothing", () => {
  const f = new BlackHoleField(), t = thing();
  f.spawn(new V());
  f.step(.07, [t]);
  const h = f.holes[0], was = [f.acc, h.age, h.disk.rotation.z, h.group.scale.x];
  for (const dt of BAD) {
    assert.equal(f.step(dt, [t]).length, 0, `dt ${dt}`);
    assert.deepEqual([f.acc, h.age, h.disk.rotation.z, h.group.scale.x], was, `dt ${dt}`);
  }
  assert.ok(f.step(.05, [t]).length > 0, "it still pulls afterwards");
  f.dispose();
});
test("black hole: a bad frame time keeps the last list whole, and hands back none of it", () => {
  const f = new BlackHoleField(), things = [thing(1), thing(3)];
  f.spawn(new V()); f.spawn(new V(2, 1, 0));
  for (let i = 0; i < 20; i++) f.step(.05, things);
  const list = f.step(.05, things), entries = [...list];
  const copy = () => list.map(c => ({ target: things.indexOf(c.target), impulse: c.impulse.toArray(), collapse: c.collapse }));
  const was = copy(), speeds = f.speeds.map(v => v.toArray());
  assert.equal(was.length, 4);
  for (const dt of BAD) for (const at of [things, []]) {
    const got = f.step(dt, at);
    assert.equal(got.length, 0, `dt ${dt}: the old pushes would land twice`);
    assert.notEqual(got, list);
    assert.equal(list.length, 4, `dt ${dt}`);
    list.forEach((c, i) => assert.equal(c, entries[i]));
    assert.deepEqual(copy(), was, `dt ${dt}`);
    assert.deepEqual(f.speeds.map(v => v.toArray()), speeds);
  }
  assert.equal(f.step(.05, things), list, "the next good frame fills the same list");
  assert.equal(f.step(.001, things).length, 0, "a good frame too short for a tick has no pushes");
  f.dispose();
  assert.equal(f.step(.05, things).length, 0);
});
test("black hole: a huge frame is capped and owes none", () => {
  for (const dt of [100, 1e300, Number.MAX_VALUE]) {
    const f = new BlackHoleField(), t = thing();
    f.spawn(new V());
    const got = f.step(dt, [t]);
    assert.equal(f.holes[0].age, 40);
    assert.ok(f.acc >= 0 && f.acc < 1);
    assert.ok(got.every(c => finite(c.impulse)) && Number.isFinite(f.holes[0].disk.rotation.z));
    f.dispose();
  }
});
test("black hole: a broken lifetime becomes the usual one, so it always ends", () => {
  for (const duration of [NaN, Infinity, -Infinity, 0, -3]) {
    const f = new BlackHoleField();
    f.spawn(new V(), 8, 1, duration);
    assert.equal(f.holes[0].duration, 7.7);
    for (let i = 0; i < 8 * 20; i++) f.step(.05, []);
    assert.equal(f.active, 0);
  }
});
test("black hole: two ending in one tick both go, and both push", () => {
  const f = new BlackHoleField();
  for (const x of [0, 1]) f.spawn(new V(x, 0, 0), 8, 1, .5);
  assert.equal(f.step(.5, [thing()]).filter(c => c.collapse).length, 2);
  assert.equal(f.active, 0);
  assert.equal(f.group.children.length, 0);
});
test("black hole: a steady frame makes no vectors and takes no memory of any kind", () => {
  const f = new BlackHoleField(), things = [thing(1), thing(3), thing(5)];
  for (const x of [0, 2]) f.spawn(new V(x, x / 2, 0), 8, 1, 1e6);
  // Full size first: the lists fill up as the reach grows.
  for (let i = 0; i < 20; i++) f.step(.05, things);
  const first = f.step(.05, things);
  assert.equal(made(() => { for (let i = 0; i < 100; i++) assert.ok(f.step(.05, things).length > 0); }), 0);
  assert.equal(f.step(.05, things), first);
  const n = bytes(() => f.step(.05, things));
  assert.ok(n < 8, `${n} bytes a frame`);
  f.dispose();
});

test("black hole: real frame rates, where some frames run no tick or two, take no memory either", () => {
  for (const fps of [60, 144, 30, 45, 13]) for (const many of [1, 3, 40]) {
    // Worked out once: a fresh 1 / fps for each call is itself a stored number.
    const dt = 1 / fps, f = new BlackHoleField(), things = Array.from({ length: many }, (_, i) => thing(1 + i / 10));
    for (const x of [0, 2]) f.spawn(new V(x, x / 2, 0), 8, 1, 1e6);
    for (let i = 0; i < 20; i++) f.step(.05, things);
    const seen = new Set();
    for (let i = 0; i < 300; i++) seen.add(f.step(dt, things).length);
    assert.ok(seen.size > 1, `${fps} FPS mixes long and short lists`);
    const n = bytes(() => f.step(dt, things));
    assert.ok(n < 8, `${fps} FPS, ${many} things: ${n} bytes a frame`);
    f.dispose();
  }
});
test("black hole: things coming and going every frame take no memory once each number has been seen", () => {
  const all = Array.from({ length: 40 }, (_, i) => thing(1 + i / 10));
  for (const fps of [60, 30, 20]) for (const mix of [[40, 12, 35, 0], [1, 40], [3, 2, 1, 0, 1, 2]]) {
    const dt = 1 / fps, f = new BlackHoleField(), groups = mix.map(n => all.slice(0, n));
    for (const x of [0, 2]) f.spawn(new V(x, x / 2, 0), 8, 1, 1e6);
    for (let i = 0; i < 20; i++) f.step(.05, all);
    let at = 0;
    const frame = () => { const got = f.step(dt, groups[at]); at = (at + 1) % groups.length; return got; };
    const seen = new Set();
    for (let i = 0; i < 600; i++) seen.add(frame().length);
    assert.ok(seen.size > 1, `${fps} FPS, ${mix}: the length changes`);
    const n = bytes(frame);
    assert.ok(n < 8, `${fps} FPS, ${mix} things: ${n} bytes a frame`);
    f.dispose();
    assert.equal(f.lists.length, 0, "closing lets the lists go");
  }
});
test("black hole: every list is exactly this frame's pushes, however many ticks it ran", () => {
  const f = new BlackHoleField(), near = thing(3), far = thing(50);
  f.spawn(new V(), 8, 1, 1e6);
  for (let i = 0; i < 20; i++) f.step(.05, [near]);
  for (const [dt, targets, want] of [[.05, [near], 1], [.1, [near, near], 4], [.01, [near], 0], [.09, [near], 2], [.05, [far, near], 1],
    [.05, [far], 0], [.05, [near, far, near], 2], [.05, [near], 1]]) {
    const was = targets.map(t => t.velocity.clone()), got = f.step(dt, targets);
    assert.equal(got.length, want, `dt ${dt}`);
    assert.equal([...got].length, want);
    assert.ok(got.every(c => c.target === near && finite(c.impulse)));
    targets.forEach((t, i) => assert.deepEqual(t.velocity, was[i]));
  }
  f.dispose();
});

/* ── the whole Play binding ── */
function play() {
  const mob = { root: new Group(), base: new V(0, 0, -4), pace: 1, status: { dead: false } };
  const chip = { p: new V(0, 1, -5), v: new V(), age: 1, still: true };
  const loose = { p: [1, 1, -6], v: [0, 0, 0], free: true, moving: false };
  const edits = { drops: [], index() {}, world: w => w, solid: () => false, dropCrater: () => 0 };
  const kit = { edits, gun: { debris: { pieces: [chip] }, live: [] }, doom: { shots: [] } };
  const world = { heightAt: () => 0, waterAt: () => null };
  const st = { guests: [mob], loose: [loose], scene: new Scene(), groundAt: () => 0, root: null, mainIsScenery: () => false,
    oneWorld: () => world, playKit: () => kit, loop: { running: true } };
  const p = new Player();
  p.setMode("walk"); p.place(0, 1.62, 0);
  return { mob, chip, loose, st, p, bound: bindModPhysics(st, p) };
}
test("Play: a bad frame time moves nothing, spawns nothing and does not age a slam", () => {
  const { mob, chip, st, p, bound } = play();
  usePowerSlam.getState().say("");
  p.body.landing = { kind: "slam", at: [0, 0, 0], crater: 0, power: true };
  p.onPhysicsFrame(FT); // the ring goes out and throws the mob
  p.body.line = { kind: "held", anchor: [0, 6, -5], length: 9 };
  p.onPhysicsFrame(FT);
  const sees = () => JSON.stringify([mob.base, mob.root.position, chip, st.scene.children.length,
    st.scene.children.map(c => [c.scale, c.material?.opacity])]);
  assert.ok(st.scene.children.length >= 2, "a slam and a web are live");
  const was = sees();
  useModPhysics.getState().dropBlackHole();
  for (const dt of BAD) { p.onPhysicsFrame(dt); assert.equal(sees(), was, `dt ${dt}`); }
  for (let i = 0; i < 60 * 5; i++) p.onPhysicsFrame(FT);
  assert.ok(finite(mob.base) && finite(chip.p) && finite(chip.v));
  bound.dispose();
  assert.equal(st.scene.children.length, 0);
});
test("Play: a steady frame with a web, a black hole, a mob and debris makes no vectors", () => {
  const { mob, chip, loose, p, bound } = play();
  p.body.line = { kind: "held", anchor: [0, 6, -5], length: 9 };
  useModPhysics.getState().dropBlackHole();
  for (let i = 0; i < 30; i++) p.onPhysicsFrame(FT);
  assert.ok(chip.v.length() > 0 && loose.moving, "the hole is pulling");
  assert.ok(mob.base.distanceTo(new V(0, 0, -4)) > 0);
  assert.equal(made(() => { for (let i = 0; i < 60; i++) p.onPhysicsFrame(FT); }), 0);
  bound.dispose();
});
test("Play: closing it forgets who was moving", () => {
  const sets = [], set = Map.prototype.set;
  const { mob, p, bound } = play();
  Map.prototype.set = function (k, v) { if (k === mob.root) sets.push(this); return set.call(this, k, v); };
  try { p.body.slide = { ...slide }; mob.base.z = -1; p.onPhysicsFrame(FT); } finally { Map.prototype.set = set; }
  const motion = sets.find(m => m.get(mob.root)?.cooldown > 0);
  assert.ok(motion, "the slide threw it");
  bound.dispose();
  assert.equal(motion.size, 0);
});
