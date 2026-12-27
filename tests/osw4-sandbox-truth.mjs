// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw4-sandbox-truth.mjs
// Covers: src/features/zombies/standing.ts, src/features/zombies/tune.ts, src/features/zombies/ZombiesHud.tsx, src/features/models/stage/zombies.ts, src/features/models/stage/thoughts.ts, src/features/models/engine/day.ts, src/features/models/float/seat.ts, src/features/play/nightMobs.ts, src/features/play/modPhysics.ts, src/features/play/modHubPresets.ts, src/features/play/ModHubPanel.tsx, src/features/hub/mob/mobKnobs.ts, src/features/hub/mob/mobGroups.ts, src/features/hub/mob/MobTools.tsx, src/features/hub/mob/MobPage.tsx, src/features/creatures/behave.ts, src/features/creatures/companion/companion.ts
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
const listeners = { addEventListener: noop, removeEventListener: noop };
globalThis.requestAnimationFrame = noop;

const { NightPack, NIGHT_MOB_SPAWN_EGGS: EGGS } = await import("../src/features/play/nightMobs.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { EditedGround, standingFloor } = await import("../src/features/zombies/standing.ts");
const { flowSteps } = await import("../src/features/zombies/flow.ts");
const H = await import("../src/features/play/modHubPresets.ts");
const { Place } = await import("../src/features/creatures/place.ts");
const { placeWorld } = await import("../src/features/world/world.ts");
globalThis.window = listeners;
globalThis.document = { ...listeners, createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => noop }) }) };
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");

