#!/usr/bin/env node
/**
 * 🌊 SIMVIEW3 part B (J, 2 Dec: "ensure things have free random will"; 03:32: "i want to see the status of what its
 * thinking since its doing a bunch of uselss animations"): a creature left alone picks at least 3 different actions by
 * itself in 60 s of its own time, with no two identical 10 s windows back to back, each with a reason; for a spider, a
 * mammoth and a shark in water. Needs move with events (a hit frightens a mammoth, angers a spider). No server.
 *
 *   node tests/simview3-will.mjs
 *
 * Red on base: there is no mind (creatures/mind.ts).
 */
import "./lib/node-ts.mjs"; // mind.ts now imports ./behave without an extension (claude/behave): load it the bundler's way
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
let M;
try { M = await import("../src/features/creatures/mind.ts"); } catch (e) { M = { __err: e.message }; }
const { rng } = await import("../src/features/creatures/life.ts");
check("1. Every creature has a mind (creatures/mind.ts)", !M.__err && typeof M.Mind === "function", M.__err);
if (M.__err) done();

const kinds = [
  { name: "spiderlegs_orb_weaver", r: 1.4, sense: { prey: true, threat: false, kin: true, canEat: true, canSleep: true, canMove: true } },
  { name: "mammoth_r3_t2", r: 3.2, sense: { prey: false, threat: false, kin: true, canEat: true, canSleep: true, canMove: true } },
  { name: "megalodon_r3_t1", r: 6, sense: { prey: true, threat: false, kin: false, canEat: true, canSleep: false, canMove: true } },
];
let n = 2;
for (const k of kinds) {
  for (const seed of [1, 2, 3]) {
    const mind = new M.Mind(M.natureOf(k.name, k.r), rng(seed * 101 + k.name.length));
    for (let t = 0; t < 60; t += 0.25) mind.tick(0.25, k.sense);
    const acts = new Set(mind.log.map((x) => x.action));
    const w = M.windows(mind.log, 60, 10);
    const same = w.findIndex((x, i) => i > 0 && x === w[i - 1]);
    const why = mind.log.every((x) => / → /.test(x.why));
    /* 🦖 BEHAVE (J: "it needs to patrol … inaccurately wandering and randomly resting"): one with a researched sheet
       patrols and hunts what it senses rather than picking at random, so 2 actions is enough for it; never stuck. */
    const least = M.natureOf(k.name, k.r).sheet ? 2 : 3;
    check(`${n++}. ${k.name} (seed ${seed}) left alone 60 s: ${acts.size} different actions (at least ${least}), no two 10 s windows alike back to back, each with a why`, acts.size >= least && same < 0 && why, JSON.stringify({ acts: [...acts], windows: w }));
  }
}
/* Events move needs: a hit frightens a grazer and angers a big hunter. */
const mam = new M.Mind(M.natureOf("mammoth", 3.2), rng(9)), sp = new M.Mind(M.natureOf("spiderhunt_spider", 1.4), rng(9));
const f0 = mam.needs.fear, a0 = sp.needs.aggression;
mam.feel("hit"); sp.feel("hit");
check(`${n++}. A hit frightens the mammoth and angers the spider`, mam.needs.fear > f0 + 0.3 && sp.needs.aggression > a0 + 0.2, JSON.stringify({ fear: [f0, mam.needs.fear], anger: [a0, sp.needs.aggression] }));
/* A big threat near, with fear up: it flees at once, whatever it was doing. */
const deer = new M.Mind(M.natureOf("mammoth_baby", 0.8), rng(4));
deer.tick(0.5, kinds[1].sense);
deer.needs.fear = 0.9;
const c = deer.tick(0.1, { ...kinds[1].sense, threat: true });
check(`${n++}. Afraid with a threat near, it drops what it does and (most likely) flees, saying why`, !!c && (c.action === "flee" || deer.scores({ ...kinds[1].sense, threat: true }).flee > 1) && /afraid/.test(deer.reason("flee")), JSON.stringify(c));
/* Not argmax: the same needs give different picks. */
const picks = new Set(Array.from({ length: 40 }, (_, i) => new M.Mind(M.natureOf("spider", 1.4), rng(500 + i)).choose(kinds[0].sense).action));
check(`${n++}. The same kind of creature does not always pick the same (a weighted draw, not the plain best)`, picks.size >= 3, [...picks].join());
done();
