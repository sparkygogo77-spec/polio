#!/usr/bin/env node
/**
 * 💍 RINGREDO: the Lantern Ring from J's own pictures (3), nine ring designs (each a corps or power look) and his lanterns (9).
 * What the Builder makes of them: every ring is a ring (worn on the fist), every lantern a lantern; each file carries its light
 * colour as the position of its empty `fx_tint` node, the colour its card names, so the held view's light shines in it
 * (item.ts lightTint, view.ts); a file without one keeps the old colours. No browser. The files are read from LanternLive when
 * they are on this PC (they are not in the repo); without them only the names are checked.
 *
 *   node tests/ringredo.mjs
 */
import fs from "node:fs";
import { heldKind, isGlowPart } from "../src/features/models/held/fit.ts";

let fail = 0;
const ok = (c, m, why = "") => { console.log(`${c ? "ok  " : "FAIL"} ${m}${c || !why ? "" : ` (${why})`}`); if (!c) fail++; };
const at = (p) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(p)}`;
const RINGS = ["mc", "face", "real", "fear", "rage", "hope", "avarice", "love", "compassion", "life", "death", "dark"];
const LANTERNS = ["power", "classic", "blue", "yellow", "red", "orange", "violet", "dark", "nebula"];

for (const k of RINGS) { const n = `ring_redo_${k}`; ok(heldKind(n, at(`creatures/ringredo/${n}.glb`)) === "ring", `${n} is a ring`, String(heldKind(n, at(`creatures/ringredo/${n}.glb`)))); }
for (const k of LANTERNS) { const n = `lantern_redo_${k}`; ok(heldKind(n, at(`creatures/ringredo/${n}.glb`)) === "lantern", `${n} is a lantern`, String(heldKind(n, at(`creatures/ringredo/${n}.glb`)))); }
ok(isGlowPart("fx_tint") && isGlowPart("fx_light"), "fx_tint and fx_light are effect nodes, never drawn as solid parts");

/* ---- the files themselves, when this PC has them ---- */
const DIR = process.env.RINGREDO_DIR || "C:/Users/Josh/Documents/LanternLive/creatures/ringredo";
const json = (f) => { const b = fs.readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8")); };
if (fs.existsSync(DIR)) {
  for (const n of [...RINGS.map((k) => `ring_redo_${k}`), ...LANTERNS.map((k) => `lantern_redo_${k}`)]) {
    const g = json(`${DIR}/${n}.glb`), card = JSON.parse(fs.readFileSync(`${DIR}/${n}.card.json`, "utf8"));
    const tint = g.nodes.find((x) => x.name === "fx_tint"), light = g.nodes.find((x) => x.name === "fx_light");
    const want = card.light.map((v) => v / 255), got = tint?.translation ?? [];
    ok(!!tint && !tint.mesh && want.every((v, i) => Math.abs(v - got[i]) < 0.01), `${n}: fx_tint carries its card's light colour`, JSON.stringify({ want, got }));
    ok(!!light, `${n}: has fx_light (the level the held view follows)`);
    const names = new Set(g.animations.map((a) => a.name));
    ok(card.clips.every((c) => names.has(c.name)), `${n}: every clip on its card is in the file (${names.size})`);
    ok(card.faces < 5000, `${n}: ${card.faces} faces, under 5,000`);
  }
} else console.log("skip: no LanternLive files on this PC");

console.log(fail ? `${fail} FAILED` : "all ok");
process.exit(fail ? 1 : 0);