/* ---- 1. blocks J places and digs */
const flat = { solid: (_x, y) => y < 0, heightAt: () => 0, waterAt: () => null, blockAt: () => "stone" };
function field({ edits = new BlockEdits(), kit = true, world = flat } = {}) {
  const stage = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: listeners }, controls: { target: new THREE.Vector3(0.5, 0, 0.5) }, gen: { waterAt: () => null }, shakeAmp: 0,
    groundAt: (x, z) => world.heightAt(x, z), oneWorld: () => world, playKit: () => (kit ? { edits } : null) };
  return { stage, edits, mode: new ZombieMode(stage) };
}
const put = (edits, x, y, z) => edits.own.set(`${x},${y},${z}`, { x, y, z, kind: "stone", colour: "#888", placed: true });
/** Walls three high round the player's 3 by 3 room, with a lid. `door`: a doorway two high on the east side. */
function box(edits, door = false) {
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
    put(edits, x, 3, z);
    if (Math.max(Math.abs(x), Math.abs(z)) === 2) for (let y = 0; y < 3; y++) if (!(door && x === 2 && z === 0 && y < 2)) put(edits, x, y, z);
  }
}
const inside = (z) => z.p.x > -1 && z.p.x < 2 && z.p.z > -1 && z.p.z < 2;
function play(mode, seconds, within = inside) {
  let got = 0, hp = 100;
  for (let t = 0; t < seconds * 20; t++) {
    mode.step(0.05);
    got = Math.max(got, mode.zs.filter((z) => z.alive && within(z)).length);
    hp = Math.min(hp, mode.player.hp);
  }
  return { got, hp, up: mode.zs.length, nearest: Math.min(...mode.zs.map((z) => Math.hypot(z.p.x - 0.5, z.p.z - 0.5))) };
}
test("sealed in placed blocks: nobody gets in and nobody hurts you through the wall", () => {
  const { mode, edits } = field(); box(edits);
  const r = play(mode, 90);
  assert.ok(r.up >= 6, `${r.up} came`); assert.ok(r.nearest < 6, `they came up to the wall (${r.nearest})`);
  assert.deepEqual([r.got, r.hp], [0, 100]);
  mode.dispose();
});
test("a sealed box with its corners left out is still sealed", () => {
  const { mode, edits } = field(); box(edits);
  for (const x of [-2, 2]) for (const z of [-2, 2]) for (let y = 0; y < 3; y++) edits.own.delete(`${x},${y},${z}`);
  const r = play(mode, 90); assert.deepEqual([r.got, r.hp], [0, 100]); mode.dispose();
});
test("a doorway dug in it: they come through and reach you", () => {
  const { mode, edits } = field(); box(edits, true);
  const r = play(mode, 90, (z) => z.p.x > -1 && z.p.x < 3 && z.p.z > -1 && z.p.z < 2); // the doorway square (x 2..3) counts: a zombie stops there at swipe range and hits you through the door
  assert.ok(r.got >= 1 && r.hp < 100, JSON.stringify(r)); mode.dispose();
});
test("a doorway dug into a hill of the world's own rock, and a pit too deep to climb down", () => {
  const hill = { ...flat, solid: (x, y, z) => y < 0 || (y < 5 && Math.max(Math.abs(x - 0.5), Math.abs(z - 0.5)) < 6.5), heightAt: (x, z) => (Math.max(Math.abs(x - 0.5), Math.abs(z - 0.5)) < 6.5 ? 5 : 0) };
  const edits = new BlockEdits();
  for (let x = 0; x <= 7; x++) for (const y of [0, 1]) edits.broken.add(`${x},${y},0`);
  const { mode } = field({ edits, world: hill });
  assert.equal(mode.ground(4.5, 0.5, 0), 0, "the tunnel's floor, not the hilltop");
  assert.ok(flowSteps(mode.makeFlow(new THREE.Vector3(0.5, 0, 0.5)), 12.5, 0.5) > 0);
  mode.dispose();
  const dug = (_x, y) => y < -6;
  assert.equal(standingFloor(dug, 0.5, 0.5, 0, 0), -6);
});
test("a step of one block is walked up, two is a wall, and a roof over a room is not its floor", () => {
  const stack = (...cells) => (_x, y) => y < 0 || cells.includes(Math.floor(y));
  assert.equal(standingFloor(stack(0), 0, 0, 0, 0), 1);
  assert.equal(standingFloor(stack(0, 1), 0, 0, 0, 0), 2);
  assert.equal(standingFloor(stack(2), 0, 0, 0, 0), 0);
  assert.equal(standingFloor(stack(1), 0, 0, 0, 0), 2, "one block of head room is not enough");
  assert.equal(standingFloor(stack(), 0, 0, 0, 0.06), 0.06, "a worn path keeps its height");
});
test("untouched outdoors: the same spots, floors and paths with a kit as without one", () => {
  const file = H.buildPresetPlace("nuketown_match"), world = placeWorld(new Place(file, file.cells), file.seed ?? 0);
  const a = field({ world }), b = field({ world, kit: false });
  assert.deepEqual(a.mode.spawners, b.mode.spawners);
  const me = a.mode.playerAt(), fa = a.mode.makeFlow(me), fb = b.mode.makeFlow(me);
  assert.deepEqual([fa.h, fa.dist], [fb.h, fb.dist]);
  for (let i = 0; i < fa.h.length; i += 11) if (!Number.isNaN(fa.h[i])) assert.equal(fa.h[i], Math.fround(world.heightAt(fa.x0 + i % fa.size + 0.5, fa.z0 + Math.floor(i / fa.size) + 0.5)));
  /* the cost of a path: untouched, then with a box round you */
  const cost = (f) => { const all = []; for (let i = 0; i < 15; i++) { const t = performance.now(); f.mode.lookRound(me); f.mode.makeFlow(me); all.push(performance.now() - t); } return all.sort((x, y) => x - y)[7]; };
  const plain = cost(b), kit = cost(a); box(a.edits); const built = cost(a);
  console.log(`# one path build: ${plain.toFixed(2)} ms without a kit, ${kit.toFixed(2)} ms with one, ${built.toFixed(2)} ms with a box built`);
  a.mode.dispose(); b.mode.dispose();
});
test("night mobs walk along a wall J built, not over it, and come through his doorway", () => {
  for (const door of [false, true]) {
    const edits = new BlockEdits(); box(edits, door);
    const pack = new NightPack(), scene = new THREE.Scene(), ctx = { dt: 0.05, scene, camera: new THREE.PerspectiveCamera(), world: flat, eye: new THREE.Vector3(0.5, 1.62, 0.5) };
    pack.edited = new EditedGround(); pack.edited.look(flat, edits); pack.solid = pack.edited.solid;
    pack.spawn(ctx, [EGGS.find((e) => e.name === "Zombie")]);
    const p = pack.targets[0].root.position; p.set(7.5, 0, 0.5);
    let swipes = 0, high = 0;
    for (let i = 0; i < 600; i++) { swipes += pack.step(ctx).length; high = Math.max(high, p.y); }
    assert.equal(high, 0); assert.equal(swipes > 0, door, `door ${door}: ${swipes} swipes`); assert.equal(p.x < 2.5, door);
    pack.dispose();
  }
});

