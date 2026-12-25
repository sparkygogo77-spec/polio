#!/usr/bin/env node
/**
 * LIVE-59: a broken number in a hit or a blast cannot make a block unbreakable, shatter bedrock, or hang the game.
 * Covers: src/features/play/shred.ts
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/shred-damage-guards.mjs
 */
import { Damage, MATERIALS, blastRadius, propagate } from "../src/features/play/shred.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const say = (h) => `broke ${h.broke}, damage ${h.damage}, left ${h.left}`;
const { dirt, steel, bedrock } = MATERIALS;

for (const bad of [NaN, Infinity, -Infinity, undefined, -3, 0]) {
  const d = new Damage(), h = d.hit("0,0,0", dirt, bad);
  check(`dirt hit with ${bad}: nothing happens to it`, !h.broke && h.damage === 0 && h.left === 0 && d.get("0,0,0") === 0 && d.size === 0, say(h));
  const next = d.hit("0,0,0", dirt, 2);
  check("…and a real hit still breaks it, with the rest going on", next.broke && Math.abs(next.left - (2 - dirt.hp) * dirt.pass) < 1e-12, say(next));
}
{
  const d = new Damage();
  d.hit("0,0,0", dirt, 0.5);
  const h = d.hit("0,0,0", dirt, NaN);
  check("a broken hit keeps the damage already there", h.damage === 0.5 && d.get("0,0,0") === 0.5, say(h));
  check("…so real hits still add up on it", !d.hit("0,0,0", dirt, 0.5).broke && d.hit("0,0,0", dirt, 0.5).broke && d.size === 0);
}
for (const [key, m] of [["1,0,0", bedrock], ["2,0,0", steel]]) {
  const d = new Damage();
  for (const e of [Infinity, NaN, 1e308, 1e308, 5]) {
    const h = d.hit(key, m, e);
    check(`${m.name} hit with ${e}: holds, nothing through`, !h.broke && h.left === 0 && Number.isFinite(h.damage) && Number.isFinite(d.get(key)), say(h));
  }
}

check("a broken or negative power reaches 0.6 cells", [NaN, Infinity, -Infinity, -4].every((p) => blastRadius(p) === 0.6));
check("a real power reaches as far as ever", blastRadius(0) === 0.6 && blastRadius(4) === 3.6);

/* A blast that runs away is stopped by the world it reads, so this fails instead of hanging. */
const blast = (centre, power, flat = false) => {
  let read = 0;
  const damage = new Damage(), solid = () => { if (++read > 100000) throw new Error("runs on for ever"); return true; };
  return { cells: propagate(centre, power, solid, () => "dirt", damage, flat), read, damage };
};
for (const [centre, power] of [[[0, 0, 0], NaN], [[0, 0, 0], 0], [[0, 0, 0], -4], [[NaN, 0, 0], 4], [[0, Infinity, 0], 4], [[0, 0, -Infinity], 4], [[0, 0, 0], Infinity], [[0, 0, 0], -Infinity]]) {
  for (const flat of [false, true]) {
    const t0 = performance.now(), b = blast(centre, power, flat), ms = performance.now() - t0;
    check(`a blast of ${power} at ${centre}${flat ? " on a board" : ""}: nothing, at once`, Array.isArray(b.cells) && b.cells.length === 0 && b.read === 0 && b.damage.size === 0 && ms < 200, `${ms.toFixed(1)} ms`);
  }
}
{
  const b = blast([0.5, 0.5, 0.5], 4);
  check("a real blast still breaks the middle and spreads", b.cells[0]?.broke && b.cells.length > 7 && b.cells.every((c) => Number.isFinite(c.energy)), `${b.cells.length} cells, ${b.cells.filter((c) => c.broke).length} broken`);
  const d = new Damage(), held = propagate([0.5, 0.5, 0.5], 40, () => true, (x) => (x === 0 ? "dirt" : "steel"), d);
  check("a real blast never breaks steel", held.some((c) => c.material === steel) && held.every((c) => c.broke === false || c.material !== steel));
}

const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
