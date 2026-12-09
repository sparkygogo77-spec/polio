/**
 * 🗳 ROUNDTIDY (J, 9 Dec 2026: "remove the icons of the animations from the white box i cant see what the white
 * silhouette is supposed to be, if anything create universal emotes like i mentioned if anything is a default stroll no
 * matter the animal type give me a nice old walking emoji that definitely exists for a person, its fine if personified
 * but make the icon bigger and colored so i come to recognize it more, based on the ones youve already created"):
 * an animation option shows one universal emote for its motion, the same on every animal, in place of the pale still.
 *
 * The motions follow 🗺 ANIMMAP's universal list (`animmap/mapRules.ts` UNIVERSAL: idle, walk, run, eat, attack, hurt,
 * sleep, swim, turn, pick-up, use) plus the ones the rounds keep asking about (fly, hang, climb, roar, bite, claw, death…).
 * Each has a person emoji that exists everywhere and a colour by family (moving green, water blue, air sky, attack red,
 * voice amber, hurt violet, rest indigo). Only emoji every Windows, Mac and phone draws (no 🪽 or 🫳: Windows shows a box). Pure: node tests import it straight.
 */

export type Emote = { id: string; emoji: string; word: string; colour: string };

const MOVE = "#3ddc84", WATER = "#35b8ff", AIR = "#8fd3ff", HIT = "#ff5a5a", VOICE = "#ffb02e", HURT = "#b48cff", REST = "#6f8cff", ACT = "#ff8fd1";

/** In order: the first whose words name the clip wins (so "tail whip" is a tail, "walk heavy stomp" a walk). */
const MOTIONS: { id: string; emoji: string; word: string; colour: string; words: string[] }[] = [
  { id: "death", emoji: "💀", word: "Death", colour: HURT, words: ["death", "die", "dies", "dying", "dead", "faint", "collapse"] },
  { id: "hurt", emoji: "🤕", word: "Hurt", colour: HURT, words: ["hurt", "hit", "flinch", "recoil", "stagger", "damage", "pain", "knockback"] },
  { id: "sleep", emoji: "😴", word: "Sleep", colour: REST, words: ["sleep", "dormant", "doze", "yawn", "rest", "nap", "lie", "lay"] },
  { id: "hang", emoji: "🙃", word: "Hang", colour: AIR, words: ["hang", "roost", "upside"] },
  { id: "swim", emoji: "🏊", word: "Swim", colour: WATER, words: ["swim", "paddle", "dive", "surface", "water", "float"] },
  { id: "fly", emoji: "🧚", word: "Fly", colour: AIR, words: ["fly", "flap", "flight", "hover", "soar", "takeoff"] },
  { id: "glide", emoji: "🪂", word: "Glide", colour: AIR, words: ["glide", "drop", "fall", "swoop", "land", "landing"] },
  { id: "climb", emoji: "🧗", word: "Climb", colour: MOVE, words: ["climb", "wall", "scale"] },
  { id: "jump", emoji: "🤸", word: "Jump", colour: MOVE, words: ["jump", "leap", "breach", "pounce", "hop", "bound", "spring"] },
  { id: "run", emoji: "🏃", word: "Run", colour: MOVE, words: ["run", "sprint", "dash", "gallop", "charge", "rush", "flee", "chase", "dart"] },
  { id: "walk", emoji: "🚶", word: "Walk", colour: MOVE, words: ["walk", "stroll", "roam", "wander", "stomp", "step", "patrol", "move", "locomotion", "bob", "scuttle", "sidestep", "stalk", "lurk", "crawl", "back", "row", "circle"] },
  { id: "turn", emoji: "🔄", word: "Turn", colour: MOVE, words: ["turn", "spin", "roll", "rotate", "twist"] },
  { id: "roar", emoji: "🗣️", word: "Roar", colour: VOICE, words: ["roar", "shriek", "scream", "screech", "howl", "trumpet", "call", "hiss", "growl", "bellow", "rumble", "cry", "breath", "fire"] },
  { id: "threat", emoji: "😤", word: "Threat", colour: VOICE, words: ["threat", "display", "frill", "intimidate", "taunt", "warn", "rear", "puff"] },
  { id: "bite", emoji: "😬", word: "Bite", colour: HIT, words: ["bite", "chomp", "snap", "jaw", "fang"] },
  { id: "claw", emoji: "🤛", word: "Claw", colour: HIT, words: ["claw", "swipe", "slash", "scratch", "punch", "smash", "slam", "stomp_attack", "pincer", "pinch", "slap", "swat", "fling"] },
  { id: "tail", emoji: "🌀", word: "Tail", colour: HIT, words: ["tail", "whip", "sweep", "lash"] },
  { id: "grab", emoji: "🤲", word: "Grab", colour: ACT, words: ["grab", "grip", "seize", "catch", "carry", "pick", "throw", "hold"] },
  { id: "attack", emoji: "⚔️", word: "Attack", colour: HIT, words: ["attack", "strike", "lunge", "ram", "horn", "sting", "stab", "ambush", "kill", "fight", "spear", "bump"] },
  { id: "eat", emoji: "😋", word: "Eat", colour: ACT, words: ["eat", "feed", "graze", "drink", "chew", "swallow"] },
  { id: "dig", emoji: "⛏️", word: "Dig", colour: ACT, words: ["dig", "burrow", "tunnel"] },
  { id: "look", emoji: "👀", word: "Look", colour: REST, words: ["look", "sniff", "smell", "inspect", "search", "scan", "watch", "alert", "listen"] },
  { id: "use", emoji: "✨", word: "Use", colour: ACT, words: ["use", "cast", "power", "glow", "web", "shoot"] },
  { id: "idle", emoji: "🧍", word: "Idle", colour: REST, words: ["idle", "stand", "breathe", "breath_idle", "wait", "still", "pose", "wake", "groom", "bask", "shake"] },
];

