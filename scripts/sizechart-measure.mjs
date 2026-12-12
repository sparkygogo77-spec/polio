#!/usr/bin/env node
// 📏 SIZECHART: measures every mob in a library folder the way the Builder does, with no browser, and prints each one's
// size and the first guess of who kills whom.   node scripts/sizechart-measure.mjs <folder that holds creatures/>
import "../tests/lib/node-ts.mjs";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { loadGlb } from "../tests/lib/glb-read.mjs";
const C = await import("../src/features/sizechart/chart.ts");
const { standing } = await import("../src/features/sizechart/measure.ts");
const root = process.argv[2], files = [];
const walk = (d) => { for (const n of readdirSync(d, { withFileTypes: true })) { const p = join(d, n.name); if (n.isDirectory()) walk(p); else if (/\.(glb|blend)$/i.test(n.name)) files.push({ path: relative(root, p).replaceAll("\\", "/"), ext: n.name.split(".").pop().toLowerCase(), at: statSync(p).mtimeMs }); } };
walk(join(root, "creatures"));
let chart = C.EMPTY;
for (const m of C.mobsIn(files)) {
  try {
    const g = await loadGlb(join(root, m.takes[0])), s = standing(g.scene, g.animations);
    if (!s) { console.log(m.id, "no body", m.takes[0]); continue; }
    chart = { ...chart, mobs: { ...chart.mobs, [m.id]: { name: m.name, file: m.takes[0], came: s.dims } } };
    console.log(m.id.padEnd(14), Object.values(s.dims).map((x) => x.toFixed(2)).join(" x ").padEnd(24), "front", s.front.join(","), m.takes[0], `(${m.takes.length})`);
  } catch (e) { console.log(m.id, "FAILED", m.takes[0], String(e.message).slice(0, 120)); }
}
const all = C.everyone(chart), mark = { kills: "K", loses: ".", avoids: "a", depends: "?" };
console.log("\n" + all.map((a) => a.name.padEnd(14) + all.map((b) => mark[C.cellOf(chart, a.id, b.id)?.is] ?? "-").join(" ")).join("\n"));
console.log("\n" + C.ladder(chart).map((r) => `${r.score}: ${r.mobs.map((m) => m.name).join(", ")}`).join("\n"));
