// Looking a held thing over: bad numbers must not stick, and a frame must make no new Three.js objects.
// Pure Node, no server: node --import ./tests/lib/ts-resolve.mjs tests/lookover-perf-guards.mjs
// Covers: src/features/play/lookOver.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { LookOver } from "../src/features/play/lookOver.ts";

const DT = 1 / 60, mid = new THREE.Vector3(.2, .1, -.3), to = { yaw: 40, pitch: -15, zoom: 1.4 };
const makeArm = () => {
  const arm = { group: new THREE.Group(), hand: new THREE.Object3D(), body: new THREE.Object3D() };
  arm.group.add(arm.body, arm.hand);
  return arm;
};
// The caller puts the thing and the arms back in the hand before every call.
const inHand = (thing, arm) => {
  thing.position.set(.3, -.4, -.7); thing.quaternion.set(0, 0, 0, 1); thing.scale.setScalar(.5);
  arm?.group.position.set(.4, -.5, -.6);
};
const numbers = thing => [...thing.position.toArray(), ...thing.quaternion.toArray(), ...thing.scale.toArray(), ...thing.matrix.elements];
const setup = () => ({ look: new LookOver(), thing: new THREE.Object3D(), arm: makeArm() });
const frame = ({ look, thing, arm }, { size = .8, target = to, dt = DT, face = .3 } = {}) => {
  inHand(thing, arm);
  return look.place(thing, mid, size, target, dt, [arm], face);
};
const healthy = (s, label) => {
  assert.ok(s.look.k >= 0 && s.look.k <= 1, `${label}: k is ${s.look.k}`);
  assert.ok(numbers(s.thing).every(Number.isFinite), `${label}: the thing stays finite`);
};

// 1. A bad frame time, before, during and after the move, and it still finishes both ways.
for (const dt of [NaN, -1, Infinity, -Infinity, 0]) {
  const s = setup();
  frame(s, { dt }); healthy(s, `first frame dt ${dt}`);
  for (let i = 0; i < 10; i++) frame(s);
  const k = s.look.k;
  frame(s, { dt }); healthy(s, `mid move dt ${dt}`);
  assert.equal(s.look.k, k, `dt ${dt} moves nothing`);
  for (let i = 0; i < 120; i++) frame(s);
  assert.equal(s.look.k, 1);
  frame(s, { dt, target: null }); healthy(s, `leaving dt ${dt}`);
  for (let i = 0; i < 120; i++) frame(s, { target: null });
  assert.equal(s.look.k, 0);
  assert.equal(s.arm.body.visible, true, `arm is back after dt ${dt}`);
}

// 2. A bad size, and bad turns.
for (const size of [NaN, Infinity, 0, -2]) {
  const s = setup();
  for (let i = 0; i < 120; i++) { frame(s, { size }); healthy(s, `size ${size}`); }
  assert.ok(s.thing.scale.x > 0 && s.thing.scale.x < 2, `size ${size} gives a usable scale`);
}
for (const key of ["yaw", "pitch", "zoom"]) {
  const s = setup();
  for (let i = 0; i < 120; i++) { frame(s, { target: { ...to, [key]: NaN } }); healthy(s, `${key} NaN`); }
  assert.equal(frame(s, { target: { ...to, [key]: NaN } }), false, `${key} NaN still comes to rest`);
}

// 3. In: the arm's body goes, its hand stays. Out: the body is back.
{
  const s = setup();
  for (let i = 0; i < 120; i++) frame(s);
  assert.equal(s.look.k, 1);
  assert.equal(s.arm.body.visible, false);
  assert.equal(s.arm.hand.visible, true);
  assert.equal(frame(s), false, "at rest, nothing left to draw");
  for (let i = 0; i < 120; i++) frame(s, { target: null });
  assert.equal(s.look.k, 0);
  assert.equal(s.arm.body.visible, true);
}

// 4. Bit for bit the numbers the allocating version gave, all the way in and out.
{
  const s = setup(), old = new THREE.Object3D(), D = THREE.MathUtils.degToRad;
  let k = 0, at = { yaw: 0, pitch: 0, zoom: 1 };
  for (let i = 0; i < 400; i++) {
    const target = i < 250 ? to : null, goal = target ? 1 : 0;
    frame(s, { target }); inHand(old);
    k += (goal - k) * (1 - Math.exp(-DT * 9)); if (Math.abs(k - goal) < 2e-3) k = goal;
    if (k <= 0) at = { yaw: 0, pitch: 0, zoom: 1 };
    else {
      if (target) for (const n of ["yaw", "pitch", "zoom"]) at[n] += (target[n] - at[n]) * (1 - Math.exp(-DT * 12));
      const e = k * k * (3 - 2 * k);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(D(at.pitch), 0, 0))
        .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, D(at.yaw) + .3, 0)));
      const scale = .6 * at.zoom / .8;
      const p = new THREE.Vector3(-.1, .02, -.86).sub(mid.clone().multiplyScalar(scale).applyQuaternion(q));
      old.position.lerp(p, e); old.quaternion.slerp(q, e); old.scale.lerp(new THREE.Vector3().setScalar(scale), e);
      old.updateMatrix();
    }
    assert.equal(s.look.k, k, `frame ${i}`);
    assert.deepEqual(numbers(s.thing), numbers(old), `frame ${i}`);
  }
  assert.deepEqual(mid.toArray(), [.2, .1, -.3], "the caller's middle is not touched");
}

// Two steady frames give the same answer, from the same scratch objects.
{
  const s = setup(), seen = [], undo = [];
  for (let i = 0; i < 600; i++) frame(s);
  const spy = (proto, name) => {
    const real = proto[name];
    proto[name] = function (...args) { seen.push(this, ...args.filter(a => a && typeof a === "object")); return real.apply(this, args); };
    undo.push(() => { proto[name] = real; });
  };
  for (const name of ["setFromEuler", "multiply", "slerp"]) spy(THREE.Quaternion.prototype, name);
  for (const name of ["lerp", "sub", "applyQuaternion", "setScalar", "clone"]) spy(THREE.Vector3.prototype, name);
  let first, firstSeen;
  try {
    frame(s); first = numbers(s.thing); firstSeen = seen.splice(0);
    frame(s);
  } finally { for (const u of undo) u(); }
  assert.deepEqual(numbers(s.thing), first);
  assert.ok(firstSeen.length > 10 && seen.length === firstSeen.length);
  seen.forEach((o, i) => assert.ok(o === firstSeen[i], `object ${i} is reused, not made again`));
}

console.log("lookover-perf-guards: all passed");