/** The words of a clip and its label: "gz_walk" + "B · Walk (heavy stomp)" → ["walk", "heavy", "stomp", …]. */
function wordsOf(clip: string, label: string): string[] {
  const c = clip.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  /* The first part of a clip ("gz", "bm", "lz", "mega") names the animal, not the motion. */
  const own = c.length > 1 ? c.slice(1) : c;
  const l = label.toLowerCase().replace(/^[a-z0-9]{1,2}\s*·\s*/, "").split(/[^a-z_]+/).filter(Boolean);
  return [...own, ...l];
}

/** The emote of one animation option, or null when the option plays no clip. */
export function emoteOf(clip: string | undefined, label = ""): Emote | null {
  if (!clip?.trim()) return null;
  const w = wordsOf(clip, label);
  const joined = w.join("_");
  /* The clip's own words first ("lz_tail_sweep" is a tail before the label says "sweeps"), then the label's. */
  for (const src of [wordsOf(clip, ""), w]) {
    for (const m of MOTIONS) if (m.words.some((k) => src.includes(k) || (k.includes("_") && joined.includes(k)))) return { id: m.id, emoji: m.emoji, word: m.word, colour: m.colour };
  }
  /* Nothing named: the default stroll (J: "if anything is a default stroll no matter the animal type"). */
  const walk = MOTIONS.find((m) => m.id === "walk")!;
  return { id: "other", emoji: walk.emoji, word: label.replace(/^[a-z0-9]{1,2}\s*·\s*/i, "").split(/[(:]/)[0]!.trim() || "Move", colour: MOVE };
}

/** Every motion's emote, in order (for the round's sheet). */
export const EMOTES: Emote[] = MOTIONS.map(({ id, emoji, word, colour }) => ({ id, emoji, word, colour }));

/** How an emote is drawn in an option row: J picks one from the round (`?emote=e2`, kept in this browser). */
export type EmoteLook = { id: string; name: string; line: string };
export const EMOTE_LOOKS: EmoteLook[] = [
  { id: "e1", name: "Tile", line: "the emoji big on a tile filled with its colour" },
  { id: "e2", name: "Ring", line: "the emoji in a ring of its colour, glowing" },
  { id: "e3", name: "Chip", line: "the emoji and its word in a pill of its colour" },
  { id: "e4", name: "Big", line: "the emoji alone, biggest, a bar of its colour under it" },
];
export const emoteLookOf = (id: string): EmoteLook => EMOTE_LOOKS.find((l) => l.id === id) ?? EMOTE_LOOKS[0]!;
