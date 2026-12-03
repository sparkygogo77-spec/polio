#!/usr/bin/env node
/**
 * 🦴 RIGBENCH: the rig itself (no browser, no server).
 *
 * J (3 Dec 2026): "create rigging software … the model viewer sandbox we have now should be our rigging workspace,
 * make it full fledged but as comprehensive and intuitive as any beginner would want it to be".
 *
 * Covers: src/features/rig/rigCore.ts, src/features/rig/glbTake.ts, helper/server/takes.ts
 *
 *   1. select a bone, turn it: the mesh's points on that bone follow, the others stay;
 *   2. Mirror: turning the left arm turns the right arm as its mirror image; plain names read well;
 *   3. reach: a foot target moves the leg (the foot arrives; the thigh and shin turned; the hip did not);
 *   4. joint limits hold a turn and a reach inside them;
 *   5. undo restores the pose, redo brings it back; Reset puts one bone back to rest;
 *   6. keys become a clip: only the moved bones are written, and the pose between two keys is the blend;
 *   7. the brush: points near the dab follow the bone more, weights still add up to 1, undo restores them;
 *   8. a take is the same .glb with one more clip: older parts untouched, readable again, a taken name gets a number;
 *   9. the Helper writes the take as a new file beside the model and never over one that is there.
 *
 *   node tests/rigbench.mjs
 */
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as THREE from "three";
import { Rig, mirrorName, plainName, sideOf } from "../src/features/rig/rigCore.ts";
import { addClip, readGlb, writeGlb, nodesFor, setScales, takeName } from "../src/features/rig/glbTake.ts";
import { saveTake } from "../helper/server/takes.ts";

