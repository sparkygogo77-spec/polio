/**
 * 📡 FEEDLINE 3 (J, 2 Dec 2026: "put its update feed and the black box with all the updates as well as the 3 most recent
 * update staus box converge all of them so they update in order … make it even more in depth with the indicators for
 * everything that doesnt have one already"): one feed per chat.
 *
 * Before, a chat card had three lists of the same work: its helpers' lines under the name, the black box of steps and
 * messages, and the three newest steps in the status box. Here they are one list in time order, newest at the bottom:
 * the chat's steps, its messages, J's own lines to it, its helpers (indented under it) and the servers it left running.
 * Every line has a kind, and every kind its own dot colour and mark (`FEED_KINDS`), named in the card's key.
 *
 * Import-free on purpose: node runs it straight in `tests/feedline3.mjs`. The words' kind comes from `kindOf` (the
 * card passes `teach.ts`'s `teachOf`), so this file needs nothing else.
 */

import { chainOf } from "./chain.ts";

export type FeedKind =
  | "read" | "edit" | "test" | "build" | "server" | "picture" | "merge" | "ask" | "lock"
  | "helper" | "helperDone" | "message" | "you" | "plan" | "run" | "done" | "work";

export interface FeedKindInfo { word: string; ink: string; means: string }

/** Every kind of line, its word, its dot colour and what it means (the card's key reads this). */
export const FEED_KINDS: Record<FeedKind, FeedKindInfo> = {
  read: { word: "Reading", ink: "#7fc8ff", means: "it opens or searches files to see what is there" },
  edit: { word: "Changing", ink: "#f6f1ff", means: "it writes or edits a file" },
  test: { word: "Testing", ink: "#5fe89a", means: "it runs a test or the type check" },
  build: { word: "Building", ink: "#c9a8ff", means: "it builds the whole Builder (one at a time on your PC)" },
  server: { word: "Server", ink: "#9be36a", means: "a server or script it started is up (it spends no tokens)" },
  picture: { word: "Picture", ink: "#ff9fd6", means: "it takes pictures or makes a round for you to pick from" },
  merge: { word: "Merge", ink: "#5fe8d8", means: "it pushes its work or asks for a merge" },
  ask: { word: "Asking you", ink: "#ff7a7a", means: "a question waits for you" },
  lock: { word: "Waiting", ink: "#ffc35a", means: "it waits its turn for the PC's build lock, or for something else" },
  helper: { word: "Helper", ink: "#b48cff", means: "a helper it started is working (a fresh agent, its own tokens)" },
  helperDone: { word: "Helper done", ink: "#8a76b8", means: "a helper finished and handed its answer back" },
  message: { word: "Said", ink: "#ffe08a", means: "what the chat said in its own words" },
  you: { word: "You", ink: "#ffffff", means: "your own line to this chat" },
  plan: { word: "Planning", ink: "#b9c4ff", means: "it works out what to do next" },
  run: { word: "Running", ink: "#a8e6a0", means: "it runs a command" },
  done: { word: "Done", ink: "#4ee08a", means: "it finished a piece" },
  work: { word: "Working", ink: "#d8d3e6", means: "a step with no kind named" },
};

/** The order the key lists the kinds in. */
export const FEED_KIND_ORDER: readonly FeedKind[] = ["read", "edit", "run", "test", "build", "server", "picture", "merge", "ask", "lock", "helper", "helperDone", "message", "you", "plan", "done", "work"];

export interface FeedLine {
  key: string;
  at: number;
  kind: FeedKind;
  words: string;
  /** 0 = the start of a chain (or the chat's own line); 1 to 3 = a step that came of the one above it, a helper or a server, drawn indented under it (`chain.ts`). */
  depth: 0 | 1 | 2 | 3;
  /** Hover: what it is and where (the file or place it names), and when. */
  hover: string;
  /** A helper's line: its model, tokens and steps, shown after its words. */
  meta?: string;
  /** 🌡 PCLOAD: where a press on its meta goes (a server's page, or the chat a test belongs to). */
  href?: string;
  /** 🖥 CPANEL5b (J, 6 Dec 10:34): back-to-back Reading lines are one; the count of what it read, and the files in the order read. */
  count?: number;
  files?: string[];
}

/**
 * 🖥 CPANEL5c (J, 6 Dec 21:54: "condense these said lines, no need for the 'said' on the left, a more efficient paragraph,
 * I don't need specifics or numbers, even just a line for every new physic I should know"): what a chat said, short and
 * plain: no code, paths or numbers, the first two sentences, about 170 letters at most.
 */
