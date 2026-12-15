/**
 * 🔊 SOUNDEAR: reads the Lantern Ring mod's code and writes `mod.json`: everything in the game that makes a noise today, for
 * which moments, and whether the noise is its own or borrowed from Minecraft. Run:
 *   node src/features/soundear/make/modlist.mjs "C:/Users/…/LanternLive/mc-mergeall6-moon"
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const GAME = process.argv[2] ?? ""; /* a named value: a bundler that sees argv inside path.join traces the whole repo (tests/trace-safe-paths.mjs) */
const HERE = path.dirname(fileURLToPath(import.meta.url)), R = path.join(GAME, "src/main/java/com/sparky/lanternring");
const own = Object.keys(JSON.parse(fs.readFileSync(path.join(GAME, "src/main/resources/assets/lanternring/sounds.json"), "utf8")));
/** The mod's creatures and guns that have a voice in this library now. */
const FITS = { Mammoth: "mammoth", Rotwalker: "zombie", BroodSpider: "spider", ZombieGun: "gun_pistol", GunSounds: "gun_pistol", Standins: "" };
const AT = { getAmbientSound: "idle", getHurtSound: "hurt", getDeathSound: "death", playStepSound: "step" };
const rows = [];
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { walk(p); continue; }
    if (!p.endsWith(".java")) continue;
    const s = fs.readFileSync(p, "utf8"), name = f.name.replace(".java", ""), body = /extends (Monster|PathfinderMob|Animal|WaterAnimal|Mob)\b/.test(s) && /EntityType</.test(s) && !/Mobs$|Eggs$|Stone$/.test(name);
    const uses = [...new Set([...s.matchAll(/SoundEvents\.([A-Z0-9_]+)/g)].map((m) => m[1].toLowerCase()))], mine = own.filter((o) => s.includes(`"${o}"`));
    const has = Object.entries(AT).filter(([g]) => s.includes(g)).map(([, m]) => m);
    if (!uses.length && !mine.length && !body) continue;
    const dir = path.relative(R, p).split(path.sep).slice(0, -1)[0] ?? "";
    rows.push({ name: name.replace(/([a-z])([A-Z])/g, "$1 $2"), group: body ? "creature" : /gun/i.test(name) ? "gun" : dir || "ring power", has, missing: body ? Object.values(AT).filter((m) => !has.includes(m)) : [], borrowed: uses, own: mine, ...(FITS[name] ? { fits: FITS[name] } : {}) });
  }
})(R);
rows.sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
fs.writeFileSync(path.join(HERE, "..", "mod.json"), `[\n${rows.map((r) => ` ${JSON.stringify(r)}`).join(",\n")}\n]\n`);
console.log(rows.length, "in the mod make a noise;", rows.filter((r) => r.group === "creature").map((r) => `${r.name} (missing ${r.missing.join(", ") || "none"})`).join("; "));
