// 🪞 MIRROR: a tray program's map, and the program written back from it.
//   node scripts/mirror.mjs map <tray.ps1> [out.json] [name]     the program map (default: next to the .ps1, .map.json)
//   node scripts/mirror.mjs export <tray.ps1> <edits.json> <out.ps1>   the program with the Builder's edits (its Export file)
//   node scripts/mirror.mjs snapshot                                re-read J's tray (agents/tray/polio-tray.ps1) into the Builder
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { parseTray, exportPs1 } = await import(pathToFileURL(path.join(ROOT, "src/features/mirror/ps1Map.ts")).href);
const PROGRAMS = path.join(ROOT, "src/features/mirror/programs");
const [cmd, a, b, c] = process.argv.slice(2);

function writeMap(src, out, file, name) {
  const map = parseTray(fs.readFileSync(src, "utf8"), file, name);
  fs.writeFileSync(out, JSON.stringify(map, null, 1) + "\n");
  console.log(`${out}: ${map.items.length} items in ${map.sections.length} sections, ${map.actions.length} actions, ${map.sources.length} data sources`);
}
/** The Builder imports the source as a string (no .ps1 loader in Next), so the snapshot writes it as a module too. */
function writeSourceModule(src, out) {
  fs.writeFileSync(out, `// Written by node scripts/mirror.mjs snapshot from ${path.basename(src)}: do not edit by hand.\nexport const SOURCE = ${JSON.stringify(fs.readFileSync(src, "utf8"))};\n`);
}

if (cmd === "map" && a) writeMap(a, b || a.replace(/\.ps1$/, ".map.json"), c ? a : path.basename(a), c || path.basename(a, ".ps1"));
else if (cmd === "export" && a && b && c) {
  const src = fs.readFileSync(a, "utf8");
  const saved = JSON.parse(fs.readFileSync(b, "utf8"));
  const edits = saved.edits || saved;
  fs.writeFileSync(c, exportPs1(src, parseTray(src), edits));
  console.log(`${c}: written with ${Object.keys(edits.items || {}).length} item edits${edits.order ? ", a new order" : ""}`);
} else if (cmd === "snapshot") {
  const live = path.resolve(ROOT, "../agents/tray/polio-tray.ps1");
  if (fs.existsSync(live)) fs.copyFileSync(live, path.join(PROGRAMS, "polio-tray.ps1"));
  writeMap(path.join(PROGRAMS, "polio-tray.ps1"), path.join(PROGRAMS, "polio-tray.map.json"), "agents/tray/polio-tray.ps1", "Polio tray");
  writeSourceModule(path.join(PROGRAMS, "polio-tray.ps1"), path.join(PROGRAMS, "polioTraySource.ts"));
  fs.copyFileSync(path.join(ROOT, "helper/install/tray.ps1"), path.join(PROGRAMS, "helper-tray.ps1"));
  writeSourceModule(path.join(ROOT, "helper/install/tray.ps1"), path.join(PROGRAMS, "helperTraySource.ts"));
  fs.rmSync(path.join(PROGRAMS, "helper-tray.ps1"));
} else {
  console.log("node scripts/mirror.mjs map <tray.ps1> [out.json] | export <tray.ps1> <edits.json> <out.ps1> | snapshot");
  process.exit(1);
}