/* ---- 2. Mod Hub and J's own settings */
const D = await import("../src/features/models/engine/day.ts");
const T = await import("../src/features/zombies/tune.ts");
const saved = (k) => JSON.parse(disk.get(k) ?? "null"), DAY = "polio.sandbox.day.v1", ZOMBIES = "polio.sandbox.zombies.v1";
const hubStage = () => ({ ...field({ kit: false }).stage, isDirty: false });
const adapters = { setDay: D.overrideDay, clearDay: D.clearDayOverride, clearZombies: () => { T.clearZombiesOverride(); T.useZombies.getState().set({ on: false }); },
  setZombies: ({ on, startRound, gameSpeed }) => { T.overrideZombies({ startRound, gameSpeed }); T.useZombies.getState().set({ on }); } };
test("a sandbox saves nothing over J's time and zombie sliders, and Reset gives his back", () => {
  D.setDay({ hour: 20, run: true });
  disk.set(ZOMBIES, JSON.stringify({ startRound: 7, players: 2, gameSpeed: 0.5 }));
  const mine = [disk.get(DAY), disk.get(ZOMBIES)];
  for (const id of ["hostile_cave_arena", "coop_boss_arena"]) H.applyPresetToLiveSandbox(id, adapters);
  H.applyPresetToLiveSandbox("hostile_cave_arena", adapters);
  assert.deepEqual([D.useDay.getState().hour, D.useDay.getState().run], [23, false]);
  assert.deepEqual([T.useZombies.getState().tune, T.useZombies.getState().on], [{ startRound: 1, players: 2, gameSpeed: 1 }, true]);
  assert.deepEqual([disk.get(DAY), disk.get(ZOMBIES)], mine);
  H.resetLiveSandbox(adapters);
  assert.deepEqual(D.useDay.getState(), { hour: 20, run: true });
  assert.deepEqual([T.useZombies.getState().tune, T.useZombies.getState().on], [{ startRound: 7, players: 2, gameSpeed: 0.5 }, false]);
  assert.deepEqual([disk.get(DAY), disk.get(ZOMBIES)], mine);
});
test("a slider he moves himself in a sandbox is his: saved alone, and still there after Reset", () => {
  H.applyPresetToLiveSandbox("hostile_cave_arena", adapters);
  D.setDay({ hour: 9 }); T.useZombies.getState().setTune({ startRound: 12 });
  assert.deepEqual([D.useDay.getState(), saved(DAY)], [{ hour: 9, run: false }, { hour: 9, run: true }]);
  assert.deepEqual(saved(ZOMBIES), { startRound: 12, players: 2, gameSpeed: 0.5 });
  H.resetLiveSandbox(adapters);
  assert.deepEqual(D.useDay.getState(), { hour: 9, run: true });
  assert.deepEqual(T.useZombies.getState().tune, { startRound: 12, players: 2, gameSpeed: 0.5 });
});
test("the running sun saves itself each half hour, but never a sandbox's hour", () => {
  let now = 0; const real = performance.now; performance.now = () => now;
  try {
    const st = { world: {}, shadersNow: () => true, paused: false, floating: false, shade: null, isDirtyNow: noop,
      scene: Object.assign(new THREE.Scene(), { environmentIntensity: 1 }), sun: { light: new THREE.DirectionalLight(), aim: noop } };
    const tick = () => { D.dayFrame(st); now += 500; D.dayFrame(st); };
    D.setDay({ hour: 12.495, run: true }); tick();
    assert.ok(saved(DAY).hour > 12.5, "his own clock is kept");
    D.overrideDay({ hour: 22.995, run: true }); const was = disk.get(DAY); tick();
    assert.ok(D.useDay.getState().hour > 23); assert.equal(disk.get(DAY), was);
    D.clearDayOverride();
  } finally { performance.now = real; }
});
test("the Mobs tab shows health, pace, hitbox, colour, senses, sides and living on its own", async () => {
  const { groupsFor, HUB_GROUPS, GROUPS } = await import("../src/features/hub/mob/mobGroups.ts");
  assert.deepEqual(groupsFor(false, HUB_GROUPS).map((g) => g.id), ["look", "body", "fight", "senses", "behave", "relations"]);
  assert.equal(groupsFor(false).length, GROUPS.length);
  assert.deepEqual(groupsFor(true).map((g) => g.id), ["look", "body", "anims", "sizebox"]);
});

