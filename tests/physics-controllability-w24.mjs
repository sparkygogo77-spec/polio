// Covers: src/features/play/physicsSettings.ts, src/features/play/MomentumLabPanel.tsx, src/features/models/stage/guests.ts
/**
 * 🎛 WAVE24: the saved physics settings and their rules, the panel (rendered, its buttons pressed), and extra cities and
 * props that never walk (real Guest bodies stepped by the real guest code on a stand-in stage). No page, no server.
 *   node tests/physics-controllability-w24.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import "./lib/node-ts.mjs";
import { createRequire, registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? spec + ".js" : spec, ctx), load(url, ctx, next) { return /\/src\/.*\.json$/.test(url) ? { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`, shortCircuit: true } : next(url, ctx); } });
globalThis.requestAnimationFrame ??= () => 0; /* the build-in beam never needs to finish here */
const disk = new Map();
const storage = { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => { disk.set(k, String(v)); }, removeItem: (k) => { disk.delete(k); } };
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });

const P = await import("../src/features/play/physicsSettings.ts");
const MOM = await import("../src/features/play/momentumKnockback.ts"), { simulateShot } = MOM;
const THREE = await import("three");
const { Guest } = await import("../src/features/creatures/guest.ts");
const G = await import("../src/features/models/stage/guests.ts");
const D = P.PHYSICS_DEFAULTS;

test("ranges are the brief's; bad input falls back, wild input is held", () => {
  const want = { gravityScale: [0.1, 2.5], knockbackScale: [0.25, 3], rayGunSplashScale: [0.5, 2], dismemberForceThreshold: [0.3, 2], pistolShakeCapDeg: [0.2, 2], zombieCrawlSpeedCap: [0.15, 0.6] };
  assert.deepEqual(P.PHYSICS_KEYS, Object.keys(want));
  for (const [k, [lo, hi]] of Object.entries(want)) {
    assert.equal(P.validPhysics({ [k]: -99 })[k], lo); assert.equal(P.validPhysics({ [k]: 99 })[k], hi);
    for (const bad of [NaN, Infinity, "2", null]) assert.equal(P.validPhysics({ [k]: bad })[k], D[k]);
  }
  for (const junk of [null, 7, "x", []]) assert.deepEqual(P.validPhysics(junk), D);
  assert.ok(!("extra" in P.validPhysics({ extra: 1 })));
});

test("saved, read back, reset, and safe with broken or no storage", () => {
  P.updatePhysicsSettings({ gravityScale: 0.5 }); P.updatePhysicsSettings({ knockbackScale: 2 });
  assert.equal(P.getPhysicsSettings().gravityScale, 0.5);
  assert.deepEqual(P.readPhysics(), { ...D, gravityScale: 0.5, knockbackScale: 2 });
  assert.deepEqual(P.resetPhysicsSettings(), D);
  assert.deepEqual(P.getPhysicsSettings(), D); assert.deepEqual(P.readPhysics(), D); assert.equal(disk.size, 0);
  disk.set(P.PHYSICS_STORAGE_KEY, "{broken"); assert.deepEqual(P.readPhysics(), D); disk.clear();
  const boom = () => { throw new Error("blocked"); };
  globalThis.localStorage = /** @type {any} */ ({ getItem: boom, setItem: boom, removeItem: boom });
  assert.equal(P.updatePhysicsSettings({ gravityScale: 2 }).gravityScale, 2); assert.deepEqual(P.readPhysics(), D); assert.deepEqual(P.resetPhysicsSettings(), D);
  globalThis.localStorage = /** @type {any} */ (storage);
});

test("a fresh load starts from what was saved", async () => {
  disk.set(P.PHYSICS_STORAGE_KEY, JSON.stringify({ gravityScale: 0.3, knockbackScale: 50 }));
  const again = await import(new URL("../src/features/play/physicsSettings.ts?reload", import.meta.url).href).catch(() => null);
  disk.clear();
  assert.ok(again); assert.notEqual(again.usePhysicsSettings, P.usePhysicsSettings);
  assert.equal(again.getPhysicsSettings().gravityScale, 0.3); assert.equal(again.getPhysicsSettings().knockbackScale, 3);
});

test("presets are in range, named back, and differ the way they say", () => {
  assert.deepEqual(Object.keys(P.PHYSICS_PRESETS), ["Default", "Moon Low-G", "Arcade Chaos", "Tactical Realistic"]);
  for (const [name, s] of Object.entries(P.PHYSICS_PRESETS)) {
    assert.deepEqual(P.validPhysics(s), s); P.applyPhysicsPreset(/** @type {any} */ (name));
    assert.equal(P.presetOf(P.readPhysics()), name);
  }
  const { "Moon Low-G": moon, "Arcade Chaos": arcade, "Tactical Realistic": real } = P.PHYSICS_PRESETS;
  assert.ok(moon.gravityScale < 0.2 && arcade.knockbackScale > 2 && real.knockbackScale < 1);
  assert.equal(P.presetOf({ ...D, gravityScale: 1.1 }), null); P.resetPhysicsSettings();
});

