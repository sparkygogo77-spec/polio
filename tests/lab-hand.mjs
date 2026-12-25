/**
 * LIVE-06: the light workshop (light/lab.ts) lets go of metal that is gone, and `dressHand` makes nothing new each frame
 * and draws the hand's shadow again only when the sun, the eye or something in the hand moved.
 * Runs the real lab.ts, patch.ts and daylight.ts in Node with a stand-in graphics card; other imports are empty.
 *
 *   node tests/lab-hand.mjs
 *
 * Red on base: vectors made every frame, the shadow drawn every frame, metal held for good.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as T from "three";

setFlagsFromString("--expose_gc"); const gc = runInNewContext("gc");
const at = (p) => new URL(`../src/features/models/${p}.ts`, import.meta.url).href;
const LAB = at("light/lab"), REAL = { "./patch": at("light/patch"), "../engine/daylight": at("engine/daylight") };
const compiled = Object.fromEntries([LAB, ...Object.values(REAL)].map((u) => [u, ts.transpileModule(readFileSync(new URL(u), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText]));
const names = new Set([...compiled[LAB].matchAll(/^import \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(",").map((n) => n.trim())));
const M = globalThis.__lab = { made: 0, hour: 12, T };
const STUB = { useDay: "{ getState: () => ({ hour: globalThis.__lab.hour }) }", tileArray: "() => null", Voxels: "class { built = 0; clear() { return 1; } dispose() {} }", SplitLine: "class { frame() {} free() {} }", Governor: "class { tier = 'best' }", useLab: "{ getState: () => ({ on: false }) }" };
/* three as lab.ts sees it: every vector it makes is counted, and the room round the eye needs no card */
const COUNTED = `export * from "three"; import * as T from "three"; const M = globalThis.__lab;
${["Vector2", "Vector3", "Vector4", "Quaternion", "Matrix4", "Color"].map((n) => `export class ${n} extends T.${n} { constructor(...a) { super(...a); M.made++; } }`).join("\n")}
export class PMREMGenerator { fromScene() { return { texture: new T.Texture(), dispose() {} }; } dispose() {} }`;
registerHooks({
  resolve(spec, ctx, next) {
    if (ctx.parentURL !== LAB || spec.startsWith("three/")) return next(spec, ctx);
    return { url: spec === "three" ? "stub:three" : REAL[spec] ?? "stub:any", shortCircuit: true };
  },
  load(url, ctx, next) {
    if (compiled[url]) return { format: "module", shortCircuit: true, source: compiled[url] };
    if (url === "stub:three") return { format: "module", shortCircuit: true, source: COUNTED.replaceAll('"three"', JSON.stringify(import.meta.resolve("three"))) };
    if (url === "stub:any") return { format: "module", shortCircuit: true, source: [...names].map((n) => `export const ${n} = ${STUB[n] ?? (n === n.toUpperCase() ? "\"void main() {}\"" : "undefined")};`).join("\n") };
    return next(url, ctx);
  },
});
const { LightLab } = await import(LAB);
for (const C of [T.Vector3, T.Vector4, T.Quaternion]) { const was = C.prototype.clone; C.prototype.clone = function () { M.made++; return was.call(this); }; }

const steel = () => new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ metalness: 1 }));
/** A lab whose room round the eye is drawn, and a hand scene: a gun with a loose magazine, a skinned arm, a studio light. */
function ready() {
  const shadowMap = { needsUpdate: false }, st = { renderer: { shadowMap, getContext: () => ({ getExtension: () => null }), domElement: {} }, scene: new T.Scene(), world: {}, flyer: null, shadersNow: () => true, isDirtyNow() {} };
  const lab = new LightLab(st), hand = new T.Scene(), gun = steel(), mag = steel(), bone = new T.Bone(), arm = new T.SkinnedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial()), studio = new T.DirectionalLight(0xffffff, 3), cam = new T.PerspectiveCamera();
  gun.add(mag); arm.add(bone); hand.add(gun, arm, studio);
  lab.probe(new T.Vector3(), 1000);
  const s = { st, lab, hand, gun, mag, bone, studio, cam, draws: 0, shadows: 0 };
  /** As three does: a shadow asked for is drawn, and the ask is cleared. */
  s.draw = () => { s.draws++; s.lit = studio.intensity; if (st.renderer.shadowMap.needsUpdate) { s.shadows++; lab.keyLight.shadow.map ??= { dispose() {} }; st.renderer.shadowMap.needsUpdate = false; } };
  s.frame = () => { const was = s.shadows; cam.updateMatrixWorld(); lab.dressHand(hand, cam, s.draw); return s.shadows - was; };
  return s;
}