/* ---- 3. the Indominus is a creature */
test("indominus and rex are creatures as whole words; buildings are still scenery", async () => {
  const { classifyLoaded, isCreatureName } = await import("../src/features/creatures/behave.ts");
  const long = [12, 5, 4];
  for (const n of ["helium_indominus_rex_v3", "indominus", "rex_v2", "Indominus Rex"]) assert.equal(classifyLoaded(n, `/${n}.glb`, long), null, n);
  for (const n of ["stone_castle", "nuketown_map", "rex_arena", "indominus_statue", "city_hall", "watchtower"]) assert.equal(classifyLoaded(n, `/${n}.glb`, long), "scenery", n);
  for (const n of ["rexford_block_a", "rexel"]) assert.equal(isCreatureName(n), false, n);
});

/* ---- 4. the cave's two ways */
const caveFile = H.buildPresetPlace("hostile_cave_arena"), cave = placeWorld(new Place(caveFile, caveFile.cells), caveFile.seed ?? 0);
/** Everywhere a player gets to on foot: a body two high, one block up a step (with room to step), any drop of three. */
function walked(world, sx, sy, sz) {
  const open = (x, y, z) => !world.solid(x + 0.5, y + 0.5, z + 0.5), seen = new Set([`${sx},${sy},${sz}`]), q = [[sx, sy, sz]];
  while (q.length) {
    const [x, y, z] = q.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = z + dz;
      if (a < -32 || a > 31 || b < -32 || b > 31) continue;
      let to = null;
      if (open(a, y, b) && open(a, y + 1, b)) { let f = y; while (f > y - 4 && open(a, f - 1, b)) f--; if (f > y - 4) to = f; }
      else if (!open(a, y, b) && open(a, y + 1, b) && open(a, y + 2, b) && open(x, y + 2, z)) to = y + 1;
      const k = `${a},${to},${b}`; if (to !== null && !seen.has(k)) { seen.add(k); q.push([a, to, b]); }
    }
  }
  return seen;
}
test("from the middle of the cave you walk out to the open sky, and down to a lower room, and back", () => {
  const all = walked(cave, 0, 0, 0);
  assert.ok(all.has("-31,0,0"), "the ledge at the edge"); assert.ok(all.has("25,-5,17"), "the lower room");
  for (let y = 1; y < 30; y++) assert.ok(!cave.solid(-30.5, y + 0.5, 0.5), "sky over the ledge");
  assert.ok(![...all].some((k) => k.startsWith("-32,")), "the lip keeps you off the world's edge");
  for (const back of [[-31, 0, 0], [25, -5, 17]]) assert.ok(walked(cave, ...back).has("0,0,0"), "and back");
  for (let x = -28; x <= -22; x++) for (let z = -1; z <= 1; z++) for (let y = 0; y < 3; y++) assert.ok(!cave.solid(x + 0.5, y + 0.5, z + 0.5), `three wide and high at ${x}`);
});
test("zombies come up under the roof and follow you to the ledge and to the lower room", () => {
  for (const [name, to] of [["ledge", [-30.5, 0, 0.5]], ["room", [25.5, -5, 17.5]]]) {
    const { mode, stage } = field({ world: cave });
    stage.gen = { waterAt: () => null }; stage.controls.target.set(0.5, 0, 0.5); mode.placeSpawners();
    for (const s of mode.spawners) assert.ok(cave.heightAt(s.x, s.z) > s.y + 3 || Math.hypot(s.x, s.z) < 11, "spawns stay in the cave");
    for (let i = 0; i < 200; i++) mode.step(0.05);
    /* the way you walk it: through the mouth, then on */
    const mouth = name === "ledge" ? [-20.5, 0, 0.5] : [14.5, 0, 17.5];
    for (const [a, b] of [[[0.5, 0, 0.5], mouth], [mouth, to]]) for (let i = 1; i <= 80; i++) {
      const at = a.map((v, n) => v + (b[n] - v) * i / 80); stage.controls.target.set(...at); mode.step(0.05);
    }
    mode.player.hp = 100; mode.player.down = false; let near = Infinity, hp = 100;
    for (let i = 0; i < 1600 && !(near < 2 && hp < 100); i++) { mode.step(0.05); near = Math.min(near, ...mode.zs.filter((z) => z.alive && Math.abs(z.p.y - to[1]) < 1.1).map((z) => Math.hypot(z.p.x - to[0], z.p.z - to[2]))); hp = Math.min(hp, mode.player.hp); }
    assert.ok(near < 2 && hp < 100, `${name}: nearest ${near}, health ${hp}`);
    mode.dispose();
  }
});
test("the other presets are block for block what they were", async () => {
  const { createHash } = await import("node:crypto"), sha = (b) => createHash("sha1").update(b).digest("hex");
  const was = { nuketown_match: "cea4917eb360d51227886aaca75f7d5a7b73ce7e", moon_crater_low_g: "e9ba47383207b3be95a0d75fa6adcf90e30a318f", pixelgore_wound_lab: "2ad7fca7a0512fc8c4982d3601eb9b3fbe9f85fc", coop_boss_arena: "8045283f8d5280cb0a39512c4c3889337e2be198" };
  for (const [id, sum] of Object.entries(was)) { const { cells } = H.buildPresetPlace(id); assert.equal(sha(Buffer.from(cells.buffer, cells.byteOffset, cells.byteLength)), sum, id); }
});