test("the rules: defaults change nothing in any hit, the knobs move the result", () => {
  const dir = { x: 0.6, z: 0.8 };
  for (const round of /** @type {const} */ (["9mm", "12ga_buck", "raygun"])) for (const zone of /** @type {const} */ (["head", "chest", "stomach", "legs"])) {
    const t = { mob: /** @type {const} */ ("zombie"), zone, vx: -3, vz: 1 }, hit = simulateShot(round, [t], dir)[0], same = P.tuneHit(hit, t, D, dir);
    assert.equal(same.pose, hit.pose); assert.equal(same.fall, hit.fall);
    for (const k of /** @type {const} */ (["vx", "vz", "pitch", "impulse"])) assert.ok(Math.abs(same[k] - hit[k]) < 1e-9, k);
  }
  const t = { mob: /** @type {const} */ ("zombie"), zone: /** @type {const} */ ("chest"), vx: -0.3, vz: 0 }, hit = simulateShot("5.56", [t])[0];
  const strong = P.tuneHit(hit, t, { ...D, knockbackScale: 3 }), weak = P.tuneHit(hit, t, { ...D, knockbackScale: 0.25 });
  assert.equal(strong.pose, "backward_launch"); assert.equal(weak.fall, "forward"); assert.equal(strong.residual, hit.residual);
  assert.equal(P.airScale({ ...D, gravityScale: 0.5 }), 2);
  assert.equal(P.splashRadius(D), 2); assert.equal(P.splashRadius({ ...D, rayGunSplashScale: 2 }), 4);
  assert.ok(P.losesLimb(0.45, D) && !P.losesLimb(0.44, D) && !P.losesLimb(0.8, { ...D, dismemberForceThreshold: 2 }) && P.losesLimb(0.2, { ...D, dismemberForceThreshold: 0.3 }));
  assert.equal(P.capPistolShake(5, D), 0.9); assert.equal(P.capPistolShake(-5, D), -0.9); assert.equal(P.capPistolShake(0.1, D), 0.1);
});

test("the defaults are the live game's own numbers", async () => {
  const { crawlSpeed } = await import("../src/features/creatures/brain.ts");
  assert.equal(P.cappedCrawlSpeed(2, D), crawlSpeed(2));
  const read = (/** @type {string} */ f) => readFileSync(new URL(`../src/features/play/${f}`, import.meta.url), "utf8");
  assert.match(read("gun.ts"), /calm, capDeg: 0\.9,/); assert.match(read("woundRules.ts"), /strength >= 0\.45/);
});

test("the panel shows every slider and preset, and its controls change the saved settings", () => {
  const ts = createRequire(import.meta.url)("typescript"), require = createRequire(import.meta.url);
  const text = readFileSync(new URL("../src/features/play/MomentumLabPanel.tsx", import.meta.url), "utf8");
  const js = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const mocks = /** @type {Record<string, any>} */ ({
    react: { useState: (/** @type {any} */ v) => [v, () => {}], useEffect() {}, useRef: () => ({ current: null }) },
    "lucide-react": { GripHorizontal: "i", X: "i" }, "@/core/ui": { Button: "button", CopyButton: "copy", Segmented: "seg", Slider: "slider" },
    "@/core/settings/useSetting": { useSettingValue: () => "on" }, "./momentumKnockback": { ...MOM },
    "./physicsSettings": { ...P, usePhysicsSettings: () => P.getPhysicsSettings() },
  });
  const out = /** @type {any} */ ({});
  new Function("exports", "require", js)(out, (/** @type {string} */ n) => mocks[n] ?? require(n));
  /** @returns {any[]} */
  const nodes = (/** @type {any} */ el) => Array.isArray(el) ? el.flatMap(nodes) : !el?.props ? [] : typeof el.type === "function" ? nodes(el.type(el.props)) : [el, ...nodes(el.props.children)];
  const draw = () => nodes(out.MomentumLabPanel({}));
  const press = (/** @type {string} */ words) => { const b = draw().find((n) => n.type === "button" && n.props.children === words); assert.ok(b, words); b.props.onClick(); };
  for (const k of P.PHYSICS_KEYS) {
    const f = P.PHYSICS_FIELDS[k], s = draw().find((n) => n.type === "slider" && n.props["aria-label"] === f.label);
    assert.ok(s, f.label); s.props.onValueChange([f.max]); assert.equal(P.readPhysics()[k], f.max);
  }
  press("Reset to Defaults"); assert.deepEqual(P.readPhysics(), D);
  const speed = () => draw().map((n) => n.props.children).flat().find((c) => typeof c === "string" && /^-?\d+\.\d\d$/.test(c) && c !== "1.00");
  const before = speed();
  for (const name of Object.keys(P.PHYSICS_PRESETS)) { press(name); assert.equal(P.presetOf(P.readPhysics()), name); }
  press("Arcade Chaos"); assert.notEqual(speed(), before, "the lab's shot follows the knockback");
  press("Default"); P.resetPhysicsSettings();
});

