// 💾 SCENEFILE: a sandbox is one scene under its own key. Node only, no server:
//   node tests/scenefile.mjs
// Round trip (toScene → JSON → readScene → fromScene), the old five keys folded in once with sizes, senses and tune
// kept, two views never sharing a scene, Save-as style copies and the Helper's scenes folder.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as S from "../src/features/creatures/scenefile.ts";
import { readScenes, saveScene } from "../helper/server/scenes.ts";

const kvOf = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), m }; };
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`ok ${name}`); };

const SPIDER = "/api/models/file?path=creatures/spider/spider_r2_t1.glb", MEGA = "/api/models/file?path=creatures/megalodon/megalodon_r1_t2.glb", CRAB = "/api/models/file?path=creatures/crab/spider_crab_r3_t1.glb";

ok("round trip keeps everything", () => {
  const sc = S.toScene({ id: "s1abc", name: "Crab vs spider", main: CRAB, guests: [{ id: "spider-r2-t1", name: "Spider", url: SPIDER }], selected: "spider-r2-t1", seed: "777", place: "desert-village", worldSize: 192,
    tune: { sight: 2, reach: 1.5 }, shake: "soft", senses: { "main:crab": { see: 30 }, "spider-r2-t1": { hear: 12 }, "other-sandbox-guest": { see: 1 } },
    creatures: [{ id: "main", at: [1.234, 0, 2], size: 1.5 }, { id: "spider-r2-t1", at: [4, 0, 5], heading: 1.2345, size: 1 }], camera: { at: [0, 5, 10], look: [0, 0, 0] }, now: 1000 });
  const back = S.readScene(JSON.parse(S.sceneFile(sc)));
  assert.deepEqual(back, sc);
  assert.equal(sc.mainOwn.size, 1.5);
  assert.deepEqual(sc.mainOwn.at, [1.23, 0, 2]);
  assert.equal(sc.creatures[0].heading, 1.23);
  assert.equal(sc.creatures[0].size, undefined, "size 1 is not kept");
  assert.deepEqual(Object.keys(sc.senses).sort(), ["main:crab", "spider-r2-t1"], "senses of creatures not in this scene are dropped");
  const f = S.fromScene(back);
  assert.equal(f.seed, "777"); assert.equal(f.place, "desert-village"); assert.equal(f.shake, "soft");
  assert.deepEqual(f.tune, { sight: 2, reach: 1.5 });
  assert.deepEqual(f.guests, [{ id: "spider-r2-t1", name: "Spider", url: SPIDER }]);
  assert.equal(f.sizes["spider_crab_r3_t1"], 1.5);
});

ok("malformed scenes are read safely", () => {
  assert.equal(S.readScene(null), null);
  assert.equal(S.readScene({ id: "../x", main: CRAB }), null);
  const sc = S.readScene({ id: "s2xyz", main: CRAB, creatures: [{ id: "main", url: SPIDER }, { id: "a", url: SPIDER }, { id: "a", url: MEGA }, { nope: 1 }], selected: "ghost", fight: { tune: { sight: "x", reach: 2 } } });
  assert.deepEqual(sc.creatures.map((c) => c.id), ["a"]);
  assert.equal(sc.selected, "main");
  assert.deepEqual(sc.fight.tune, { reach: 2 });
  assert.equal(sc.world.seed, S.DEFAULT_SEED);
});

ok("migrate folds the five old keys and keeps sizes, senses and tune", () => {
  const old = {
    sandbox: JSON.stringify({ main: CRAB, guests: [{ id: "spider-r2-t1", name: "Spider", url: SPIDER }], selected: "spider-r2-t1" }),
    sizes: JSON.stringify({ spider_crab_r3_t1: 2, spider_r2_t1: 0.5 }),
    senses: JSON.stringify({ "main:crab": { see: 40 }, "spider-r2-t1": { reach: 3 } }),
    tune: JSON.stringify({ sight: 1.5, hearing: 1, heard: 1, shake: 1, reach: 2, knock: 1, damage: 1 }),
    seed: "4242",
    shake: "off",
  };
  const sc = S.migrate(old, "s3mig", 5);
  assert.equal(sc.main, CRAB);
  assert.equal(sc.mainOwn.size, 2);
  assert.equal(sc.creatures[0].size, 0.5);
  assert.deepEqual(sc.senses, { "main:crab": { see: 40 }, "spider-r2-t1": { reach: 3 } });
  assert.equal(sc.fight.tune.sight, 1.5); assert.equal(sc.fight.tune.reach, 2);
  assert.equal(sc.world.seed, "4242"); assert.equal(sc.fight.shake, "off");
  assert.equal(sc.selected, "spider-r2-t1");
  assert.equal(S.migrate({}, "s3none"), null, "no old sandbox: nothing to fold");
});