/* ---- 5. the villager running through trees */
const { Companion } = await import("../src/features/creatures/companion/companion.ts");
const { PersonBody } = await import("../src/features/creatures/companion/body.ts");
function wood(trees) {
  const group = new THREE.Group(), logs = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), trees.length * 5);
  logs.name = "gen_logs"; trees.forEach(([x, z], t) => { for (let y = 0; y < 5; y++) logs.setMatrixAt(t * 5 + y, new THREE.Matrix4().makeTranslation(x + 0.5, y + 0.5, z + 0.5)); });
  group.add(logs);
  const body = new PersonBody(), sun = { stale: false, dress: noop };
  body.root.userData.body = body;
  const st = { gen: { group, waterAt: () => null }, groundAt: () => 0, world: { water: false }, scene: new THREE.Scene(), sun, camera: new THREE.PerspectiveCamera(), wakeFights: noop, dirty: false };
  return { npc: new Companion(st, body.root), p: body.root.position };
}
test("fleeing through a wood no frame moves him more than 0.2, he is never in a trunk, and he gets away", () => {
  const trees = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = -20; x <= 20; x += 5) for (let z = -20; z <= 20; z += 5) if (x || z) trees.push([x + Math.floor(r() * 3) - 1, z + Math.floor(r() * 3) - 1]);
  const { npc, p } = wood(trees); p.set(2.5, 0, 2.5);
  let most = 0, stuck = 0, reached = 0, goals = [[18.5, 16.5], [-17.5, 12.5], [-16.5, -17.5], [17.5, -12.5]];
  for (let g = 0, i = 0; i < 60 * 120; i++) {
    const [x, z] = goals[g % 4]; npc.scare = { x, z, still: false };
    if (i % 600 === 300) npc.knock.set(6, 0, 3);
    const a = p.x, b = p.z, free = !npc.inTrunk(a, 0, b);
    npc.step(1 / 60); most = Math.max(most, Math.hypot(p.x - a, p.z - b));
    if (free && npc.inTrunk(p.x, 0, p.z)) stuck++;
    if (Math.hypot(p.x - x, p.z - z) < 1.6) { g++; reached++; }
  }
  assert.ok(most <= 0.2, `biggest frame ${most}`); assert.equal(stuck, 0, "frames that put him in a trunk"); assert.ok(reached >= 8, `reached ${reached} places`);
});
test("standing inside a trunk he eases out of it", () => {
  const { npc, p } = wood([[0, 0]]); p.set(0.6, 0, 0.5); npc.scare = { x: -9, z: 0.5, still: false };
  let most = 0, out = 0;
  for (let i = 0; i < 240; i++) { const a = p.x, b = p.z; npc.step(1 / 60); most = Math.max(most, Math.hypot(p.x - a, p.z - b)); if (!out && !npc.inTrunk(p.x, 0, p.z)) out = i; }
  assert.ok(most <= 0.2, `biggest frame ${most}`); assert.ok(out > 5 && out < 90, `out after ${out} frames`); assert.ok(p.x < -6, `and away to ${p.x}`);
});

