// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw3-sandbox-mobs.mjs
// Covers: src/features/models/float/swapMain.ts, src/features/models/float/seat.ts, src/features/models/float/store.ts, src/features/models/float/FloatModels.tsx, src/features/models/stage/zombies.ts, src/features/play/nightMobs.ts, src/features/play/landingCrush.ts, src/features/play/modPhysics.ts, src/features/play/ModPhysicsPanel.tsx, src/features/play/ModHubPanel.tsx
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
    if (/^next\/[\w-]+$/.test(spec)) spec += ".js";
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    return /\/src\/.*\.json$/.test(url) ? { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true } : next(url, ctx);
  },
});
const disk = new Map(), noop = () => {};
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
  getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)), removeItem: (k) => void disk.delete(k) } });
globalThis.fetch = async () => ({ ok: true, blob: async () => new Blob(["glb"]), json: async () => null });
const listeners = { addEventListener: noop, removeEventListener: noop };
globalThis.requestAnimationFrame = noop;

const { useSandbox } = await import("../src/features/creatures/sandbox.ts");
const F = await import("../src/features/models/float/store.ts");
const { changeModel, howToChange } = await import("../src/features/models/float/swapMain.ts");
const { seatMain, watchSwap } = await import("../src/features/models/float/seat.ts");
const { useModPhysics, crushUnder } = await import("../src/features/play/modPhysics.ts");
const { landingCrush, underFeet } = await import("../src/features/play/landingCrush.ts");
const { NightPack, NIGHT_MOB_SPAWN_EGGS: EGGS, SWIPE_SHAKE } = await import("../src/features/play/nightMobs.ts");
const { feelSeq, postsSince } = await import("../src/features/playtest/feel/bus.ts");
const H = await import("../src/features/play/modHubPresets.ts");
const { Place } = await import("../src/features/creatures/place.ts");
const { placeWorld } = await import("../src/features/world/world.ts");
globalThis.window = listeners;
globalThis.document = { createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => noop }) }) };
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");

const settle = () => new Promise((ok) => setTimeout(ok, 5));

/* ---- 1. another version goes into the sandbox already there */
function view(inSandbox = true) {
  useSandbox.setState({ view: null, sceneId: null, main: null, guests: [] });
  F.useFloatModels.setState({ models: [], columns: [], focused: null, selected: null });
  const [id] = F.addFloating([{ name: "gun a", url: "/a.glb" }], { x: 0, y: 0 }, null);
  F.focusFloating(id);
  if (inSandbox) useSandbox.getState().bind(id, "/a.glb", "gun a");
  const asks = [], shown = [], said = [];
  const stage = { disposed: false, load: (url, name) => new Promise((ok, no) => asks.push({ url, name, ok, no })) };
  const go = (name, url, more = {}) => changeModel(id, { name, url }, { stage, page: null, shown: (_s, m) => shown.push(m.name), failed: (w) => said.push(w), ...more });
  const now = () => { const m = F.useFloatModels.getState().models; return { ids: m.map((x) => x.id), name: m[0].name, url: m[0].url, main: useSandbox.getState().main, columns: F.useFloatModels.getState().columns.map((c) => c.id) }; };
  return { id, asks, shown, said, stage, go, now };
}