ok("the old sandbox is folded once, into the view of the same model", () => {
  const kv = kvOf({ [S.OLD_KEYS.sandbox]: JSON.stringify({ main: CRAB, guests: [{ id: "megalodon-r1-t2", name: "Megalodon", url: MEGA }], selected: "main" }), [S.OLD_KEYS.sizes]: JSON.stringify({ megalodon_r1_t2: 3 }) });
  let i = 0; const id = () => `s4id${i++}`;
  const a = S.sceneForView(kv, "view-a", CRAB, "Crab", 10, id);
  assert.equal(a.creatures.length, 1, "the crab's view gets its old sandbox back");
  assert.equal(a.creatures[0].size, 3);
  assert.equal(kv.getItem(S.MIGRATED), "1");
  const again = S.sceneForView(kv, "view-a", CRAB, "Crab", 11, id);
  assert.equal(again.id, a.id, "a reload brings the same scene back");
  assert.equal(S.listScenes(kv).length, 1);
});

ok("two sandboxes never share state (no megalodon bleeding in)", () => {
  const kv = kvOf({ [S.OLD_KEYS.sandbox]: JSON.stringify({ main: SPIDER, guests: [{ id: "megalodon-r1-t2", name: "Megalodon", url: MEGA }], selected: "main" }) });
  let i = 0; const id = () => `s5id${i++}`;
  const crab = S.sceneForView(kv, "view-crab", CRAB, "Crab", 10, id);
  assert.equal(crab.creatures.length, 0, "a sandbox of another model starts with only its model");
  const spiderAgain = S.sceneForView(kv, "view-spider-2", SPIDER, "Spider", 11, id);
  assert.equal(spiderAgain.creatures.length, 0, "the folded sandbox went to the first view only; a second view starts empty");
  assert.equal(S.listScenes(kv).length, 3, "the folded one stays in Open");
  // each scene is its own key: changing one leaves the other alone
  const crab2 = { ...crab, creatures: [{ id: "spider-r2-t1", name: "Spider", url: SPIDER }], at: 20 };
  S.putScene(kv, crab2);
  assert.equal(S.getScene(kv, spiderAgain.id).creatures.length, 0);
  assert.equal(S.getScene(kv, crab.id).creatures.length, 1);
  assert.equal(S.listScenes(kv)[0].id, crab.id, "newest first");
  assert.deepEqual(S.viewScenes(kv), { "view-crab": crab.id, "view-spider-2": spiderAgain.id });
});

ok("send words carry the scene file", () => {
  const sc = S.emptyScene("s6snd", CRAB, "Crab", 1);
  const t = S.sendText(sc, "  make the crab bigger ");
  assert.match(t, /^make the crab bigger\n\nSandbox scene "Crab sandbox"/);
  assert.deepEqual(S.readScene(JSON.parse(t.slice(t.indexOf("{")))), sc);
});

ok("the Helper keeps scenes in handovers/scenes, newest first", () => {
  const dir = mkdtempSync(join(tmpdir(), "scenefile-"));
  try {
    assert.equal(saveScene(dir, { id: "../evil", main: CRAB, creatures: [] }).ok, false);
    assert.equal(saveScene(dir, { id: "s7a", creatures: [] }).ok, false);
    assert.equal(saveScene(dir, { ...S.emptyScene("s7a", CRAB, "Crab", 1) }).ok, true);
    assert.equal(saveScene(dir, { ...S.emptyScene("s7b", SPIDER, "Spider", 2) }).ok, true);
    const all = readScenes(dir);
    assert.deepEqual(all.map((x) => x.id), ["s7b", "s7a"]);
    assert.deepEqual(S.readScene(all[1]), S.emptyScene("s7a", CRAB, "Crab", 1));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

console.log(`scenefile: ${n} passed`);