/* ---- 6. the dive that never dives */
const { bindModPhysics } = await import("../src/features/play/modPhysics.ts");
const { usePowerSlam } = await import("../src/features/play/powerSlam.ts");
const { Player } = await import("../src/features/world/player.ts");
test("W and Ctrl while looking down says what a slam needs, once a try", () => {
  const edits = { drops: [], index: noop, world: (w) => w, solid: () => false }, world = { heightAt: () => 0, waterAt: () => null, solid: (_x, y) => y < 0 };
  const st = { guests: [], loose: [], scene: new THREE.Scene(), groundAt: () => 0, root: null, mainIsScenery: () => false, playKit: () => ({ edits, gun: { debris: { pieces: [] }, live: [] }, doom: { shots: [] } }), oneWorld: () => world, loop: { running: true } };
  const p = new Player(); p.setMode("fly"); p.place(0.5, 14, 0.5, 0, -1.2);
  const bound = bindModPhysics(st, p), said = [];
  const off = usePowerSlam.subscribe((s, was) => { if (s.note && s.note !== was.note) said.push(s.note); });
  const run = (n) => { for (let i = 0; i < n; i++) p.step(1 / 60, world); };
  p.held.add("KeyW"); run(30); assert.deepEqual(said, [], "just flying");
  p.held.add("ControlLeft"); run(120); assert.equal(said.length, 1); assert.match(said[0], /Shift and Ctrl/);
  usePowerSlam.getState().say(""); run(60); assert.equal(said.length, 1, "not again in the same try");
  p.held.delete("ControlLeft"); run(5); p.held.add("ControlLeft"); run(30); assert.equal(said.length, 2);
  p.pitch = 0; run(5); usePowerSlam.getState().say(""); run(60); assert.equal(said.length, 2, "level flight is not nagged");
  off(); bound.dispose();
});

/* ---- 7. another version of the model */
test("after a version swap hitbox 1 is the new model's own size, and the old skeleton and ring are gone", async () => {
  const K = await import("../src/features/hub/mob/mobKnobs.ts"), { seatMain, watchSwap } = await import("../src/features/models/float/seat.ts");
  const body = (n) => { const g = new THREE.Group(); g.name = n; const b = new THREE.Bone(); b.name = "hip"; g.add(b, new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial())); return g; };
  const old = body("old"), next = body("next");
  const st = {
    disposed: false, gen: {}, root: old, name: "old", src: null, status: { dead: false, hp: 20, maxHp: 20, mood: "calm" }, allClips: [], clips: [], life: null, mixer: null, sized: 1, guests: [], anvil: null, mainR: 2, scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(), controls: { target: new THREE.Vector3() }, whole: { center: new THREE.Vector3(), radius: 9 }, sun: {},
    world: { look: old, base: new THREE.Vector3(), last: new THREE.Vector3(), water: false, clips: [] },
    carryView: () => ({ follow: null }), applyView: noop, mainIsItem: () => false, mainIsScenery: () => false, mainIsBlock: () => false, startLife: noop, playOnly: noop, wakeFights: noop,
    sizeNow: () => 1, paceNow: () => 1, holdingNow: () => "", guest: () => null, whereIs: () => [0, 0, 0], radiusOf() { return this.mainR; },
    setModel(o) { this.root = o; this.name = o.name; },
  };
  watchSwap(st);
  K.setKnob(st, "main", "hitbox", 3); assert.equal(st.mainR, 6);
  K.showHitbox(st, "main", true); K.showBones(st, "main", true); assert.equal(st.scene.children.length, 2);
  st.setModel(next); seatMain(st, "/next.glb");
  assert.equal(st.scene.children.length, 0); assert.ok(!K.shownHelper(st, "hit:main") && !K.shownHelper(st, "bones:main"));
  const own = st.mainR; assert.notEqual(own, 2); assert.equal(K.mobOf(st, "main").hitbox, 1);
  K.setKnob(st, "main", "hitbox", 2); assert.equal(st.mainR, own * 2);
  K.setKnob(st, "main", "hitbox", 1); assert.equal(st.mainR, own);
});

/* ---- 8. a tag over a dead one */
test("a tag over a dead creature says who, and other words are left alone", async () => {
  const { tagWords } = await import("../src/features/models/stage/thoughts.ts");
  assert.equal(tagWords("dead", "helium_mammoth_v6.glb"), "mammoth: dead");
  assert.equal(tagWords("dead", "Zombie"), "zombie: dead");
  assert.equal(tagWords("dead", ""), "dead");
  assert.equal(tagWords("resting", "Zombie"), "resting");
});
