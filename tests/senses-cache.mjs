#!/usr/bin/env node
/**
 * LIVE-01: a creature's shape reading is kept 0.25 real seconds for callers that do not ask for a fresh one, however
 * many steps pass; a fresh caller reads again each step; `bodyNow` looks the rig up once per reading.
 * LIVE-18R: one reading measures each mesh's box once, a striking one (a jaw) too.
 * Runs the real `stage/senses.ts` in Node on a small stand-in stage, with the clock set by hand.
 *
 *   node tests/senses-cache.mjs
 *
 * Red on base: the age was counted in steps, so every step read every creature again, and `bodyNow` looked its rig up twice.
 */
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as THREE from "three";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const SRC = new URL("../src/", import.meta.url).href;
const STAGE = SRC + "features/models/stage/senses.ts", BODY = SRC + "features/creatures/sensesBody.ts", GUEST = SRC + "features/creatures/guest.ts", PLACE = SRC + "features/models/placeWorld.ts";
const read = (u) => readFileSync(fileURLToPath(u), "utf8");
globalThis.rigCalls = 0;
/* The rig lookup is counted; the guest file (all of the Builder behind it) gives only its own name pattern; PlaceWorld is only an instanceof. */
const STAND_IN = {
  "stub:body": () => `import * as B from ${JSON.stringify(BODY)}; export const shapeOf = B.shapeOf; export const rigOf = (...a) => { globalThis.rigCalls++; return B.rigOf(...a); };`,
  "stub:guest": () => read(GUEST).match(/export const STAGE_PIECE = .*/)[0],
  "stub:place": () => "export class PlaceWorld {}",
};
registerHooks({
  resolve(spec, ctx, next) {
    let u = spec.startsWith("@/") ? SRC + spec.slice(2) : spec.startsWith(".") && ctx.parentURL?.startsWith(SRC) ? new URL(spec, ctx.parentURL).href : null;
    if (!u) return next(spec, ctx);
    if (!/\.(ts|tsx|mjs|js|json)$/.test(u)) u += [".ts", ".tsx", "/index.ts"].find((e) => existsSync(fileURLToPath(u + e))) ?? "";
    const stub = u === BODY && ctx.parentURL === STAGE ? "stub:body" : u === GUEST ? "stub:guest" : u === PLACE ? "stub:place" : null;
    return stub ? { url: stub, shortCircuit: true } : next(u, ctx);
  },
  load(url, ctx, next) {
    if (STAND_IN[url]) return { format: "module", shortCircuit: true, source: STAND_IN[url]() };
    /* TypeScript's own transpile drops unmarked type imports, as the app's build does. */
    if (url.startsWith(SRC) && /\.tsx?$/.test(url)) return { format: "module", shortCircuit: true, source: ts.transpileModule(read(url), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText };
    return next(url, ctx);
  },
});

let ms = 1000;
performance.now = () => ms;
const S = await import(STAGE);
const model = (bones) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2))); for (let i = 0; i < bones; i++) g.add(new THREE.Bone()); return g; };
const mob = (id, x, bones = 0) => ({ id, root: model(bones), base: new THREE.Vector3(x, 0, 0), heading: 0, radius: 1, size: 1, mass: 1, name: "tiger", url: "", speedNow: () => 0 });
const st = { shapes: new Map(), senseClock: 0, senseOver: {}, world: null, guests: [mob("a", 0), mob("b", 0.8), mob("s", 50, 3)], guest(id) { return this.guests.find((g) => g.id === id); } };
for (const k of ["creatureOf", "shapeNow", "bodyNow", "touchApart"]) st[k] = S[k];
/** How many rig lookups `f` makes. */
const calls = (f) => { const n = globalThis.rigCalls; f(); return globalThis.rigCalls - n; };

const first = st.shapeNow("a");
{
  let same = true;
  const n = calls(() => { for (let i = 1; i <= 15; i++) { st.senseClock++; ms = 1000 + i * 16.6; same &&= st.shapeNow("a") === first; } });
  check("1. Fifteen steps inside 0.25s keep one reading", same && n === 0, `${n} lookups`);
}
{
  let v;
  st.senseClock++; ms = 1251;
  const n = calls(() => { v = st.shapeNow("a"); });
  check("2. Past 0.25s it is read again", v !== first && n === 1, `${n} lookups`);
}
{
  const v = st.shapeNow("a"), hit = st.shapeNow("a", true) === v;
  st.senseClock++;
  check("3. A fresh caller shares this step's reading and reads again on the next", hit && st.shapeNow("a", true) !== v);
}
{
  st.senseClock++; ms += 300;
  const miss = calls(() => st.bodyNow("a"));
  st.senseClock++;
  const hit = calls(() => st.bodyNow("a"));
  check("4. bodyNow looks the rig up once per reading, and not at all while it is kept", miss === 1 && hit === 0, `${miss} then ${hit}`);
}
check("5. The reading keeps whether the rig is a skeleton", st.shapeNow("s")?.skinned === true && st.shapeNow("a")?.skinned === false);
{
  st.shapeNow("a"); st.shapeNow("b");
  const n = calls(() => st.touchApart());
  check("6. Bodies held apart are read as they are posed now, once each per step", n === 2, `${n} lookups`);
}
{
  const B = await import(BODY), P = THREE.Box3.prototype, was = P.setFromObject;
  /** One reading of a body of `plain` boxes and a jaw out in front: how often the jaw and all meshes were measured, and the striking part. */
  const jawed = (plain) => {
    const root = new THREE.Group(), jaw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 1)), seen = [];
    for (let i = 0; i < plain; i++) root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
    jaw.name = "jaw"; jaw.position.set(0, 0.5, 1.5); root.add(jaw);
    const rig = B.rigOf(root);
    P.setFromObject = function (o, ...a) { if (o.isMesh && !seen.nested) seen.push(o); const n = seen.nested; seen.nested = true; try { return was.call(this, o, ...a); } finally { seen.nested = n; } };
    let s; try { s = B.shapeOf(rig, root, { x: 0, y: 0, z: 0 }, 0, 0, 30, 1); } finally { P.setFromObject = was; }
    return { jaw: seen.filter((o) => o === jaw).length, all: seen.length, kept: rig.parts.includes(jaw), tip: s.tip[1], tipY: s.tipY };
  };
  const right = (r) => Math.abs(r.tip - 2) < 1e-6 && Math.abs(r.tipY - 0.5) < 1e-6, one = jawed(0), some = jawed(3), many = jawed(61);
  check("7. A lone jaw mesh is measured exactly once a reading, and still strikes with its front end", one.jaw === 1 && one.all === 1 && right(one), JSON.stringify(one));
  check("8. A jaw beside other parts: every mesh once", some.jaw === 1 && some.all === 4 && right(some), JSON.stringify(some));
  check("9. A jaw thinned out of a many-part body is still measured, once", !many.kept && many.jaw === 1 && right(many), JSON.stringify(many));
}
process.exit(done());
