// Covers: src/features/creatures/guest.ts
// 🧍 C127: no brown trunk through Boris / the Vesper Regent; real climbers keep theirs, beside them.
// Run with node tests/boris-pillar-fix.mjs. No server or GPU needed.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event {};
/* The real guest, its made moves and its mind; only the file reader and the Helper's model list are stood in for. */
registerHooks({
  load(url, context, next) {
    if (url.endsWith(".json")) return { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true };
    if (!url.startsWith("file:") || !url.endsWith(".ts")) return next(url, context);
    return { format: "module", shortCircuit: true, source: ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText };
  },
  resolve(name, context, next) {
    if (name === "./light") return next("data:text/javascript,export const loadBody=(l,u)=>globalThis.__body(u)", context);
    if (name === "@/features/agents/coordpanel/files/data") return next("data:text/javascript,export const useModelList={getState:()=>({list:{projects:[]}})},readModelList=async()=>{}", context);
    if (name.startsWith("@/")) name = new URL("../src/" + name.slice(2), import.meta.url).href;
    if ((name.startsWith(".") || name.startsWith("file:")) && !/\.\w+$/.test(name)) {
      try { return next(name + ".ts", context); } catch { return next(name + ".tsx", context); }
    }
    return next(name, context);
  },
});
const { sceneOf, Scenery, Guest } = await import("../src/features/creatures/guest.ts");
let n = 0;
const ok = (what, cond, more = "") => { assert.ok(cond, `${what} ${more}`); console.log(`ok ${++n}. ${what}`); };

/* ── sceneOf ── */
const VESPER = "Boris mob_vesper_regent_playerskin_v2.glb";
for (const c of ["walk", "attack", "cast", "idle", "made_climb", "climb", "wall_lean", "hang"]) assert.equal(sceneOf(c, VESPER), "land", c);
ok("no Vesper Regent clip, made or real, asks for a set piece", true);
assert.equal(sceneOf("made_climb", "tiger_t1.glb"), "land");
assert.equal(sceneOf("made_swim", VESPER), "water");
ok("a made climb asks for none on any creature; a made swim is still a swim", true);
for (const [c, want] of [["orangutan_climb", "tree"], ["rub_tree", "tree"], ["spider_floor_to_wall", "wall"], ["spider_ceiling_walk", "ceiling"], ["orangutan_brachiate_hang", "ceiling"], ["mega_swim", "water"]]) assert.equal(sceneOf(c, "creature.glb"), want, c);
ok("real climbers' clips keep their tree, wall and ceiling", true);
for (const c of ["titanoboa_swallow", "change_stance", "street_walk"]) assert.equal(sceneOf(c), "land", c);
ok("swallow, change and street are not wall, hang and tree", true);

/* ── Scenery ── */
const flat = () => 0;
const make = () => {
  const world = new THREE.Scene(), root = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.5), new THREE.MeshBasicMaterial());
  root.position.set(5, 1, -3); root.add(body); world.add(root);
  return { world, root, body };
};
const pieces = (w) => { const out = []; w.traverse((o) => { if (o.name === "groundup_scenery") out.push(o); }); return out; };
const shown = (w) => pieces(w).filter((o) => o.visible).length;
{
  const { world, root, body } = make(), s = new Scenery();
  s.show("land", root, body, [], flat, 0);
  assert.equal(pieces(world).length, 0);
  for (const h of [0, 0.7, Math.PI / 2, 2.5, -1.2]) {
    root.rotation.y = h;
    s.show("tree", root, body, [], flat, h);
    const m = pieces(world)[0];
    world.updateMatrixWorld(true);
    /* in the trunk's own frame, the middle of the body is outside it */
    const p = m.worldToLocal(new THREE.Vector3(5, 1, -3)), away = Math.hypot(m.position.x - 5, m.position.z + 3);
    assert.ok(m.visible && Math.max(Math.abs(p.x), Math.abs(p.z)) > 0.5, `through the middle at heading ${h}`);
    assert.ok(away - m.scale.x / 2 >= 0.49 && away < 2.5, `heading ${h}: ${away} away`);
    assert.ok(Math.abs(m.position.y - m.scale.y / 2) < 1e-6, "stands on the ground");
  }
  ok("a trunk stands close beside the body at every heading, never through it", true);
  s.show("land", root, body, [], flat, 0); assert.equal(shown(world), 0);
  s.show("wall", root, body, [], flat, 0); assert.equal(shown(world), 1);
  s.hide(); assert.equal(shown(world), 0); assert.equal(s.kind, "land");
  s.show("ceiling", root, body, [], flat, 0); assert.equal(shown(world), 1);
  body.visible = false; s.show("tree", root, body, [], flat, 0); assert.equal(shown(world), 0);
  body.visible = true; s.show("tree", root, body, [], flat, 0);
  ok("it hides on a ground clip, on hide(), and when no body is drawn; one mesh is reused", pieces(world).length === 1);
  const m = pieces(world)[0]; let freed = 0;
  m.geometry.addEventListener("dispose", () => freed++); m.material.addEventListener("dispose", () => freed++);
  s.dispose(); s.dispose();
  ok("dispose takes it out of the world and frees its shape and paint once", freed === 2 && pieces(world).length === 0);
}