export function condenseSaid(text: string): string {
  const plain = text
    .replace(/`[^`]*`/g, "").replace(/\([^)]*\)/g, "")
    .replace(/[A-Za-z0-9_.\-/\\]+\.(?:tsx?|mjs|cjs|js|json|md|css|html|py|ps1|glb|blend|png|webp|jpe?g|svg|txt|log)\b/g, "")
    .replace(/\b\S*\d\S*\b/g, "").replace(/[*#>_]+/g, " ").replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
  const sentences = plain.match(/[^.!?]+[.!?]?/g)?.map((s) => s.trim()).filter((s) => s.length > 2) ?? [];
  let out = "";
  for (const s of sentences.slice(0, 2)) { if ((out + " " + s).trim().length > 170 && out) break; out = (out + " " + s).trim(); }
  if (out.length > 170) out = out.slice(0, 169).replace(/\s+\S*$/, "") + "…";
  return out || text.trim().slice(0, 170);
}

/** 🖥 CPANEL5b (J, 6 Dec 10:34: "combine these lines so its one reading status since theyre back to back, a counter on the icon, and the link is the linked files in order of read separated by commas"). */
export function combineReads(lines: FeedLine[]): FeedLine[] {
  const out: FeedLine[] = [];
  for (const l of lines) {
    const last = out[out.length - 1];
    if (l.kind === "read" && l.depth === 0 && last && last.kind === "read" && last.depth === 0) {
      const files = [...(last.files ?? [last.words]), l.words].map((w) => w);
      last.files = files; last.count = files.length; last.at = l.at; last.key = last.key.replace(/\+\d+$/, "") + "+" + l.key;
      last.words = files.map((w) => placeOf(w) || w).join(", ");
      last.hover = `Reading ${files.length} things, in order:\n${files.join("\n")}\nLast at ${clock(l.at)}`;
    } else out.push(l.kind === "read" && l.depth === 0 ? { ...l, files: [l.words], count: 1 } : { ...l });
  }
  return out.map((l) => (l.kind === "read" && l.count === 1 ? { ...l, files: undefined, count: undefined } : l));
}

export interface FeedStep { at: number; text: string; kind: string }
export interface FeedHelper { id: string; what: string; model: string; tokens: number; out: number; at: number; finished: boolean; calls?: number }
export interface FeedJob { purpose: string; port: number | null; created: number | null; chat?: string | null; kind?: "server" | "test" | "job"; mb?: number | null; cpu?: number | null }
/** 🌡 PCLOAD (J, 3 Dec: "make it more obvious in the chat pane of what is doing it for what and maybe make it jumpable"):
 *  a job's weight ("1.2 GB · 74% CPU", the CPU as a share of the whole PC) and where a press on it goes. */
export function jobWeight(j: FeedJob): string {
  const mem = typeof j.mb === "number" ? (j.mb >= 1024 ? `${(j.mb / 1024).toFixed(1)} GB` : `${j.mb} MB`) : "";
  const cpu = typeof j.cpu === "number" ? `${j.cpu}% CPU` : "";
  return [mem, cpu].filter(Boolean).join(" · ");
}
export function jobHref(j: FeedJob): string | undefined {
  if (j.port && j.port > 0 && j.port < 65536) return `http://localhost:${j.port}`;
  if (j.chat && /^local_[A-Za-z0-9-]{1,64}$/.test(j.chat)) return `claude://code/continue?session=${encodeURIComponent(j.chat)}`;
  return undefined;
}
const JOB_WORD = { server: "Server", test: "Test", job: "Job" } as const;
export interface FeedMine { at: number; text: string; kind: string }

const PLACE = /([A-Za-z0-9_.\-/\\]+\.(?:tsx?|mjs|cjs|js|json|md|css|html|py|ps1|glb|blend|png|webp|jpe?g|svg|txt|log))\b/;
/** The file or place a line names, for its hover ("where"). */
export function placeOf(words: string): string {
  return PLACE.exec(words)?.[1] ?? "";
}

/** "4.8M", "720k", "312". */
export function tokenWords(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
}

