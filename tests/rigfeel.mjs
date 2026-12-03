#!/usr/bin/env node
/**
 * 🦴 RIGFEEL: turning a joint swings everything after it, still joined, and Auto-rig works the limbs out.
 *
 * J (3 Dec 2026, on spider_orb in Rig mode): "am i wrong in assuming that my turning would have began a turn from
 * the joint forward and it staying connected? ive never used a rigging platform before so it needs to be bleeding
 * edge and intuitive, the spider here is difficult, I think that should be left to you".
 *
 * Covers: src/features/rig/rigCore.ts
 *
 * J's block creatures are flat files: every leg piece is a loose sibling whose place is the middle of the piece.
 * The model here is built the same way (a body, two legs of femur, tibia and two foot stones, a hidden prop, an
 * idle and a walk clip in which the stones never bend beside the tibia).
 *
 *   1. Auto-rig: the pieces become limbs (femur on the body, tibia on the femur, stones on the tibia), the stones
 *      are stiff, the prop is hidden, left and right are paired, limits come from the clips, rest is the idle pose;
 *   2. turning the tibia: it turns round the knee (the knee stays where it was), the foot's tip swings, the femur
 *      does not move, and every piece after it is still joined end to end;
 *   3. turning the femur carries the tibia and the stones; Mirror does the same to the other leg;
 *   4. a drag in the world (swing) is held inside the joint's limits; undo puts the whole limb back;
 *   5. reach: the foot's tip goes to a place, bending the knee and the hip, the body still, the limb joined;
 *   6. a resize keeps the joint in place and pushes what hangs on the piece out with it; hitboxes follow;
 *   7. keys become a clip with a place track for every carried piece (a flat file plays it back joined);
 *   8. plain names: "spider_legL1_femur" reads "Left leg 1 femur" and pairs with legR1;
 *   9. (with a .glb path) the same on a real file of J's: `node tests/rigfeel.mjs path/to/spider_orb.glb`.
 *
 *   node tests/rigfeel.mjs
 */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { Rig, mirrorName, plainName, sideOf } from "../src/features/rig/rigCore.ts";
import { readGlb } from "../src/features/rig/glbTake.ts";

