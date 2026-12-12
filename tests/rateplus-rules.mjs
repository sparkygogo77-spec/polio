#!/usr/bin/env node
/**
 * ⭐ RATEPLUS, the plain rules (no page, no server): the kind of a round, its groups, the scales, the reasons, the parts,
 * what goes to the chat, and how many of a chat's questions are answered.
 *
 *   node tests/rateplus-rules.mjs [lanes.json]     with the real feed, prints the kind it gives every open round
 *
 * Covers: src/features/rounds/rateRules.ts, src/features/verdict/verdictRules.ts
 */
import { readFileSync } from "node:fs";
const R = await import("../src/features/rounds/rateRules.ts");
const V = await import("../src/features/verdict/verdictRules.ts");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const glb = [{ label: "A", glb: "a.glb" }], pic = [{ label: "A", picture: "a.png" }];

/* ---- the kind (real titles from J's feed) ---- */
for (const [id, title, options, want] of [
  ["arsenal-an94-1", "🧤 AN-94: the three box counts on your grid (45, 172, 560 boxes)", glb, "model"],
  ["arsenal-an94-1-anim", "🧤 The AN-94's moves, judged apart from the look. Every take has the same 9 clips.", glb, "animation"],
  ["attach1911-1", "🔩 Attachments for your silver 1911: seven kinds, three of each", glb, "attachment"],
  ["attach1911-1-anim", "🔩 How the attachments go on, judged apart from their looks.", glb, "animation"],
  ["texpolish-trex-1", "🦖 Your T-rex, polished: texture, detail and lines.", glb, "texture"],
  ["theroskin-1", "🦖 Your theropod C, polished: texture, detail and lines. Three new hides", glb, "texture"],
  ["anim100-croc", "🐊 18 new animations for your croc, all on the same model", glb, "animation"],
  ["godzilla4-1-beam", "🦖 New atomic breath beams, same cyan", glb, "effect"],
  ["properpages-look-1", "📑 The coordinator panel's five pages: how their keys look", pic, "look"],
  ["iconsets-helix", "🧬 20 helix icons, no white box", pic, "look"],
  ["wasp-1-stinger", "🐝 The stinger in 6 levels of gnarly, clean to grotesque", pic, "model"],
  ["q-1", "Merge now or wait?", [{ label: "Now" }], "words"],
]) check(`${id} is ${want}`, R.kindOf({ id, title, options }) === want, R.kindOf({ id, title, options }));

/* ---- the groups ---- */
const att = [["A", "Everything on"], ["B", "Sight · Red dot"], ["C", "Sight · Night sights"], ["N", "Magazine · Steel 8"], ["O", "Magazine · Long 14"], ["K", "Silencer · Long round can"], ["L", "Silencer · Square silver"]].map(([key, l]) => ({ key, label: `${key} · ${l}` }));
const g = R.groupsOf(att);
check("the attachments split by type, the odd one last", g.map((x) => `${x.name}:${x.options.map((o) => o.key).join("")}`).join() === "Sight:BC,Magazine:NO,Silencer:KL,Other:A", g.map((x) => x.name).join());
check("box counts group too", R.groupsOf(["45", "45", "172", "172"].map((n, i) => ({ key: "ABCD"[i], label: `${"ABCD"[i]} · ${n} boxes · x${i}` }))).map((x) => x.name).join() === "45 boxes,172 boxes");
check("a round with no types stays whole", R.groupsOf([{ key: "1", label: "1 · Saw hooks" }, { key: "2", label: "2 · Ash grey" }]).length === 0);
check("the letter is said once", R.bareLabel({ key: "C", label: "C · Cloak leave" }) === "Cloak leave" && R.bareLabel({ key: "a", label: "Cloak" }) === "Cloak");

