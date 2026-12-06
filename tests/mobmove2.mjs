/** 🎬 MOBMOVE2: a mammoth charges a croc: wind-up, run-up, impact, recovery; the croc is thrown, crashes and gets up. */
import assert from "node:assert/strict";
const { makeFighter, stepFight, takeHit } = await import("../src/features/creatures/fight.ts");
const { CHARGES, chargeSpeedOf } = await import("../src/features/creatures/charge.ts");

const rand = () => 0.99; /* no dodges, no feints */
const mammoth = makeFighter({ id: "mammoth", x: 0, z: 0, r: 2.5, walk: 4 }, rand);
const croc = makeFighter({ id: "croc", x: 0, z: 22, r: 1, walk: 0, hp: 500, maxHp: 500 }, rand);
croc.phase = "recover"; croc.t = 1e9;

const dt = 1 / 100, spans = {}, events = [], arc = [];
let hitAt = null, landAt = null, upAt = null, runFrom = null, runTo = null;
for (let t = 0; t < 12; t += dt) {
  const was = mammoth.phase;
  spans[was] = (spans[was] ?? 0) + (hitAt === null || was === "impact" || was === "recover" ? dt : 0);
  if (was === "charge" && runFrom === null) runFrom = mammoth.z;
  for (const e of stepFight(mammoth, croc, dt, rand)) if (e.kind === "hit" && hitAt === null) { hitAt = t; runTo = mammoth.z; events.push(e); takeHit(croc, e); }
  if (hitAt !== null) {
    for (const e of stepFight(croc, mammoth, dt, rand)) if (e.kind === "land") landAt = t;
    arc.push(croc.y);
    if (upAt === null && landAt !== null && !["down", "getup", "launched"].includes(croc.phase)) upAt = t;
    if (mammoth.phase !== "impact" && mammoth.phase !== "recover") break;
  }
}
const near = (got, want, what) => assert.ok(Math.abs(got - want) <= want * 0.2, `${what}: ${got.toFixed(2)} s, wanted ${want.toFixed(2)} s`);
const spec = CHARGES.ravager;
assert.ok(hitAt !== null, "the charge hits");
near(spans.windup, spec.wind, "wind-up");
near(spans.charge, (runTo - runFrom) / chargeSpeedOf(4), "run-up");
near(spans.impact, spec.impact, "impact");
near(spans.recover, spec.recover, "recovery");
assert.ok(events[0].launch, "the hit throws");
assert.ok(Math.max(...arc) > 0.5, "the arc peaks");
assert.ok(arc.every((y) => y >= 0), "never below ground");
assert.ok(landAt !== null && croc.y === 0, "it lands");
assert.ok(upAt !== null && upAt - landAt <= 2, "it stands up within 2 s");
assert.equal(croc.tumble, 0, "upright again");
/* A charge does not throw something far heavier than the charger. */
const small = makeFighter({ id: "mammoth", x: 0, z: 0, r: 2, walk: 4 }, rand), huge = makeFighter({ id: "croc", x: 0, z: 30, r: 8, walk: 0, hp: 500, maxHp: 500 }, rand);
huge.phase = "recover"; huge.t = 1e9;
let big = null;
for (let t = 0; t < 12 && !big; t += dt) big = stepFight(small, huge, dt, rand).find((e) => e.kind === "hit") ?? null;
assert.ok(big && !big.launch, "a far heavier target is not thrown");
console.log(`mobmove2 ok: wind ${spans.windup.toFixed(2)} run ${spans.charge.toFixed(2)} recover ${spans.recover.toFixed(2)} peak ${Math.max(...arc).toFixed(2)} up after ${(upAt - landAt).toFixed(2)}`);