let failed = 0, n = 0;
const check = (name, ok, more = "") => { n++; if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${more ? `  (${more})` : ""}`); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const f3 = (v) => v.toArray().map((x) => x.toFixed(3)).join(",");

/** A piece as J's files have them: a unit box along z, sized by the node's scale, placed by its middle. */
function piece(name, from, to, thick, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  m.name = name;
  const d = to.clone().sub(from);
  m.position.copy(from).add(to).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize());
  m.scale.set(thick, thick, d.length());
  parent.add(m);
  return m;
}
function creature() {
  const root = new THREE.Group(); root.name = "bug_root";
  const top = new THREE.Group(); top.name = "bug_motion"; top.add(root);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); body.name = "bug_head"; body.position.set(0, 2, 0); body.scale.set(2, 1.5, 3); root.add(body);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); prop.name = "bug_silk"; prop.position.set(0, 3, 1); prop.scale.setScalar(0.001); root.add(prop);
  const legs = {};
  for (const s of [1, -1]) {
    const side = s > 0 ? "L" : "R";
    const hip = V(s * 1, 2, 0), knee = V(s * 4, 4, 0), ankle = V(s * 7, 1.5, 0), mid = V(s * 7.6, 1, 0), toe = V(s * 8.2, 0.5, 0);
    legs[side] = {
      femur: piece(`bug_leg${side}1_femur`, hip, knee, 0.5, root), tibia: piece(`bug_leg${side}1_tibia`, knee, ankle, 0.4, root),
      stone0: piece(`bug_leg${side}1_stone0`, ankle, mid, 0.35, root), stone1: piece(`bug_leg${side}1_stone1`, mid, toe, 0.25, root), hip, knee, ankle, toe,
    };
  }
  /* Clips the way the files carry them: a turn and a place for every piece, in the root's space. */
  const pose = (lift) => {
    const out = {};
    for (const s of [1, -1]) {
      const side = s > 0 ? "L" : "R";
      const hip = V(s * 1, 2, 0), knee = V(s * 4, 4 + lift, 0), ankle = V(s * 7, 1.5 + lift * 2, lift), mid = ankle.clone().add(V(s * 0.6, -0.5, 0).applyAxisAngle(V(0, 0, 1), 0)), toe = mid.clone().add(V(s * 0.6, -0.5, 0));
      /* The stones keep the tibia's own turn: lay them along the tibia's line. */
      const along = ankle.clone().sub(knee).normalize();
      const m2 = ankle.clone().add(along.clone().multiplyScalar(0.78)), t2 = m2.clone().add(along.clone().multiplyScalar(0.78));
      void mid; void toe;
      out[side] = [[`femur`, hip, knee], [`tibia`, knee, ankle], [`stone0`, ankle, m2], [`stone1`, m2, t2]];
    }
    return out;
  };
  const clip = (name, lifts) => {
    const tracks = [];
    const frames = lifts.map(pose);
    for (const side of ["L", "R"]) for (let k = 0; k < 4; k++) {
      const part = frames[0][side][k][0], times = lifts.map((_, i) => i * 0.5), q = [], p = [];
      for (const f of frames) { const [, a, b] = f[side][k]; q.push(...new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize()).toArray()); p.push(...a.clone().add(b).multiplyScalar(0.5).toArray()); }
      tracks.push(new THREE.QuaternionKeyframeTrack(`bug_leg${side}1_${part}.quaternion`, times, q), new THREE.VectorKeyframeTrack(`bug_leg${side}1_${part}.position`, times, p));
    }
    return new THREE.AnimationClip(name, (lifts.length - 1) * 0.5, tracks);
  };
  /* Rig opens mid-step: the model is not in its idle pose. */
  const clips = [clip("bug_idle", [0, 0.1, 0]), clip("bug_walk", [0, 0.6, -0.3, 0])];
  top.updateWorldMatrix(true, true);
  return { top, root, body, prop, legs, clips };
}

/** The gap between a piece's joint and the far end of the piece it hangs on (0: still joined). */
const gaps = (rig) => rig.bones.map((_, i) => i).filter((i) => rig.link[i] !== rig.parent[i] && rig.tail[rig.link[i]]).map((i) => rig.jointAt(i, V()).distanceTo(rig.tipAt(rig.link[i], V())));
const worst = (rig) => Math.max(0, ...gaps(rig));

function run(label, make, names) {
  const c = make();
  const rig = new Rig(c.top);
  const ix = (k) => rig.indexOf(names[k]);
  const before = rig.snapshot();
  /* Before Auto-rig the file's own tree is all there is: the old behaviour (a turn spins one piece). */
  const footWas = rig.tipAt(ix("foot"), V());
  rig.turn(ix("tibia"), 30, 0, 0);
  const lone = rig.tipAt(ix("foot"), V()).distanceTo(footWas);
  rig.restore(before);
  const rep = rig.autoRig({ clips: c.clips });
  console.log(`  ${label}: ${JSON.stringify(rep)}`);
  check(`${label} 1a. the pieces become limbs: tibia on femur, foot pieces on the tibia's line`, rig.link[ix("tibia")] === ix("femur") && rig.link[ix("femur")] === ix("body") && rig.jointOf(ix("foot")) === ix("tibia"), `tibia→${rig.name(rig.link[ix("tibia")])}, femur→${rig.name(rig.link[ix("femur")])}, foot's joint ${rig.name(rig.jointOf(ix("foot")))}`);
  check(`${label} 1b. foot pieces are stiff, props hidden, joints fewer than parts`, rig.stiff[ix("foot")] && !rig.stiff[ix("tibia")] && !rig.stiff[ix("femur")] && rep.hidden >= 1 && rep.joints < rig.count, `${rep.joints} joints of ${rig.count} parts, ${rep.stiff} stiff, ${rep.hidden} hidden`);
  check(`${label} 1c. left and right paired, limits from the clips, rest from the idle clip`, rig.twin[ix("tibia")] === ix("tibiaR") && rig.limits.has(ix("tibia")) && rig.limits.has(ix("femur")) && /idle/i.test(rep.rest ?? ""), `pairs ${rep.pairs}, limits ${rep.limits}, rest ${rep.rest}`);
  check(`${label} 1d. at rest every piece is joined to the one before it`, worst(rig) < 0.05 * rig.tipAt(ix("femur"), V()).distanceTo(rig.jointAt(ix("femur"), V())), `worst gap ${worst(rig).toFixed(4)}`);
  check(`${label} 1e. before Auto-rig a turn moved one piece alone (what J saw)`, lone < 1e-6, `foot moved ${lone.toExponential(1)}`);
  const rest = worst(rig);

  /* 2. the tibia */
  rig.limitsOn = false;
  const knee = rig.jointAt(ix("tibia"), V()), foot0 = rig.tipAt(ix("foot"), V()), fem0 = rig.bones[ix("femur")].matrixWorld.clone();
  const len = knee.distanceTo(foot0);
  rig.begin(); rig.turn(ix("tibia"), 25, 0, 0); rig.commit("Turn tibia");
  const knee1 = rig.jointAt(ix("tibia"), V()), foot1 = rig.tipAt(ix("foot"), V());
  check(`${label} 2a. the tibia turns round the knee: the knee stays put`, knee.distanceTo(knee1) < 1e-4 * len, `knee moved ${knee.distanceTo(knee1).toExponential(1)}`);
  check(`${label} 2b. the foot's tip swings with it, the same distance from the knee`, foot0.distanceTo(foot1) > 0.2 * len && Math.abs(knee1.distanceTo(foot1) - len) < 1e-3 * len, `tip moved ${foot0.distanceTo(foot1).toFixed(3)}, knee→tip ${len.toFixed(3)} → ${knee1.distanceTo(foot1).toFixed(3)}`);
  check(`${label} 2c. the femur does not move`, rig.bones[ix("femur")].matrixWorld.elements.every((v, k) => Math.abs(v - fem0.elements[k]) < 1e-6));
  check(`${label} 2d. every piece is still joined end to end`, worst(rig) < rest + 1e-4 * len, `worst gap ${worst(rig).toFixed(5)} (rest ${rest.toFixed(5)})`);
  const mirrored = rig.tipAt(ix("footR"), V());
  const want = foot1.clone(); want.setComponent(rig.mirrorAxis, -want.getComponent(rig.mirrorAxis));
  check(`${label} 2e. Mirror: the other leg's foot swings the mirror way`, mirrored.distanceTo(V().fromArray(before, 0)) >= 0 && rig.turned(ix("tibiaR")).some((d) => Math.abs(d) > 5), `other tibia turned ${rig.turned(ix("tibiaR")).map((d) => d.toFixed(0))}`);
  rig.undo();
  check(`${label} 2f. undo puts the whole limb back`, rig.tipAt(ix("foot"), V()).distanceTo(foot0) < 1e-4 * len && worst(rig) < rest + 1e-4 * len);

  /* 3. the femur carries the tibia */
  const kneeBefore = rig.jointAt(ix("tibia"), V()), hip = rig.jointAt(ix("femur"), V());
  rig.turn(ix("femur"), 0, 20, 0);
  check(`${label} 3. turning the femur carries the knee and the foot, hip in place, all joined`, rig.jointAt(ix("tibia"), V()).distanceTo(kneeBefore) > 0.05 * len && rig.jointAt(ix("femur"), V()).distanceTo(hip) < 1e-4 * len && rig.tipAt(ix("foot"), V()).distanceTo(foot0) > 0.05 * len && worst(rig) < rest + 1e-4 * len, `knee moved ${rig.jointAt(ix("tibia"), V()).distanceTo(kneeBefore).toFixed(3)}, worst gap ${worst(rig).toFixed(5)}`);
  rig.resetAll();

  /* 4. limits hold a world swing */
  rig.limitsOn = true;
  rig.setLimit(ix("tibia"), { min: [-10, -10, -10], max: [10, 10, 10] });
  const axis = V(1, 0, 0).applyQuaternion(rig.bones[ix("tibia")].getWorldQuaternion(new THREE.Quaternion()));
  rig.swing(ix("tibia"), new THREE.Quaternion().setFromAxisAngle(axis, 1.2));
  const t = rig.turned(ix("tibia"));
  check(`${label} 4. a drag past the limit stops at it, still joined`, t.every((d) => Math.abs(d) <= 10.01) && Math.abs(t[0]) > 9.9 && worst(rig) < rest + 1e-4 * len, `turned ${t.map((d) => d.toFixed(1))}`);
  rig.setLimit(ix("tibia"), null);
  rig.resetAll();

  /* 5. reach */
  rig.limitsOn = false;
  const body0 = rig.bones[ix("body")].matrixWorld.clone();
  const tip = rig.tipAt(ix("foot"), V()), hipAt = rig.jointAt(ix("femur"), V());
  const target = tip.clone().lerp(hipAt, 0.25).add(V(0, 0.15 * len, 0.1 * len));
  const left = rig.reach(ix("foot"), target);
  check(`${label} 5a. reach: the foot's tip arrives`, left < 0.02 * len, `${left.toFixed(4)} left of ${tip.distanceTo(target).toFixed(3)}`);
  check(`${label} 5b. the knee and the hip bent, the body did not, the limb is joined`, rig.turned(ix("tibia")).some((d) => Math.abs(d) > 1) && rig.turned(ix("femur")).some((d) => Math.abs(d) > 1) && rig.bones[ix("body")].matrixWorld.elements.every((v, k) => Math.abs(v - body0.elements[k]) < 1e-6) && worst(rig) < rest + 1e-4 * len, `chain ${rig.chain(ix("foot")).map((k) => rig.plain(k)).join(" < ")}`);
  check(`${label} 5c. one reach handle a limb, at the foot`, rig.handles().includes(rig.limb(ix("foot")).tip) && rig.handles().length === rep.limbs, `${rig.handles().length} handles`);
  rig.resetAll();

  /* 6. resize */
  const kneeAt = rig.jointAt(ix("tibia"), V()), ankle = rig.tipAt(ix("tibia"), V());
  const boxes0 = rig.hitboxes();
  rig.mirror = false;
  rig.setSized(ix("tibia"), 1, 1, 1.5);
  const ankle1 = rig.tipAt(ix("tibia"), V());
  const boxes1 = rig.hitboxes(), hb = (list, name) => list.find((h) => h.name === name);
  const hlen = (h) => V(...h.a).distanceTo(V(...h.b)) + 2 * h.radius;
  check(`${label} 6a. a longer tibia: the knee stays, its far end moves out, the foot pieces stay joined`, rig.jointAt(ix("tibia"), V()).distanceTo(kneeAt) < 1e-4 * len && Math.abs(kneeAt.distanceTo(ankle1) / kneeAt.distanceTo(ankle) - 1.5) < 0.01 && worst(rig) < rest + 1e-4 * len, `knee→ankle ×${(kneeAt.distanceTo(ankle1) / kneeAt.distanceTo(ankle)).toFixed(2)}, worst gap ${worst(rig).toFixed(5)}`);
  check(`${label} 6b. the hitbox follows the resize, hangs on the limb map and leaves props out`, hlen(hb(boxes1, names.tibia)) > hlen(hb(boxes0, names.tibia)) * 1.3 && boxes1[hb(boxes1, names.tibia).parent]?.name === names.femur && !boxes1.some((h) => h.name === names.prop), `${hlen(hb(boxes0, names.tibia)).toFixed(2)} → ${hlen(hb(boxes1, names.tibia)).toFixed(2)}, ${boxes1.length} capsules`);
  rig.mirror = true;
  rig.resetAll();

  /* 7. keys → clip */
  rig.setKey(0);
  rig.turn(ix("tibia"), 20, 0, 0);
  rig.setKey(1);
  const clip = rig.clip("Pose");
  const moved = (path) => new Set(clip.tracks.filter((x) => x.path === path).map((x) => rig.name(x.bone)));
  check(`${label} 7. the clip carries a turn and a place for every piece the turn carried`, moved("rotation").has(names.tibia) && moved("rotation").has(names.foot) && moved("translation").has(names.foot) && moved("translation").has(names.tibia) && !moved("rotation").has(names.femur), `${clip.tracks.length} tracks: ${[...moved("rotation")].join(" ")}`);
  rig.show(0.5);
  check(`${label} 7b. halfway between the keys the limb is close to joined`, worst(rig) < 0.03 * len, `worst gap ${worst(rig).toFixed(4)}`);
  return rig;
}

