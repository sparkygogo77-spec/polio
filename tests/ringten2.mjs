#!/usr/bin/env node
/**
 * 💍 RINGTEN2: the ring from J's photo, six new takes, each with the charge of note 56 and its glow tries. What the Builder
 * makes of one: it is a ring (worn on the fist), its clips are the moves J presses (Charge is the plain charge, the four
 * glow tries are its own moves), its `fx_` parts are glow, and its light follows its own `fx_light` level: dark at rest,
 * full when charged, brighter in the flash; a ring without one keeps the old fixed glow. No browser.
 *
 *   node tests/ringten2.mjs
 */
import { heldKind, isGlowPart, movesOf, ringLight } from "../src/features/models/held/fit.ts";

let fail = 0;
const ok = (c, m, why = "") => { console.log(`${c ? "ok  " : "FAIL"} ${m}${c || !why ? "" : ` (${why})`}`); if (!c) fail++; };
const at = (path) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(path)}`;

/* ---- the six takes are rings ---- */
for (const k of ["photo", "grooves", "layered", "crackle", "carved", "everything"]) {
  const n = `ringten2_${k}`;
  ok(heldKind(n, at(`creatures/ringten2/${n}.glb`)) === "ring", `${n} is a ring, worn on the fist`, String(heldKind(n, at(`creatures/ringten2/${n}.glb`))));
}

/* ---- the moves: the clips every take carries (the card's list, in order) ---- */
const CLIPS = ["ring_idle", "ring_power_on", "ring_beam", "ring_fire", "ring_power_off", "ring_overcharge", "ring_low", "ring_hurt", "ring_put_on", "ring_take_off",
  "ring_charge", "ring_charge_fog", "ring_charge_shafts", "ring_charge_halo", "ring_charge_go_stupid"];
const moves = movesOf("ring", CLIPS), by = (id) => moves.find((m) => m.id === id);
ok(by("reload")?.label === "Charge" && by("reload")?.clip === "ring_charge", "Charge plays the plain charge (rings out from the centre, the face stays flat)", JSON.stringify(by("reload")));
ok(by("use")?.label === "Fire" && by("use")?.clip === "ring_fire", "Fire plays ring_fire", JSON.stringify(by("use")));
const own = moves.filter((m) => m.own).map((m) => m.label);
for (const l of ["Charge fog", "Charge shafts", "Charge halo", "Charge go stupid"]) ok(own.includes(l), `"${l}" is a move of its own`, own.join(", "));
ok(!own.includes("Charge"), "the plain charge is not listed twice", own.join(", "));
const tries = moves.filter((m) => m.own && /^ring_charge_/.test(m.clip ?? ""));
ok(tries.length === 4 && tries.every((m) => m.aim && !m.loop), "the four charge tries are shown raised and play once", JSON.stringify(tries));
ok(by("ring_overcharge")?.loop === true, "overcharge still goes round");

/* ---- which parts are glow ---- */
for (const n of ["fx_ray0", "fx_fog13", "fx_halo4", "fx_light"]) ok(isGlowPart(n), `${n} is glow (added light, no shadow)`);
for (const n of ["ring", "vein0", "lit9_1", "all", "glow_shell", "fxring"]) ok(!isGlowPart(n), `${n} is not`);

/* ---- the light follows the ring's own level ---- */
ok(ringLight(0.001, "ring_charge") === 0, "dark at rest (the level's 0.001)", String(ringLight(0.001, "ring_charge")));
ok(ringLight(0.3, "ring_idle") > 0 && ringLight(0.3, "ring_idle") < ringLight(1, "ring_idle"), "half lit is dimmer than full");
ok(Math.abs(ringLight(1, "ring_charge") - 2.156) < 1e-9, "full: the old ring glow's strength, near enough (2.16 against 2.5)", String(ringLight(1, "ring_charge")));
ok(ringLight(1.8, "ring_charge_go_stupid") > ringLight(1, "x") && ringLight(9, "x") === ringLight(2, "x"), "the flash is brighter, but never past twice full");
ok(ringLight(null, "ring_fire") === 2.5 && ringLight(null, "ring_beam") === 2.5 && ringLight(null, "ring_idle") === 0, "a ring with no fx_light keeps the old rule");
ok(ringLight(Number.NaN, "ring_charge") === 2.5, "a broken level falls back too");

console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