/** A step's kind: the log's own kind where it says one, else the words' (through `kindOf`, the teach rules). */
export function stepKind(text: string, logKind: string, kindOf: (t: string) => string): FeedKind {
  const t = text.toLowerCase();
  if (/\bheavy[- ]?lock\b|\block\b.*\b(wait|queue|held|busy)|\b(wait|queue)\w*\b.*\block\b/.test(t)) return "lock";
  if (/\b(dev server|next dev|server (is )?up|started .*server|port \d{4})\b/.test(t)) return "server";
  if (/\b(merge request|merge-request|pull request|pushed|push(es)? the branch|ready mark|merge: ready)\b/.test(t)) return "merge";
  if (/\b(round|pictures? for (j|you)|iteration)\b/.test(t) && /\b(round|pick)\b/.test(t)) return "picture";
  if (/\bhelper|subagent|agent\b.*\b(start|launch|spawn)/.test(t)) return "helper";
  if (logKind === "edit" || /^(wrote|edited|created) /i.test(text)) return "edit";
  if (logKind === "read" || /^read /i.test(text)) return "read";
  const k = kindOf(text);
  switch (k) {
    case "read": return "read";
    case "change": return "edit";
    case "test": return "test";
    case "build": return "build";
    case "picture": return "picture";
    case "wait": return "lock";
    case "send": return "merge";
    case "ask": return "ask";
    case "plan": return "plan";
    case "done": return "done";
    case "run": return "server";
  }
  return logKind === "run" ? "run" : "work";
}

const ago = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} h`; };
const clock = (at: number) => { const d = new Date(at); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

/** The hover of a helper's line: what "spent" means (J: "are these helpers re used or is each one costing that much everytime"). */
export function helperHover(h: FeedHelper, now: number): string {
  const steps = typeof h.calls === "number" ? `${h.calls} steps` : "steps not counted by this Helper yet";
  return [
    `Helper: ${h.what || "a helper"}${h.model ? ` (${h.model})` : ""}`,
    h.finished ? "Finished; its answer went back to the chat." : `Working; last step ${ago(now - h.at)} ago.`,
    `Spent ${tokenWords(h.tokens)} tokens over ${steps}: each step re-reads that helper's own context, so it grows with every step.`,
    "Each helper is a fresh agent: it is not reused, and its tokens are its own, not added to the chat's count.",
  ].join("\n");
}

/** The helper's short meta after its words: model · spent · steps. */
export function helperMeta(h: FeedHelper): string {
  return [h.model, `spent ${tokenWords(h.tokens)}`, typeof h.calls === "number" ? `${h.calls} steps` : ""].filter(Boolean).join(" · ");
}

/**
 * The chat's one feed, oldest first (the card shows the newest at the bottom). `steps` are its terminal lines (steps,
 * messages, timeline), `mine` J's own lines to it, `helpers` and `jobs` from the Helper's watch read.
 */
export function oneFeed(
  input: { steps: readonly (FeedStep & { source?: string })[]; mine?: readonly FeedMine[]; helpers?: readonly FeedHelper[]; jobs?: readonly FeedJob[]; now: number },
  kindOf: (t: string) => string,
): FeedLine[] {
  const out: FeedLine[] = [];
  input.steps.forEach((s, i) => {
    const words = s.text.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
    if (!words) return;
    const kind: FeedKind = s.source === "message" || s.source === "timeline" ? "message" : stepKind(words, s.kind, kindOf);
    const where = placeOf(words);
    out.push({ key: `s${i}`, at: s.at, kind, words: kind === "message" ? condenseSaid(s.text) : words, depth: 0, hover: [`${FEED_KINDS[kind].word}: ${s.text.length > 400 ? `${s.text.slice(0, 400)}…` : s.text}`, where ? `Where: ${where}` : "", `At ${clock(s.at)}`].filter(Boolean).join("\n") });
  });
  (input.mine ?? []).forEach((m, i) => out.push({ key: `y${i}`, at: m.at, kind: "you", words: m.text, depth: 0, hover: `${m.kind === "note" ? "Your note" : "You said"}: ${m.text}\nAt ${clock(m.at)}` }));
  (input.helpers ?? []).forEach((h) => out.push({ key: `h${h.id}`, at: h.at, kind: h.finished ? "helperDone" : "helper", words: h.what || "a helper", depth: 1, hover: helperHover(h, input.now), meta: helperMeta(h) }));
  (input.jobs ?? []).forEach((j, i) => {
    const at = j.created ?? input.now;
    const kind = j.kind ?? (j.port ? "server" : "job"), weight = jobWeight(j), href = jobHref(j);
    const jump = href ? (href.startsWith("http") ? `\nPress its weight to open its page (port ${j.port}).` : "\nPress its weight to open the chat running it.") : "";
    out.push({ key: `j${i}`, at, kind: "server", words: j.purpose || (j.port ? `a server on port ${j.port}` : "a script"), depth: 1,
      hover: `${JOB_WORD[kind]}: ${j.purpose || "a script"}${j.port ? `\nWhere: port ${j.port}` : ""}${weight ? `\nNow: ${weight}` : ""}\nUp since ${clock(at)}; it spends no tokens.${jump}`,
      meta: [weight, j.port ? `port ${j.port}` : ""].filter(Boolean).join(" · ") || undefined, href });
  });
  return chainOf(combineReads(out.sort((a, b) => a.at - b.at || a.depth - b.depth)));
}
