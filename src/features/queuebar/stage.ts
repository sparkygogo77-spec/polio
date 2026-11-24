/**
 * 📶 QBAR: HOW FAR EACH OF J'S CHANGES HAS GOT (J, 18 Nov 2026: "I need an indicator for how many of my edits are behind
 * … some queue loading bars based on where chats are at and if their working on the thing i asked for"; his pick, a
 * rainbow candy-stripe bar per task beside the green coordinator button: Pleo/handovers/open/qbar/j-rainbow-bar.png).
 *
 * The pure half: a change from the coordinator's `marks-status.json` (served by the Helper at `/lanes/marks`) and the
 * row of the chat on it (lanes.json) give how full its bar is and whether its stripes move. Nothing of the page here,
 * so a check can run it on its own.
 *
 *   sent → a chat took it → building → merging → live; the bar fills a quarter a stage, and inside Building by the
 *   chat's steps of its budget. Held sits at the start of Merging. It moves only while its chat is working.
 */

export type StageGroup = { id: string; title: string; state: string; merge?: number; why?: string; chat?: { code: string; emoji?: string; id?: string } | null; edits?: { press: string; n: number[] | number }[] };
export type StageChat = { id: string; code?: string; state?: string; steps?: number; budget?: number };

export const STAGES = ["Sent", "A chat took it", "Building", "Merging", "Live"] as const;
/** The rainbow J drew, left to right. */
export const RAINBOW = ["#ff3b30", "#ff9500", "#ffd60a", "#34c759", "#0a84ff", "#8e44ff", "#ff2d87"] as const;

export type Stage = {
  /** 0 Sent, 1 a chat took it, 2 Building, 3 Merging (or held), 4 Live. */
  stage: number;
  /** How full the bar is, 0..1. */
  fill: number;
  /** Its chat is working on it right now: the stripes slide. */
  moving: boolean;
  held: boolean;
  /** One short line: "Building · SKY working, step 108 of 120". */
  words: string;
};

const done = (s: string) => s === "live" || s === "dropped";
/** The changes not live yet (dropped ones are gone, not waiting). */
export const waitingOf = <G extends StageGroup>(groups: readonly G[]) => groups.filter((g) => !done(g.state));
/** "7 of 11": waiting out of every change that was not dropped. */
export function countWords(groups: readonly StageGroup[]): { waiting: number; all: number; words: string } {
  const all = groups.filter((g) => g.state !== "dropped").length;
  const waiting = waitingOf(groups).length;
  return { waiting, all, words: `${waiting} of ${all}` };
}

/** The chat's row for a change: by its id, else by its code word. */
export function chatOf(g: StageGroup, chats: readonly StageChat[]): StageChat | null {
  if (!g.chat) return null;
  return chats.find((c) => g.chat?.id && c.id === g.chat.id) ?? chats.find((c) => c.code && c.code === g.chat?.code) ?? null;
}

export function stageOf(g: StageGroup, chat: StageChat | null): Stage {
  const working = !!chat && chat.state === "work";
  const who = g.chat ? `${g.chat.code}${chat ? (working ? " working" : " idle") : ""}` : "no chat on it yet";
  if (g.state === "live") return { stage: 4, fill: 1, moving: false, held: false, words: "Live" };
  if (g.state === "dropped") return { stage: 4, fill: 1, moving: false, held: false, words: "Dropped" };
  if (g.state === "held") return { stage: 3, fill: 0.75, moving: false, held: true, words: `Held${g.why ? `: ${g.why}` : ""}` };
  if (g.state === "merging") return { stage: 3, fill: 0.875, moving: working, held: false, words: `Merging${g.merge ? ` (Merges ${g.merge})` : ""} · ${who}` };
  if (g.state === "building") {
    const share = chat?.budget && chat.steps ? Math.max(0.1, Math.min(0.9, chat.steps / chat.budget)) : 0.3;
    const step = chat?.budget && chat.steps ? `, step ${chat.steps} of ${chat.budget}` : "";
    return { stage: 2, fill: (2 + share) / 4, moving: working, held: false, words: `Building · ${who}${step}` };
  }
  if (g.chat) return { stage: 1, fill: 0.375, moving: working, held: false, words: `A chat took it · ${who}` };
  return { stage: 0, fill: 0.08, moving: false, held: false, words: "Sent · no chat on it yet" };
}

/**
 * 🎛️ PANEL2 (J, 24 Nov: "i dont know why there are two"): waiting changes whose bars would say the same thing (the same
 * chat at the same stage and step) are one bar, with how many it stands for. Order kept: a bar stands where its first
 * change stood.
 */
export function sameBars<G extends StageGroup>(groups: readonly G[], chats: readonly StageChat[]): { ids: string[]; g: G; st: Stage; titles: string[] }[] {
  const out: { ids: string[]; g: G; st: Stage; titles: string[] }[] = [];
  const at = new Map<string, number>();
  for (const g of waitingOf(groups)) {
    const st = stageOf(g, chatOf(g, chats));
    const key = `${g.chat?.id || g.chat?.code || ""}|${st.words}|${st.moving ? 1 : 0}`;
    const i = at.get(key);
    if (i === undefined) { at.set(key, out.length); out.push({ ids: [g.id], g, st, titles: [g.title] }); }
    else { out[i]!.ids.push(g.id); out[i]!.titles.push(g.title); }
  }
  return out;
}

/** 🎛️ PANEL2: the count in words J can read: "2 changes waiting" (out of every change he sent that was not dropped). */
export const waitingWords = (waiting: number) => (waiting ? `${waiting} ${waiting === 1 ? "change" : "changes"} waiting` : "all live");

/** How many edits a change carries (a press named with no numbers counts as one). */
export const editsIn = (g: StageGroup) => (g.edits ?? []).reduce((s, e) => s + Math.max(1, Array.isArray(e.n) ? e.n.length : 1), 0);

/* ---------------------------------------------------------------- a coordinator's own colour */

/** A colour J can give a coordinator: "#rrggbb". */
export const HEX = /^#[0-9a-f]{6}$/i;
/** The swatches on the coordinator button's menu (J: green, blue, amber, red, purple, pink, teal, white, silver, graphite, black, then his own). */
export const SWATCHES: { name: string; hex: string }[] = [
  { name: "green", hex: "#2fd27a" }, { name: "blue", hex: "#2f7bff" }, { name: "amber", hex: "#f2a51f" }, { name: "red", hex: "#ff4a3d" },
  { name: "purple", hex: "#a06bff" }, { name: "pink", hex: "#ff7ab8" }, { name: "teal", hex: "#22d3c0" },
  /* 🧹 PANEL3 (J, 19 Nov: "maybe a white? a black even?"): the greys, light to dark. */
  { name: "white", hex: "#f4f5f7" }, { name: "silver", hex: "#b4b9c2" }, { name: "graphite", hex: "#4a4e57" }, { name: "black", hex: "#0b0b0d" },
];
