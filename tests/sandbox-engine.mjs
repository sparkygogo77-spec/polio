/**
 * No browser required. Run with node tests/sandbox-engine.mjs
 * Covers: src/features/models/engine/loop.ts, src/features/models/engine/simulation.ts, src/features/creatures/terrain.ts
 */
import assert from "node:assert/strict";
import { FramePump, StageLoop } from "../src/features/models/engine/loop.ts";
import { advanceSimulation } from "../src/features/models/engine/simulation.ts";
import { heightAt, terrainHeight } from "../src/features/creatures/terrain.ts";

const requests = new Map();
let sequence = 0;
const pump = new FramePump(cb => {
  const id = sequence++;
  requests.set(id, cb);
  return id;
}, id => requests.delete(id));

function frame(time) {
  assert.equal(requests.size, 1);
  const next = requests.values().next().value;
  requests.clear();
  next(time);
}

const log = [];
const view = name => new StageLoop((t, dt) => log.push([name, t, dt]), pump);
const a = view("a"), b = view("b");
a.start();
a.start();
b.start();
frame(100);
frame(116);
a.stop();
frame(135);
a.start();
frame(152);
assert.deepEqual(log, [
  ["a",100,0], ["b",100,0], ["a",116,0.016], ["b",116,0.016],
  ["b",135,0.019], ["b",152,0.017], ["a",152,0],
]);
b.stop();
frame(151);
frame(5000);
assert.deepEqual(log.slice(-2), [["a",151,0],["a",5000,1]]);
a.stop();
a.stop();
assert.equal(requests.size,0);

// Opening/closing views mid-frame never runs a closed view or ticks a newborn twice.
const change = new StageLoop(() => { change.stop(); a.stop(); b.start(); }, pump);
change.start();
a.start();
const n = log.length;
frame(5001);
assert.equal(log.length,n);
frame(5030);
assert.deepEqual(log.at(-1),["b",5030,0]);
b.stop();
assert.equal(requests.size,0);

const errors = [];
const savedReport = globalThis.reportError;
try {
  globalThis.reportError = e => errors.push(e.message);
  const broken = new StageLoop(() => { throw Error("bad view"); }, pump);
  broken.start();
  a.start();
  frame(5040);
  frame(5050);
  assert.equal(broken.running,false);
  assert.deepEqual(errors,["bad view"]);
  assert.deepEqual(log.at(-1),["a",5050,0.01]);
  a.stop();
} finally {
  if (savedReport) globalThis.reportError = savedReport;
  else delete globalThis.reportError;
}

const calls = [];
const record = phase => dt => calls.push([phase,dt]);
const world = {
  world: {}, gen: {}, guests: [{}], work: {steps:0}, life: {},
  mixer: {update:record("pose")}, knitMain() {},
  stepSmart:record("sense"), stepLife:record("main"), stepGuests:record("guests"),
  stepGodwalk:record("walk"), stepMainTask:record("task"), stepMainFall:record("fall"),
  zombieMode: {on:true,step:record("round")},
};
advanceSimulation(world,0.1,true);
assert.deepEqual(calls,[]);
const order = ["pose","sense","main","task","fall","guests","walk"];
for (const [elapsed,steps] of [[1/60,1],[0.1,2],[0.15,3],[1,3]]) {
  calls.length = 0;
  const before = world.work.steps;
  advanceSimulation(world,elapsed,false);
  assert.equal(world.work.steps-before,steps);
  assert.deepEqual(calls,[
    ...Array.from({length:steps},()=>order.map(name=>[name,elapsed/steps])).flat(),
    ["round",elapsed],
  ]);
}
calls.length = 0;
advanceSimulation({...world,world:null,guests:[],life:null,zombieMode:null},0.8,false);
assert.deepEqual(calls,[["pose",0.8]]);

let checked = 0;
for (const ground of ["land","sea"]) {
  for (const seed of [0,5,678230662,-700,0xffffffff,1.125]) {
    for (let x = -128; x < 128; x += 3) for (let z = -96; z < 96; z += 5) {
      for (const [i,j,s] of [[x,z,seed],[x,z,seed],[x+256,z-256,seed],[x,z,seed+1],[x,z,seed],[x+0.3,z-0.5,seed]]) {
        assert.equal(heightAt(ground,i,j,s),terrainHeight(ground,i,j,s));
        checked++;
      }
    }
  }
}
console.log("Passed shared frame, sleep/wake, teardown, fault isolation, simulation order, timing and",checked,"terrain comparisons.");

if (process.env.BENCH) {
  const sample = read => {
    let sum = 0;
    const then = performance.now();
    for (let pass = 0; pass < 32; pass++) for (let x = -80; x < 80; x++) for (let z = -80; z < 80; z++) sum += read("land",x,z,5);
    return { sum, ms: +(performance.now()-then).toFixed(2) };
  };
  sample(heightAt);
  sample(terrainHeight);
  const direct = sample(terrainHeight), cached = sample(heightAt);
  assert.equal(direct.sum,cached.sum);
  console.log("819,200 warm land queries (ms)", {direct:direct.ms,cached:cached.ms});
}
