/**
 * LIVE-05: `oneWorld` (stage/places.ts) hands out one World object while the drawn world and the villager stay the same,
 * and `clearCamera` (stage/camclear.ts) asks for it once a frame, not once a step along its line.
 * Runs both real files and the real world.ts in Node on a small stand-in stage; their other imports are empty.
 *
 *   node tests/oneworld-cache.mjs
 *
 * Red on base: every ask made a new World (four functions and an object) and the camera asked at every half block.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as T from "three";

const SRC = new URL("../src/features/", import.meta.url).href;
const PLACES = SRC + "models/stage/places.ts", CAM = SRC + "models/stage/camclear.ts", REAL = [PLACES, CAM];
const compiled = Object.fromEntries(REAL.map((u) => [u, ts.transpileModule(readFileSync(fileURLToPath(u), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText]));
const names = new Set(Object.values(compiled).flatMap((s) => [...s.matchAll(/^import \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(",").map((n) => n.trim().split(" as ")[0]))));
registerHooks({
  resolve(spec, ctx, next) {
    if (REAL.includes(ctx.parentURL) && spec !== "three") return spec === "@/features/world/world" ? next(SRC + "world/world.ts", ctx) : { url: "stub:any", shortCircuit: true };
    if (spec.startsWith("@/features/")) spec = SRC + spec.slice(11);
    else if (spec.startsWith(".") && ctx.parentURL?.startsWith(SRC)) spec = new URL(spec, ctx.parentURL).href;
    if (spec.startsWith(SRC) && !existsSync(fileURLToPath(spec))) spec += ".ts";
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (compiled[url]) return { format: "module", shortCircuit: true, source: compiled[url] };
    if (url === "stub:any") return { format: "module", shortCircuit: true, source: `export const GenWorld = class {}, PlaceWorld = class {}; export default {};\n${[...names].filter((n) => n && !["GenWorld", "PlaceWorld"].includes(n)).map((n) => `export const ${n} = undefined;`).join("\n")}` };
    return next(url, ctx);
  },
});
const P = await import(PLACES), C = await import(CAM);

/** Ground at 0, open air over it. */
const flat = () => ({ kind: "land", seed: 7, heightAt: () => 0, waterAt: () => null, fillAt: (x, y) => (y < 0 ? "solid" : "air"), blockAt: (x, y) => (y < 0 ? "dirt" : "air"), solid: (x, y) => y < 0 });
/** A villager whose house is the cells in `walls` ("x,y,z"). */
const villager = (...walls) => ({ walls: new Set(walls), get hasHouse() { return this.walls.size > 0; }, wallAt(x, y, z) { return this.walls.has([x, y, z].map(Math.floor).join()); }, roofAt: () => null });
function stage(own) {
  const st = { world: {}, gen: null, person: null, flyer: null, follow: null, camera: new T.PerspectiveCamera(), controls: { target: new T.Vector3(0.5, 1.5, 0.5), minDistance: 0.5 }, inBody: () => null, groundAt: () => 0, asks: 0, solids: 0, ...own };
  st.oneWorld = () => { st.asks++; return P.oneWorld.call(st); };
  st.solidAt = (...a) => { st.solids++; return C.solidAt.apply(st, a); };
  return st;
}
/** How many times `f` calls Object.create. */
function creates(f) { const was = Object.create; let n = 0; Object.create = (...a) => { n++; return was(...a); }; try { f(); } finally { Object.create = was; } return n; }

test("with a house: one World, asked a thousand times", () => {
  const st = stage({ gen: { world: flat() }, person: villager("4,1,0") }), w = st.oneWorld();
  assert.equal(creates(() => { for (let i = 0; i < 1000; i++) assert.equal(st.oneWorld(), w); }), 0);
  assert.notEqual(w, st.gen.world); assert.equal(w.seed, 7);
});
test("the kept World sees walls laid and knocked out later", () => {
  const st = stage({ gen: { world: flat() }, person: villager("4,1,0") }), w = st.oneWorld();
  assert.equal(w.solid(4.5, 1.5, 0.5), true); assert.equal(w.solid(5.5, 1.5, 0.5), false);
  st.person.walls.add("5,1,0"); st.person.walls.delete("4,1,0");
  assert.equal(w.solid(5.5, 1.5, 0.5), true); assert.equal(w.blockAt(5.5, 1.5, 0.5), "oak_planks"); assert.equal(w.solid(4.5, 1.5, 0.5), false);
  st.person.walls.clear(); assert.equal(st.oneWorld(), st.gen.world);
});
test("another world or another villager gets its own", () => {
  const st = stage({ gen: { world: flat() }, person: villager("4,1,0") }), a = st.oneWorld(), first = st.person;
  st.person = villager("9,1,0"); const b = st.oneWorld();
  assert.notEqual(b, a); assert.equal(b.solid(9.5, 1.5, 0.5), true); assert.equal(b.solid(4.5, 1.5, 0.5), false);
  st.gen = { world: flat() }; assert.notEqual(st.oneWorld(), b);
  assert.equal(P.oneWorld.call(stage({ gen: { world: st.gen.world }, person: first })).solid(4.5, 1.5, 0.5), true);
});
test("a scene that is not blocks: one World per scene, its ground asked live", () => {
  let h = 2; const st = stage({ groundAt: () => h }), w = st.oneWorld();
  assert.equal(st.oneWorld(), w); assert.equal(w.heightAt(0, 0), 2); h = 5; assert.equal(w.heightAt(0, 0), 5);
  st.world = {}; assert.notEqual(st.oneWorld(), w);
  const other = stage({ groundAt: () => 9 }); assert.equal(other.oneWorld().heightAt(0, 0), 9);
  st.world = other.world = null; assert.equal(st.oneWorld(), st.oneWorld()); assert.equal(other.oneWorld().heightAt(0, 0), 9);
});
test("the camera's line: the World asked for once, and it still stops at the wall", () => {
  const st = stage({ gen: { world: flat() }, person: villager("20,1,0") });
  st.camera.position.set(30.5, 1.5, 0.5); st.oneWorld(); st.asks = 0;
  let why; assert.equal(creates(() => { why = C.clearCamera.call(st); }), 0);
  assert.equal(why, "block"); assert.ok(st.camera.position.x < 20 && st.camera.position.x > 18, `x ${st.camera.position.x}`);
  assert.ok(st.solids > 30, `${st.solids} steps`); assert.equal(st.asks, 1);
});
test("under the ground: up into the air, asked for once (orbit and 1st person)", () => {
  for (const follow of [null, "1P"]) {
    const st = stage({ gen: { world: flat() }, person: villager("20,1,0"), follow });
    st.controls.target.set(0.5, -5, 0.5); st.camera.position.set(0.5, -8, 3);
    assert.equal(C.clearCamera.call(st), "up"); assert.ok(st.camera.position.y >= 0); assert.ok(st.solids > 5); assert.equal(st.asks, 1);
  }
});
