/**
 * LIVE-29: a guest's first clip never starts on one already swapped out, removed or on a closed stage; a bad frame
 * time never sticks in the first model's knockback or leaves a ping on the ground; following a guest copies no points.
 * Runs the real `stage/guests.ts` on a small stand-in stage, with the 60 ms timers fired by hand.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/stage-guests-lifecycle.mjs
 *
 * Covers: src/features/models/stage/guests.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";

registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? spec + ".js" : spec, ctx) });
globalThis.requestAnimationFrame ??= () => 0; // the build-in beam never needs to finish here
const { Guest } = await import("../src/features/creatures/guest.ts");
const G = await import("../src/features/models/stage/guests.ts");

let timers = [];
globalThis.window = { setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; } };
const fire = () => { const now = timers; timers = []; for (const t of now) t.f(); return now.length; };

/** A stand-in guest that walks at `speed` and notes what it is asked to do. */
function body(id, url = `creatures/${id}.glb`, speed = [0, 0, 0]) {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
  return {
    id, name: id, url, root, base: new THREE.Vector3(), clips: [], events: [], radius: 1, size: 1, heading: 0, mass: 1, collisionHeight: 2,
    floor: true, water: false, item: false, block: false, isCityScenery: false, fighter: null, status: { dead: false }, mixer: { stopAllAction() {} },
    played: [], steps: [], gone: false,
    play(c) { if (this.gone) throw new Error(`${id} played after it was freed`); this.played.push(c); },
    place(x, z) { this.base.set(x, 0, z); this.root.position.copy(this.base); }, setSize(s) { this.size = s; },
    step(dt) { this.steps.push(dt); this.base.x += speed[0] * dt; this.base.y += speed[1] * dt; this.base.z += speed[2] * dt; },
    dispose() { this.gone = true; this.root.removeFromParent(); },
  };
}
function stage(guests = []) {
  return {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), controls: { target: new THREE.Vector3(), maxDistance: 10 }, renderer: {},
    root: new THREE.Group(), world: { base: new THREE.Vector3() }, gen: null, anvil: null, guests, disposed: false, sun: { dress() {} }, whole: { radius: 1 },
    startClips: new Map(), mainKnock: [0, 0], pingMark: null, followId: "main", mainR: 1, sized: 1, life: null, recorded: [], teamed: [],
    r01: () => 0.5, anvilOf: () => null, groundAt: () => 0, sandboxOthers: () => [], feedShapes() {}, gazeOf: () => null, perceivedBy: () => [], foe: () => null,
    guest: G.guest, apartR: () => 0, fightEvent() {}, stepTeams(dt) { this.teamed.push(dt); }, touchApart() {}, record(dt) { this.recorded.push(dt); },
  };
}
const row = (id, url = `creatures/${id}.glb`) => ({ id, name: id, url, floor: true, y: 0 });
/** Runs `fn` with guests loaded as stand-ins; gives every body made. */
async function loading(fn) {
  const real = Guest.load, made = [];
  Guest.load = async (id, _name, url) => { const g = body(id, url); made.push(g); return g; };
  timers = [];
  try { await fn(made); } finally { Guest.load = real; }
}
const BAD = [NaN, Infinity, -Infinity, -1, undefined];

test("the first clip plays 60 ms after a guest joins, once", () => loading(async (made) => {
  const st = stage();
  st.startClips.set("wolf", "howl");
  assert.deepEqual(await G.applyGuests.call(st, [row("wolf"), row("bear")]), []);
  assert.deepEqual(timers.map((t) => t.ms), [60]);
  assert.equal(st.startClips.size, 0);
  assert.equal(fire(), 1);
  assert.deepEqual(made.map((g) => g.played), [["howl"], []]);
}));

test("a guest removed, swapped or on a closed stage before then is left alone", () => loading(async (made) => {
  const st = stage();
  st.startClips.set("wolf", "howl");
  await G.applyGuests.call(st, [row("wolf")]);
  await G.applyGuests.call(st, []);
  assert.equal(made[0].gone, true);
  assert.equal(fire(), 1);
  assert.deepEqual(made[0].played, [], "removed");

  st.startClips.set("bear", "roar");
  await G.applyGuests.call(st, [row("bear")]);
  st.startClips.set("bear", "sit");
  await G.applyGuests.call(st, [row("bear", "creatures/bear2.glb")]);
  assert.equal(fire(), 2);
  assert.deepEqual([made[1].played, made[2].played], [[], ["sit"]], "swapped: only the new body plays, its own clip");

  st.startClips.set("fox", "yip");
  await G.applyGuests.call(st, [row("bear", "creatures/bear2.glb"), row("fox")]);
  st.disposed = true;
  assert.equal(fire(), 1);
  assert.deepEqual(made[3].played, [], "stage closed");
}));

