/**
 * 🎬 ANIMPLAY (J, 3 Dec 2026, on "winding up at creatures-croc-croc-r1-t1-glb"): thoughts say words, never file names.
 * A creature's file name or sandbox id becomes what J calls it: "the croc", "the spider crab".
 *
 * No imports: tests/animplay.mjs runs this file as it is.
 */
const KINDS: [RegExp, string][] = [
  [/spider[\s_-]?crab|crab/, "spider crab"],
  [/croc|gator|sarcosuchus|deinosuchus|purussaurus/, "croc"],
  [/titanoboa|boa|snake|python|anaconda/, "titanoboa"],
  [/kraken|squid|octopus/, "kraken"],
  [/megalodon|shark/, "megalodon"],
  [/mammoth|elephant/, "mammoth"],
  [/orangutan|orang/, "orangutan"],
  [/huntsman/, "huntsman"],
  [/spider|weaver|tarantula/, "spider"],
  [/tiger/, "tiger"],
  [/grizzly|bear/, "bear"],
  [/wolf/, "wolf"],
];

/** "creatures-croc-croc-r1-t1-glb" or "croc_r1_t1.glb" → "the croc"; an unknown file → its words, take codes dropped. */
export function plainName(nameOrId: string): string {
  const raw = (nameOrId || "").toLowerCase();
  for (const [re, word] of KINDS) if (re.test(raw)) return `the ${word}`;
  const words = raw
    .replace(/^.*[\\/]/, "")
    .replace(/[._-](glb|gltf|blend)$/, "")
    .split(/[\s._-]+/)
    .filter((w) => w && !/^(creatures?|takes?|models?|r\d+|t\d+|l\d+|c\d+|v\d+|\d+)$/.test(w));
  return words.length ? `the ${[...new Set(words)].join(" ")}` : "it";
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A thought with every creature id in it said in words. `names` maps each id in the sandbox ("main", a guest's id) to
 * its file name; the thinker's own id is "itself".
 */
export function sayPlain(text: string, names: Record<string, string>, self?: string): string {
  let out = text;
  const ids = Object.keys(names).sort((a, b) => b.length - a.length);
  for (const id of ids) {
    if (!id || !out.includes(id)) continue;
    const word = id === self ? "itself" : plainName(names[id] || id);
    out = out.replace(new RegExp(`(^|[^A-Za-z0-9_-])${esc(id)}(?![A-Za-z0-9_-])`, "g"), `$1${word}`);
  }
  return out;
}
