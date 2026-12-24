/**
 * LIVE-04: `warmUp` (stage/look.ts) walks the whole scene only when something new may need a shader: never in a browser
 * without KHR_parallel_shader_compile, and never when things only left the scene.
 * Runs the real function in Node on a real THREE scene with a stand-in renderer; look.ts's other imports are empty.
 *
 *   node tests/warm-walk.mjs
 *
 * Red on base: both cases walked every object.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";
import * as T from "three";

const LOOK = new URL("../src/features/models/stage/look.ts", import.meta.url);
const source = ts.transpileModule(readFileSync(LOOK, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText + "\nexport { warmed };"; // private in look.ts, read here
const names = new Set([...source.matchAll(/^import \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(",").map((n) => n.trim())));
registerHooks({
  resolve(spec, ctx, next) {
    if (ctx.parentURL !== LOOK.href || spec === "three") return next(spec, ctx);
    return { url: "stub:any", shortCircuit: true };
  },
  load(url, ctx, next) {
    if (url === LOOK.href) return { format: "module", shortCircuit: true, source };
    if (url === "stub:any") return { format: "module", shortCircuit: true, source: [...names].map((n) => `export const ${n} = undefined;`).join("\n") };
    return next(url, ctx);
  },
});
const { warmUp, warmed } = await import(LOOK.href);

const box = () => new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial());
/** A stage with two boxes and a lamp; `walks` counts whole-scene walks, `builds` shader builds. */
function stage(extension = true) {
  const scene = new T.Scene(), st = {
    scene, camera: new T.Camera(), root: null, guests: [], gen: null, warmKey: "", warming: 0, counts: { warmed: 0 }, isDirty: false, prepare() {}, walks: 0, builds: 0,
    renderer: { extensions: { get: (n) => n === "KHR_parallel_shader_compile" && extension ? {} : null }, compileAsync: async () => { st.builds++; } },
  };
  scene.add(box(), box(), new T.PointLight());
  const walk = scene.traverseVisible;
  scene.traverseVisible = function (f) { st.walks++; return walk.call(this, f); };
  /** One frame's check, with any build finished. */
  st.warm = async () => { const did = warmUp.call(st); await new Promise((r) => setImmediate(r)); return did; };
  return st;
}
/** Warmed once, counters back to 0. */
async function ready() { const st = stage(); assert.equal(await st.warm(), true); assert.equal(st.walks, 1); st.walks = st.builds = 0; return st; }

test("no extension: never walked, and settled after one look", async () => {
  const st = stage(false);
  assert.equal(await st.warm(), false);
  const key = st.warmKey; assert.notEqual(key, "");
  st.scene.add(box()); assert.equal(await st.warm(), false); assert.notEqual(st.warmKey, key);
  assert.equal(st.walks, 0); assert.equal(st.builds, 0);
});
test("something left: the key moves on with no walk", async () => {
  const st = await ready(), key = st.warmKey;
  st.scene.remove(st.scene.children[0]);
  assert.equal(await st.warm(), false);
  assert.notEqual(st.warmKey, key); assert.equal(st.walks, 0); assert.equal(st.builds, 0);
  st.scene.remove(st.scene.children[0]);
  assert.equal(await st.warm(), false); assert.equal(st.walks, 0);
});
test("something new after that is still built", async () => {
  const st = await ready();
  st.scene.remove(st.scene.children[0]); await st.warm();
  st.scene.add(box());
  assert.equal(await st.warm(), true); assert.equal(st.walks, 1); assert.equal(st.builds, 1);
});
test("two left and a new one came in the same frame: built", async () => {
  const st = await ready();
  st.scene.remove(st.scene.children[0], st.scene.children[1]); st.scene.add(box());
  assert.equal(await st.warm(), true); assert.equal(st.builds, 1);
});
test("a lamp left: every shader counts the lamps, so built", async () => {
  const st = await ready();
  st.scene.remove(st.scene.children[2]);
  assert.equal(await st.warm(), true); assert.equal(st.builds, 1);
});
test("a group with a lamp deep inside left: walked, built with one lamp fewer, and let go", async () => {
  const st = await ready(), group = new T.Group(), inner = new T.Group();
  inner.add(new T.PointLight()); group.add(box(), inner); st.scene.add(group);
  let lamps = -1; const build = st.renderer.compileAsync;
  st.renderer.compileAsync = (scene) => { lamps = 0; scene.traverseVisible((o) => { if (o.isLight) lamps++; }); st.walks--; return build(); };
  assert.equal(await st.warm(), true); assert.equal(lamps, 2);
  const looks = warmed.get(st.scene), lamp = st.scene.children[2];
  assert.equal(looks.lights, 2); assert.deepEqual([...looks.lightKids], [lamp, group]);
  st.walks = st.builds = 0;
  st.scene.remove(st.scene.children[0]); // a plain box: still no walk
  assert.equal(await st.warm(), false); assert.equal(st.walks, 0);
  st.scene.remove(group);
  assert.equal(await st.warm(), true);
  assert.equal(st.walks, 1); assert.equal(st.builds, 1); assert.equal(lamps, 1);
  assert.equal(looks.lights, 1); assert.deepEqual([...looks.lightKids], [lamp]);
});
test("a lamp came back as two boxes left: built", async () => {
  for (const wrap of [false, true]) {
    const st = await ready(); let lamp = st.scene.children[2];
    if (wrap) { st.scene.remove(lamp); lamp = new T.Group().add(lamp); st.scene.add(lamp); st.warmKey = ""; await st.warm(); }
    st.scene.remove(lamp); assert.equal(await st.warm(), true);
    st.builds = 0;
    st.scene.remove(...st.scene.children); st.scene.add(lamp);
    assert.equal(await st.warm(), true); assert.equal(st.builds, 1);
  }
});
test("the graphics card came back (key cleared): built again", async () => {
  const st = await ready(); st.warmKey = "";
  assert.equal(await st.warm(), true); assert.equal(st.builds, 1);
});
