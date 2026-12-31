// Bad time steps and bad hit forces must not hang or poison the bone-break rules.
// Pure Node, no server: node --import ./tests/lib/ts-resolve.mjs tests/bone-break-step-guards.mjs
import assert from "node:assert/strict";
import { applySkeletonHit, createSkeleton, launchFragment, stepFragment } from "../src/features/creatures/boneBreak.ts";

const fresh = () => launchFragment([0, 5, 0], [0, 0, 1], 1, 2);

// 1 + 2. A step that is not a positive, finite time does nothing. Support throws after a
// few calls, so a missing guard fails here instead of hanging on Infinity.
for (const dt of [Infinity, NaN, -1, 0]) {
  const f = fresh(), before = structuredClone(f);
  let calls = 0;
  const speed = stepFragment(f, dt, () => { if (++calls > 1000) throw new Error(`dt ${dt} runs away`); return 0; });
  assert.equal(speed, 0, `dt ${dt} returns 0`);
  assert.equal(calls, 0, `dt ${dt} takes no substeps`);
  assert.deepEqual(f, before, `dt ${dt} leaves the fragment alone`);
  assert.ok(f.position.every(Number.isFinite), `dt ${dt} keeps a finite position`);
}

// A settled fragment stays put.
{
  const f = { ...fresh(), settled: true }, before = structuredClone(f);
  assert.equal(stepFragment(f, .1, () => 0), 0);
  assert.deepEqual(f, before);
}

// 3. A huge step does four seconds of work, no more, and lands where 4 s would.
{
  const f = fresh(), four = fresh();
  let calls = 0;
  stepFragment(f, 100, () => { calls++; return -1000; });
  stepFragment(four, 4, () => -1000);
  assert.equal(calls, 480, "100 s is capped to 480 substeps");
  assert.deepEqual(f, four);
}

// An ordinary frame still moves it, and a landing still reports its speed.
{
  const f = fresh();
  stepFragment(f, 1 / 60, () => -1000);
  assert.notDeepEqual(f.position, fresh().position);
  const low = { ...fresh(), position: [0, 0, 0], velocity: [0, -5, 0] };
  assert.ok(stepFragment(low, 1 / 60, () => 0) > 5);
}

// 4. A bad force does no damage. A real one still does.
for (const hit of [{ impact: NaN }, { impact: Infinity }, { impact: -3 }, { bulletMm: NaN }]) {
  const s = createSkeleton();
  applySkeletonHit(s, { hitZone: "skull", ...hit });
  assert.ok(Number.isFinite(s.bones.skull.hp) && Number.isFinite(s.bones.skull.jointStrength));
  assert.deepEqual(s, createSkeleton(), `${Object.keys(hit)[0]} ${Object.values(hit)[0]} changes nothing`);
}
{
  const s = createSkeleton();
  applySkeletonHit(s, { hitZone: "skull", impact: 1 });
  assert.equal(s.bones.skull.hp, 1);
}

console.log("bone-break-step-guards: all passed");
