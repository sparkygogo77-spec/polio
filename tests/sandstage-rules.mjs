// 🎪 SANDSTAGE: one pond for ten crocodiles, each with its own ledge, in land that blends. node tests/sandstage-rules.mjs
import assert from "node:assert/strict";
import { borderSpot, freeCroc, ledges, pondPlace, pondR, whereOf, START } from "../src/features/sandrounds/scene.ts";
import { Place } from "../src/features/creatures/place.ts";
const u = (p) => `http://127.0.0.1:1/f?path=${encodeURIComponent(p)}`;
assert.equal(whereOf([{ name: "duel_croc_wolf", url: u("creatures/_duels/duel_croc_wolf.glb") }]), "pond");
assert.equal(whereOf([{ name: "monarch_10", url: u("skins/monarch_10.glb") }]), "ground");
assert.equal(whereOf([{ name: "gun1911b_A", url: u("creatures/gun1911b/gun1911b_A.glb") }]), "anvil");
assert.match(decodeURIComponent(freeCroc(u("creatures/_duels/duel_croc_wolf.glb"))), /creatures\/croc\/rn_croc_r3_t1_kept\.glb/);
const t0 = Date.now(), n = 10, f = pondPlace(n), p = new Place(f, f.cells), ls = ledges(n);
console.log("border", borderSpot(11), "R", pondR(n), "level", f.level, `${Date.now() - t0} ms`);
for (const l of ls) {
  for (const b of [1, 3, 6]) { const x = l.x + Math.cos(l.out) * b, z = l.z + Math.sin(l.out) * b; assert.equal(p.waterAt(x, z), null, "the ledge is dry"); assert.equal(p.topAt(x, z), f.level, "the ledge is level"); }
  for (const b of [1, 8, START]) assert.equal(p.waterAt(l.x - Math.cos(l.out) * b, l.z - Math.sin(l.out) * b), f.level, "water before the ledge");
}
for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const at = (l) => [l.x - Math.cos(l.out) * START, l.z - Math.sin(l.out) * START], [a, b] = [at(ls[i]), at(ls[j])]; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 4.5, "crocodiles swim apart"); }
console.log("biomes", [...new Set(f.biomes)].join(" ")); console.log("ok");