/* ---- scales, reasons, parts ---- */
check("detail is best in the middle", R.detailWord(0) === "Just right" && /busy/.test(R.detailWord(4)) && /plain/.test(R.detailWord(-1)) && R.detailColour(0) !== R.detailColour(5) && R.detailColour(5) === R.detailColour(-5));
let r = R.setScale(R.setScale(R.EMPTY, "concept", 9), "detail", 0);
check("0 on detail is kept, the same press takes it off", r.detail === 0 && !("detail" in R.setScale(r, "detail", 0)) && R.readRates(JSON.parse(JSON.stringify(r))).detail === 0);
check("every kind has good, bad and too much", R.KINDS.every((k) => ["good", "bad", "much"].every((s) => R.reasonsFor(k).some((x) => x.side === s))));
check("a broken store reads as nothing", !R.hasRates(R.readRates({ concept: 44, detail: "x", reasons: 3, parts: { grip: 12 } })) && !R.hasRates(R.readRates(null)));
check("the parts come off its words and its meshes", R.partsOf({ label: "C · 45 boxes · Kitted out", desc: "Launcher under the barrel and a sight on top" }, ["g_slide_mesh_1", "flash", "g_mag"]).join() === "Slide,Magazine,Sight,Barrel,Launcher", R.partsOf({ label: "C", desc: "Launcher under the barrel and a sight on top" }, ["g_slide_mesh_1", "flash", "g_mag"]).join());

/* ---- J's own example: 560 is too much, 172 is his best ---- */
const opt = (key, n, score, reasons = [], parts = {}) => ({ key, label: `${key} · ${n} boxes · x`, score, rates: { reasons, parts } });
const round = [opt("B", 45, 5), opt("E", 172, 9, [], { grip: 9 }), opt("H", 560, 4, ["manyboxes"], { grip: 6, Barrel: 8 })];
check("too many at 560 and 172 liked asks for an in-between", R.boxAdvice(round) === "Boxes: 172 boxes is the best so far, 560 is too many. Next round: between 172 and 560, closer to 172.", R.boxAdvice(round));
check("no box reason, no box advice", R.boxAdvice([opt("E", 172, 9)]) === "");
check("the best of each part, 7 and up", R.bestParts(round).map((b) => `${b.part}${b.key}${b.n}`).join() === "gripE9,BarrelH8");
r = { concept: 8, execution: 6, detail: 3, reasons: ["manyboxes", "shape"], parts: { Grip: 9 } };
const said = R.rateWords(r, { kind: "model", round });
check("the chat reads scales, reasons by side, parts and what to start from", /concept 8\/10, execution 6\/10, detail: too busy \(\+3; 0 is best\)/.test(said) && /Good: shape is right\./.test(said) && /Too much: too many boxes\./.test(said) && /grip 9\/10/.test(said) && /Start the next one with my best rated parts/.test(said) && /between 172 and 560/.test(said), said.replace(/\n/g, " / "));
const p = V.verdictPress("q", "h", "bad", "too busy", [], 4, said);
check("it rides on the rating's own press, after his words", p.text.startsWith("Rated 4/10 (Not yet): too busy\nScales:") && V.verdictNote("h", "bad", "", [], 4, said).includes("\nScales:"));
check("without it the press is as it was", V.verdictPress("q", "h", "bad", "", [], 4).text === "Rated 4/10 (Not yet)");

/* ---- answered ---- */
const t = R.tally([{ id: "1", who: "arsenal", open: true }, { id: "2", who: "arsenal", open: false }, { id: "2", who: "arsenal", open: false }, { id: "3", who: "gun", open: true }]);
check("a chat's answered count, each question once", t.get("arsenal").done === 1 && t.get("arsenal").of === 2 && t.get("gun").done === 0);

if (process.argv[2]) {
  const feed = JSON.parse(readFileSync(process.argv[2], "utf8").replace(/^﻿/, ""));
  for (const k of R.KINDS) console.log(`${k}: ${feed.iterations.filter((x) => !x.chosen && R.kindOf({ ...x, title: x.title ?? x.id }) === k).map((x) => x.id).join(" ")}`);
}
const bad = results.filter((x) => !x).length;
console.log(bad ? `\n${bad} of ${results.length} failed` : `\nall ${results.length} ok`);
process.exit(bad ? 1 : 0);
