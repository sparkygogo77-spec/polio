#!/usr/bin/env node
/**
 * 🪟 SANDFACE2, the plain rules (no page, no server): readable model names.
 *   node --experimental-strip-types tests/sandface2.mjs
 * Covers: src/features/models/modelGrid.ts
 */
const G = await import("../src/features/models/modelGrid.ts");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

for (const [raw, want] of [
  ["rn_deagle_2_C", "Desert Eagle 2 · C"],
  ["rn_deagle_2_C.glb", "Desert Eagle 2 · C"],
  ["arsenal_an94_1_2", "AN-94 1 · 2"],
  ["arsenal_an94_1_2.baked.glb", "AN-94 1 · 2"],
  ["gun1911b", "1911"],
  ["wolf", "Wolf"],
]) check(`${raw} reads "${want}"`, G.plainName(raw) === want, G.plainName(raw));

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
