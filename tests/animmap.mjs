// 🎞 ANIMMAP: the animation map's rules, no server (node tests/animmap.mjs).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  orderedAnims, moveBefore, cycle, nextRelation, withOverrides, branchesOf, queueAnim, queueItem, soundTrack, playingAt, guessLinks, findNode, secondsOf,
} from "../src/features/animmap/mapRules.ts";

const load = (id) => JSON.parse(readFileSync(new URL(`../src/features/animmap/maps/${id}.animmap.json`, import.meta.url), "utf8"));
const ring = load("green-ring"), web = load("webshooters");
let n = 0; const ok = (name, f) => { f(); n++; console.log("ok", name); };

ok("every link names a real anim or step", () => {
  for (const m of [ring, web]) for (const l of m.links) { assert.ok(findNode(m, l.from), `${m.id} ${l.from}`); assert.ok(findNode(m, l.to), `${m.id} ${l.to}`); }
});
ok("universal orbs first, then the model's own; a dragged order wins", () => {
  const ids = orderedAnims(ring).map((a) => a.id);
  assert.deepEqual(ids, ["idle", "pick-up", "use", "walk-bob", "charge", "construct"]);
  const saved = moveBefore(ids, "construct", "idle");
  assert.equal(orderedAnims(ring, saved)[0].id, "construct");
});
ok("variations cycle both ways", () => { assert.equal(cycle(0, 4, -1), 3); assert.equal(cycle(3, 4, 1), 0); });
ok("a pressed line steps its relation and stops being guessed", () => {
  assert.equal(nextRelation("never"), "follows");
  const l = withOverrides(ring.links, { "charge-out>construct": "follows" }).find((x) => x.to === "construct");
  assert.equal(l.type, "follows"); assert.equal(l.guessed, false);
});
ok("charging branches out to construct from its last step", () => {
  const charge = ring.anims.find((a) => a.id === "charge");
  const b = branchesOf(ring, charge, ring.links).find((x) => x.target.id === "construct");
  assert.equal(b.fromNode, "charge-out"); assert.equal(b.link.type, "can-follow");
});
ok("an orb queues its whole chain, a loop at the shown variant, with take lengths", () => {
  const charge = ring.anims.find((a) => a.id === "charge");
  const q = queueAnim(charge, { "charge-loop": 2 }, { "lantern-charge/quick-pump": 7 });
  assert.equal(q.length, 3); assert.equal(q[1].label, "Charging: Quick pump"); assert.equal(q[1].seconds, 7); assert.equal(q[0].seconds, 3);
  assert.equal(secondsOf(charge.chain[2], 0), 0.8);
});
ok("the sound track lays sounds on the queue's time line; edits move, mute, swap", () => {
  const sling = web.anims.find((a) => a.id === "slingshot");
  const q = queueAnim(sling, {});
  const t0 = soundTrack(q);
  assert.equal(t0.total.toFixed(1), "2.8"); assert.deepEqual(t0.sounds.map((s) => +s.at.toFixed(2)), [0, 1.2, 1.8]);
  const id = t0.sounds[1].id;
  const t1 = soundTrack(q, { [id]: { dt: 0.3, mute: true, name: "crossbow shoot" } });
  assert.equal(+t1.sounds[1].at.toFixed(2), 1.5); assert.equal(t1.sounds[1].muted, true); assert.equal(t1.sounds[1].name, "crossbow shoot");
  assert.deepEqual(playingAt(q, 1.3), { index: 1, into: 1.3 - 1.2 });
  assert.equal(playingAt(q, 9).index, -1);
});
ok("guessed relations from shared names are marked guessed", () => {
  const m = { ...web, anims: [...web.anims, { id: "swing2", label: "Swing low", icon: "swing", universal: false, chain: [] }] };
  const g = guessLinks(m).find((l) => l.to === "swing2" || l.from === "swing2");
  assert.equal(g.type, "variant"); assert.equal(g.guessed, true);
});
ok("a branch box queues the step it reaches", () => {
  const shoot = web.anims.find((a) => a.id === "shoot");
  const bs = branchesOf(web, shoot, web.links);
  assert.ok(bs.length >= 4);
  const zip = bs.find((b) => b.target.id === "zip");
  assert.equal(queueItem(zip.target, zip.targetNode, 0).node, "web-zip");
});
console.log(`${n} passed`);
