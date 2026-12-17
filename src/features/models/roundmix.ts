/**
 * 🎛 ROUNDDESK (J, 30 Nov 2026, on 🕷 SPIDERLOOK2's nine spiders): the words and rules of a round in the model view,
 * with no imports so the checks run them in Node (tests/rounddesk.mjs).
 *
 *   the round      the picture round whose options name this take (`model`, or the .glb's file name)
 *   the line       the take's label and what it gives, for the bottom console
 *   the cycler     only the files of the take's own round, never the whole folder (J: "seperate the cycler only by
 *                  what is in its round")
 *   the mix        one part of each kind, each from the take J chose it from (J: "my mix and match abilities")
 *   the submit     one note for the coordinator with the pick, the checked ones, the mix, the colours and the marks
 */

export interface DeskOption { key: string; label: string; model?: string; glb?: string; desc?: string; why?: string; gives?: string; /** 📡 FEEDIN 4: the reference picture it recreates. */ ref?: string }
export interface DeskRound { id: string; title: string; options: DeskOption[] }
export interface MixPart { kind: string; part: string; take: string }

/** A file's bare name: no folder, no sandbox suffix, no extension, lower case. */
export function bareName(s: string): string {
  return (s.split(/[\\/]/).pop() ?? s)
    .replace(/\?.*$/, "")
    .replace(/\s+sandbox$/i, "")
    .replace(/\.(glb|gltf|blend|fbx|obj)$/i, "")
    .trim()
    .toLowerCase();
}

/** The round and option that name this take (by its model name or its .glb), or null. */
export function roundOfTake<R extends DeskRound>(rounds: readonly R[], name: string): { round: R; option: R["options"][number] } | null {
  const want = bareName(name);
  if (!want) return null;
  for (const round of rounds) {
    for (const option of round.options ?? []) {
      if ((option.model && bareName(option.model) === want) || (option.glb && bareName(option.glb) === want)) return { round, option };
    }
  }
  return null;
}

/** The line the bottom console shows: "1 · True wanderer: Fangs: Red jaws. …". */
export function takeLine(option: DeskOption | null | undefined): string {
  if (!option) return "";
  const says = (option.desc || option.why || option.gives || "").trim();
  return says ? `${option.label}: ${says}` : option.label;
}

/** The cycle list cut down to the files of the take's round; the whole list when the take has no round (or it names one file). */
export function roundCycle<T extends { name: string; url: string }>(list: readonly T[], round: DeskRound | null): T[] {
  if (!round) return [...list];
  const names = new Set<string>();
  for (const o of round.options ?? []) { if (o.model) names.add(bareName(o.model)); if (o.glb) names.add(bareName(o.glb)); }
  const mine = list.filter((x) => names.has(bareName(x.name)) || names.has(bareName(x.url)));
  return mine.length > 1 ? mine : [...list];
}

/**
 * The part a mesh belongs to, without the numbers glTF adds when one object has several materials
 * ("spider_fang_Red_jaws_R_2" → "spider_fang_Red_jaws_R").
 */
export function partOf(mesh: string): string {
  return mesh.replace(/(_\d+)+$/, "") || mesh;
}

/**
 * The kind of part, the same in every take of a round so the mix keeps one of each: the first two words of a name
 * like "spider_fang_Red_jaws_R" ("spider_fang"), else the part itself. Numbers on a kind word are dropped ("legL1" → "leg").
 */
export function partKind(part: string): string {
  const words = partOf(part).split(/[_\s.]+/).filter(Boolean);
  if (words.length < 3) return partOf(part);
  return `${words[0]}_${words[1]!.replace(/[LR]?\d+$/, "")}`;
}

/** The mix with this part in it: one part of each kind, the newest choice wins. */
export function addToMix(mix: readonly MixPart[], take: string, part: string): MixPart[] {
  const kind = partKind(part);
  return [...mix.filter((m) => m.kind !== kind), { kind, part: partOf(part), take }];
}

/** A kind in plain words: "spider_fang" → "fang". */
export function kindWords(kind: string): string {
  const w = kind.split("_");
  return (w.length > 1 ? w.slice(1).join(" ") : kind).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
}

/** The note Submit round sends to the coordinator. */
export function submitText(o: {
  round: string; question: string; pick: string; checked: readonly string[]; mix: readonly MixPart[];
  colours: Record<string, Record<string, string>>; marks: Record<string, number>; takes: readonly string[];
}): string {
  const lines = [`Round ${o.round} submitted: ${o.question}`];
  lines.push(o.pick ? `Pick: ${o.pick}` : "Pick: none (no take right-clicked)");
  const checked = o.checked.filter((c) => c !== o.pick.split(" ")[0]);
  if (checked.length) lines.push(`Also looked at: ${checked.join(", ")}`);
  if (o.mix.length) {
    lines.push("Mix and match (one part of each kind, from the take named):");
    for (const m of o.mix) lines.push(`- ${kindWords(m.kind)}: ${m.part} from ${m.take}`);
  }
  const colourLines: string[] = [];
  for (const take of o.takes) {
    const c = o.colours[take];
    if (c) for (const [mat, hex] of Object.entries(c)) colourLines.push(`- ${take}: ${mat} → ${hex}`);
  }
  if (colourLines.length) { lines.push("Recoloured:"); lines.push(...colourLines); }
  const marked = o.takes.filter((t) => (o.marks[t] ?? 0) > 0).map((t) => `${t} (${o.marks[t]})`);
  if (marked.length) lines.push(`Mark up notes already sent on: ${marked.join(", ")}`);
  return lines.join("\n");
}
