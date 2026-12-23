#!/usr/bin/env node
/**
 * C127: the old ~500-box AN-94 try-outs never read as the real 1,850-box BO2 AN-94. No page, no server.
 *   node tests/an94-naming.mjs
 * Covers: src/features/models/modelGrid.ts, src/features/home/ModelsPane.tsx
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { an94Name, modelDisplayName, plainName } from "../src/features/models/modelGrid.ts";

const OLD = "Old 500b AR (not BO2 AN-94)", old = (says) => `Old 500b AR · ${says} (not BO2 AN-94)`;
const want = {
  "exp_solo_opus56low_gun_an94_v1.glb": old("Solo v1"),
  "exp_s56low_gun_an94_v1.glb": old("S56 Low v1"),
  "exp_s56low_opuslow_gun_an94_v2.glb": old("S56 Low v2"),
  "exp_s56med_gun_an94_v1.glb": old("S56 Med v1"),
  "exp_s56med_opuslow_gun_an94_v2.glb": old("S56 Med v2"),
  "gun_an94_1850_hx_v1.glb": "BO2 AN-94 (1850b · Helium v1)",
  "gun_an94_1850_nmed_v1.glb": "BO2 AN-94 (1850b · Neon Med v1)",
  "gun_an94_1850_nmed_to_olow_v2.glb": "BO2 AN-94 (1850b · Neon Med → Opus Low v2)",
};
for (const [file, name] of Object.entries(want)) {
  const folder = file.startsWith("exp_") ? "exp-3way-an94" : "exp-an94-1850";
  const url = `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(`${folder}/${file}`)}`;
  assert.equal(plainName(file), name);
  assert.equal(plainName(file.replace(".glb", "")), name, "no ending");
  assert.equal(plainName(file.replace(".glb", ".baked.glb")), name, "baked twin");
  assert.equal(plainName(name), name, "a name already written stays");
  assert.equal(modelDisplayName(folder, `${folder}/${file}`), name);
  assert.equal(modelDisplayName(folder, `C:\\LanternLive\\${folder}\\${file}`), name, "Windows path");
  assert.equal(an94Name("AN-94", url), name, "the address decides when the name only says AN-94");
  assert.equal(an94Name("AN-94", `${url}&v=3#top`), name, "a tail after the path");
  assert.equal(an94Name("AN-94", `/projects/model?path=${encodeURIComponent(`${folder}/${file}`)}&project=lanterns`), name, "path first");
  assert.equal(an94Name("AN-94", `${folder}/${file}?t=1`), name, "a plain path with a tail");
  assert.equal(modelDisplayName("AN-94", url), name, "a Helper address in the lists");
  console.log(`  ok   ${file} -> ${name}`);
}
assert.equal(new Set(Object.values(want)).size, Object.keys(want).length, "no two share a name");

/* anything else in the try-out folder, and the folder by itself */
assert.equal(modelDisplayName("exp-3way-an94", "exp-3way-an94/take.glb"), OLD);
assert.equal(an94Name("AN-94", "exp-3way-an94/other_v3.glb"), old("v3"));
assert.equal(plainName("exp-3way-an94"), OLD);

assert.equal(modelDisplayName("exp_3way_an94", "exp_3way_an94/take.glb"), OLD, "underscores");
/* the option letter stays; the first 24 letters already tell the drafts apart */
assert.equal(plainName("exp_solo_opus56low_gun_an94_v1_A.glb"), old("Solo v1 A"));
assert.equal(plainName("gun_an94_1850_hx_v1_b.glb"), "BO2 AN-94 (1850b · Helium v1 B)");
const drafts = Object.values(want).filter((n) => n.startsWith("Old"));
assert.equal(new Set(drafts.map((n) => n.slice(0, 24))).size, drafts.length);
/* "an94" inside another word is not an AN-94 folder */
assert.equal(modelDisplayName("titan94", "creatures/titan94/exp_solo_gun_an94_v1.glb"), "Titan94");

/* every other model reads as before */
for (const [raw, name] of [["arsenal_an94_1_2.baked.glb", "AN-94 1 · 2"], ["rn_an94_2_A", "AN-94 2 · A"], ["blockset_A_an94", "Blockset A AN-94"], ["rn_deagle_2_C", "Desert Eagle 2 · C"], ["gun1911b", "1911"], ["exp_solo_ice_wolf", "Ice wolf"], ["neon_gun_m16a2_v2.glb", "Gun m16a2 v2"]]) {
  assert.equal(an94Name(raw), null);
  assert.equal(plainName(raw), name);
}
assert.equal(modelDisplayName("Arsenal", "creatures/arsenal/exp_solo_opus56low_gun_an94_v1.glb"), "Arsenal", "a mixed folder keeps its own name");
assert.equal(modelDisplayName("Archicewolf", "creatures/arch_ice_wolf/take.glb"), "Ice wolf");

/* the places that wrote the raw file name go through the rule */
const src = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");
assert.match(src("home/ModelsPane.tsx"), /<ModelName name=\{shownName\(m\)\} \/>/);
assert.match(src("models/float/FloatModels.tsx"), /an94Name\(m\.name, m\.url\) \?\? m\.name/);
assert.match(src("models/float/RateDrawer.tsx"), /an94Name\(m\.name, m\.url\) \?\? m\.name/);
console.log("an94-naming: all passed");