test("a bad dt moves nothing and leaves the knockback able to finish", () => {
  for (const bad of BAD) {
    const g = body("wolf", undefined, [1, 0, 0]), st = stage([g]);
    st.mainKnock = [3, -4];
    G.stepGuests.call(st, bad);
    assert.deepEqual(st.mainKnock, [3, -4], `dt ${bad}`);
    assert.equal(st.world.base.length(), 0);
    assert.deepEqual([g.steps, st.teamed, st.recorded], [[0], [0], [0]], "nothing further down gets the bad number");
    let n = 0;
    while (st.mainKnock[0] || st.mainKnock[1]) { G.stepGuests.call(st, 1 / 60); assert.ok(++n < 200, `dt ${bad}: never settled`); }
  }
});

test("ordinary knockback travels and fades just as before", () => {
  const st = stage([body("wolf")]), dt = 1 / 60;
  st.mainKnock = [3, -4];
  let x = 0, z = 0, knock = [3, -4];
  for (let i = 0; i < 120; i++) {
    if (knock[0] || knock[1]) {
      const travel = -Math.expm1(-4 * dt) / 4, k = Math.exp(-dt * 4);
      x += knock[0] * travel; z += knock[1] * travel;
      knock = [knock[0] * k, knock[1] * k];
      if (Math.hypot(...knock) < 0.02) knock = [0, 0];
    }
    G.stepGuests.call(st, dt);
    assert.deepEqual(st.mainKnock, knock);
    assert.deepEqual([st.world.base.x, st.world.base.z], [x, z]);
  }
  assert.deepEqual(st.mainKnock, [0, 0]);
});

test("following a guest moves the camera and its aim by what it travelled, with no copies", () => {
  const g = body("wolf", undefined, [2, 0.5, -1]), st = stage([g]);
  st.followId = "wolf";
  st.camera.position.set(0, 5, 10);
  G.stepGuests.call(st, 0); // the first frame makes the prey's group, once
  const real = THREE.Vector3.prototype.clone;
  let clones = 0;
  THREE.Vector3.prototype.clone = function () { clones++; return real.call(this); };
  try { for (let i = 0; i < 100; i++) G.stepGuests.call(st, 0.125); } finally { THREE.Vector3.prototype.clone = real; }
  assert.equal(clones, 0);
  assert.deepEqual(g.base.toArray(), [25, 6.25, -12.5]);
  assert.deepEqual(st.camera.position.toArray(), [25, 11.25, -2.5]);
  assert.deepEqual(st.controls.target.toArray(), [25, 6.25, -12.5]);
  st.flyer = { on: true };
  G.stepGuests.call(st, 0.125);
  assert.deepEqual(st.camera.position.toArray(), [25, 11.25, -2.5], "flying: the camera is yours");
});

test("a ping fades over its last 3 seconds and goes; a bad dt neither ends it nor leaves it stuck", () => {
  const ping = () => {
    const st = stage(), group = new THREE.Group();
    for (let i = 0; i < 3; i++) group.add(new THREE.Mesh(new THREE.CircleGeometry(1, 4), new THREE.MeshBasicMaterial({ transparent: true })));
    st.scene.add(group);
    st.pingMark = { group, left: 15 };
    const freed = { n: 0 };
    for (const m of group.children) for (const o of [m.geometry, m.material]) o.addEventListener("dispose", () => freed.n++);
    return { st, group, freed };
  };
  const { st, group, freed } = ping(), look = () => group.children[1].material.opacity;
  G.stepPing.call(st, 10);
  assert.equal(look(), 0.85);
  G.stepPing.call(st, 3.5);
  assert.equal(look(), 0.85 * 0.5);
  assert.equal(group.children[0].scale.x, 1 + 0.08 * Math.sin(1.5 * 6));
  G.stepPing.call(st, 1.5);
  assert.deepEqual([st.pingMark, group.parent, freed.n], [null, null, 6]);
  G.stepPing.call(st, 1); // none left: nothing to do

  for (const bad of BAD) {
    const p = ping();
    G.stepPing.call(p.st, bad);
    assert.equal(p.st.pingMark.left, 15, `dt ${bad}`);
    assert.equal(p.group.children[1].material.opacity, 0.85);
    for (let i = 0; i < 15; i++) G.stepPing.call(p.st, 1);
    assert.deepEqual([p.st.pingMark, p.freed.n], [null, 6], `dt ${bad}: gone on time`);
  }
});
