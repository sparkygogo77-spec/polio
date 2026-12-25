#!/usr/bin/env node
/**
 * LIVE-02: closing a view lets go of its play kit, charge rig and wind canvas, once each, and forgets them.
 * Runs the real `stage/flycam.ts` and `stage/turn.ts` in Node: Play is started through `playDress` and `chargeFrame`
 * with counting stand-ins for PlayKit, ChargeRig and WindStreaks; every other import is an empty stand-in.
 *
 *   node tests/play-dispose.mjs
 *
 * Red on base: only the arm was let go of; the kit, rig (and its listener) and canvas stayed.
 */
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as THREE from "three";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const DIR = new URL("../src/features/models/stage/", import.meta.url).href;
const REAL = [DIR + "flycam.ts", DIR + "turn.ts"];
const compiled = Object.fromEntries(REAL.map((u) => [u, ts.transpileModule(readFileSync(fileURLToPath(u), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText]));
const names = [...new Set(["freeSmart", ...Object.values(compiled).flatMap((s) => [...s.matchAll(/^import \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(",").map((n) => n.trim()).filter(Boolean)))])];

/** Anything a stage has that this test does not care about: callable, readable, empty when walked. */
const nothing = new Proxy(function () {}, { get: (_, k) => k === Symbol.iterator ? function* () {} : k === Symbol.toPrimitive ? () => 0 : nothing, set: () => true, apply: () => nothing });
const made = { kit: [], rig: [], wind: [], slide: 0 }, freed = [], order = [];
class Counted { n = 0; dispose() { this.n++; order.push(this.constructor.name); } }
class PlayKit extends Counted {
  arm = { n: 0, dispose() { this.n++; } }; hand = new THREE.Group(); edits = { setModels() {} }; hotbar = { held: {} };
  constructor() { super(); made.kit.push(this); }
  show() {} zoom() { return 1; } frame() { return false; }
  dispose() { super.dispose(); this.arm.dispose(); }
}
class ChargeRig extends Counted { constructor() { super(); made.rig.push(this); } frame() { return false; } }
class WindStreaks extends Counted { constructor() { super(); made.wind.push(this); } draw() {} }
const still = () => ({ blend: 0, roll: 0, fov: 0, hopFovDeg: 0, hopCamPitchDeg: 0, camRollDeg: 0, camPitchDeg: 0, camFovDeg: 0 });
const feel = { num: () => 0, advance: () => 0, sample: () => ({ fov: 1, streak: 0, pitch: 0 }), liveKinds: () => [], clock: 0, clear() {} };
globalThis.standIns = {
  PlayKit, ChargeRig, WindStreaks,
  SlideMotion: class { constructor() { made.slide++; } step() { return still(); } }, WallJumpMotion: class { step() { return still(); } },
  useModPhysics: { getState: () => ({}) }, useWallJump: { getState: () => ({}) }, comfortAmount: () => 1,
  feelOf: () => ({ feel, watch: { tick() {}, reset() {} } }), feelIfAny: () => null, applyFeel() {}, viewAxes: () => ({}), worldTargets: () => [],
  freeScene: (o) => { freed.push(o); }, PlaceWorld: class {},
};
globalThis.nothing = nothing;
registerHooks({
  resolve(spec, ctx, next) {
    if (REAL.includes(spec)) return { url: spec, shortCircuit: true };
    if (!REAL.includes(ctx.parentURL) || spec === "three") return next(spec, ctx);
    const u = spec.startsWith(".") ? new URL(spec, ctx.parentURL).href + ".ts" : "";
    return { url: REAL.includes(u) ? u : "stub:any", shortCircuit: true };
  },
  load(url, ctx, next) {
    if (compiled[url]) return { format: "module", shortCircuit: true, source: compiled[url] };
    if (url === "stub:any") return { format: "module", shortCircuit: true, source: names.map((n) => `export const ${n} = globalThis.standIns.${n} ?? globalThis.nothing;`).join("\n") };
    return next(url, ctx);
  },
});
const F = await import(REAL[0]), T = await import(REAL[1]);

const stage = () => {
  const own = {
    flyer: { on: true, play: true, mode: "walk", yaw: 0, pitch: 0, pos: new THREE.Vector3(), feelFov: 1, player: { body: { shakeNow: 0, time: 0, vel: [0, 0, 0] } }, end() { this.on = false; } },
    camera: new THREE.PerspectiveCamera(), scene: new THREE.Scene(), renderer: { domElement: { parentElement: {}, removeEventListener() {} } }, loop: { running: true, stop() {} },
    guests: [], holding: null, playArm: null, anvil: null, world: null, root: null, gen: null, ringGroup: null, disposed: false, paused: false, labRider: () => null, blockCells: () => [], kit: { env: "env" },
  };
  return new Proxy(own, { get: (o, k) => k in o ? o[k] : nothing });
};
const play = (st) => { F.playDress.call(st); F.chargeFrame.call(st); };
const last = () => ({ kit: made.kit.at(-1), rig: made.rig.at(-1), wind: made.wind.at(-1) });

if (typeof F.disposePlay !== "function") check("0. flycam.ts has disposePlay", false);
else {
  const st = stage(); play(st); const a = last();
  check("1. Playing makes one kit, rig and wind canvas", made.kit.length === 1 && made.rig.length === 1 && made.wind.length === 1 && st.playArm === a.kit.arm);
  const had = F.disposePlay.call(st);
  check("2. disposePlay lets go of each once and says there was a kit", had === true && a.kit.n === 1 && a.rig.n === 1 && a.wind.n === 1);
  check("3. What is still in the hand (the lantern) is freed too", freed.length === 1 && freed[0] === a.kit.hand);
  check("4. The kit and rig are forgotten, and a second call does nothing", F.playKit.call(st) === null && F.chargeRig.call(st) === null && F.disposePlay.call(st) === false && a.kit.n === 1 && a.rig.n === 1 && a.wind.n === 1 && freed.length === 1);
  const slides = made.slide; play(st);
  check("5. The wind and the frame's motion are forgotten too (Play makes new ones)", made.wind.length === 2 && made.slide === slides + 1);
}
{
  const st = stage(); play(st); const a = last(); order.length = 0;
  st.guests.push({ dispose() { order.push("guest"); } });
  T.disposeStage.call(st); T.disposeStage.call(st);
  check("6. Closing the view lets go of each once, the arm once, before the creatures", a.kit.n === 1 && a.rig.n === 1 && a.wind.n === 1 && a.kit.arm.n === 1 && st.playArm === null && order.at(-1) === "guest", JSON.stringify({ kit: a.kit.n, rig: a.rig.n, wind: a.wind.n, arm: a.kit.arm.n, order }));
}
{
  const st = stage(), arm = { n: 0, dispose() { this.n++; } }; st.playArm = arm;
  T.disposeStage.call(st);
  check("7. An arm with no kit is still let go of once", arm.n === 1 && st.playArm === null);
}
{
  const st = stage(), n = { anvil: 0, forge: 0 }; st.anvil = { forge: { dispose() { n.forge++; } }, dispose() { n.anvil++; this.forge.dispose(); } };
  T.disposeStage.call(st); T.disposeStage.call(st);
  check("8. Closing the view closes the whole anvil once (models swapped off it too), not only its forge", n.anvil === 1 && n.forge === 1, JSON.stringify(n));
}
process.exit(done());
