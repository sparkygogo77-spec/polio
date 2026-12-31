// 🎞 ANIMMAP: the animation map's rules, no server (node tests/animmap.mjs).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  orderedAnims, moveBefore, cycle, nextRelation, withOverrides, branchesOf, queueAnim, queueItem, soundTrack, playingAt, guessLinks, findNode, puppetKind, secondsOf, labAt, drawLink, allLinks,
} from "../src/features/animmap/mapRules.ts";

const load = (id) => JSON.parse(readFileSync(new URL(`../src/features/animmap/maps/${id}.animmap.json`, import.meta.url), "utf8"));
const ring = load("green-ring"), web = load("webshooters"), spider = load("spider");
const { standIn, familyOf, suggested } = await import("../src/features/animmap/standIns.ts");
let n = 0; const ok = (name, f) => { f(); n++; console.log("ok", name); };

ok("every link names a real anim or step", () => {
  for (const m of [ring, web, spider]) for (const l of m.links) { assert.ok(findNode(m, l.from), `${m.id} ${l.from}`); assert.ok(findNode(m, l.to), `${m.id} ${l.to}`); }
});
ok("no step of Doctor Doom's draws the web line; the webshooter's still do", () => {
  const steps = (m) => m.anims.flatMap((a) => a.chain);
  for (const s of steps(load("doom"))) assert.equal(puppetKind(s), "none", s.id);
  assert.ok(steps(web).some((s) => puppetKind(s) === "line") && steps(ring).some((s) => puppetKind(s) === "take"));
  assert.ok(steps(load("rage-bull")).every((s) => puppetKind(s) === "bull"));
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
/* ---- 🎞 ANIMMAP2 ---- */
ok("Play on the model: each item's take at its window, looping inside it; no take → the model holds still", () => {
  const charge = ring.anims.find((a) => a.id === "charge");
  const q = queueAnim(charge, {}, { "lantern-charge/game": 16 });
  assert.equal(labAt(q, 1).clip.take, "game"); assert.equal(+labAt(q, 1).tt.toFixed(2), 1);
  const loopStart = q[0].seconds;
  const l = labAt(q, loopStart + 0.5);
  assert.equal(l.index, 1); assert.ok(l.tt >= (q[1].clip.from ?? 0));
  const ws = queueAnim(web.anims.find((a) => a.id === "slingshot"), {});
  assert.equal(labAt(ws, 0.2).clip, null);
  assert.equal(labAt(q, 999), null);
});
ok("a drawn line follows directly, is never guessed, drawn twice is taken back; inside one animation refused", () => {
  const a = drawLink(ring, [], "charge-out", "use");
  assert.deepEqual(a, [{ from: "charge-out", to: "use", type: "follows" }]);
  assert.deepEqual(drawLink(ring, a, "charge-out", "use"), []);
  assert.equal(drawLink(ring, [], "charge-in", "charge-out"), null);
  const links = allLinks(ring, [{ from: "charge-out", to: "construct", type: "follows" }], {});
  const k = links.filter((x) => x.from === "charge-out" && x.to === "construct");
  assert.equal(k.length, 1); assert.equal(k[0].type, "follows"); assert.ok(!k[0].guessed);
  const charge = ring.anims.find((x) => x.id === "charge");
  assert.ok(branchesOf(ring, charge, allLinks(ring, a, {})).some((b) => b.target.id === "use" && b.link.type === "follows"));
});
ok("the spider has a map: its recorded clips, step ids the clip names, the bites as variations", () => {
  const attack = spider.anims.find((a) => a.id === "attack");
  assert.deepEqual(attack.chain[0].variants.map((v) => v.id), ["spider_strike", "spider_bite_a", "spider_bite_b"]);
  assert.equal(orderedAnims(spider)[0].id, "idle");
  assert.equal(spider.anims.filter((a) => a.chain.length).length, spider.anims.length);
});
ok("every game sound the maps play gets its own stand-in, at the mod's pitch and loudness", () => {
  const ids = ["minecraft:block.amethyst_block.chime", "minecraft:block.beacon.activate", "minecraft:entity.slime.squish_small", "minecraft:item.crossbow.loading_start",
    "minecraft:item.crossbow.shoot", "minecraft:item.trident.throw", "minecraft:item.mace.smash_ground_heavy", "minecraft:entity.fishing_bobber.retrieve", "minecraft:block.respawn_anchor.deplete"];
  const fams = ids.map(familyOf);
  assert.equal(new Set(fams).size, fams.length, fams.join(","));
  assert.ok(!fams.includes("blip"));
  const lo = standIn(ids[0], 0.5, 1), hi = standIn(ids[0], 2, 0.5);
  assert.equal(hi.layers[0].from / lo.layers[0].from, 4);
  assert.ok(hi.layers[0].gain < lo.layers[0].gain);
  assert.ok(standIn("minecraft:item.trident.throw").layers.every((l) => Number.isFinite(l.from) && l.length > 0));
  assert.equal(suggested("minecraft:block.beacon.power_select (0.6, pitch 0.8) as the lantern comes up"), "minecraft:block.beacon.power_select");
  assert.equal(suggested("Silent is fine."), null);
});
console.log(`${n} passed`);