let failed = 0, n = 0;
const check = (name, ok, more = "") => { n++; if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${more ? `  (${more})` : ""}`); };
const near = (a, b, eps = 1e-3) => Math.abs(a - b) <= eps;

/** A small body: hips, spine, head, two arms (2 bones each), two legs (thigh, shin, foot); one skinned strip a bone. */
function body() {
  const B = (name, x, y, z, parent) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent?.add(b); return b; };
  const hips = B("hips", 0, 1, 0);
  const spine = B("spine", 0, 0.3, 0, hips), neck = B("neck", 0, 0.3, 0, spine), head = B("head", 0, 0.15, 0, neck);
  const armL = B("upper_arm.L", 0.2, 0.25, 0, spine), foreL = B("forearm.L", 0.3, 0, 0, armL), handL = B("hand.L", 0.3, 0, 0, foreL);
  const armR = B("upper_arm.R", -0.2, 0.25, 0, spine), foreR = B("forearm.R", -0.3, 0, 0, armR), handR = B("hand.R", -0.3, 0, 0, foreR);
  const thighL = B("thigh.L", 0.1, 0, 0, hips), shinL = B("shin.L", 0, -0.5, 0.02, thighL), footL = B("foot.L", 0, -0.5, -0.02, shinL);
  const thighR = B("thigh.R", -0.1, 0, 0, hips), shinR = B("shin.R", 0, -0.5, 0.02, thighR), footR = B("foot.R", 0, -0.5, -0.02, shinR);
  const bones = [hips, spine, neck, head, armL, foreL, handL, armR, foreR, handR, thighL, shinL, footL, thighR, shinR, footR];
  const root = new THREE.Group();
  root.add(hips);
  root.updateWorldMatrix(true, true);
  /* One point at each bone, fully on that bone; and one half way down each bone, shared with its parent. */
  const pos = [], idx = [], wts = [];
  bones.forEach((b, i) => {
    const p = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
    pos.push(p.x, p.y, p.z); idx.push(i, 0, 0, 0); wts.push(1, 0, 0, 0);
    const pi = bones.indexOf(b.parent);
    if (pi >= 0) { const q = new THREE.Vector3().setFromMatrixPosition(b.parent.matrixWorld).lerp(p, 0.5); pos.push(q.x, q.y, q.z); idx.push(pi, i, 0, 0); wts.push(0.7, 0.3, 0, 0); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(wts, 4));
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(bones));
  return { root, mesh, bones };
}
const worldOf = (o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
const pointOn = (rig, mesh, v) => { const p = rig.posed(mesh); return new THREE.Vector3(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); };

/* 1 */
{
  const { root, mesh } = body();
  const rig = new Rig(root);
  const arm = rig.indexOf("upper_arm.L"), hand = rig.indexOf("hand.L"), footR = rig.indexOf("foot.R");
  rig.mirror = false;
  /* The point that sits on the hand: find it by place. */
  const handAt = worldOf(rig.bones[hand]);
  const before = rig.posed(mesh);
  let hv = -1, fv = -1;
  const footAt = worldOf(rig.bones[footR]);
  for (let v = 0; v < before.length / 3; v++) {
    const p = new THREE.Vector3(before[v * 3], before[v * 3 + 1], before[v * 3 + 2]);
    if (p.distanceTo(handAt) < 1e-5) hv = v;
    if (p.distanceTo(footAt) < 1e-5) fv = v;
  }
  rig.selected = arm;
  rig.begin(); rig.turn(arm, 0, 0, 90); rig.commit("Turn");
  const handNow = pointOn(rig, mesh, hv), footNow = pointOn(rig, mesh, fv);
  check("1 a turned bone carries its part of the mesh", handNow.distanceTo(handAt) > 0.5 && near(handNow.distanceTo(worldOf(rig.bones[hand])), 0, 1e-4), `hand moved ${handNow.distanceTo(handAt).toFixed(2)}`);
  check("1 the rest of the mesh stays", near(footNow.distanceTo(footAt), 0, 1e-5));
  check("1 the bone reads as turned 90 degrees", near(rig.turned(arm)[2], 90, 0.01));
}

/* 2 */
{
  const { root } = body();
  const rig = new Rig(root);
  const armL = rig.indexOf("upper_arm.L"), handL = rig.bones[rig.indexOf("hand.L")], handR = rig.bones[rig.indexOf("hand.R")];
  check("2 twins are found by name", rig.twin[armL] === rig.indexOf("upper_arm.R") && rig.twin[rig.indexOf("hips")] === -1 && rig.mirrorAxis === 0);
  rig.begin(); rig.turn(armL, 20, 35, 60); rig.commit("Turn");
  const l = worldOf(handL), r = worldOf(handR);
  check("2 Mirror poses the other side as the mirror image", near(l.x, -r.x) && near(l.y, r.y) && near(l.z, r.z), `L ${l.toArray().map((v) => v.toFixed(2))} R ${r.toArray().map((v) => v.toFixed(2))}`);
  check("2 names: sides and plain words", mirrorName("Leg_L") === "Leg_R" && mirrorName("LeftArm") === "RightArm" && mirrorName("L_hand") === "R_hand" && mirrorName("thigh.l.001") === "thigh.r.001" && mirrorName("spine") === null
    && sideOf("foot.R") === "R" && plainName("DEF-upper_arm.L") === "Left upper arm" && plainName("mixamorig:RightForeArm") === "Right fore arm" && plainName("spine.001") === "Spine 001");
}

/* 3 and 4 */
{
  const { root } = body();
  const rig = new Rig(root);
  rig.mirror = false;
  const foot = rig.indexOf("foot.L"), thigh = rig.indexOf("thigh.L"), shin = rig.indexOf("shin.L"), hips = rig.indexOf("hips");
  const start = worldOf(rig.bones[foot]);
  const target = start.clone().add(new THREE.Vector3(0.1, 0.35, 0.3));
  check("3 a foot's reach bends the thigh and shin", JSON.stringify(rig.chain(foot)) === JSON.stringify([shin, thigh]) && rig.handles().includes(foot) && rig.handles().includes(rig.indexOf("head")));
  rig.begin();
  const left = rig.reach(foot, target);
  rig.commit("Reach");
  const now = worldOf(rig.bones[foot]);
  check("3 the foot arrives at its target", left < 0.01 && now.distanceTo(target) < 0.01, `left ${left.toFixed(4)}`);
  const moved = (i) => Math.max(...rig.turned(i).map(Math.abs));
  check("3 the leg turned, the hips did not", moved(thigh) > 1 && moved(shin) > 1 && moved(hips) < 1e-6);
  /* 4 */
  rig.resetAll();
  rig.setLimit(shin, { min: [-10, -10, -10], max: [10, 10, 10] });
  rig.setLimit(thigh, { min: [-10, -10, -10], max: [10, 10, 10] });
  const far = rig.reach(foot, target);
  check("4 limits hold a reach", moved(shin) <= 10.01 && moved(thigh) <= 10.01 && far > 0.05, `shin ${moved(shin).toFixed(1)}, thigh ${moved(thigh).toFixed(1)}, short by ${far.toFixed(2)}`);
  rig.setTurned(shin, 80, 0, 0);
  check("4 limits hold a turn", near(rig.turned(shin)[0], 10, 0.01));
  rig.limitsOn = false;
  rig.setTurned(shin, 80, 0, 0);
  check("4 limits off: free again", near(rig.turned(shin)[0], 80, 0.01));
}

/* 5 */
{
  const { root } = body();
  const rig = new Rig(root);
  const arm = rig.indexOf("upper_arm.L"), head = rig.indexOf("head");
  const rest = rig.snapshot();
  rig.begin(); rig.turn(arm, 0, 0, 45); rig.commit("Turn left upper arm");
  rig.begin(); rig.turn(head, 30, 0, 0); rig.commit("Turn head");
  const posed = rig.snapshot();
  check("5 undo names the step and restores the pose", rig.undo() === "Turn head" && rig.undo() === "Turn left upper arm" && rig.snapshot().every((v, i) => near(v, rest[i], 1e-6)) && rig.undo() === null);
  rig.redo(); rig.redo();
  check("5 redo brings it back", rig.snapshot().every((v, i) => near(v, posed[i], 1e-6)) && rig.redo() === null);
  rig.resetBone(arm);
  check("5 Reset puts one bone (and its twin) back, the others stay", Math.max(...rig.turned(arm).map(Math.abs)) < 1e-4 && Math.max(...rig.turned(rig.twin[arm]).map(Math.abs)) < 1e-4 && near(rig.turned(head)[0], 30, 0.01));
  rig.undo();
  check("5 Reset is one step to undo", near(rig.turned(arm)[2], 45, 0.01));
}

/* 6 */
let clipOf;
{
  const { root } = body();
  const rig = new Rig(root);
  rig.mirror = false;
  const arm = rig.indexOf("upper_arm.L");
  rig.setKey(0);
  rig.begin(); rig.turn(arm, 0, 0, 80); rig.commit("Turn");
  rig.setKey(1);
  const c = rig.clip("Wave");
  check("6 the clip writes only the bone that moved", c.tracks.length === 1 && c.tracks[0].bone === arm && c.tracks[0].path === "rotation" && near(c.duration, 1) && c.tracks[0].values.length === 8);
  rig.show(0.5);
  check("6 between two keys the pose is the blend", near(rig.turned(arm)[2], 40, 0.05), `${rig.turned(arm)[2].toFixed(1)} of 80`);
  const three = rig.threeClip("Wave");
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(three).play();
  mixer.setTime(1 - 1e-4);
  root.updateWorldMatrix(true, true);
  check("6 three plays the clip to the same pose", near(rig.turned(arm)[2], 80, 0.1));
  rig.undo(); rig.undo();
  check("6 a key is a step to undo", rig.keys.length === 1);
  rig.redo(); rig.redo();
  clipOf = { rig, clip: rig.clip("Wave") };
}

/* 7 */
{
  const { root, mesh } = body();
  const rig = new Rig(root);
  const fore = rig.indexOf("forearm.L"), arm = rig.indexOf("upper_arm.L");
  const at = worldOf(rig.bones[arm]);
  const sum = () => { const w = mesh.geometry.attributes.skinWeight; let worst = 0; for (let v = 0; v < w.count; v++) worst = Math.max(worst, Math.abs(w.getX(v) + w.getY(v) + w.getZ(v) + w.getW(v) - 1)); return worst; };
  const before = rig.weights(mesh, fore).slice();
  const stroke = rig.beginStroke(mesh);
  const changed = rig.paint(mesh, fore, at, 0.1, 0.5);
  rig.endStroke(stroke);
  const after = rig.weights(mesh, fore);
  const grew = [...after].filter((w, v) => w > before[v] + 0.1).length;
  check("7 the brush makes nearby points follow the bone more", changed >= 1 && grew >= 1 && grew === changed, `${changed} points`);
  check("7 weights still add up to 1", sum() < 1e-5);
  rig.paint(mesh, fore, at, 0.1, -1);
  check("7 the brush takes weight away too", [...rig.weights(mesh, fore)].every((w, v) => w <= before[v] + 1e-6) && sum() < 1e-5);
  rig.undo();
  check("7 undo restores the stroke", [...rig.weights(mesh, fore)].every((w, v) => near(w, before[v], 1e-6)));
}

/* 8 and 9 */
{
  const { rig, clip } = clipOf;
  /* A tiny .glb with the same bone names, a skin, one older clip and some numbers that must not change. */
  const old = new Uint8Array(32).map((_, i) => i * 7 + 1);
  const json = {
    asset: { version: "2.0" },
    nodes: [{ name: "Body" }, ...rig.bones.map((b) => ({ name: b.name }))],
    skins: [{ joints: rig.bones.map((_, i) => i + 1) }],
    buffers: [{ byteLength: 32 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 16 }, { buffer: 0, byteOffset: 16, byteLength: 16 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 1, type: "SCALAR", min: [0], max: [0] }, { bufferView: 1, componentType: 5126, count: 1, type: "VEC4" }],
    animations: [{ name: "Wave", channels: [{ sampler: 0, target: { node: 1, path: "rotation" } }], samplers: [{ input: 0, output: 1 }] }],
  };
  const src = writeGlb(json, old);
  /* three's names: the dot goes ("upper_arm.L" is "upper_armL" in the viewer). */
  const names = rig.bones.map((b) => b.name.replace(/\./g, ""));
  const nodes = nodesFor(json, names);
  check("8 bones find their nodes in the file by three's names", nodes.every((v, i) => v === i + 1) && nodesFor(json, ["nope"])[0] === -1);
  const out = addClip(src, "Wave", clip.tracks.map((t) => ({ node: nodes[t.bone], path: t.path, times: t.times, values: t.values })));
  const back = readGlb(out.glb);
  const a = back.json.animations[1], acc = back.json.accessors, bv = back.json.bufferViews;
  const outAcc = acc[a.samplers[0].output], outView = bv[outAcc.bufferView];
  const values = new Float32Array(back.bin.slice(outView.byteOffset, outView.byteOffset + outView.byteLength).buffer);
  check("8 the take has one more clip, under a free name", back.json.animations.length === 2 && out.name === "Wave 2" && a.name === "Wave 2" && out.written === 1);
  check("8 the clip points at the bone and carries its turn", a.channels[0].target.node === nodes[clip.tracks[0].bone] && a.channels[0].target.path === "rotation" && outAcc.type === "VEC4" && outAcc.count === 2 && [...values].every((v, i) => near(v, clip.tracks[0].values[i], 1e-6))
    && near(acc[a.samplers[0].input].max[0], 1) && back.json.buffers[0].byteLength === back.bin.length && outView.byteOffset % 4 === 0);
  check("8 everything older in the file is untouched", back.bin.slice(0, 32).every((v, i) => v === old[i]) && JSON.stringify(back.json.animations[0]) === JSON.stringify(json.animations[0]) && JSON.stringify(back.json.nodes) === JSON.stringify(json.nodes));
  let threw = false;
  try { addClip(src, "Empty", []); } catch { threw = true; }
  check("8 an empty clip is refused with a reason", threw && takeName("kraken.glb", 1) === "kraken.rig-01.glb" && takeName("kraken.rig-03.glb", 4) === "kraken.rig-04.glb" && takeName("mob.blend", 12) === "mob.rig-12.glb");

  /* 9 */
  const dir = mkdtempSync(join(tmpdir(), "rigbench-"));
  const model = join(dir, "kraken.glb");
  writeFileSync(model, Buffer.from(src));
  const first = saveTake(model, Buffer.from(out.glb));
  const second = saveTake(model, Buffer.from(out.glb));
  check("9 the Helper writes a new take beside the model", first.ok && first.name === "kraken.rig-01.glb" && existsSync(join(dir, "kraken.rig-01.glb")) && readFileSync(join(dir, "kraken.rig-01.glb")).length === out.glb.byteLength);
  check("9 a second save is a second file; the model itself is never written", second.ok && second.name === "kraken.rig-02.glb" && readdirSync(dir).length === 3 && readFileSync(model).equals(Buffer.from(src)));
  const bad = saveTake(model, Buffer.from("not a model"));
  const gone = saveTake(join(dir, "nope.glb"), Buffer.from(out.glb));
  check("9 what is not a .glb, or has no model beside it, is refused", !bad.ok && !gone.ok && readdirSync(dir).length === 3);
  const again = saveTake(join(dir, "kraken.rig-01.glb"), Buffer.from(out.glb));
  check("9 a take of a take is numbered on, not nested", again.ok && again.name === "kraken.rig-03.glb");
}

/* 10: J's block creatures have no skeleton: their parts are the bones. */
{
  const root = new THREE.Group();
  const part = (name, x, y, z, parent) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial()); m.name = name + "_mesh"; g.add(m); return g; };
  const body = part("body", 0, 1, 0, root);
  const legL = part("leg_L", 0.3, 0, 0, body), shinL = part("shin_L", 0.4, 0, 0, legL), tipL = part("tip_L", 0.4, 0, 0, shinL);
  const legR = part("leg_R", -0.3, 0, 0, body), shinR = part("shin_R", -0.4, 0, 0, legR), tipR = part("tip_R", -0.4, 0, 0, shinR);
  root.updateWorldMatrix(true, true);
  const rig = new Rig(root);
  check("10 a model with no skeleton: its parts are the bones (a part's own mesh is not one)", rig.kind === "parts" && rig.count === 7 && rig.twin[rig.indexOf("leg_L")] === rig.indexOf("leg_R") && rig.parent[rig.indexOf("shin_L")] === rig.indexOf("leg_L"), `${rig.count} parts`);
  const before = worldOf(tipL.children[0]);
  rig.begin(); rig.turn(rig.indexOf("leg_L"), 0, 0, 50); rig.commit("Turn");
  const l = worldOf(tipL.children[0]), r = worldOf(tipR.children[0]);
  check("10 turning a part carries what hangs on it, and its twin mirrors", l.distanceTo(before) > 0.3 && near(l.x, -r.x) && near(l.y, r.y) && near(l.z, r.z));
  rig.mirror = false;
  const target = worldOf(tipL).add(new THREE.Vector3(-0.2, -0.2, 0.2));
  rig.begin();
  const left = rig.reach(rig.indexOf("tip_L"), target);
  rig.commit("Reach");
  check("10 reach bends a leg of parts", left < 0.01 && rig.handles().includes(rig.indexOf("tip_L")), `left ${left.toFixed(4)}`);
  rig.setKey(0);
  const c = rig.clip("Step");
  check("10 the clip names the parts that moved", c.tracks.length >= 2 && c.tracks.every((t) => /_L$|_R$/.test(rig.name(t.bone))));
  rig.undo(); rig.undo(); rig.undo();
  check("10 undo walks all the way back", worldOf(tipL.children[0]).distanceTo(before) < 1e-6);
  void shinR; void legR; void shinL;

  /* 11: J, 3 Dec: "I should be able to resize any part of a model here once im done, ITS HITBOX SHOULD MATCH". */
  rig.mirror = true;
  const leg = rig.indexOf("leg_L"), twin = rig.indexOf("leg_R"), bodyI = rig.indexOf("body");
  const hit0 = rig.hitboxes();
  const tip0 = worldOf(tipL);
  rig.begin(); rig.setSized(leg, 2); rig.commit("Resize left leg");
  const hit1 = rig.hitboxes();
  check("11 a part resizes, with what hangs on it, and its twin with it", near(rig.sized(leg)[0], 2) && near(rig.sized(twin)[1], 2) && worldOf(tipL).distanceTo(worldOf(legL)) > tip0.distanceTo(worldOf(legL)) * 1.9 && rig.resized().length === 2);
  check("11 the hitbox matches: the resized part's capsule is twice as thick, the body's is as it was", near(hit1[leg].radius, hit0[leg].radius * 2, 1e-4) && near(hit1[twin].radius, hit0[twin].radius * 2, 1e-4) && near(hit1[bodyI].radius, hit0[bodyI].radius, 1e-6)
    && hit1[leg].name === "leg_L" && hit1[leg].parent === bodyI && hit1.length === rig.count, `leg radius ${hit0[leg].radius.toFixed(3)} to ${hit1[leg].radius.toFixed(3)}`);
  const shinHit0 = hit0[rig.indexOf("shin_L")], shinHit1 = hit1[rig.indexOf("shin_L")];
  check("11 what hangs on a resized part has a bigger hitbox too, further out", near(shinHit1.radius, shinHit0.radius * 2, 1e-4) && Math.abs(shinHit1.a[0]) > Math.abs(shinHit0.a[0]) + 0.3);
  const json = { asset: { version: "2.0" }, nodes: [{ name: "root" }, ...rig.bones.map((b) => ({ name: b.name, translation: [0, 0, 0] })), { name: "flat", matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }], buffers: [{ byteLength: 4 }] };
  const nodes = nodesFor(json, rig.bones.map((b) => b.name));
  const out = setScales(writeGlb(json, new Uint8Array([1, 2, 3, 4])), [...rig.resized().map((s) => ({ node: nodes[s.bone], scale: s.scale })), { node: json.nodes.length - 1, scale: [2, 2, 2] }]);
  const back = readGlb(out.glb);
  check("11 a saved take keeps the new sizes in the file; a node it cannot size is counted, not broken", out.written === 2 && out.skipped === 1 && JSON.stringify(back.json.nodes[nodes[leg]].scale) === "[2,2,2]" && !back.json.nodes[nodes[bodyI]].scale && back.bin.slice(0, 4).join() === "1,2,3,4" && !back.json.nodes[json.nodes.length - 1].scale);
  rig.undo();
  check("11 undo puts the size back", near(rig.sized(leg)[0], 1) && near(rig.sized(twin)[0], 1) && near(rig.hitboxes()[leg].radius, hit0[leg].radius, 1e-6));
}

console.log(`\n${n - failed}/${n} passed`);
process.exit(failed ? 1 : 0);
