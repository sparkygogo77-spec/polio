/**
 * 🕷 MOBSET: the twelve kinds of move every creature has (J, 2 Dec: "they all need to be capable of all types of
 * movement"), and which kind a clip's name is. Plain, no imports: `tests/mobset.mjs` runs it in Node.
 */
export const KINDS = ["idle", "walk", "run", "turn", "climb", "swim", "jump", "attack", "hurt", "die", "eat", "sleep"] as const;
export type MoveKind = (typeof KINDS)[number];

const RULES: [MoveKind, RegExp][] = [
  /* 🖼 SHOWCASE: the croc's death_roll is an attack, not its death */
  ["die", /death(?!_roll)|dies|dying|dead|brood_burst/i],
  ["hurt", /hurt|flinch|stagger|(^|_)hit($|_)/i],
  ["swim", /swim|paddle|glide|cruise|jet|propel|drift|stroke/i],
  ["climb", /climb|wall|ceiling|brachiate|concertina/i],
  ["sleep", /sleep|doze|dormant|nest|rest_|_rest$|hammock/i],
  ["eat", /(^|_)eat|feed|graze|chew|devour|swallow|digest/i],
  ["turn", /turn/i],
  ["jump", /jump|leap|pounce|bound|drop|fall|breach/i],
  ["attack", /strike|bite|attack|kill|stab|gore|snap|swipe|swat|tusk|crush|strangle|constrict|ambush|death_roll|charge|lunge|thrash|threat|tear|pinch/i],
  ["run", /run|dash|sprint|gallop|trot/i],
  ["walk", /walk|crawl|creep|slither|roam|patrol|scuttle|travel|stalk/i],
  ["idle", /idle|breath|stand|sit|wait|hover|float/i],
];
/** The kind of move a clip's name says, or null (a set piece, a scene). */
export function kindOfName(name: string): MoveKind | null {
  const n = name.toLowerCase();
  for (const [k, re] of RULES) if (re.test(n)) return k;
  return null;
}
