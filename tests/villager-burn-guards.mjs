/**
 * LIVE-47, LIVE-47R, LIVE-47R2: burning villagers and pigs (play/villagerBurn.ts) survive broken or endless step times and broken multiplayer
 * snapshots, and burn exactly as before otherwise.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/villager-burn-guards.mjs
 *
 * Covers: src/features/play/villagerBurn.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  BURN_ZONES, applyBurnSnapshot, cloneBurnState, createBurnState, exportBurnSnapshot, extinguish, isBurning,
  saveWindowLeft, stepBurn, touchFlame, treeEmberContacts,
} from "../src/features/play/villagerBurn.ts";

const lit = (kind = "villager", zone = "leftLeg") => touchFlame(createBurnState(kind), zone);
const wire = s => JSON.parse(JSON.stringify(exportBurnSnapshot(s)));
function healthy(s, why) {
  const hp = s.kind === "pig" ? 10 : 20;
  for (const z of BURN_ZONES) {
    const { heat, char, burning } = s.zones[z];
    assert.ok(heat >= 0 && heat <= 2, `${why}: ${z} heat ${heat}`);
    assert.ok(char >= 0 && char <= 1, `${why}: ${z} char ${char}`);
    assert.equal(typeof burning, "boolean", why);
  }
  assert.ok(Number.isFinite(s.t) && s.t >= 0, `${why}: t ${s.t}`);
  assert.ok(s.hp >= 0 && s.hp <= hp, `${why}: hp ${s.hp}`);
  assert.ok(s.rolling >= 0 && s.rolling <= 1.2, `${why}: rolling ${s.rolling}`);
  assert.ok(s.firstSingeAt === null || (s.firstSingeAt >= 0 && s.firstSingeAt <= s.t), `${why}: singe ${s.firstSingeAt}`);
  assert.ok(s.origin === null || BURN_ZONES.includes(s.origin), why);
  assert.ok(s.ignitionOrder.every(z => BURN_ZONES.includes(z)) && s.drops.every(d => typeof d === "string"), why);
}

test("one long step is the same as many short ones: burn, splash, roll and pig", () => {
  const stories = {
    burn: step => step(lit(), 6),
    embers: step => step(createBurnState(), 4, treeEmberContacts()),
    splash: step => { const s = step(lit(), 1); assert.ok(extinguish(s, "water")); return step(s, 2); },
    roll: step => { const s = step(lit(), 4); extinguish(s, "roll"); return step(s, 1.3); },
    pig: step => step(lit("pig", "torso"), 30),
  };
  const ticks = (s, seconds, contacts) => { for (let i = 0; i < Math.round(seconds / .05); i++) stepBurn(s, .05, contacts); return s; };
  for (const [name, story] of Object.entries(stories)) {
    const s = story(stepBurn);
    assert.deepEqual(s, story(ticks), name);
    healthy(s, name);
  }
  const pig = stories.pig(stepBurn);
  assert.equal(pig.ai, "down");
  assert.ok(pig.drops.includes("cooked_porkchop") && pig.drops.every(d => ["cooked_porkchop", "bacon"].includes(d)));
});

test("a broken, endless or backwards time changes nothing", () => {
  const s = stepBurn(lit(), 1), was = cloneBurnState(s);
  for (const seconds of [NaN, Infinity, -Infinity, -1, 0, undefined]) {
    assert.equal(stepBurn(s, seconds), s);
    assert.deepEqual(s, was, `${seconds}`);
  }
  assert.ok(stepBurn(s, .05).t > was.t, "and it burns on afterwards");
});

test("a huge time stops at two minutes", () => {
  for (const seconds of [121, 1e9, Number.MAX_VALUE]) {
    const s = stepBurn(createBurnState(), seconds);
    assert.equal(s.t, 120, `${seconds}`);
  }
  assert.equal(stepBurn(createBurnState(), 119.95).t, 119.95);
  healthy(stepBurn(lit(), 1e9), "burnt");
});

test("a good snapshot comes back exactly, at every moment of a burn", () => {
  for (const kind of ["villager", "pig"]) {
    const s = lit(kind, "torso");
    for (let i = 0; i < 400; i++) {
      if (i === 80) extinguish(s, "roll");
      const snap = wire(s), back = applyBurnSnapshot(snap);
      assert.deepEqual(wire(back), snap, `${kind} tick ${i}`);
      for (const k of ["kind", "t", "origin", "firstSingeAt", "sustained", "ai", "rolling", "drops", "ignitionOrder"])
        assert.deepEqual(back[k], s[k], `${kind} tick ${i}: ${k}`);
      assert.equal(back.hp, snap.h / 10);
      healthy(back, `${kind} tick ${i}`);
      stepBurn(s, .05);
    }
  }
});

test("a very long clock comes back to the tick, and burns on from there", () => {
  const good = wire(stepBurn(lit(), 1));
  const most = Number.MAX_SAFE_INTEGER;
  const clocks = [1e9 - 1, 1e9, 1e9 + 1, 2_000_000_000, 2_000_000_001, 2 ** 32 + 3, 1e12 + 7, 2 ** 52 + 1, 9_007_199_254_740_987];
  for (let i = 1; i <= 2000; i++) clocks.push(Math.floor(most * ((i * 0.6180339887) % 1)), most - i + 1);
  for (const t of clocks) {
    const snap = { ...good, t, f: t - 20 }, back = wire(cloneBurnState(applyBurnSnapshot(snap)));
    assert.ok(back.t === t && back.f === t - 20, `${t} came back ${back.t}, singed ${back.f}`);
    assert.deepEqual(back, snap, `${t} ticks`);
  }
  // An hour, three years, and nearly the last tick there is: the same three seconds of burning each time.
  const at = t => { const s = stepBurn(applyBurnSnapshot({ ...good, t, f: t - 20 }), 3), w = wire(s); return { ...w, t: w.t - t, f: w.f - t }; };
  assert.deepEqual(at(2_000_000_000), at(72_000));
  assert.deepEqual(at(9_007_199_254_740_900), at(72_000));
  assert.equal(at(72_000).t, 60);
  assert.equal(wire(stepBurn(applyBurnSnapshot({ ...good, t: most }), 1)).t, most, "the clock stops at the last exact tick");
  for (const t of [NaN, Infinity, -Infinity, -1, "5", null]) assert.equal(applyBurnSnapshot({ ...good, t }).t, 0, `${t}`);
  assert.equal(applyBurnSnapshot({ ...good, t: 1e300 }).t, most / 20);
});

test("seconds set by hand still count", () => {
  const s = stepBurn(lit(), 1);
  s.t = 50; s.firstSingeAt = 49;
  assert.deepEqual([wire(s).t, wire(s).f, saveWindowLeft(s)], [1000, 980, 1.2]);
  assert.equal(stepBurn(s, .05).t, 50.05);
});

test("only a real whole number in range points at a zone or a mood; the rest is dropped and never throws", () => {
  const good = wire(stepBurn(lit(), 1));
  const bad = ["length", { toString: null }, { valueOf: null, toString: null }, { toString: () => "1" }, "0", "1", true, false, null, undefined,
    [], [1], 1.5, -1, 6, 99, NaN, Infinity, -Infinity, 1n, Symbol("1"), "constructor", "__proto__", Object.create(null)];
  for (const i of bad) {
    assert.deepEqual(applyBurnSnapshot({ ...good, i: [i] }).ignitionOrder, []);
    assert.deepEqual(applyBurnSnapshot({ ...good, i: [4, i, 1] }).ignitionOrder, ["leftLeg", "torso"], "the good ones keep their order");
    assert.equal(applyBurnSnapshot({ ...good, o: i }).origin, null);
    if (i !== 6) assert.equal(applyBurnSnapshot({ ...good, a: i }).ai, "idle");
    healthy(applyBurnSnapshot({ ...good, i: [i], o: i, a: i, t: i, f: i, h: i, r: i, d: [i], z: [i, [i, i, i]] }), "all at once");
  }
  assert.deepEqual(applyBurnSnapshot({ ...good, i: [0, 1, 2, 3, 4, 5] }).ignitionOrder, [...BURN_ZONES]);
  assert.deepEqual(applyBurnSnapshot({ ...good, d: ["bacon", { toString: null }, 3, null] }).drops, ["bacon"]);
});

test("any one broken field leaves a healthy body that still burns", () => {
  const good = wire(stepBurn(lit(), 3));
  const junk = [NaN, Infinity, -Infinity, -5, 1e308, 2.5, "7", null, undefined, {}, [], [NaN], [[NaN, Infinity, 1]], [null, 4, "x"]];
  for (const key of Object.keys(good)) for (const bad of junk) {
    const why = `${key} = ${typeof bad === "object" ? JSON.stringify(bad) : bad}`;
    const s = applyBurnSnapshot({ ...good, [key]: bad });
    healthy(s, why);
    healthy(stepBurn(s, 5), `${why}, 5 s on`);
    assert.ok(Number.isFinite(saveWindowLeft(s)), why);
  }
  for (const bad of junk) for (let i = 0; i < 3; i++) {
    const z = good.z.map(v => [...v]);
    z[1][i] = bad;
    const s = applyBurnSnapshot({ ...good, z });
    healthy(s, `zone part ${i} = ${bad}`);
    assert.deepEqual(s.zones.leftLeg, applyBurnSnapshot(good).zones.leftLeg, "the other zones are kept");
  }
});

test("out-of-range numbers go to the nearest end, missing ones to a fresh body", () => {
  const over = applyBurnSnapshot({ ...wire(createBurnState("pig")), z: [[999, 999, 1], [-9, -9, 0]], h: 9999, r: 9999, t: -3 });
  assert.deepEqual(over.zones.head, { heat: 2, char: 1, burning: true });
  assert.deepEqual(over.zones.torso, { heat: 0, char: 0, burning: false });
  assert.deepEqual([over.hp, over.rolling, over.t], [10, 1.2, 0]);
  assert.equal(applyBurnSnapshot({ ...wire(createBurnState()), h: -1 }).hp, 0);
  assert.deepEqual(applyBurnSnapshot({ v: 1, k: 0 }), createBurnState());
  assert.equal(isBurning(applyBurnSnapshot({ v: 1, k: 1 })), false);
});