test("a version picked in the sandbox keeps the view's id and loads once", async () => {
  const v = view();
  assert.equal(v.go("gun b", "/b.glb"), v.id);
  assert.deepEqual(v.now(), { ids: [v.id], name: "gun b", url: "/b.glb", main: "/b.glb", columns: [v.id] });
  assert.equal(v.go("gun b", "/b.glb"), v.id, "the effect that watches the scene asks again");
  assert.deepEqual(v.asks.map((a) => a.url), ["/b.glb"]);
  v.asks[0].ok(); await settle();
  assert.deepEqual([v.shown, v.said], [["gun b"], []]);
  assert.equal(JSON.parse(disk.get("polio.float-models.v1"))[0].url, "/b.glb", "a reload opens the picked one");
});
test("two quick picks end on the last, whichever file comes first", async () => {
  for (const order of [[0, 1], [1, 0]]) {
    const v = view();
    v.go("gun b", "/b.glb"); v.go("gun c", "/c.glb");
    for (const i of order) { v.asks[i].ok(); await settle(); }
    assert.deepEqual([v.shown, v.now().name, v.now().main], [["gun c"], "gun c", "/c.glb"]);
  }
});
test("a file that fails gives back the name of the model still standing there", async () => {
  const v = view();
  v.go("gun b", "/b.glb"); v.go("gun c", "/c.glb");
  v.asks[0].no(new Error("late")); await settle();
  assert.equal(v.now().name, "gun c", "an older pick failing changes nothing");
  v.asks[1].no(new Error("404")); await settle();
  assert.deepEqual(v.now(), { ids: [v.id], name: "gun a", url: "/a.glb", main: "/a.glb", columns: [v.id] });
  assert.match(v.said[0], /gun c could not open \(404\)\. gun a is still here/);
  v.go("gun d", "/d.glb"); v.asks[2].ok(); await settle();
  assert.deepEqual([v.shown, v.now().name], [["gun d"], "gun d"]);
});
test("a stage closed while a file loads leaves nothing behind: the next failure names what the new stage shows", async () => {
  for (const end of ["ok", "no"]) {
    const v = view();
    v.go("gun b", "/b.glb");
    v.stage.disposed = true; v.asks[0][end](new Error("closed")); await settle();
    assert.deepEqual([v.shown, v.said, v.now().name], [[], [], "gun b"]);
    /* the view is built again, on the file it is called by */
    const asks = [], stage = { disposed: false, load: () => new Promise((ok, no) => asks.push({ ok, no })) };
    v.go("gun c", "/c.glb", { stage }); asks[0].no(new Error("404")); await settle();
    assert.deepEqual([v.now().name, v.now().url, v.now().main], ["gun b", "/b.glb", "/b.glb"], end);
    assert.match(v.said[0], /gun b is still here/);
  }
});
test("outside the sandbox, with no stage, open elsewhere or needing its own setting: a view of its own as before", () => {
  const all = { inSandbox: true, live: true, openElsewhere: false, fits: true };
  assert.equal(howToChange(all), "swap");
  for (const off of [{ inSandbox: false }, { live: false }, { openElsewhere: true }, { fits: false }]) assert.equal(howToChange({ ...all, ...off }), "step");
  const out = view(false), id = out.go("gun b", "/b.glb");
  assert.notEqual(id, out.id); assert.equal(out.asks.length, 0); assert.deepEqual(out.now().ids, [id]);
  const both = view(), [other] = F.addFloating([{ name: "gun b", url: "/b.glb" }], { x: 900, y: 0 }, null);
  assert.equal(both.go("gun b", "/b.glb"), other); assert.equal(both.asks.length, 0);
  const gone = view(); gone.stage.disposed = true;
  assert.notEqual(gone.go("gun b", "/b.glb"), gone.id);
});
test("the new model stands where the old one stood, and the camera, its reach and the world stay", () => {
  const body = (name) => { const g = new THREE.Group(); g.name = name; g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial())); return g; };
  const old = body("old"), next = body("next"), gen = {}, calls = [];
  const st = {
    disposed: false, gen, root: old, name: "old", src: null, status: { dead: false }, allClips: [], clips: [], life: null, mixer: null, sized: 1, guests: [], anvil: null, turntable: false,
    camera: new THREE.PerspectiveCamera(70), controls: { target: new THREE.Vector3(1, 2, 3), minDistance: 1, maxDistance: 90, enabled: false }, whole: { center: new THREE.Vector3(9, 9, 9), radius: 140 }, sun: {},
    world: { look: old, base: new THREE.Vector3(5, 7, -3), last: new THREE.Vector3(), water: false },
    carryView: () => ({ follow: null }), applyView: () => calls.push("apply"), mainIsItem: () => false, mainIsScenery: () => false, mainIsBlock: () => false, startLife: () => calls.push("life"), playOnly: noop,
    /* what stage/look.ts does with a model put in: it is framed as if it were alone */
    setModel(o) { this.root = o; this.name = o.name; this.camera.position.set(0, 0, 0); this.camera.fov = 40; this.controls.target.set(0, 0, 0); this.controls.enabled = true; this.whole.radius = 1; return true; },
  };
  st.camera.position.set(4, 5, 6);
  watchSwap(st); watchSwap(st);
  st.setModel(next); seatMain(st, "/next.glb");
  assert.deepEqual([st.root.position.toArray(), st.camera.position.toArray(), st.controls.target.toArray()], [[5, 7, -3], [4, 5, 6], [1, 2, 3]]);
  assert.deepEqual([st.camera.fov, st.controls.enabled, st.whole.radius], [70, false, 140]);
  assert.ok(st.world.look === next && st.gen === gen); assert.deepEqual(calls, ["life"]);
});

