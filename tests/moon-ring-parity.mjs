// Covers: src/features/play/moonRingLab.ts
import assert from "node:assert/strict";
import {
  RING_LAB_SCHEMA, RING_POWERS, TUNE_AXES, initialRingLab, setTune, exportRingLab, importRingLab, modMoonValue, moonCommands,
  MoonFlight, jumpHeight, MC_JUMP_HEIGHT, OXYGEN, LunarStalker, STALKER, Monolith, MONOLITH, coopMultiplier, beamStrength,
} from "../src/features/play/moonRingLab.ts";

/* 1. one Ring Lab, same JSON both ways */
assert.deepEqual(JSON.parse(JSON.stringify(RING_LAB_SCHEMA)).tune, { axes: ["size", "speed", "glow"], min: 25, max: 300, step: 5, start: 100, key: "<power>.<axis>" });
assert.deepEqual(RING_POWERS.map((p) => p.id), ["shield", "beam", "flight", "tether", "monolith"]);
assert.equal(RING_LAB_SCHEMA.keybinds.flight.key, "V");
assert.equal(RING_LAB_SCHEMA.keybinds.power_lab.key, "H");
let lab = initialRingLab();
assert.equal(Object.keys(lab.tune).length, RING_POWERS.length * TUNE_AXES.length);
assert.deepEqual(exportRingLab(lab).lab.powerTune, {}, "untouched sliders are left out, like the mod");
lab = setTune(lab, "shield", "size", 142);        // snaps to the 5% step
lab = setTune(lab, "beam", "glow", 999);          // clamps to 300
lab = setTune(lab, "tether", "speed", 3);         // clamps to 25
lab = { ...lab, corps: "Blue Hope", power: "beam", moon: { ...lab.moon, trip: 40 }, keybinds: { ...lab.keybinds, flight: "F" } };
const out = exportRingLab(lab);
assert.deepEqual(out.lab.powerTune, { "beam.glow": 300, "shield.size": 140, "tether.speed": 25 });
assert.deepEqual(out.notInMod, ["flight", "tether", "monolith"]);
const wire = JSON.parse(JSON.stringify(out));
assert.deepEqual(importRingLab(wire), lab, "export → JSON → import gives the same lab");
assert.deepEqual(exportRingLab(importRingLab(wire)), out);
// a bare mod file: other powers' rows (drill, saw) are kept out, ours read
assert.equal(importRingLab({ powerTune: { "shield.glow": 180, "drill.size": 60 } }).tune["shield.glow"], 180);
assert.throws(() => importRingLab({ lab: { powerTune: { "beam.size": 900 } } }), /Invalid beam.size/);
assert.throws(() => importRingLab({ builder: { corps: "Pink" } }), /Unknown corps/);
assert.throws(() => importRingLab([]));
assert.equal(modMoonValue("gravity", 0.22), 0.2, "the mod snaps 0.22 G to its 5% step");
assert.ok(moonCommands(lab).includes("/moon set trip 40"));
assert.ok(moonCommands(lab).includes("/moon set gravity 0.2"));
console.log("ok  1-to-1 Ring Lab JSON round-trip (mod powerTune + moon file + keys)");

/* 2. Earth → upper atmosphere → orbit → Moon, gravity and air */
const f = new MoonFlight(lab.moon.gravity);
assert.equal(f.moonGravity, 0.22);
const seen = [];
const note = () => { if (seen.at(-1) !== f.s.phase) seen.push(f.s.phase); };
note();
let choked = false;
for (let t = 0; t < 400 && f.s.phase !== "moon_surface"; t++) {
  f.step(0.1, { thrust: 400, bubble: true }); // bubble up before lift-off
  note();
  if (f.s.phase === "upper_atmosphere") assert.equal(f.s.gravity, 0.6);
  if (f.s.phase === "orbit") assert.equal(f.s.gravity, 0);
  if (!f.s.contained) choked = true;
}
assert.deepEqual(seen, ["earth", "upper_atmosphere", "orbit", "moon_surface"]);
assert.equal(choked, false, "bubble kept the air in the whole way");
assert.ok(f.s.ringCharge < 100, "the bubble costs ring charge");
assert.equal(f.s.gravity, 0.22);
// low-G jump: same push, 1/0.22 the height
let top = 0;
f.step(0.001, { jump: true, bubble: true });
for (let i = 0; i < 20000 && !f.s.onGround; i++) { f.step(0.001, { bubble: true }); top = Math.max(top, f.s.y); }
assert.ok(f.s.onGround);
assert.ok(Math.abs(top - jumpHeight(0.22)) < 0.05, `moon jump ${top.toFixed(2)} vs ${jumpHeight(0.22).toFixed(2)}`);
assert.ok(top > 4 * MC_JUMP_HEIGHT);
// bubble off on the Moon: air drains, then it hurts
const o2 = f.s.oxygen;
f.step(1, { bubble: false });
assert.equal(f.s.contained, false);
assert.equal(f.s.oxygen, o2 - OXYGEN.drainPerSec);
for (let i = 0; i < 30; i++) f.step(1);
assert.equal(f.s.oxygen, 0);
assert.ok(f.s.health < 20);
f.step(1, { bubble: true });
assert.ok(f.s.contained && f.s.oxygen > 0);
console.log("ok  Earth → orbit → Moon, 0.22 G jump, air bubble and choking");

