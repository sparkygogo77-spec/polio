/**
 * LIVE-25: a long loose body (stitch.ts) joined again each frame with nothing new made for it, and every part to the last
 * bit where the sums as they were written before put it.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/stitch-perf.mjs
 *
 * Covers: src/features/creatures/stitch.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { Session } from "node:inspector";
import * as THREE from "three";
import { Stitch } from "../src/features/creatures/stitch.ts";

const N = 44, name = (i) => `croc_seg_${String(i).padStart(2, "0")}`;
/** 44 segments in a row, a head before them, four legs beside them. */
function croc() {
  const body = new THREE.Group(), motion = new THREE.Group(); body.add(motion);
  const part = (n, x, y, z, w = 1, l = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, l)); m.name = n; m.position.set(x, y, z); motion.add(m); return m; };
  for (let i = 0; i < N; i++) { const m = part(name(i), 0, 0, i, 1 + 0.3 * Math.sin(i)); if (i % 5 === 0) m.scale.set(1.1, 0.9, 1.2); }
  part("croc_head", 0, 0.1, -1.2, 1, 1.4);
  for (const [i, z] of [6, 6, 30, 30].entries()) part(`croc_leg_${i}x`, i % 2 ? 0.9 : -0.9, -0.3, z, 0.5, 0.5);
  return { body, motion };
}
const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
/** A clip that turns and moves the parts; `roll`: how far round the body goes (past half a turn, neighbours either side of it). */
function clip(label, roll, skip) {
  const tracks = [], T = [0, 0.5, 1];
  for (let i = 0; i < N; i++) {
    if (i % skip === 1) continue; /* no key for this one: it keeps what the stitch put on it, and blends with its rest */
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name(i)}.quaternion`, T, T.flatMap((t) => E(0.1 * Math.sin(i + t * 4), 0.15 * Math.cos(i * 0.5 + t * 3), roll * t + i * 0.02).toArray())));
    if (i % 3) tracks.push(new THREE.VectorKeyframeTrack(`${name(i)}.position`, T, T.flatMap((t) => [Math.sin(i * 0.3 + t * 5) * 0.4, Math.cos(i + t) * 0.2, i])));
  }
  tracks.push(new THREE.QuaternionKeyframeTrack("croc_head.quaternion", T, T.flatMap((t) => E(0.2 * t, 0, roll * t).toArray())));
  return new THREE.AnimationClip(label, 1, tracks);
}

/** The sums as they were before, on the same joints: new vectors each time, a Map for each frame. */
class Before {
  constructor(st) { this.ch = st.chain; this.links = st.links; this.riders = st.riders; this.mid = st.mid; this.rest = st.rest; this.put = new Map(); this.reads = new Map(); }
  to(o, p) { return p.clone().multiply(o.scale).applyQuaternion(o.quaternion).add(o.position); }
  undo() { for (const [o, d] of this.put) o.position.sub(d); this.put.clear(); }
  move(o, d) { if (d.lengthSq() < 1e-12) return; o.position.add(d); const had = this.put.get(o); if (had) had.add(d); else this.put.set(o, d.clone()); }
  blend(plays) {
    const on = plays.filter((p) => p.weight > 0.001); if (on.length < 2) return;
    const ins = on.map((p) => { let r = this.reads.get(p.clip); if (!r) this.reads.set(p.clip, r = this.ch.map((o) => p.clip.tracks.find((k) => k.name === `${o.name}.quaternion`)?.createInterpolant() ?? null)); return { ...p, r }; });
    const done = [], one = (i, ref) => {
      const sum = new THREE.Quaternion(0, 0, 0, 0); let w = 0;
      const add = (x, k) => { const r = ref ?? (sum.lengthSq() > 0 ? sum : null), s = r && x.dot(r) < 0 ? -k : k; sum.x += x.x * s; sum.y += x.y * s; sum.z += x.z * s; sum.w += x.w * s; };
      for (const p of ins) { if (!p.r[i]) continue; const v = p.r[i].evaluate(p.time); add(new THREE.Quaternion(v[0], v[1], v[2], v[3]), p.weight); w += p.weight; }
      if (w < 1) add(this.rest[i].clone(), 1 - w);
      if (sum.lengthSq() < 1e-12) return;
      sum.normalize(); this.ch[i].quaternion.copy(sum); done[i] = sum;
    };
    one(this.mid, null);
    for (let i = this.mid + 1; i < this.ch.length; i++) one(i, done[i - 1] ?? null);
    for (let i = this.mid - 1; i >= 0; i--) one(i, done[i + 1] ?? null);
  }
  apply() {
    const moved = new Map();
    for (let i = this.mid; i < this.links.length; i++) { const l = this.links[i], d = this.to(l.a, l.pa).sub(this.to(l.b, l.pb)); this.move(l.b, d); moved.set(l.b, d.clone()); }
    for (let i = this.mid - 1; i >= 0; i--) { const l = this.links[i], d = this.to(l.b, l.pb).sub(this.to(l.a, l.pa)); this.move(l.a, d); moved.set(l.a, d.clone()); }
    for (const r of this.riders) { const d = moved.get(r.on); if (d) this.move(r.o, d); }
  }
  rejoin(o) {
    const l = this.links.find((x) => x.a === o || x.b === o); if (!l) return;
    const d = l.a === o ? this.to(l.b, l.pb).sub(this.to(o, l.pa)) : this.to(l.a, l.pa).sub(this.to(o, l.pb));
    this.move(o, d); for (const r of this.riders) if (r.on === o) this.move(r.o, d);
  }
}
const DEATH = clip("roll", Math.PI * 1.9, 7), HURT = clip("hurt", -0.8, 5), IDLE = clip("idle", 0.1, 4);
/** One body with its clips and its stitch. */
function rig(old) {
  const { body, motion } = croc(), st = new Stitch(body), s = old ? new Before(st) : st, mixer = new THREE.AnimationMixer(body);
  const acts = [HURT, DEATH, IDLE].map((c) => mixer.clipAction(c).play());
  return { motion, st, s, head: motion.getObjectByName("croc_head"), frame(weights, turn = 0) {
    s.undo(); acts.forEach((a, i) => a.setEffectiveWeight(weights[i])); mixer.update(1 / 60);
    s.blend(acts.map((a) => ({ clip: a.getClip(), time: a.time, weight: a.getEffectiveWeight() }))); s.apply();
    if (turn) { this.head.quaternion.multiply(E(0, turn, 0)); s.rejoin(this.head); }
  } };
}
const pose = (r) => r.motion.children.flatMap((o) => [...o.position.toArray(), ...o.quaternion.toArray()]);
const same = (a, b, f) => { const p = pose(a), q = pose(b); for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) assert.fail(`frame ${f}, number ${i}: ${p[i]} is not ${q[i]}`); };
const fade = (f) => { const k = Math.min(1, f / 100); return [1 - k, k, 0]; };

test("the body is the one meant: 44 segments and a head, legs riding on it", () => {
  const { st } = rig(); assert.equal(st.chain.length, N + 1); assert.equal(st.riders.length, 4);
  for (const r of st.riders) assert.equal(st.chain[r.i], r.on);
});

test("120 frames of one clip fading into another: whole, and the same to the last bit", () => {
  const now = rig(false), was = rig(true); let open = 0, turned = 0;
  for (let f = 0; f < 120; f++) {
    now.s.undo(); now.s.apply(); was.s.undo(); was.s.apply();
    const turn = f % 3 ? 0.3 * Math.sin(f) : 0; now.frame(fade(f), turn); was.frame(fade(f), turn);
    same(now, was, f); assert.ok(now.st.widest() < 1e-6, `frame ${f}: ${now.st.widest()}`);
    open = Math.max(open, ...now.st.put.filter((p) => p.on).map((p) => p.d.length())); turned += turn ? 1 : 0;
  }
  assert.ok(open > 0.1 && turned > 50, "it had something to join");
  now.s.undo(); was.s.undo(); same(now, was, "taken off");
});

test("three clips, one alone, none, and back: the same", () => {
  const now = rig(false), was = rig(true);
  for (let f = 0; f < 60; f++) { const w = [[0.3, 0.3, 0.4], [1, 0, 0], [0, 0, 0], [0.2, 0, 0.3], [0, 0.5, 0.5]][f % 5]; now.frame(w); was.frame(w); same(now, was, f); assert.ok(now.st.widest() < 1e-6); }
});

test("taken off is taken off: asked twice, or joined twice", () => {
  const a = rig(false); a.frame([0.5, 0.5, 0]); a.s.undo(); const p = pose(a); a.s.undo(); assert.deepEqual(pose(a), p);
  a.s.apply(); a.s.apply(); a.s.rejoin(a.head); a.s.undo(); pose(a).forEach((n, i) => assert.ok(Math.abs(n - p[i]) < 1e-12));
  a.s.rejoin(null); a.s.rejoin(new THREE.Object3D()); assert.deepEqual(a.st.put.filter((x) => x.on), []);
});

test("nothing is made after the first frames: the same vectors and turns, no more of them", () => {
  const a = rig(false), st = a.st;
  for (let f = 0; f < 5; f++) a.frame([0.3, 0.3, 0.4], 0.2);
  const things = () => [...st.put, ...st.put.map((p) => p.d), ...st.moved, st.done, ...st.plays, st._a, st._b], one = things();
  for (let f = 0; f < 120; f++) a.frame(f % 2 ? fade(f) : [0.3, 0.3, 0.4], 0.2);
  const two = things(); assert.equal(two.length, one.length); two.forEach((x, i) => assert.equal(x, one[i]));
  assert.ok(st.put.length <= st.chain.length + st.riders.length); assert.equal(st.putOf.size, st.put.length);
  assert.equal(st.plays.length, 3); assert.ok(st.plays.every((p) => p.r.length === 0), "no clip is held on to");
});

test("a clip read before its first key, on a key, after its last, and in steps: as three reads it", () => {
  const steps = clip("steps", 1, 6); for (const t of steps.tracks) if (t.name.endsWith("quaternion")) t.setInterpolation(THREE.InterpolateDiscrete);
  const still = new THREE.AnimationClip("still", 1, [new THREE.QuaternionKeyframeTrack(`${name(20)}.quaternion`, [0.4], E(1, 0, 0).toArray())]);
  const now = rig(false), was = rig(true), times = [-0.1, 0, 0.25, 0.5, 0.75, 1, 1.5, 0.1, 0.9999];
  for (const [f, time] of times.entries()) for (const other of [HURT, steps, still]) {
    const plays = [{ clip: DEATH, time, weight: 0.45 }, { clip: other, time: times[(f + 4) % times.length], weight: 0.35 }];
    for (const r of [now, was]) { r.s.undo(); r.s.blend(plays); r.s.apply(); }
    same(now, was, `${time} ${other.name}`); assert.ok(now.st.widest() < 1e-6);
  }
});

/** The same clip with its turns held from key to key (`InterpolateDiscrete`). */
const inSteps = (c) => { const s = c.clone(); for (const t of s.tracks) if (t.name.endsWith("quaternion")) t.setInterpolation(THREE.InterpolateDiscrete); return s; };
const KINDS = { "straight between keys": [HURT, DEATH, IDLE], "in steps": [HURT, DEATH, IDLE].map(inSteps), "both kinds at once": [HURT, inSteps(DEATH), IDLE] };
for (const [kind, clips] of Object.entries(KINDS)) test(`10,000 frames once warm, turns ${kind}: nothing made on the heap, by the stitch or by what it calls`, () => {
  const { st } = rig(false), plays = clips.map((clip, i) => ({ clip, time: 0.1 + i * 0.2, weight: 0.3 + i * 0.05 }));
  const frames = (n) => { for (let f = 0; f < n; f++) {
    for (let i = 0; i < 3; i++) { plays[i].time += 0.0123; if (plays[i].time > 1) plays[i].time = 0.0071 * (i + 1); }
    st.undo(); st.blend(plays); st.apply();
  } };
  frames(10_000);
  /* what is thrown away again counts too: a sample about every 256 bytes made, garbage or not */
  const s = new Session(); let profile; s.connect();
  s.post("HeapProfiler.startSampling", { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  frames(10_000);
  s.post("HeapProfiler.stopSampling", (e, r) => { assert.ifError(e); profile = r.profile; }); s.disconnect();
  const by = {}; let bytes = 0;
  (function walk(n, within) {
    const here = within || n.callFrame.url.includes("stitch.ts");
    if (here && n.selfSize) { bytes += n.selfSize; by[n.callFrame.functionName] = (by[n.callFrame.functionName] ?? 0) + n.selfSize; }
    for (const c of n.children) walk(c, here);
  })(profile.head, false);
  /* one Vector3 a frame would be over 40; under 1 leaves room for the engine compiling a function again */
  assert.ok(bytes / 10_000 < 1, `${bytes / 10_000} bytes a frame: ${JSON.stringify(by)}`); assert.ok(st.widest() < 1e-6);
});

test("a body with no loose chain is left alone", () => {
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry())); const st = new Stitch(g);
  st.undo(); st.blend([{ clip: HURT, time: 0, weight: 0.5 }, { clip: IDLE, time: 0, weight: 0.5 }]); st.apply(); st.rejoin(g.children[0]); assert.equal(st.widest(), 0);
});