/* ---- 2. zombies under a roof */
/** The preset's real blocks as the game asks about them (PlaceWorld without its pictures). */
function blocksOf(id) {
  const file = H.buildPresetPlace(id), world = placeWorld(new Place(file, file.cells), file.seed ?? 0);
  return { world, groundAt: (x, z) => world.heightAt(x, z), waterAt: (x, z) => world.waterAt(x, z) };
}
function arena(id, at) {
  const place = blocksOf(id), w = place.world;
  const target = new THREE.Vector3(...at);
  const stage = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: listeners }, controls: { target }, gen: place, shakeAmp: 0,
    groundAt: (x, z) => place.groundAt(x, z), oneWorld: () => w };
  return { stage, w, mode: new ZombieMode(stage) };
}
/* The old rule, as it was before the cave fix: the highest block, 20 out and nearer in twos. */
function oldSpots(stage, p) {
  const out = [];
  for (let i = 0; i < 6; i++) for (let r = 20; r >= 8; r -= 2) {
    const a = (i / 6) * Math.PI * 2 + 0.3, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = stage.groundAt(x, z), wet = stage.gen.waterAt(x, z);
    if (y !== null && !(wet !== null && wet > y + 0.3)) { out.push([x, y, z]); break; }
  }
  return out;
}
test("the cave: zombies come up on your level, stay under the roof and reach you", () => {
  for (const spot of [[0.5, 0.5], [13.5, 2.5]]) {
    const probe = blocksOf("hostile_cave_arena").world;
    let y = 6; while (y > -6 && !(probe.solid(spot[0], y - 0.5, spot[1]) && !probe.solid(spot[0], y + 0.5, spot[1]))) y--;
    const { mode, stage } = arena("hostile_cave_arena", [spot[0], y, spot[1]]);
    assert.ok(mode.spawners.length >= 2);
    for (const s of mode.spawners) { assert.ok(Math.abs(s.y - y) <= 4, `spawner at ${s.y}`); assert.ok(!probe.solid(s.x, s.y + 0.5, s.z) && !probe.solid(s.x, s.y + 1.5, s.z)); }
    let top = -Infinity, near = Infinity, worst = 100;
    for (let t = 0; t < 60 * 20 && !(near <= 1.7 && worst < 100 && t > 600); t++) {
      mode.step(0.05);
      for (const z of mode.zs) if (z.alive) { top = Math.max(top, z.p.y); near = Math.min(near, Math.hypot(z.p.x - spot[0], z.p.z - spot[1])); }
      worst = Math.min(worst, mode.player.hp);
    }
    assert.ok(top < y + 5, `highest zombie ${top}`);
    assert.ok(near <= 1.7 && worst < 100, `nearest ${near}, health ${worst}`);
    assert.equal(stage.shakeAmp, 0.65);
    mode.dispose();
  }
});
test("outdoors: the same spots as before, and the ground is still the highest block", () => {
  for (const id of ["nuketown_match", "moon_crater_low_g"]) {
    const { mode, stage } = arena(id, [0.5, 0, 0.5]), p = stage.controls.target;
    p.y = stage.groundAt(0.5, 0.5); mode.placeSpawners();
    assert.deepEqual(mode.spawners.map((s) => s.toArray()), oldSpots(stage, p), id);
    for (let i = 0; i < 40; i++) mode.step(0.05);
    for (const [x, z] of [[3.5, 9.5], [-12.5, 4.5], [15.5, -8.5]]) assert.equal(mode.ground(x, z, p.y), stage.groundAt(x, z));
    const { h, size, x0, z0 } = mode.flow;
    for (let i = 0; i < size * size; i += 37) { const y = stage.groundAt(x0 + i % size + 0.5, z0 + Math.floor(i / size) + 0.5); if (!Number.isNaN(h[i])) assert.equal(h[i], Math.fround(y)); }
    mode.dispose();
  }
});

