// The Ray Gun's hits stay real numbers with a slider at nothing, a broken slider, or a broken radius or bolt speed.
// Pure Node, no server, no canvas: node --import ./tests/lib/ts-resolve.mjs tests/wound-raygun-guards.mjs
// Covers: src/features/play/woundRules.ts
import assert from "node:assert/strict";
import { resolveRayGunImpact } from "../src/features/play/woundRules.ts";
import { PHYSICS_DEFAULTS } from "../src/features/play/physicsSettings.ts";

const BAD = [NaN, Infinity, -Infinity];
const sliders = more => ({ ...PHYSICS_DEFAULTS, ...more });
const mobs = [
  { id: "centre", kind: "zombie", at: [0, 0, 0] }, { id: "near", kind: "villager", at: [0.4, 0, 0] },
  { id: "edge", kind: "zombie", at: [0, 0, 1] }, { id: "far", kind: "zombie", at: [9, 0, 0] },
];
const splash = (more = {}, s = sliders()) => resolveRayGunImpact({ mode: "splash", origin: [0, 0, 0], bulletDir: [1, 0, 0], bulletSpeed: 60, mobs, seed: 4, ...more }, s);
const body = (more = {}, s = sliders()) => resolveRayGunImpact({ mode: "body", origin: [-5, 0, 0], bulletDir: [1, 0, 0], bulletSpeed: 60, mobs, targetId: "centre", seed: 4, ...more }, s);
/** Every number anywhere in an answer is a real one. */
function finite(v, why) {
  if (typeof v === "number") assert.ok(Number.isFinite(v), `${why}: ${v}`);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) finite(x, `${why}.${k}`);
}
const usualSplash = splash(), usualBody = body();
assert.deepEqual(usualSplash.affected.map(a => a.id), ["centre", "near", "edge"]);
assert.deepEqual(usualBody.affected.map(a => a.id), ["centre", "near"]);
assert.ok(usualSplash.affected[0].detached.length === 2 && usualBody.affected[0].detached.length === 2, "limbs fly, so their speeds are checked");
finite(usualSplash, "splash"); finite(usualBody, "body");

// (a) The splash slider at nothing: nobody is pushed, not even right at the centre.
assert.deepEqual(splash({}, sliders({ rayGunSplashScale: 0 })), { mode: "splash", pushRadius: 0, affected: [] });
assert.deepEqual(body({}, sliders({ rayGunSplashScale: 0 })), usualBody, "a body shot does not use it");

// (b) A broken radius counts as the usual 3, and a broken slider as 1.
for (const bad of BAD) {
  assert.deepEqual(splash({ splashRadius: bad }), splash({ splashRadius: 3 }), `splashRadius ${bad}`);
  assert.deepEqual(splash({ splashRadius: bad }), usualSplash, `splashRadius ${bad} is as if left out`);
}
for (const bad of [...BAD, -1, undefined]) {
  assert.deepEqual(splash({}, sliders({ rayGunSplashScale: bad })), usualSplash, `rayGunSplashScale ${bad}`);
  assert.deepEqual(splash({}, sliders({ knockbackScale: bad })), usualSplash, `knockbackScale ${bad}, splash`);
  assert.deepEqual(body({}, sliders({ knockbackScale: bad })), usualBody, `knockbackScale ${bad}, body`);
}

// (c) A broken bolt speed counts as 60.
for (const bad of [...BAD, undefined]) {
  assert.deepEqual(splash({ bulletSpeed: bad }), usualSplash, `bulletSpeed ${bad}, splash`);
  assert.deepEqual(body({ bulletSpeed: bad }), usualBody, `bulletSpeed ${bad}, body`);
}
assert.deepEqual(body({ bulletSpeed: -5 }), body({ bulletSpeed: 1 }), "never slower than 1");

// Good numbers still count.
const push = r => Math.hypot(...r.affected[0].knockbackImpulse), close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
assert.equal(splash({}, sliders({ rayGunSplashScale: 0.5 })).pushRadius, usualSplash.pushRadius / 2);
close(push(body({}, sliders({ knockbackScale: 2 }))), push(usualBody) * 2);
close(push(body({ bulletSpeed: 30 })), push(usualBody) / 2);
assert.equal(push(body({}, sliders({ knockbackScale: 0 }))), 0);

console.log("wound-raygun-guards: all passed");
