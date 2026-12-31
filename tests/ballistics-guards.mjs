// No server. node --import ./tests/lib/ts-resolve.mjs tests/ballistics-guards.mjs
// Covers: src/features/play/ballistics.ts
import assert from "node:assert/strict";

const saved = new Map();
globalThis.localStorage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
const { cyclicRate, defaultsFor, deriveBallistics, FireControl, useBallistics } = await import("../src/features/play/ballistics.ts");
const { GunState, GUN_1911 } = await import("../src/features/play/gunRules.ts");

const NOT_REAL = [NaN, Infinity, -Infinity];
const BAD = [...NOT_REAL, 0, -5];

/* ── cyclicRate ── */
const auto = { ...defaultsFor("mp5"), mode: "Auto", rpm: 600 };
const burst = { ...auto, mode: "Burst", gapMs: 200 };
assert.equal(cyclicRate(auto, 900), 600);
assert.equal(cyclicRate(auto, 450), 450);
assert.equal(cyclicRate(auto, 900, 0.8), 600);
assert.equal(cyclicRate(auto, 900, 1.5), 40, "a long fire clip slows it");
assert.equal(cyclicRate(burst, 900), 300);
for (const bad of BAD) {
  assert.equal(cyclicRate({ ...auto, rpm: bad }, 900), 900, `rpm ${bad}`);
  assert.equal(cyclicRate(auto, bad), 600, `gun rate ${bad}`);
  assert.equal(cyclicRate({ ...auto, rpm: bad }, bad), 1200, `both ${bad}`);
  assert.equal(cyclicRate(auto, 900, bad), 600, `clip ${bad}`);
  assert.equal(cyclicRate({ ...burst, gapMs: bad }, 900), 600, `gap ${bad}`);
}

/* ── deriveBallistics ── */
const guns = ["1911", "mp5", "ak47", "awm", "olympia", "railgun"];
const sound = (stats, name) => {
  for (const key of ["velocity", "impact", "damage", "radius"]) {
    assert.ok(Number.isFinite(stats[key]) && stats[key] >= 0 && !Object.is(stats[key], -0), `${name}: ${key} ${stats[key]}`);
  }
  assert.ok(stats.radius <= 2);
};
{
  // The numbers from before the guards.
  const { velocity, impact, damage, radius } = deriveBallistics("1911", defaultsFor("1911"));
  assert.deepEqual({ velocity, impact, damage, radius }, { velocity: 360, impact: 1, damage: 40, radius: 0 });
  const big = deriveBallistics("awm", { ...defaultsFor("awm"), bulletMm: 16, power: 4 }, 90);
  assert.deepEqual([big.velocity, big.damage, big.radius, big.canBurst], [540, 240, 2, true]);
}
for (const gun of guns) {
  const own = defaultsFor(gun), usual = deriveBallistics(gun, own);
  const with_ = patch => deriveBallistics(gun, { ...own, ...patch });
  sound(usual, gun);
  for (const bad of BAD) {
    assert.deepEqual(with_({ bulletMm: bad }), usual, `${gun} bullet ${bad} is its own`);
    assert.deepEqual(with_({ chipScale: bad }), usual, `${gun} chips ${bad} is 1`);
    sound(with_({ bulletMm: bad, power: bad, chipScale: bad }), `${gun} all ${bad}`);
  }
  for (const bad of NOT_REAL) {
    assert.deepEqual(with_({ power: bad }), usual, `${gun} power ${bad} is its own`);
    assert.deepEqual(deriveBallistics(gun, own, bad), usual, `${gun} damage ${bad} is 40`);
  }
  for (const none of [0, -0, -5]) {
    const weak = with_({ power: none });
    sound(weak, `${gun} power ${none}`);
    assert.deepEqual([weak.velocity, weak.impact, weak.damage, weak.radius], [0, 0, 0, 0]);
    assert.equal(deriveBallistics(gun, own, none).damage, 0);
  }
  for (const bulletMm of [Number.MIN_VALUE, Number.MAX_VALUE]) for (const v of [Number.MIN_VALUE, Number.MAX_VALUE]) {
    sound(deriveBallistics(gun, { ...own, bulletMm, power: v, chipScale: v }, v), `${gun} extremes ${bulletMm} ${v}`);
  }
}
const chips = strength => deriveBallistics("mp5", { ...auto, bulletMm: 10, power: strength, chipScale: 1 }).radius;
assert.deepEqual([3.1, 3.2, 6.1, 6.3, 50].map(chips), [0, 1, 1, 2, 2], "radius steps");

/* ── FireControl ── */
const fired = burstCount => {
  const gun = new GunState({ ...GUN_1911, magazine: 30, rpm_max: 900 }), fc = new FireControl();
  const b = { ...burst, gapMs: 100, burstCount };
  let shots = fc.tick(gun, b, true) === "shot" ? 1 : 0;
  fc.release();
  for (let i = 0; i < 80; i++) { gun.step(0.025); if (fc.tick(gun, b) === "shot") shots++; }
  assert.equal(fc.active, false, `burst of ${burstCount} ends`);
  return shots;
};
for (const [count, want] of [[3, 3], [5, 5], [1, 1], [2.6, 3], [0, 1], [-4, 1], [0.2, 1], [NaN, 1], [Infinity, 1], [-Infinity, 1], [undefined, 1]]) {
  assert.equal(fired(count), want, `burst of ${count}`);
}

/* ── Saved settings: -0 becomes 0 ── */
const plain = ["handX", "handY", "handZ", "flashScale", "gapMs"];
const minus = Object.fromEntries(plain.map(key => [key, -0]));
useBallistics.getState().update("a", "mp5", minus);
saved.set("polio.ballistics.v1.b", '{"handX":-0,"handY":-0,"handZ":-0,"flashScale":-0,"gapMs":-0}');
useBallistics.getState().load("b", "mp5");
for (const id of ["a", "b"]) for (const key of plain) {
  assert.ok(Object.is(useBallistics.getState().guns[id][key], 0), `${id} ${key} is +0`);
}
useBallistics.getState().update("a", "mp5", { handX: -0.1, handY: -9, gapMs: 150, flashScale: NaN });
const now = useBallistics.getState().guns.a;
assert.deepEqual([now.handX, now.handY, now.gapMs, now.flashScale], [-0.1, -0.25, 150, 1], "real values still save");

console.log("ok  ballistics guards: fire rate, bullet numbers, burst count, no -0 saved");
