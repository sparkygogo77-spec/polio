// 🎪 SANDSTAGE2: every fight round has a place of its own, in the land its creatures live in. node tests/sandstage2-rules.mjs
import assert from "node:assert/strict";
import { arenaOf, arenaPlace, clearR, fightOf, ringR, spotsOf, whereOf } from "../src/features/sandrounds/scene.ts";
import { Place } from "../src/features/creatures/place.ts";
const u = (p) => `http://127.0.0.1:1/f?path=${encodeURIComponent(p)}`;
const duel = (id) => u(`creatures/_duels/duel_${id}.glb`);
assert.equal(fightOf(duel("trex_mammoth")), "trex_mammoth");
assert.equal(whereOf([{ name: "a", url: duel("croc_wolf") }]), "pond", "the crocodiles keep their pond");
assert.equal(whereOf([{ name: "a", url: duel("trex_mammoth") }, { name: "b", url: duel("trex_mammoth") }]), "place");
assert.equal(whereOf([{ name: "a", url: duel("trex_mammoth") }, { name: "b", url: duel("wasp_villager") }]), "ground", "two fights in one round: no one place");
const IDS = ["bigfoot_wolf", "godzilla_trex", "megalodon_kraken", "theropod_lizardman", "theropod_trex", "trex_mammoth", "wolves_mammoth", "wasp_villager", "zombie_villager"];
for (const id of IDS) {
  const a = arenaOf(duel(id)), n = 11, t0 = Date.now(), f = arenaPlace(a, n), p = new Place(f, f.cells), ss = spotsOf(a, n), mid = f.biomes[Math.floor(f.d / 2) * f.w + Math.floor(f.w / 2)];
  assert.ok(a.biomes.includes(mid), `${id}: its own land (${mid})`);
  for (const s of ss) {
    if (a.sea) { assert.notEqual(p.waterAt(s.x, s.z), null, `${id}: in the water`); continue; }
    assert.equal(p.waterAt(s.x, s.z), null, `${id}: dry`);
    for (const b of [-a.reach * 0.6, 0, a.reach * 0.4]) { const x = s.x + Math.cos(s.out) * b, z = s.z + Math.sin(s.out) * b; assert.equal(p.topAt(x, z), f.level, `${id}: level along the fight's line`); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(ss[i].x - ss[j].x, ss[i].z - ss[j].z) >= a.gap - 0.5, `${id}: the spots stand apart`);
  console.log(id.padEnd(20), a.name.padEnd(20), "ring", ringR(a, n), "clear", clearR(a, n), "size", f.w, "level", f.level, "biomes", [...new Set(f.biomes)].join(" "), `${Date.now() - t0} ms`);
}
console.log("ok");