/** A real Guest with a walk that bobs, as a borrowed creature clip would. */
function body(/** @type {string} */ name, url = `models/${name}.glb`) {
  const root = new THREE.Group(), part = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  part.name = "x_body"; part.position.y = 0.5; root.add(part);
  const clip = (/** @type {string} */ n) => new THREE.AnimationClip(n, 1, [new THREE.VectorKeyframeTrack("x_body.position", [0, 0.5, 1], [0, 0.5, 0, 0, 1, 1, 0, 0.5, 2])]);
  const g = new /** @type {any} */ (Guest)(name, name, url, root, [clip("walk"), clip("idle")], true, 0, 5);
  g.restNow(0.1);
  return g;
}
function stage(/** @type {any[]} */ guests) {
  return /** @type {any} */ ({
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), controls: { target: new THREE.Vector3() }, guests, world: null, gen: null, anvil: null,
    followId: "main", mainR: 1, sized: 1, hunterOf: new Map(), othersNow: [], groundAt: () => 0, sandboxOthers: () => [], feedShapes() {}, gazeOf: () => null, perceivedBy: () => [], foe: () => null,
    guest: (/** @type {string} */ id) => guests.find((g) => g.id === id) ?? null, apartR: (/** @type {string} */ _i, /** @type {number} */ r) => r, fightEvent() {}, stepTeams() {}, freeLook() {}, record() {},
    /* a flesh push straight onto every body, the worst case */
    touchApart() { for (const g of guests) { g.base.x += 0.05; g.root.position.x += 0.05; } },
  });
}

test("the guard reads the name or the file, never the folder", () => {
  for (const n of ["floating_city", "NeonCity2", "nuketown_map", "house_small", "clock tower", "barrel_prop", "cruise_ship"]) assert.ok(G.guestIsStatic(n), n);
  assert.ok(G.guestIsStatic("take 3", "http://x/file?path=creatures%2Fsky%2Ffloating_city.glb&v=2"));
  assert.ok(!G.guestIsStatic("wolf", "http://x/file?path=cities%2Fcity%2Fwolf.glb"));
  for (const n of ["wolf", "zombie", "villager", "wallaby", "spider"]) assert.ok(!G.guestIsStatic(n, `m/${n}.glb`), n);
});

test("an added city or prop never walks, bobs or gets pushed; a wolf still does", () => {
  const things = ["house_small", "nuketown_map", "barrel_prop"].map((n) => body(n)), wolf = body("wolf"), all = [...things, wolf];
  for (const g of all) G.keepStatic(g);
  all.forEach((g, i) => g.place(i * 0.6, 0, () => 0));
  const st = stage(all), at = things.map((g) => [...g.base.toArray(), ...g.root.position.toArray(), g.heading]), part = things.map((g) => g.root.children[0].position.toArray());
  for (const g of things) { assert.equal(G.walkTo.call(st, g.id, 20, 20), false); assert.equal(g.item, true); }
  assert.equal(G.walkTo.call(st, "wolf", 20, 20), true);
  const from = wolf.base.clone();
  for (let i = 0; i < 1200; i++) G.stepGuests.call(st, 1 / 60);
  things.forEach((g, i) => {
    assert.deepEqual([...g.base.toArray(), ...g.root.position.toArray(), g.heading], at[i], g.name);
    assert.deepEqual(g.root.children[0].position.toArray(), part[i], g.name + " pose");
  });
  assert.ok(wolf.base.distanceTo(from) > 1 && !wolf.item && wolf.auto);
});

test("adding one to the sandbox puts the guard on it", async () => {
  const load = Guest.load;
  Guest.load = /** @type {any} */ (async (/** @type {string} */ id) => body(id));
  try {
    const st = Object.assign(stage([]), { root: new THREE.Group(), world: { base: new THREE.Vector3() }, sun: { dress() {} }, startClips: new Map(), renderer: {}, whole: { radius: 1 }, r01: () => 0.5 });
    st.camera.position.set(0, 5, 10);
    const bad = await G.applyGuests.call(st, ["house_small", "wolf"].map((n) => ({ id: n, name: n, url: `creatures/${n}.glb`, floor: true, y: 0 })));
    assert.deepEqual(bad, []);
    assert.deepEqual(st.guests.map((/** @type {any} */ g) => [g.id, g.isCityScenery]), [["house_small", true], ["wolf", false]]);
  } finally { Guest.load = load; }
});