/* ---- 3. night mobs swipe */
function night(name, { wall = false, eyeY = 1.62, gap = 1.2 } = {}) {
  const pack = new NightPack(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const world = { heightAt: () => 0, solid: (x, y, z) => y < 0 || (wall && z < -0.4 && z > -0.8) };
  const ctx = { dt: 0.05, scene, camera, world, eye: new THREE.Vector3(0, eyeY, 0) };
  pack.spawn(ctx, [EGGS.find((e) => e.name === name)]);
  const mob = pack.targets[0]; mob.root.position.set(0, name === "Phantom" ? 2 : 0, -gap);
  return { pack, ctx, mob, run: (n, stunned) => { const all = []; for (let i = 0; i < n; i++) all.push(...pack.step(ctx, stunned)); return all; } };
}
test("a night mob beside you swipes about once a second, with a zombie's shake and kick, and its limbs move", () => {
  for (const { name } of EGGS) {
    const { pack, run, ctx } = night(name), seq = feelSeq(), all = run(1);
    assert.deepEqual(all.map((s) => [s.shake, s.name]), [[SWIPE_SHAKE, name]]);
    assert.deepEqual(postsSince(seq).posts.map((p) => [p.kind, p.strength]), [["player_hurt", 1]]);
    const life = pack.lives.get(pack.targets[0]), before = life.reach.map((l) => l.pivot.rotation[l.axis]);
    run(4); assert.ok(life.reach.some((l, i) => Math.abs(l.pivot.rotation[l.axis] - before[i]) > 0.3), `${name} moves`);
    assert.equal(run(55).length, 2, `${name}: three swipes in three seconds`);
    assert.equal(pack.takeSwipes().length, 3); assert.equal(pack.takeSwipes().length, 0);
    ctx.dt = 0; assert.equal(run(30).length, 0, "paused");
  }
});
test("no swipe while stunned, dead, through a wall, from far off or from another level", () => {
  const s = night("Zombie"); assert.equal(s.run(40, new Map([[s.mob.id, 3]])).length, 0);
  const d = night("Zombie"); d.mob.hurt([0, 0], 100); assert.equal(d.run(10).length, 0);
  assert.equal(night("Zombie", { wall: true }).run(40).length, 0);
  assert.equal(night("Zombie", { gap: 12 }).run(40).length, 0);
  assert.equal(night("Zombie", { eyeY: 6 }).run(40).length, 0);
  const built = night("Zombie"); built.pack.solid = (_x, _y, z) => z < -0.4 && z > -0.8;
  assert.equal(built.run(40).length, 0, "a wall J built");
});

/* ---- 4. landings that crush */
const hit = (more) => landingCrush({ speed: 28, density: 1, strength: 1, mobHeight: 1.8, ...more });
test("landingCrush: nothing at the defaults, more with density, strength and speed, less on a big mob, nothing for bad numbers", () => {
  for (const speed of [5, 28, 500]) for (const mobHeight of [0.3, 1.8, 12]) assert.equal(hit({ speed, mobHeight }).kind, "none");
  assert.equal(hit({ density: 2 }).kind, "damage"); assert.equal(hit({ strength: 2 }).kind, "damage");
  assert.equal(hit({ density: 2, strength: 2 }).kind, "splatter");
  assert.equal(hit({ density: 2, strength: 2, speed: 14 }).kind, "damage");
  assert.equal(hit({ density: 2, strength: 2, mobHeight: 3.6 }).kind, "damage");
  assert.equal(hit({ density: 2, strength: 2, mobHeight: 12 }).kind, "none");
  for (const key of ["speed", "density", "strength", "mobHeight"]) for (const bad of [NaN, Infinity, -3, 0, undefined, "9"]) assert.equal(hit({ density: 5, strength: 5, [key]: bad }).kind, "none", `${key} ${bad}`);
  const box = { min: { x: -0.3, y: 0, z: -0.3 }, max: { x: 0.3, y: 1.8, z: 0.3 } };
  assert.ok(underFeet({ x: 0.5, y: 0, z: 0 }, box)); assert.ok(!underFeet({ x: 2, y: 0, z: 0 }, box)); assert.ok(!underFeet({ x: 0, y: 9, z: 0 }, box));
});
test("only the mobs under his feet are crushed, a splatter through their own hurt with burst", () => {
  const mob = (x, h = 1.8) => { const root = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, 0.6)); root.position.set(x, h / 2, 0); const m = { root, hits: [], alive: () => true, hurt: (...a) => m.hits.push(a) }; return m; };
  const under = mob(0.2), beside = mob(2.5), big = mob(-0.2, 9), at = new THREE.Vector3(0, 0, 0), all = [under, beside, big];
  assert.equal(crushUnder(at, 28, all, { crushDensity: 1, crushStrength: 1 }).size, 0);
  assert.equal(all.flatMap((m) => m.hits).length, 0, "the defaults touch nobody");
  assert.deepEqual([...crushUnder(at, 28, all, { crushDensity: 3, crushStrength: 2 })], [under.root]);
  assert.equal(under.hits[0][2].burst, true); assert.equal(beside.hits.length, 0); assert.equal(big.hits.length, 0);
  crushUnder(at, 28, [big], { crushDensity: 5, crushStrength: 5 });
  assert.equal(big.hits[0][2].burst, false); assert.ok(big.hits[0][2].damage > 0);
  const n = night("Creeper", { gap: 0.1 }); n.mob.root.updateMatrixWorld(true);
  crushUnder(at, 28, n.pack.targets, { crushDensity: 3, crushStrength: 2 }); assert.equal(n.mob.alive(), false);
});
test("Density and Strength are saved like the other sliders, and a sandbox preset leaves J's own", () => {
  const S = useModPhysics, both = () => [S.getState().crushDensity, S.getState().crushStrength], kept = () => JSON.parse(disk.get("polio.modPhysics.v1"));
  assert.deepEqual(both(), [1, 1]);
  S.getState().update({ crushDensity: 3.2 });
  assert.equal(kept().crushDensity, 3.2);
  S.getState().override({ crushDensity: 5, slideSpeed: 9 });
  assert.equal(both()[0], 5); assert.equal(kept().crushDensity, 3.2, "a preset saves nothing");
  S.getState().update({ crushStrength: 2 });
  assert.deepEqual([kept().crushDensity, kept().crushStrength], [3.2, 2]);
  S.getState().clearOverride(); assert.deepEqual(both(), [3.2, 2]);
  S.getState().update({ crushDensity: NaN, crushStrength: 99 }); assert.deepEqual(both(), [1, 5]);
});
