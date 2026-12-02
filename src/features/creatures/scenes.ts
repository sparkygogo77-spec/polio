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
export function clipFor(scene: Scene | "strike", names: readonly string[]): string | null {
  const pick = (re: RegExp, not = /wall|ceiling|drop_from|brood|hatch|juvenile/i) => names.find((n) => re.test(n) && !not.test(n)) ?? null;
  switch (scene) {
    case "die": return pick(/death|dies|dying|dead/i);
    case "hurt": return pick(/hurt|hit|flinch|stagger/i);
    case "eat": return pick(/(^|_)eat|feed|graze|chew|devour|suck/i) ?? pick(/bite/i);
    case "sleep": return pick(/sleep|dormant|rest|lie/i, /wall|ceiling|drop_from|hall|tunnel|nook|shaft|wake/i) ?? pick(/idle|breath/i);
    case "strike": case "fight": return pick(/strike|bite|attack|pounce|lunge|swipe|snap|charge|tusk|pinch|grab|ram|crush/i, /wall|ceiling|drop_from|dragline/i);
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
    else if (/leg|femur|tibia|foot|feet/.test(s)) out.add(/(_|^)(l|left)|l\d/.test(s.replace(/.*(leg|femur|tibia)/, "$1")) ? "Left legs" : /r\d|right/.test(s) ? "Right legs" : "Legs");
    else if (/arm|claw|pincer|tusk|trunk/.test(s)) out.add("Arms");
    else if (/tail|fluke|fin/.test(s)) out.add("Tail");
  }
  return ["Head", "Body", "Left legs", "Right legs", "Legs", "Arms", "Tail"].filter((p) => out.has(p));
}
/** Does a node belong to a part (for the red flash on that part only)? */
export function inPart(node: string, part: string): boolean {
  const s = node.toLowerCase();
  switch (part) {
    case "Head": return /head|skull|jaw|fang|eye/.test(s);
    case "Body": return /abdomen|body|torso|chest|belly|thorax|ribs|spine/.test(s) && !/head/.test(s);
    case "Left legs": return /leg|femur|tibia|foot/.test(s) && /(leg|femur|tibia)?l\d|_l_|left/.test(s);
    case "Right legs": return /leg|femur|tibia|foot/.test(s) && /(leg|femur|tibia)?r\d|_r_|right/.test(s);
    case "Legs": return /leg|femur|tibia|foot/.test(s);
    case "Arms": return /arm|claw|pincer|tusk|trunk/.test(s);
    case "Tail": return /tail|fluke|fin/.test(s);
    default: return false;
  }
}