test("200 still frames: nothing made, one shadow, the studio light back each time", () => {
  const s = ready(); assert.equal(s.frame(), 1); M.made = 0;
  for (let i = 0; i < 200; i++) assert.equal(s.frame(), 0);
  assert.equal(M.made, 0); assert.equal(s.draws, 201);
  assert.equal(s.lit, 0); assert.equal(s.studio.intensity, 3); assert.equal(s.lab.outLights.length, 0);
  assert.ok(s.gun.castShadow && s.gun.receiveShadow);
});
test("shadow flags are written only when off", () => {
  const s = ready(); s.frame(); let sets = 0;
  for (const k of ["castShadow", "receiveShadow"]) { let v = s.gun[k]; Object.defineProperty(s.gun, k, { get: () => v, set: (x) => { sets++; v = x; } }); }
  s.frame(); assert.equal(sets, 0); s.gun.receiveShadow = false; sets = 0; s.frame(); assert.equal(sets, 1); assert.equal(s.gun.receiveShadow, true);
});
test("the eye or the sun turns: drawn again once, still nothing made", () => {
  const s = ready(); s.frame(); M.made = 0;
  s.cam.rotation.y = 0.1; assert.equal(s.frame(), 1); assert.equal(s.frame(), 0);
  M.hour = 15; assert.equal(s.frame(), 1); assert.equal(s.frame(), 0); M.hour = 12;
  assert.equal(M.made, 0);
});
test("something in the hand moves while the eye is still (a reload): drawn again", () => {
  const s = ready(); s.frame();
  for (const move of [() => { s.mag.position.y -= 0.05; }, () => { s.bone.rotation.x = 0.2; }, () => { s.mag.visible = false; }, () => { s.gun.geometry = new T.BoxGeometry(2, 1, 1); }, () => { s.hand.add(steel()); }]) { move(); assert.equal(s.frame(), 1, String(move)); assert.equal(s.frame(), 0); }
});
test("another hand scene, a card that came back, a draw that failed: drawn again", () => {
  const s = ready(); s.frame();
  const other = new T.Scene().add(steel()); s.lab.dressHand(other, s.cam, s.draw); assert.equal(s.shadows, 2);
  assert.equal(s.frame(), 1); assert.equal(s.frame(), 0);
  s.st.renderer.shadowMap = { needsUpdate: false }; assert.equal(s.frame(), 1); assert.equal(s.frame(), 0);
  s.cam.rotation.y = 0.3; s.cam.updateMatrixWorld();
  assert.throws(() => s.lab.dressHand(s.hand, s.cam, () => { throw new Error("lost"); })); assert.equal(s.studio.intensity, 3);
  assert.equal(s.frame(), 1);
});
test("metal that is gone is let go, metal in use keeps its room, dispose empties the list", async () => {
  const s = ready(), kept = steel(); s.st.scene.add(kept);
  (() => { for (let i = 0; i < 20; i++) s.st.scene.add(steel()); })();
  s.lab.scan(); s.lab.scan(); assert.equal(s.lab.metal.size, 21);
  s.st.scene.remove(...s.st.scene.children.filter((o) => o !== kept));
  for (let i = 0; i < 5; i++) { await new Promise((r) => setImmediate(r)); gc(); }
  assert.equal(s.lab.metalCount(), 1);
  const was = kept.material.envMap; s.lab.voxels.built++; s.lab.probe(new T.Vector3(), 2000);
  assert.equal(s.lab.metal.size, 1); assert.notEqual(kept.material.envMap, was); assert.equal(kept.material.envMap, s.lab.probeRT.texture);
  s.lab.dispose(); assert.equal(s.lab.metal.size, 0);
});
