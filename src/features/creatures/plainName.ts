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

/* 💬 SANDWORDS (🧫 SIMTEST, 10 Dec: thoughts read "killed prey:pig:8", "angry 0.64 → hunt"): the mind's reasons said
   as a person would: no numbers (they went stale while it acted), no arrows, no codes. */
const DOES: Record<string, string> = {
  wander: "wanders about", explore: "goes exploring", rest: "rests", sleep: "goes to sleep", look: "looks round",
  hunt: "goes hunting", eat: "eats", flee: "runs away", follow: "keeps with its kind",
};
/** "the cow", "the croc": what goes in brackets after a reason (a prey kind or a creature's file name). */
const target = (s: string) => plainName(s.replace(/^prey:([a-z_]+):\d+$/, "$1").replace(/_/g, " "));

/** The mind's reason ("hungry 0.80 → hunt (pig)") in words ("hungry, so it hunts the pig"); anything else as it is. */
function reasonWords(text: string): string {
  const m = /^(?:(hungry|tired|afraid|curious|angry) \d(?:\.\d+)?|keeps with its kind) → (.+?)(?: \(([^()]+)\))?$/.exec(text.trim());
  if (!m) return text;
  const [, need, what = "", who] = m;
  const t = who ? target(who) : "";
  const does = what === "hunt" && t ? `hunts ${t}` : what === "flee" && t ? `runs from ${t}` : (DOES[what] ?? what.replace(/^patrols for (.+)$/, (_x, f: string) => `looks for ${f.replace(/_/g, " ")}`).replace(/^patrols its ground$/, "walks its ground").replace(/^sleeps at its nest$/, "goes to sleep at its nest"));
  return need ? `${need}, so it ${does}` : does;
}

/** What it is doing, in words, when its mind gave no reason (never "waking up" over one asleep for minutes). */
export function doingWords(state: string, clip: string): string {
  const c = (clip || "").toLowerCase();
  if (/sleep|lie|lying|nap|curl/.test(c)) return "sleeping";
  if (/eat|feed|chew/.test(c)) return "eating";
  if (/swim/.test(c)) return "swimming";
  if (state === "move") return /run|sprint|gallop|charge|dash/.test(c) ? "running" : "walking about";
  if (state === "fall") return "falling";
  if (state === "dead") return "dead";
  return "resting";
}

/**
 * A thought with every creature id in it said in words. `names` maps each id in the sandbox ("main", a guest's id) to
 * its file name; the thinker's own id is "itself". 💬 SANDWORDS: the prey animals ("prey:pig:8" is "a pig") and the
 * mind's reasons are said in words too.
 */
export function sayPlain(text: string, names: Record<string, string>, self?: string): string {
  let out = reasonWords(text);
  const ids = Object.keys(names).sort((a, b) => b.length - a.length);
  for (const id of ids) {
    if (!id || !out.includes(id)) continue;
    const word = id === self ? "itself" : plainName(names[id] || id);
    out = out.replace(new RegExp(`(^|[^A-Za-z0-9_-])${esc(id)}(?![A-Za-z0-9_-])`, "g"), `$1${word}`);
  }
  return out.replace(/\bprey:([a-z_]+):\d+\b/g, (_x, k: string) => `${/^[aeiou]/.test(k) ? "an" : "a"} ${k.replace(/_/g, " ")}`);
}
