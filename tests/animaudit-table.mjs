#!/usr/bin/env node
/**
 * 🎞 ANIMAUDIT: the audit table from the probe's numbers (`tests/animaudit-files.mjs --json`), one section per file,
 * only the clips with something wrong. `<dir>/x.json` is the Builder as it plays now, `<dir>/before/x.json` as it
 * played before (`--old`).
 *
 *   node tests/animaudit-table.mjs <dir> > table.md
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";

const dir = process.argv[2];
const load = (p) => { const j = JSON.parse(readFileSync(p, "utf8")); const k = Object.keys(j)[0]; return j[k]; };
const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const seen = new Map();
let modelList = [];
for (const f of files) {
  const now = load(`${dir}/${f}`), was = existsSync(`${dir}/before/${f}`) ? load(`${dir}/before/${f}`) : null;
  const name = f.replace(/\.json$/, "");
  if (!now) { console.log(`\n### ${name}\nNot measured: the probe found no name_motion node in this file.`); continue; }
  const L = now.size.l, H = now.size.h;
  const lines = [];
  let clean = 0;
  for (const r of now.rows) {
    const b = was?.rows.find((x) => x.clip === r.clip);
    const out = [];
    if (b && b.kind !== r.kind) out.push([`was taken for a ${b.kind === "move" ? "walk" : b.kind}${b.kind === "rest" ? " (looped on the spot)" : ""}`, "Builder", `now ${r.kind === "skip" ? "left to the pane" : r.kind === "act" ? "an act, played once" : `a ${r.kind}`}`]);
    if (r.once) out.push([`ends away from its start (${r.snapAt ?? "a part"} jumps ${r.snap} blocks if looped)`, "Builder", "plays once and holds its last pose"]);
    else if ((r.kind === "move" || r.kind === "rest") && r.snap > Math.max(0.15, L * 0.03)) out.push([`loop pops: ${r.snapAt} jumps ${r.snap} blocks from the last frame to the first`, "model file", "close the loop (last key = first key)"]);
    if (r.kind === "move" && (r.bend ?? 0) > Math.max(0.3, L * 0.05)) {
      const sb = b && b.planted >= 5 && r.planted >= 5 ? `; planted feet slid ${Math.round(b.slideB * 100)}% of its speed, now ${Math.round(r.slideB * 100)}% (the file itself: ${Math.round(r.slideF * 100)}%)` : "";
      out.push([`its travel curves or surges ${r.bend} blocks off a steady straight line${sb}`, "both", "Builder: stride measured along its own nose, surge kept. Model file: file walks straight, with no turn on the travel node"]);
    }
    if (r.kind === "move" && r.planted >= 5 && r.slideF > 0.3) out.push([`feet slide in the file's own clip (${Math.round(r.slideF * 100)}% of its speed; they would stand still at ${r.stride} blocks/s, it travels ${r.speed})`, "model file", "match the travel to the stride"]);
    if (b && r.kind === "move" && (b.side ?? 0) > 15) out.push([`its stride goes ${b.side}° off the creature's front (it was walked along the front: sideways sliding)`, "Builder", "the body turns to this clip's own line while it plays"]);
    if ((r.kind === "move" || r.kind === "rest") && !r.once && r.lift > Math.max(0.3, H * 0.12)) out.push([`its lowest point leaves the ground by ${r.lift} blocks during the clip`, "model file", "check it is meant to hop or hang (the Builder keeps the lowest foot on the ground)"]);
    if (!out.length) { clean++; continue; }
    for (const o of out) { lines.push(`| ${r.clip} | ${o[0]} | ${o[1]} | ${o[2]} |`); if (o[1] !== "Builder") modelList.push(`${name} · ${r.clip}: ${o[0]}`); }
  }
  const body = lines.join("\n");
  const key = body.replace(/\d+(\.\d+)?/g, "#");
  console.log(`\n### ${name} (${now.rows.length} clips, ${now.parts} parts, ${H} tall, ${L} long)`);
  if (seen.has(key) && lines.length) { console.log(`Same findings as ${seen.get(key)} (numbers within a few percent); ${clean} clips clean.`); modelList = modelList.filter((m) => !m.startsWith(`${name} ·`)); modelList.push(`${name}: same list as ${seen.get(key)}`); continue; }
  seen.set(key, name);
  if (!lines.length) { console.log(`Nothing found; ${clean} clips clean.`); continue; }
  console.log(`${clean} clips clean. The rest:\n`);
  console.log("| clip | problem | cause | fix |\n|---|---|---|---|");
  console.log(body);
}
console.log("\n## For a modelling lane (model-file causes, one list)\n");
for (const m of modelList) console.log(`- ${m}`);
