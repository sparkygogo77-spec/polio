/**
 * 🌊 SIMVIEW3 (J, 2 Dec 03:28: "there are way too many animations for me here instead give me the best ones as buttons
 * id want to see, dying to getting hurt in specific area to falling from a couple dozen blocks high, a lot of scenarios,
 * fighting or chasing. if i click on something while on its pane it should attack and try to kill it"): the scenario
 * buttons of a creature's pane, and which of its own clips each one plays. Import-free (node tests run it).
 */

export type Scene = "die" | "hurt" | "fall" | "fight" | "chase" | "flee" | "eat" | "sleep";
export const SCENES: { scene: Scene; label: string; hint: string }[] = [
  { scene: "die", label: "Dying", hint: "Its death: the death clip if it has one, else it keels over" },
  { scene: "hurt", label: "Hurt", hint: "A hit on one part of its body (pick the part): that part flashes red, it flinches, it loses health" },
  { scene: "fall", label: "Fall 24 blocks", hint: "Dropped from 24 blocks up: it falls and takes the fall damage (Minecraft's: a point a block past 3)" },
  { scene: "fight", label: "Fight", hint: "Goes for the nearest creature and tries to kill it" },
  { scene: "chase", label: "Chase", hint: "Runs after the nearest creature for a while" },
  { scene: "flee", label: "Flee", hint: "Runs away from the nearest creature" },
  { scene: "eat", label: "Eat", hint: "Eats where it stands" },
  { scene: "sleep", label: "Sleep", hint: "Lies down and sleeps" },
];

/** Fall damage as in Minecraft: one point a block past the third. */
export const fallDamage = (blocks: number) => Math.max(0, Math.floor(blocks - 3));
export const FALL_FROM = 24;

/** Its clip for a scenario (null: it has none, the sandbox acts it out without one). Clips that climb or need a wall are never used. */
/**
 * 👁 SIGHT (J via CONTACT's notes, 2 Dec: "the orangutan started climbing the titanaboa to hurt it"): clips made off the
 * ground (a climb, a tree, a wall, a ceiling, a hang, a drop). A fighter never plays one: it fights standing on the ground.
 */
export const OFF_GROUND = /climb|tree|wall|ceiling|hang|drop_from|dragline/i;
/** A clip a fighter may play on the ground (not one made off it). */
export const groundClip = (n: string) => !OFF_GROUND.test(n);

export function clipFor(scene: Scene | "strike", names: readonly string[]): string | null {
  const pick = (re: RegExp, not = /wall|ceiling|drop_from|brood|hatch|juvenile/i) => names.find((n) => re.test(n) && !not.test(n)) ?? null;
  switch (scene) {
    case "die": return pick(/death(?!_roll)|dies|dying|dead/i, /climb|tree|wall|ceiling|hang|drop_from|brood|hatch|juvenile/i) ?? pick(/death(?!_roll)|dies|dying|dead/i);
    case "hurt": return pick(/hurt|hit|flinch|stagger/i, /climb|tree|wall|ceiling|hang|drop_from|brood|hatch|juvenile/i);
    case "eat": return pick(/(^|_)eat|feed|graze|chew|devour|suck/i) ?? pick(/bite/i);
    case "sleep": return pick(/sleep|dormant|rest|lie/i, /wall|ceiling|drop_from|hall|tunnel|nook|shaft|wake/i) ?? pick(/idle|breath/i);
    case "strike": case "fight": {
      /* The plainest strike first (a strike, an attack, a bite), the showy ones (a charge, a pounce) last. */
      /* 🐺 PACKHUNT: a plain tusk swing before a swipe made for a prop (the mammoth's "swipe_tree" brings a spruce). */
      /* 🦖 C129FIGHT: its own blow (a slam, a gore, at last a roar) before one made up from its parts. */
      const own = names.filter((n) => !/^made_/i.test(n)), mine = (re: RegExp) => own.find((n) => re.test(n) && !OFF_GROUND.test(n)) ?? null;
      for (const w of ["strike", "tusk_swing", "attack", "bite", "swipe", "snap", "lunge", "slash", "slam", "gore", "pinch", "grab", "crush", "tusk", "ram(?!p)", "sweep", "stomp(?!_walk)", "charge", "pounce", "roar"]) { const n = mine(new RegExp(w, "i")); if (n) return n; }
      for (const w of ["strike", "tusk_swing", "attack", "bite", "swipe", "snap", "lunge", "pinch", "grab", "crush", "tusk", "ram", "charge", "pounce"]) { const n = pick(new RegExp(w, "i"), OFF_GROUND); if (n) return n; }
      return null;
    }
    default: return null;
  }
}

/** The parts of a body a hit can land on, from its node names: head, body, each leg/arm/tail group found. */
export function bodyParts(nodes: readonly string[]): string[] {
  const out = new Set<string>();
  for (const n of nodes) {
    const s = n.toLowerCase();
    if (/head|skull|jaw|fang|eye/.test(s)) out.add("Head");
    else if (/abdomen|body|torso|chest|belly|thorax|ribs|spine/.test(s)) out.add("Body");
    else if (/leg|femur|tibia|foot|feet/.test(s)) out.add(side(s) === "l" ? "Left legs" : side(s) === "r" ? "Right legs" : "Legs");
    else if (/arm|claw|pincer|tusk|trunk/.test(s)) out.add("Arms");
    else if (/tail|fluke|fin/.test(s)) out.add("Tail");
  }
  return ["Head", "Body", "Left legs", "Right legs", "Legs", "Arms", "Tail"].filter((p) => out.has(p));
}
/** Which side a leg is on from its name ("spider_legl1_femur", "leg_r_2", "left_leg"), or "" when it does not say. */
function side(s: string): "l" | "r" | "" {
  const m = /leg_?([lr])\d|_([lr])_|(left|right)/.exec(s);
  const k = m ? (m[1] ?? m[2] ?? m[3] ?? "").charAt(0) : "";
  return k === "l" || k === "r" ? k : "";
}
/** Does a node belong to a part (for the red flash on that part only)? */
export function inPart(node: string, part: string): boolean {
  const s = node.toLowerCase();
  switch (part) {
    case "Head": return /head|skull|jaw|fang|eye/.test(s);
    case "Body": return /abdomen|body|torso|chest|belly|thorax|ribs|spine/.test(s) && !/head/.test(s);
    case "Left legs": return /leg|femur|tibia|foot/.test(s) && side(s) === "l";
    case "Right legs": return /leg|femur|tibia|foot/.test(s) && side(s) === "r";
    case "Legs": return /leg|femur|tibia|foot/.test(s);
    case "Arms": return /arm|claw|pincer|tusk|trunk/.test(s);
    case "Tail": return /tail|fluke|fin/.test(s);
    default: return false;
  }
}