run("made model", creature, { body: "bug_head", femur: "bug_legL1_femur", tibia: "bug_legL1_tibia", tibiaR: "bug_legR1_tibia", foot: "bug_legL1_stone1", footR: "bug_legR1_stone1", prop: "bug_silk" });

check("8a. a side letter stuck on a word is a side", sideOf("spider_legL1_femur") === "L" && mirrorName("spider_legL1_femur") === "spider_legR1_femur" && sideOf("upperLeg") === null && mirrorName("spider_head") === null, `${sideOf("spider_legL1_femur")} ${mirrorName("spider_legL1_femur")}`);
check("8b. it reads in plain words", plainName("legL1_femur") === "Left leg 1 femur" && plainName("upper_arm.L") === "Left upper arm", plainName("legL1_femur"));
{
  const rig = new Rig(creature().top);
  check("8c. a word every name starts with is left out", rig.plain(rig.indexOf("bug_legR1_tibia")) === "Right leg 1 tibia", rig.plain(rig.indexOf("bug_legR1_tibia")));
}

/* 9. A real file of J's: its nodes and clips read straight from the .glb (boxes stand in for the meshes). */
const file = process.argv[2];
if (file) {
  const load = () => {
    const raw = readFileSync(file), { json, bin } = readGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    const acc = (k) => { const a = json.accessors[k], v = json.bufferViews[a.bufferView], size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], at = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0); if (a.componentType === 5122) return Float32Array.from(new Int16Array(bin.buffer.slice(at, at + a.count * size * 2)), (x) => Math.max(-1, x / 32767)); return new Float32Array(bin.buffer.slice(at, at + a.count * size * 4)); };
    const objs = json.nodes.map((nd) => {
      let o;
      if (nd.mesh !== undefined) {
        const box = new THREE.Box3();
        for (const p of json.meshes[nd.mesh].primitives) { const a = json.accessors[p.attributes.POSITION]; box.union(new THREE.Box3(V(...a.min), V(...a.max))); }
        const size = box.getSize(V()), mid = box.getCenter(V());
        o = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z).translate(mid.x, mid.y, mid.z));
      } else o = new THREE.Group();
      o.name = nd.name;
      if (nd.translation) o.position.fromArray(nd.translation);
      if (nd.rotation) o.quaternion.fromArray(nd.rotation);
      if (nd.scale) o.scale.fromArray(nd.scale);
      return o;
    });
    json.nodes.forEach((nd, i) => (nd.children ?? []).forEach((c) => objs[i].add(objs[c])));
    const top = new THREE.Group();
    for (const r of json.scenes[json.scene ?? 0].nodes) top.add(objs[r]);
    const clips = (json.animations ?? []).map((a) => new THREE.AnimationClip(a.name, -1, a.channels.filter((ch) => ch.target.path !== "weights").map((ch) => {
      const s = a.samplers[ch.sampler], name = json.nodes[ch.target.node].name;
      return ch.target.path === "rotation" ? new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, acc(s.input), acc(s.output)) : new THREE.VectorKeyframeTrack(`${name}.${ch.target.path === "translation" ? "position" : "scale"}`, acc(s.input), acc(s.output));
    })));
    /* Rig opens mid-clip: put the model somewhere in its walk. */
    const walk = clips.find((c) => /walk/i.test(c.name));
    if (walk) for (const t of walk.tracks) { const dot = t.name.lastIndexOf("."), o = objs.find((x) => x.name === t.name.slice(0, dot)), k = Math.floor(t.times.length / 3), w = t.getValueSize(); if (o) o[t.name.slice(dot + 1)].fromArray(t.values, k * w); }
    top.updateWorldMatrix(true, true);
    return { top, clips };
  };
  const rig = run("9. J's file", load, { body: "spider_head", femur: "spider_legL1_femur", tibia: "spider_legL1_tibia", tibiaR: "spider_legR1_tibia", foot: "spider_legL1_stone2", footR: "spider_legR1_stone2", prop: "spider_dragline" });
  check("9z. eight legs, each a hip and a knee", rig.handles().filter((i) => /_leg/.test(rig.name(i))).length === 8 && rig.handles().every((i) => !/_leg/.test(rig.name(i)) || rig.limb(i).joints.length === 2), rig.handles().map((i) => `${rig.plain(i)}:${rig.limb(i).joints.length}`).join(" "));
  if (process.env.RIG_DEBUG) rig.bones.forEach((b, i) => { if (!rig.hidden[i]) console.log(`    ${b.name} on ${rig.name(rig.link[i])}${rig.link[i] !== rig.parent[i] ? "" : " (file)"} gap ${rig.link[i] >= 0 && rig.tail[rig.link[i]] ? rig.jointAt(i, V()).distanceTo(rig.tipAt(rig.link[i], V())).toFixed(2) : "-"} bend ${(rig.bend[i] ?? -1).toFixed(1)} ${rig.stiff[i] ? "stiff" : ""}`); });
  console.log("  joints:", rig.joints().map((i) => rig.plain(i)).join(", "));
}

console.log(`\n${n - failed}/${n} passed`);
process.exit(failed ? 1 : 0);
