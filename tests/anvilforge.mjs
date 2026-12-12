#!/usr/bin/env node
/**
 * 🔨 ANVILFORGE's plain rules (J, 12 Dec 2026): which parts come off a gun and which option each one is, what the smith
 * does when, what each part can be set to, the sun's light by the hour, and which way a lantern faces.
 *   node tests/anvilforge.mjs
 */
import assert from "node:assert/strict";
import * as F from "../src/features/models/anvil/forgeRules.ts";
import * as D from "../src/features/models/engine/daylight.ts";
import { faceTurn } from "../src/features/play/ports.ts";

let n = 0;
const t = (name, f) => { f(); n++; console.log("ok", name); };

t("a gun's a_ bones come off, its own g_ bones never do", () => {
  for (const [b, k] of [["a_mag", "Magazine"], ["a_rail", "Light"], ["a_guard", "Laser"], ["a_muzzle", "Silencer"], ["a_sight", "Sight"], ["a_gripL", "Grip"], ["a_gripR", "Grip"]]) assert.equal(F.slotOf(b)?.kind, k, b);
  for (const b of ["g_mag", "g_slide", "mag_mesh", "a_beam_Greengua", "a_glow_Reddot", "root"]) assert.equal(F.slotOf(b), null, b);
  assert.equal(F.groupOf("gripL"), F.groupOf("gripR"));
});
const options = [
  { key: "A", label: "A · Everything on", parts: ["sight1", "light2", "laser2", "silencer1", "mag2", "grip3"] },
  { key: "F", label: "F · Light · Silver torch", parts: ["light2"] }, { key: "I", label: "I · Laser · Green guard laser", parts: ["laser2"] },
  { key: "N", label: "N · Magazine · Steel 8", parts: ["mag1"] }, { key: "O", label: "O · Magazine · Long 14", parts: ["mag2"] }, { key: "T", label: "T", parts: ["comp1"] },
];
t("a part on the anvil leads to its own option", () => {
  const key = (g) => F.optionOfPart(g, options[0], options)?.option?.key;
  assert.equal(key("mag"), "O"); assert.equal(key("rail"), "F"); assert.equal(key("guard"), "I");
  assert.equal(F.optionOfPart("muzzle", options[5], options).option.key, "T");
  assert.equal(F.optionOfPart("mag", options[1], options), null);
  assert.equal(F.shortLabel(options[4].label), "Long 14");
});
t("the smith: lava, pull, his own anvil, three blows, then yours", () => {
  const seen = []; for (let s = 0; s < F.FORGE_S + 0.1; s += 0.01) { const p = F.forgeAt(s); if (seen.at(-1) !== p.step) seen.push(p.step); }
  assert.deepEqual(seen, ["reach", "dip", "pull", "turn", "strike", "carry", "set", "back", "done"]);
  let b = 0, was = 0; for (let k = 0; k <= 1.0001; k += 0.013) { b += F.blows(was, k); was = k; } b += F.blows(was, 1);
  assert.equal(b, 3);
  let h = 2; for (let s = 0; s < F.FORGE_S; s += 0.05) { const x = F.heatAt(s); assert.ok(x <= h + 1e-9); h = x; }
});
t("one part at a time; seen once, never again; the same gun brings only the new part", () => {
  assert.deepEqual(F.forgePlan({ seen: false, sameGun: false, groups: ["mag", "rail"] }), ["whole", "mag", "rail"]);
  assert.deepEqual(F.forgePlan({ seen: false, sameGun: true, groups: ["mag"] }), ["mag"]);
  assert.deepEqual(F.forgePlan({ seen: true, sameGun: false, groups: ["mag"] }), []);
});
t("each part has the settings he listed", () => {
  const ids = (k, w) => F.settingsFor(k, null, w).map((s) => s.id);
  for (const x of ["reach", "power", "shine"]) assert.ok(ids("Light").includes(x));
  for (const x of ["rounds", "reload", "shade"]) assert.ok(ids("Magazine").includes(x));
  assert.equal(F.settingsFor("Magazine", null, "Long 14. red foot").find((s) => s.id === "rounds").value, 14);
  assert.equal(F.settingsFor("Silencer", { sound: { gain: 0.3, reach_blocks: 10 } }).find((s) => s.id === "heard").value, 10);
  const all = ["Gun", "Light", "Laser", "Magazine", "Silencer", "Sight", "Grip"]; for (const k of all) for (const s of F.settingsFor(k)) assert.ok(s.value >= s.min && s.value <= s.max, `${k} ${s.id}`);
});
t("the hand takes the parts' numbers over the gun's", () => {
  const h = F.handTune({ kick: 0.8, rounds: 8 }, [{ kind: "Magazine", values: { rounds: 14, reload: 2 } }, { kind: "Grip", values: { kick: 0.5 } }, { kind: "Sight", values: { zoom: 4 } }]);
  assert.equal(h.rounds, 14); assert.equal(h.reload, 2); assert.equal(h.zoom, 4); assert.ok(Math.abs(h.kick - 0.4) < 1e-9);
  assert.deepEqual(F.handTune({}, []), F.PLAIN_HAND);
});
t("the notes say what he moved and that it goes to the end of the turn", () => {
  const s = F.settingsFor("Light"), note = F.polishNote({ name: "Silver torch", option: "F", words: "brighter", changes: F.changed(s, { reach: 60, power: 1 }) });
  assert.match(note, /end of this turn/); assert.match(note, /F, Silver torch/); assert.match(note, /brighter/); assert.match(note, /Light distance: 40 blocks → 60 blocks/); assert.ok(!/Power/.test(note));
});
t("the sun: up in the east, high and white at noon, low and orange in the evening, the moon at night", () => {
  const at = (h) => D.daylight(h), noon = at(12), eve = at(17.4), night = at(0);
  assert.ok(at(7).dir[0] > 0 && at(17).dir[0] < 0);
  assert.ok(Math.abs(noon.height - 62) < 0.5 && Math.abs(noon.power - 1) < 0.02);
  const red = (d) => d.colour[0] / d.colour[2];
  assert.ok(red(eve) > 1.8 * red(noon), "evening is redder"); assert.ok(eve.power < 0.8 * noon.power && eve.power > 0.05);
  assert.ok(night.moon && night.power < 0.2 && night.dir[1] > 0 && night.colour[2] > night.colour[0]); assert.ok(night.sky < 0.2);
  assert.ok(Math.abs(D.airMass(90) - 1) < 0.01 && D.airMass(0) > 35);
  let was = at(0); for (let h = 0; h < 24; h += 0.02) { const d = at(h); assert.ok(Math.abs(d.power - was.power) < 0.06, `jump at ${h}`); was = d; }
  assert.equal(D.clockOf(10.5), "10:30");
});
t("a lantern's port looks at you", () => {
  assert.equal(faceTurn("/models/dark_lantern.glb"), Math.PI); assert.equal(faceTurn("dark_lantern_g3"), Math.PI); assert.equal(faceTurn("/models/dark_lantern_L1.glb"), 0);
  assert.equal(faceTurn("http://x/projects/model?project=lanterns&path=creatures%2Fdark_lantern_L1.glb"), 0);
  assert.equal(faceTurn("new.glb", 0.2), 0); assert.equal(faceTurn("new.glb", -0.2), Math.PI);
});
console.log(`${n}/${n}`);
