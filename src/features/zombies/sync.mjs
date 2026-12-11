#!/usr/bin/env node
/**
 * 🧟 ZOMBIES: keeps the round mode's numbers the same in the game and the Builder (J, mod-design rule 0b: "our controls
 * need to match"), byte for byte, the way 🌪 PLAYFEEL2's feel sync does. The game's file is
 * `src/main/resources/assets/lanternring/zombies.json` in the mod; the Builder's is `zombies.json` beside this script.
 *
 *   node src/features/zombies/sync.mjs              copy the game's file in (when the mod has one)
 *   node src/features/zombies/sync.mjs --to-game    copy the Builder's file into the newest mod checkout (the mod lane's first step)
 *   node src/features/zombies/sync.mjs --check      exit 1 when the two differ; exit 0 (and say so) when the mod has no file yet
 *   --from <file>                                   use this file as the game's
 *
 * tests/zombies-rules.mjs runs --check whenever the mod's file is on this PC.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const OURS = path.join(here, "zombies.json");
const REL = "src/main/resources/assets/lanternring/zombies.json";
/** Where the mod's checkouts live on J's PC (the first that has the file wins; mc-allin is the all-in build). */
const MOD_ROOTS = ["C:/Users/Josh/Documents/LanternLive/mc-allin", "C:/Users/Josh/Documents/LanternLive/mc"];

export function gameFile(from) {
  if (from) return fs.existsSync(from) ? from : null;
  if (process.env.LANTERN_ZOMBIES && fs.existsSync(process.env.LANTERN_ZOMBIES)) return process.env.LANTERN_ZOMBIES;
  for (const r of MOD_ROOTS) { const f = path.join(r, REL); if (fs.existsSync(f)) return f; }
  return null;
}

const norm = (b) => b.toString("utf8").replace(/\r\n/g, "\n");

/** true / false when the game's file is here, null when it is not. */
export function same(from) {
  const g = gameFile(from);
  if (!g) return null;
  return norm(fs.readFileSync(g)) === norm(fs.readFileSync(OURS));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const i = process.argv.indexOf("--from");
  const from = i > 0 ? process.argv[i + 1] : undefined;
  if (process.argv.includes("--to-game")) {
    const root = MOD_ROOTS.find((r) => fs.existsSync(r));
    if (!root) { console.log("zombies.json: no mod checkout on this PC"); process.exit(1); }
    const to = from ?? path.join(root, REL);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(OURS, to);
    console.log(`zombies.json: copied into ${to}`);
    process.exit(0);
  }
  const g = gameFile(from);
  if (!g) { console.log("zombies.json: the game has no copy yet; the Builder's is the one source until the mod lane copies it (--to-game)"); process.exit(0); }
  if (process.argv.includes("--check")) {
    const ok = same(from);
    console.log(ok ? `zombies.json: same as ${g}` : `zombies.json: DIFFERS from ${g} (run sync.mjs)`);
    process.exit(ok ? 0 : 1);
  }
  fs.copyFileSync(g, OURS);
  console.log(`zombies.json: copied from ${g}`);
}
