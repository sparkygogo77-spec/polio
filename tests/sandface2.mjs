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

/* The four looks of each round: every one known, an unknown one falls back to the pick, the middle stays clear. */
const C = await import("../src/features/models/float/consoleLook.ts");
check("one console look, the line (ICONS3)", C.CONSOLE_LOOK === "line" && C.consolePlace(0).bottom === 0 && C.consolePlace(0).left === 0 && C.consolePlace(300).right === 300);
check("four domino looks", G.DOMINO_LOOKS.length === 4 && G.readDominoLook("x") === G.DOMINO_PICK && G.DOMINO.small.named === false && G.DOMINO.wrap.wrap === true && G.DOMINO.side.row === true);
const P = await import("../src/features/agents/cpages/pages.ts");
check("twelve page-key looks, flattint live (ICONS3b)", P.LOOKS.length === 12 && P.DEFAULT_LOOK === "flattint" && P.readState('{"look":"grow"}').look === "grow");
const L = await import("../src/features/agents/panel/chips/look.ts");
check("four of H to rate (ICONS3 put N live)", L.CHIP_PICK === "n" && ["j", "k", "l", "m"].every((k) => L.CHIP_LOOKS.some((x) => x.key === k)));

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
