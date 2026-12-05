/**
 * 🧩 IDEAICONS: every build idea a report holds, one record each, and the icon
 * that pictures what would be added. Import-free, so node tests run it.
 */
export type IdeaKind = "forUs" | "next" | "behave";
export type Idea = { report: string; kind: IdeaKind; index: number; text: string; icon: string; key: string };
type Doc = { id: string; forUs?: { text: string }[]; next?: { question: string }[]; sections?: { id: string; claims: { text: string }[] }[] };

export const KIND_NAMES: Record<IdeaKind, string> = { forUs: "For us", next: "Next questions", behave: "Behaviours" };

/** The hand-picked icon of each idea that exists on 4 Dec 2026, in the report's own order. */
export const ICONS: Record<string, Partial<Record<IdeaKind, string>>> = {
  frontier: { forUs: "Waypoints ClipboardCheck ScanEye Quote ShieldCheck TrendingUp", next: "Footprints Link2Off Bug Gamepad2 Languages" },
  harness: { forUs: "Scissors OctagonX FlaskConical ListPlus Archive Repeat Lock", next: "ListFilter BellRing Microscope Coins" },
  gapmap: { forUs: "EyeOff Gavel DatabaseBackup Layers", next: "GitCompare Globe ShoppingCart HandCoins" },
  "spider-gait": {
    forUs: "SpiderLeg Anchor Shuffle Bandage", next: "Film Ruler",
    behave: "VolumeX Undo2 Swords Sparkles DoorOpen Rocket Drum CableDown Package Moon Baby Shirt Network Percent SunMoon",
  },
  "spider-round-b": { forUs: "Calculator Anchor", next: "Video Ruler" },
  "mc-spider": { forUs: "SpiderLeg Timer Gauge", next: "BrainCircuit" },
  "mc-ravager": { forUs: "Hand Zap", next: "RotateCw" },
  "mc-dolphin": { forUs: "Waves Gauge", next: "Fish" },
};

/** For ideas written later: the first rule whose words are in the idea wins. */
const RULES: [RegExp, string][] = [
  [/\b(leg|legs|spider|gait|foot|feet)\b/i, "SpiderLeg"],
  [/\b(map|layer)\b/i, "Layers"],
  [/\b(measure|check ?sheet|angle|tolerance|length)\b/i, "Ruler"],
  [/\b(time|timer|tick|seconds|minutes|speed)\b/i, "Timer"],
  [/\b(test|check|proof|verify)\b/i, "ClipboardCheck"],
  [/\b(video|frame|film)\b/i, "Film"],
  [/\b(animation|animate|clip|motion|walk)\b/i, "Footprints"],
  [/\b(swim|water|fish)\b/i, "Waves"],
  [/\b(source|sources|cite|cited|quote)\b/i, "Quote"],
  [/\b(data|record|records|file|files)\b/i, "DatabaseBackup"],
  [/\b(model|agent|agents)\b/i, "BrainCircuit"],
  [/\b(cost|token|tokens|money|fund|funds)\b/i, "Coins"],
  [/\b(rule|hook|hooks|kit|brief|briefs)\b/i, "ListPlus"],
];

export function iconFor(report: string, kind: IdeaKind, index: number, text: string): string {
  return ICONS[report]?.[kind]?.split(" ")[index] ?? RULES.find(([r]) => r.test(text))?.[1] ?? "Lightbulb";
}

/** A short stamp of the words, so a check stays with its idea when the report adds or reorders ideas. */
function stamp(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function ideasOf(doc: Doc): Idea[] {
  const lists: [IdeaKind, string[]][] = [
    ["forUs", (doc.forUs ?? []).map((x) => x.text)],
    ["next", (doc.next ?? []).map((x) => x.question)],
    ["behave", (doc.sections ?? []).find((s) => s.id === "behave")?.claims.map((c) => c.text) ?? []],
  ];
  return lists.flatMap(([kind, texts]) => texts.map((text, index) => ({ report: doc.id, kind, index, text, icon: iconFor(doc.id, kind, index, text), key: `${doc.id}:${kind}:${stamp(text)}` })));
}

/** The words of the press: the report, which idea, and the idea whole. */
export function pressText(i: Pick<Idea, "report" | "kind" | "index" | "text">, on: boolean): string {
  return `${on ? "Queue this idea for implementation" : "Un-queue this idea"} (report ${i.report}, ${KIND_NAMES[i.kind]} idea ${i.index + 1}): ${i.text}`.slice(0, 2000);
}