/* 3. Lunar Stalker hunts by sound */
const st = new LunarStalker(0, 0);
const players = { j: { x: 15, z: 0 } };
assert.equal(st.hear("sneak", players.j, "j"), false, "sneaking makes no sound");
assert.equal(st.hear("walk", players.j, "j"), false, "walking 15 away is too quiet");
assert.equal(st.hear("jump_land", { x: 20, z: 0 }, "j"), false, "a landing 20 away is past its 18-block reach");
assert.equal(st.mode, "idle");
assert.equal(st.hear("jump_land", players.j, "j"), true);
assert.equal(st.mode, "listen");
st.step(STALKER.listenSec + 0.01, players);
assert.equal(st.mode, "stalk");
let struck = null;
for (let i = 0; i < 200 && !struck; i++) struck = st.step(0.05, players);
assert.equal(struck, "j");
assert.equal(st.mode, "recover");
assert.equal(st.hear("beam", players.j, "j"), false, "deaf while recovering");
st.step(STALKER.recoverSec + 0.01, players);
assert.equal(st.mode, "idle");
// loses interest if you go quiet
const st2 = new LunarStalker(0, 0);
st2.hear("beam", { x: 25, z: 0 }, "k");
st2.step(1, {});
for (let i = 0; i < 100; i++) st2.step(0.1, {});
assert.equal(st2.mode, "idle");
console.log("ok  Lunar Stalker: listen → stalk → ambush → recover, and forgets in silence");

/* 4. co-op Monolith */
assert.equal(coopMultiplier(1), 1);
assert.equal(coopMultiplier(2), 1.25);
assert.equal(coopMultiplier(9), MONOLITH.coopBonusMax);
const solo = new Monolith();
let soloSec = 0;
while (!solo.charged) { solo.step(1, [{ player: "j", distance: 10 }]); soloSec++; }
assert.equal(soloSec, 100);
const duo = new Monolith();
let duoSec = 0;
while (!duo.charged) { duo.step(1, [{ player: "j", distance: 10 }, { player: "k", distance: 12 }, { player: "k", distance: 12 }]); duoSec++; }
assert.equal(duoSec, 40, "two rings: 2 × 10 × 1.25 = 25 a second");
assert.equal(duo.charge, MONOLITH.full);
assert.equal(duo.contributors.j, 500);
assert.equal(duo.contributors.k, 500, "a doubled beam from one player counts once");
const far = new Monolith();
far.step(1, [{ player: "j", distance: 30 }]);
assert.equal(far.charge, 0, "out of range does nothing");
const half = new Monolith();
for (let i = 0; i < 10; i++) half.step(1, [{ player: "j", distance: 5, tune: 2 }, { player: "k", distance: 5, tune: 1 }]);
assert.equal(half.contributors.j, 2 * half.contributors.k, "stronger beam, bigger share");
half.step(2, []);
assert.equal(half.charge, 375 - 2 * MONOLITH.decayPerSec, "charge leaks when nobody beams");
const synced = Monolith.from(JSON.parse(JSON.stringify(half.snapshot())));
assert.deepEqual(synced.snapshot(), half.snapshot(), "snapshot round-trips for the other player");
const strong = setTune(setTune(initialRingLab(), "beam", "size", 200), "beam", "glow", 200);
assert.equal(beamStrength(strong), 2);
console.log("ok  co-op Monolith: 1 player 100 s, 2 players 40 s, fair shares, range, leak, sync");
