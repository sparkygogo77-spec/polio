// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw8-sandbox-feet.mjs
// Covers: src/features/models/stage/anvil.ts, src/features/models/stage/zombies.ts, src/features/models/stage/labride.ts, src/features/play/nightMobs.ts, src/features/play/portalReflect.ts, src/features/models/float/store.ts
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
    if (/^next\/[\w-]+$/.test(spec)) spec += ".js";
    /* "?tab=…" is another tab's own copy of a module */
    const [file, tab] = spec.split("?tab=");
    if (tab) { const r = next(file, ctx); return { ...r, url: `${r.url}?tab=${tab}` }; }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    return /\/src\/.*\.json$/.test(url) ? { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true } : next(url, ctx);
  },
});
const disk = new Map(), noop = () => {};
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
  getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)), removeItem: (k) => void disk.delete(k) } });
globalThis.fetch = async () => { throw new Error("no network in this test"); };
const ear = { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop };
globalThis.requestAnimationFrame = globalThis.cancelAnimationFrame = noop;
globalThis.window = ear;
globalThis.document = { ...ear, pointerLockElement: null, exitPointerLock: noop, querySelector: () => null, createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => () => ({ data: [] }) }) }) };

const { Flyer } = await import("../src/features/models/fly.ts");
const { EYE } = await import("../src/features/world/player.ts");
const { stepAnvil, dropHeld } = await import("../src/features/models/stage/anvil.ts");