/* ── A real guest: the Vesper Regent's own file when it is on this computer (pictures left out), else the same rig. ── */
const FILE = "C:/Users/Josh/Documents/LanternLive/c113-doom-skin/mob_vesper_regent_playerskin_v2.glb";
const rig = (names) => {
  const scene = new THREE.Group(), root = new THREE.Group(); root.name = "root"; scene.add(root);
  for (const [name, x, y, w, h] of [["head", 0, 1.75, 0.5, 0.5], ["body", 0, 1.1, 0.5, 0.75], ["arm_l", 0.37, 1.1, 0.25, 0.75], ["arm_r", -0.37, 1.1, 0.25, 0.75], ["leg_l", 0.13, 0.37, 0.25, 0.75], ["leg_r", -0.13, 0.37, 0.25, 0.75]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), new THREE.MeshStandardMaterial()); m.name = name; m.position.set(x, y, 0); root.add(m);
  }
  return { scene, animations: names.map((c) => new THREE.AnimationClip(c, 1, [new THREE.QuaternionKeyframeTrack("arm_l.quaternion", [0, 0.5, 1], [0, 0, 0, 1, 0.2, 0, 0, 0.98, 0, 0, 0, 1])])) };
};
const readVesper = async () => {
  if (!existsSync(FILE)) return rig(["walk", "attack", "cast", "idle"]);
  const b = readFileSync(FILE), len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len));
  delete j.materials; delete j.textures; delete j.images; delete j.samplers;
  for (const m of j.meshes) for (const p of m.primitives) delete p.material;
  j.buffers[0].uri = "data:application/octet-stream;base64," + b.subarray(28 + len, 28 + len + b.readUInt32LE(20 + len)).toString("base64");
  return new GLTFLoader().parseAsync(JSON.stringify(j), "");
};
globalThis.__body = (u) => (/vesper/.test(u) ? readVesper() : Promise.resolve(rig(["ape_walk", "ape_idle", "ape_climb"])));
console.log(existsSync(FILE) ? "(the real Vesper Regent file)" : "(a stand-in rig: the file is not on this computer)");
const spawn = async (id, name, url) => { const g = await Guest.load(id, name, url, { floor: true, y: 0 }), world = new THREE.Scene(); world.add(g.root); return { g, world }; };
const run = (g, world, secs) => { let most = 0; for (let i = 0; i < secs * 20; i++) { g.step(0.05, flat); most = Math.max(most, shown(world)); } return most; };

{
  let made = false, most = 0; const did = new Set();
  for (const id of ["boris", "vesper-2", "vesper-3", "vesper-4"]) {
    const { g, world } = await spawn(id, "Boris", "http://x/m?path=c113-doom-skin%2Fmob_vesper_regent_playerskin_v2.glb");
    made ||= g.clips.some((c) => c.name === "made_climb");
    const r = g.roles();
    assert.ok(![...r.rests, ...r.acts, ...r.moves].includes("made_climb"), "made_climb is picked by itself: " + JSON.stringify(r));
    for (let k = 0; k < 60; k++) { most = Math.max(most, run(g, world, 2)); did.add(g.stateNow().doing); }
    for (const c of g.clips.map((x) => x.name)) { g.play(c); most = Math.max(most, run(g, world, 0.5)); g.hold(c); most = Math.max(most, run(g, world, 0.5)); g.letLive(); }
    g.dispose();
  }
  ok("Boris is still given the made climb for the pane, but never picks it himself", made && !did.has("made_climb"), [...did].join());
  ok("no pillar in 8 minutes of his own life, nor in any clip pressed or held", most === 0);
}
{
  const { g, world } = await spawn("ape", "ape", "http://x/m?path=ape_r1.glb");
  g.hold("ape_climb"); run(g, world, 0.5); assert.equal(shown(world), 1, "a real climber has its trunk");
  g.hold("ape_idle"); assert.equal(shown(world), 0, "gone at once on a swap");
  ok("a real climber gets a trunk, gone the moment the clip is swapped", true);
  g.hold("ape_climb"); run(g, world, 0.5); assert.equal(shown(world), 1);
  g.doScene("fall"); g.step(0.05, flat); assert.equal(shown(world), 0, "falling");
  g.revive(); g.hold("ape_climb"); run(g, world, 0.5); assert.equal(shown(world), 1);
  g.doScene("die"); assert.equal(shown(world), 0, "dead"); g.step(0.05, flat); assert.equal(shown(world), 0, "dead, a frame on");
  ok("gone at once when it falls or dies", true);
  g.dispose(); assert.equal(pieces(world).length, 0);
  const b = await spawn("ape2", "ape", "http://x/m?path=ape_r1.glb");
  b.g.hold("ape_climb"); run(b.g, b.world, 0.5); assert.equal(shown(b.world), 1); b.g.dispose();
  ok("taking the creature away takes its trunk too", pieces(b.world).length === 0);
}
console.log(`boris-pillar-fix: all ${n} passed`);
process.exit(0);
