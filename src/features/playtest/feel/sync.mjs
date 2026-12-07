#!/usr/bin/env node
/**
 * 🌪 PLAYFEEL2: copies the game's own feel.json into the Builder, byte for byte (J: the Builder matches the game; no
 * second hand-made copy). The game's file is the one 🌬 FEEL wrote: `assets/lanternring/feel.json` in the mod.
 *
 *   node src/features/playtest/feel/sync.mjs            copy it in (from the mod checkout below, or --from <file>)
 *   node src/features/playtest/feel/sync.mjs --check    exit 1 when the Builder's copy differs from the game's
 *
 * tests/playfeel2.mjs runs --check whenever the mod's file is on this PC.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const OURS = path.join(here, "feel.json");
const REL = "src/main/resources/assets/lanternring/feel.json";
/** Where the mod's checkouts live on J's PC (the newest that has the file wins). */
const MOD_ROOTS = ["C:/Users/Josh/Documents/LanternLive/mc-feel", "C:/Users/Josh/Documents/LanternLive/mc"];

export function gameFile(from) {
  if (from) return fs.existsSync(from) ? from : null;
  if (process.env.LANTERN_FEEL && fs.existsSync(process.env.LANTERN_FEEL)) return process.env.LANTERN_FEEL;
  for (const r of MOD_ROOTS) { const f = path.join(r, REL); if (fs.existsSync(f)) return f; }
  return null;
}

export function same(from) {
  const g = gameFile(from);
  if (!g) return null;
  const norm = (b) => b.toString("utf8").replace(/\r\n/g, "\n");
  return norm(fs.readFileSync(g)) === norm(fs.readFileSync(OURS));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const i = process.argv.indexOf("--from");
  const from = i > 0 ? process.argv[i + 1] : undefined;
  const g = gameFile(from);
  if (!g) { console.log("feel.json: the game's file is not on this PC; the Builder keeps its copy"); process.exit(0); }
  if (process.argv.includes("--check")) {
    const ok = same(from);
    console.log(ok ? `feel.json: same as ${g}` : `feel.json: DIFFERS from ${g} (run sync.mjs)`);
    process.exit(ok ? 0 : 1);
  }
  fs.copyFileSync(g, OURS);
  console.log(`feel.json: copied from ${g}`);
}