const { labHost } = await import("../src/features/models/stage/labride.ts");
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");
const { flowSteps } = await import("../src/features/zombies/flow.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { EditedGround } = await import("../src/features/zombies/standing.ts");
const { NightPack, NIGHT_MOB_SPAWN_EGGS: EGGS } = await import("../src/features/play/nightMobs.ts");

const near = (a, b, what, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}, not ${b}`);
/** How high the eye rides over the feet in each way of moving. */
const WAYS = { standing: EYE, crouched: 1.27, swimming: 0.4 };
/** The real Flyer in Play with its feet at `at`, the eye `lift` over them. */
function you(at, lift = EYE) {
  const f = new Flyer({ ...ear, closest: () => null, querySelector: () => null }, noop), cam = new THREE.PerspectiveCamera();
  cam.position.set(at[0], at[1] + EYE, at[2]); cam.lookAt(at[0], at[1] + EYE, at[2] - 10); cam.updateMatrixWorld();
  f.begin(cam, new THREE.Vector3(at[0], at[1] + EYE, at[2] - 10), "walk");
  f.player.eyeLift = lift; f.player.y = at[1] + lift; f.pos.set(at[0], f.player.y, at[2]); cam.position.copy(f.pos);
  return { f, cam };
}

/* ---- 1. the anvil and the forged blocks under and beside you */
function byAnvil(at, lift) {
  const { f, cam } = you(at, lift), dropped = [];
  const anvil = { ground: false, now: null, step: noop, holder: { visible: true }, previewPaused: false, group: { position: new THREE.Vector3(0, 0, 0) },
    forge: { step: noop, solids: () => [new THREE.Vector3(5, 0, 0)] }, dropOn: async (p) => { dropped.push(p); } };
  return { f, dropped, st: { anvil, flyer: f, camera: cam, paused: false, anvilOf: () => anvil, groundAt: () => null } };
}
for (const [how, lift] of Object.entries(WAYS)) {
  for (const [what, x, reach] of [["the anvil", 0, 0.62], ["a forged block", 5, 0.8]]) {
    test(`${how} on top of ${what}: you stay where you are`, () => {
      const { f, st } = byAnvil([x + 0.2, 1, 0.1], lift);
      stepAnvil.call(st, 1 / 60);
      assert.deepEqual([f.player.x, f.player.z], [x + 0.2, 0.1]);
    });
    test(`${how} beside ${what}: it stops you`, () => {
      const { f, st } = byAnvil([x + 0.5, 0, 0.1], lift);
      stepAnvil.call(st, 1 / 60);
      near(f.player.x, x + reach, "pushed out to its side"); assert.equal(f.player.z, 0.1);
    });
  }
  test(`${how}: an item dropped where there is no ground lands level with your feet`, () => {
    const { f, st, dropped } = byAnvil([0, 7, 0], lift);
    f.kit = { hotbar: { held: { id: "a", label: "a", kind: "thing", url: "/a.glb" }, drop: noop }, attack: noop, setItem: noop };
    assert.equal(dropHeld.call(st), true);
    near(dropped[0].y, 7, "landed at");
  });
}

/* ---- 2. what else asks where you are */
const flat = { solid: (_x, y) => y < 0, heightAt: () => 0, waterAt: () => null, blockAt: () => "stone" };
/** A hill five high with a tunnel J dug into it from the east; its floor steps up one block at x = 3. You are at its west end.
 *  `bend`: at x = 5 it turns off to the south instead. */
function tunnel(bend = false) {
  const edits = new BlockEdits(), inHill = (x, z) => Math.max(Math.abs(x - 0.5), Math.abs(z - 0.5)) < 6.5;
  for (let x = 0; x <= (bend ? 5 : 6); x++) for (const y of x < 3 ? [0, 1, 2] : [1, 2]) edits.broken.add(`${x},${y},0`);
  if (bend) for (let z = 1; z <= 6; z++) for (const y of [1, 2]) edits.broken.add(`5,${y},${z}`);
  return { edits, world: { ...flat, solid: (x, y, z) => y < 0 || (y < 5 && inHill(x, z)), heightAt: (x, z) => (inHill(x, z) ? 5 : 0) } };
}
function zombies({ f, cam }, { edits = new BlockEdits(), world = flat } = {}) {
  return new ZombieMode({ scene: new THREE.Scene(), camera: cam, flyer: f, renderer: { domElement: ear }, controls: { target: new THREE.Vector3(9, 9, 9) }, gen: { waterAt: () => null }, shakeAmp: 0,
    groundAt: (x, z) => world.heightAt(x, z), oneWorld: () => world, playKit: () => ({ edits }) });
}
for (const [how, lift] of Object.entries(WAYS)) {
  test(`${how}: the lab is handed your true feet`, () => {
    const { f } = you([3, 2, 4], lift), pos = labHost.call({ flyer: f }).player.pos;
    assert.deepEqual(pos, [3, 2, 4]);
  });
  test(`${how}: zombies look for you at your feet, in first and in third person`, () => {
    const g = you([3, 2, 4], lift), mode = zombies(g);
    assert.deepEqual(mode.playerAt().toArray(), [3, 2, 4]);
    g.cam.position.add(new THREE.Vector3(0.6, 0.5, 4));
    assert.deepEqual(mode.playerAt().toArray(), [3, 2, 4], "the camera is behind you, you are not");
    mode.dispose();
  });
  test(`${how} in a dug tunnel with a step in it: zombies find the way in`, () => {
    const t = tunnel(), mode = zombies(you([0.5, 0, 0.5], lift), t);
    assert.ok(flowSteps(mode.makeFlow(mode.playerAt()), 9.5, 0.5) > 0);
    mode.dispose();
  });
  test(`${how} behind a wall one block high: what a zombie can reach is still judged from your own eye`, () => {
    const { edits } = { edits: new BlockEdits() }, g = you([0.5, 0, 0.5], lift);
    edits.own.set("1,0,0", { x: 1, y: 0, z: 0, kind: "stone", colour: "#888", placed: true });
    const mode = zombies(g, { edits });
    assert.equal(mode.sees({ p: new THREE.Vector3(2.4, 0, 0.5) }, mode.playerAt()), how === "standing");
    mode.dispose();
  });
}
test("no player in the sandbox: zombies still go for the villager, else what the view looks at", () => {
  const g = you([3, 2, 4]); g.f.on = false;
  const mode = zombies(g);
  assert.deepEqual(mode.playerAt().toArray(), [9, 9, 9]);
  mode.stage.world = { person: { position: new THREE.Vector3(1, 0, 1) } };
  assert.deepEqual(mode.playerAt().toArray(), [1, 0, 1]);
  mode.dispose();
});

/** Night mobs with your eye `lift` over feet at `feet`; the kit tells the pack that lift. */
function night(lift, { world = flat, edits, feet = 0 } = {}) {
  const pack = new NightPack(), ctx = { dt: 1 / 60, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), world, eye: new THREE.Vector3(0.5, feet + lift, 0.5) };
  if (lift !== EYE) pack.eyeLift = lift; // standing: not told, so 1.62
  if (edits) { pack.edited = new EditedGround(); pack.edited.look(world, edits); pack.solid = pack.edited.solid; }
  pack.spawn(ctx, [EGGS.find((e) => e.name === "Zombie")]);
  return { pack, ctx, p: pack.targets[0].root.position };
}
for (const [how, lift] of Object.entries(WAYS)) {
  test(`${how} in a cave whose floor is one block up round you: a night mob comes up inside it, not on its roof`, () => {
    const pool = (x, z) => Math.hypot(x - 0.5, z - 0.5) < 3;
    const cave = { ...flat, solid: (x, y, z) => y < 0 || (y < 1 && !pool(x, z)) || (y >= 5 && y < 7), heightAt: () => 7 };
    assert.equal(night(lift, { world: cave }).p.y, 1);
  });
  test(`${how}: a night mob on a ledge 1.25 over you reaches you, one two blocks up does not`, () => {
    for (const [high, hits] of [[1.25, 1], [2, 0]]) {
      const world = { ...flat, heightAt: (x) => (x > 1 ? high : 0), solid: (x, y) => y < (x > 1 ? high : 0) }, n = night(lift, { world });
      n.p.set(1.2, high, 0.5);
      assert.equal(n.pack.step(n.ctx).length, hits, `${high} up`);
      n.pack.dispose();
    }
  });
  test(`${how} in a dug tunnel with a step and a bend in it: a night mob finds the way round and reaches you`, () => {
    const n = night(lift, tunnel(true)); n.p.set(5.5, 1, 4.5);
    let swipes = 0;
    for (let i = 0; i < 60 * 25; i++) swipes += n.pack.step(n.ctx).length;
    assert.ok(swipes > 0 && n.p.x < 3, `${swipes} swipes, it is at ${n.p.toArray()}`);
    n.pack.dispose();
  });
}

/* ---- 3. floating models with two tabs open */
const LIST = "polio.float-models.v1", VIEW = "polio.model-view.v1";
/** One browser: what is stored, the kept files, and the locks its open tabs hold. */
function browser({ locks = true } = {}) {
  disk.clear();
  const files = new Map(), held = new Set();
  let tabs = 0;
  const later = (r, result) => { queueMicrotask(() => { r.result = result; r.onsuccess?.(); }); return r; };
  const store = { put: (b, id) => void files.set(id, b), get: (id) => later({}, files.get(id)), delete: (id) => void files.delete(id) };
  const idb = { transaction: () => { const t = { objectStore: () => store }; queueMicrotask(() => queueMicrotask(() => t.oncomplete?.())); return t; } };
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: { open: () => later({}, idb) } });
  /** A tab: its own copy of the store. `close` lets its locks go, as the browser does. */
  async function tab() {
    const n = ++tabs, own = new Set();
    const as = async (fn) => {
      Object.defineProperty(globalThis, "navigator", { configurable: true, value: locks ? { locks: {
        request: (name, _o, hold) => { const l = { name }; held.add(l); own.add(l); return hold().then(() => { held.delete(l); own.delete(l); }); },
        query: async () => ({ held: [...held], pending: [] }) } } : {} });
      const out = await fn(); await new Promise((ok) => setTimeout(ok, 5)); return out;
    };
    const S = await import(`../src/features/models/float/store.ts?tab=${tabs}-${Math.random()}`);
    await as(() => S.loadFloating());
    return { n, S, as, close: () => { for (const l of own) held.delete(l); },
      add: (name, src = {}) => as(() => S.addFloating([{ name, files: [new File(["glb"], `${name}.glb`)], ...src }], { x: 0, y: 0 }, null)[0]),
      move: (id, x) => as(() => { S.moveFloating(id, { x }); S.settleFloating(); }), remove: (id) => as(() => S.removeFloating(id)),
      names: () => S.useFloatModels.getState().models.map((m) => m.name).sort() };
  }
  return { files, tab, list: () => JSON.parse(disk.get(LIST) ?? "[]"), at: (id) => JSON.parse(disk.get(LIST)).find((m) => m.id === id)?.x };
}
const SPIDER = { url: "https://helper.test/projects/model?project=x&path=creatures/spider/spider_a.glb" };
const KRAKEN = { url: "https://helper.test/projects/model?project=x&path=creatures/kraken/kraken_b.glb" };

test("two tabs: one added in A and one moved in B are both there after a reload", async () => {
  const b0 = browser(), first = await b0.tab(), old = await first.add("old"); first.close();
  const A = await b0.tab(), B = await b0.tab();
  const fresh = await A.add("fresh");
  await B.move(old, 777);
  assert.deepEqual(B.names(), ["old"], "nothing pops up in the other tab");
  await A.move(fresh, 55);
  assert.deepEqual([b0.at(old), b0.at(fresh)], [777, 55], "A's save keeps B's move");
  assert.deepEqual((await b0.tab()).names(), ["fresh", "old"]);
});
test("two tabs: a model removed in either stays removed, and only its own file goes", async () => {
  const b0 = browser(), first = await b0.tab(), one = await first.add("one"), two = await first.add("two"), three = await first.add("three"); first.close();
  const A = await b0.tab(), B = await b0.tab();
  await A.remove(one);
  await B.move(one, 9); await B.move(two, 300);
  await B.remove(three);
  await A.move(two, 400);
  assert.deepEqual(b0.list().map((m) => [m.id, m.x]), [[two, 400]]);
  assert.deepEqual([...b0.files.keys()], [two]);
  assert.deepEqual((await b0.tab()).names(), ["two"]);
});
test("one tab: add, move and remove are kept as before, and so is a list that was cleared", async () => {
  const b0 = browser(), A = await b0.tab(), a = await A.add("a"), b = await A.add("b");
  await A.move(a, 12); await A.remove(b);
  assert.deepEqual(b0.list().map((m) => [m.id, m.x]), [[a, 12]]);
  disk.delete(LIST); await A.move(a, 13);
  assert.equal(b0.at(a), 13);
});
test("a model whose file is gone is dropped, but not one another tab is still fetching", async () => {
  const b0 = browser(), old = { id: "fm-abc-1", name: "gone", set: "s", take: 1, takes: 1, x: 0, y: 0, w: 1, h: 1, bytes: 1 };
  disk.set(LIST, JSON.stringify([old, { ...old, id: `fm-${Date.now().toString(36)}-2`, name: "coming" }]));
  const A = await b0.tab(); await A.add("mine");
  assert.deepEqual(b0.list().map((m) => m.name), ["coming", "mine"]);
});
for (const locks of [true, false]) test(`a sandbox open in another tab keeps its file when a new tab loads${locks ? "; once that tab is closed it goes" : " (a browser with no locks)"}`, async () => {
  const b0 = browser({ locks }), A = await b0.tab(), B = await b0.tab();
  const spider = await A.add("spider", SPIDER), kraken = await B.add("kraken", KRAKEN);
  assert.equal(JSON.parse(disk.get(VIEW)).id, kraken);
  const C = await b0.tab();
  assert.deepEqual(C.names(), ["kraken"], "only the sandbox in view comes back");
  assert.ok(b0.files.has(spider), "the spider's file");
  await C.add("plain");
  assert.ok(b0.list().some((m) => m.id === spider), "still in the list");
  A.close();
  const D = await b0.tab(); await D.add("plain2");
  assert.deepEqual([D.names().includes("spider"), b0.files.has(spider), b0.list().some((m) => m.id === spider)], [false, !locks, !locks]);
});
test("another file put in a sandbox after a second tab closed it is still there after a reload", async () => {
  const b0 = browser(), A = await b0.tab(), id = await A.add("spider", SPIDER), B = await b0.tab();
  await B.remove(id);
  await A.as(() => { A.S.replaceFloatingSource(id, { name: "kraken", url: KRAKEN.url }); A.S.settleFloating(); });
  assert.deepEqual(b0.list().map((m) => m.name), ["kraken"]);
});

/* ---- 4. a fall through a portal is counted from the far portal */
const { Player } = await import("../src/features/world/player.ts");
const { feelOf } = await import("../src/features/playtest/feel/index.ts");
const { bindPortalReflect } = await import("../src/features/play/portalReflect.ts");
/** You drop five blocks into a portal in a floor 40 up and come out of `out`; until you land. */
function fallThrough(out) {
  const player = new Player(), felt = [], hole = { pos: new THREE.Vector3(0.5, 40, 0.5), normal: new THREE.Vector3(0, 1, 0) };
  let aim = hole;
  const stage = { scene: new THREE.Scene(), paused: false, guests: [], root: null, world: null, status: {}, gen: null, loop: { running: true }, wakeLoop: noop, groundAt: () => 0, oneWorld: () => null,
    playKit: () => ({ doom: { shots: [] }, edits: { target: (_w, eye) => { eye.copy(aim.pos); return { face: aim.normal.toArray(), dist: 0 }; } } }) };
  const { feel, watch } = feelOf(stage), post = feel.post.bind(feel);
  feel.post = (kind, ...rest) => { if (kind === "land") felt.push(rest[0]); return post(kind, ...rest); };
  player.mode = "walk"; player.place(0.5, 45 + EYE, 0.5, 0, 0);
  const bound = bindPortalReflect(stage, player); bound.place(); aim = out; bound.place();
  let through = 0;
  for (let i = 0; i < 60 * 8 && !player.onGround; i++) {
    const y = player.y; player.step(1 / 60, flat);
    if (y - player.y > 5) through++;
    if (i % 3 === 0) watch.tick(player.body);
  }
  watch.tick(player.body); bound.dispose();
  assert.equal(through, 1, "went through once"); assert.ok(player.onGround, "landed");
  return { felt, crater: player.body.landing?.crater ?? 0 };
}
test("in high, out of a wall just over the ground: that is a small drop, not a forty block fall", () => {
  const r = fallThrough({ pos: new THREE.Vector3(20, 2.2, 0.5), normal: new THREE.Vector3(1, 0, 0) });
  assert.deepEqual(r.felt, [], "no landing thump");
});
test("in high, out of a ceiling 12 up: a hard landing, sized by the 12 and not by the 45", () => {
  const r = fallThrough({ pos: new THREE.Vector3(20, 12, 0.5), normal: new THREE.Vector3(0, -1, 0) });
  near(r.crater, 3 * 0.7, "crater"); assert.ok(r.felt[0] > 0 && r.felt[0] < 0.6, `thump ${r.felt}`);
});
