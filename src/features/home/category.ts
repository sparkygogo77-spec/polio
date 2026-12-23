/**
 * 🧭 LIVE-FULL-NAV-AUDIT-C117: which of Home's groups a model belongs to. A take is judged by its OWN name and file
 * first, and by its round's words only when those say nothing: a round's title talks about other things too ("spiders
 * for the ring world" is not a ring), which is how spiders, crocs and villagers stood under Lanterns & Rings, and every
 * `neon_mob_…` under Guns. Import-free: a Node test reads it.
 */
export type HomeCategory = "Doom" | "Guns" | "Mobs" | "Lanterns & Rings" | "Other";

const DOOM = /doombot|doctor ?doom|dr ?doom|latveria|\bmonarch\b|\bdoom(?:skin|mask|sharp|ten|perfect)?\b/;
/** A word that says what it is outright (the file rule: `neon_gun_m16a2_v2`, `neon_mob_villager`). */
const SAYS: readonly [HomeCategory, RegExp][] = [["Mobs", /\bmobs?\b|\bmob(?:redo|ten|duels)\b|^mr /], ["Guns", /\bguns?\b|\battach/]];
const MOBS = /villager|cthulhu|lizard|mammoth|wolf|\btrex\b|\bt rex\b|bigfoot|spider|warden|rage ?bull|\bbull\b|dragon|zombie|creature|kraken|megalodon|\borca\b|whale|shark|croc|orangutan|\bape\b|gorilla|batman|godzilla|kaiju|titanoboa|\bboa\b|snake|wasp|\bcrab|spidercrab|theropod|raptor|dinosaur|grizzly|\bbear\b|tiger|\blion\b|skeleton|creeper|golem|enderman|piglin|horse|monster|\bhawk\b/;
const GUNS = /\bgun|raygun|rifle|\bsmg\b|shotgun|pistol|sniper|carbine|revolver|deagle|desert eagle|\bm16|\bm14|\bm1911|\b1911|\bmp ?\d\d?\b|\bak ?\d\d|\ban ?94|\bb23r|\bolympia|\bgalil|\bballista|\bdsr|\bscar\b|\bfamas|\bspas|\bthompson|\bgarand|\bkrig|\bxm4|\bmaddox|\bstg|\bpeacekeeper|\bmagnum|\bpython|\bfive ?seven|\bwunderwaffe|\bawm\b|\bw1200|\bcommando\b|\bm4a1/;
const RINGS = /\brings?\b|\bringten|\bringredo|lantern|\bbattery\b|\boathe?\b|construct/;

/** "http://…/projects/model?path=creatures%2Fspider%2Fx.glb" → "creatures/spider/x.glb"; else the address's own path. */
function fileOf(url: string): string {
  try { const u = new URL(url, "http://x"); return decodeURIComponent(u.searchParams.get("path") ?? u.pathname); } catch { return url; }
}
const plain = (s: string) => s.replace(/\.(glb|gltf|blend)$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function judge(s: string, doom = true): HomeCategory | null {
  if (!s) return null;
  if (doom && DOOM.test(s)) return "Doom";
  for (const [c, re] of SAYS) if (re.test(s)) return c;
  if (MOBS.test(s)) return "Mobs";
  if (GUNS.test(s)) return "Guns";
  if (RINGS.test(s)) return "Lanterns & Rings";
  return null;
}

export function categoryOf(roundId: string, lane: string, title: string, modelName: string, url: string): HomeCategory {
  /* a title or a lane that says Doom often covers a mixed round (Iron Man beside him), so there it decides nothing */
  const path = fileOf(url).split("/").filter(Boolean), file = path.at(-1) ?? "", folder = path.at(-2) ?? "";
  return judge(plain(`${modelName} ${file}`)) ?? judge(plain(folder)) ?? judge(plain(roundId)) ?? judge(plain(title), false) ?? judge(plain(lane), false) ?? "Other";
}
