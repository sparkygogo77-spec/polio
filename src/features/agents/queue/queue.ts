/**
 * 🚀 STARTER (J, 6 Dec 2026: "can yo ulist every single prepared one you have and i just start them appropriately
 * without prompting you"; "I need to access these boxes from within the chat panes as options and i need it in a
 * status line"): what the C-Panel's queue line and each pane's Start / Stop / next read and write. Import-free, so
 * `tests/starter-queue.mjs` runs it with no server.
 *
 * Prepared = a lanes.json row with no chat yet (`pending:<CODE>`, written by start-lane.mjs or queue/successor.mjs),
 * not finished. Working = a real chat that is not finished (pending rows say `state: "work"` too, so they are left out
 * here: `workingNow` in ../limits/room.ts counts them, which made "N working" read high).
 *
 * Start (report `handovers/open/research/starter.json`): the desktop app's own link `claude://code/new?q=…&folder=…`
 * opens a NEW chat in Pleo's folder with the whole start line typed in; J presses Send. No coordinator turn, no
 * Helper. Where the link cannot open (the phone), `startPress` leaves a `continue` press the coordinator carries out.
 * Stop: a `say` press to the chat ("finish the line you are on, hand over, stop"), relayed by the coordinator.
 */

/** Pleo's folder on J's PC: where every lane chat starts (CLAUDE.md there says where things are). */
export const PLEO_FOLDER = "C:\\Users\\Josh\\Downloads\\New folder";

/** The row fields the queue reads (a LaneChat has them all). */
export interface QueueChat {
  id: string;
  name?: string;
  code?: string;
  emoji?: string;
  title?: string;
  model?: string;
  effort?: string;
  kit?: string;
  lane?: string;
  kind?: string;
  state?: string;
  after?: string;
  runBy?: string;
  archived?: boolean;
  helper?: boolean;
  toMerge?: boolean;
  sentAt?: number | null;
  begun?: number;
  colour?: string | null;
}
export interface QueueFeed { coordinators: { id: string; retired?: boolean; chats: QueueChat[] }[] }

const done = (x: QueueChat) => x.state === "done" || x.state === "merge" || x.toMerge === true || x.archived === true;
export const isPrepared = (x: QueueChat) => x.id.startsWith("pending:") && !done(x);
export const isWorkingChat = (x: QueueChat) => !x.id.startsWith("pending:") && !done(x) && x.helper !== true && !String(x.kind ?? "").includes("coordinator") && (x.state === "work" || x.state === "need");
export const codeOf = (x: QueueChat) => (x.code || x.id.replace(/^pending:/, "") || x.name || "").toUpperCase();
const all = (feed: QueueFeed | null) => (feed ? feed.coordinators.flatMap((c) => c.chats) : []);

/** Every prepared chat, once each (a code written twice keeps its first row), in the order the coordinators wrote them. */
export function preparedOf(feed: QueueFeed | null): QueueChat[] {
  const seen = new Set<string>();
  return all(feed).filter((x) => { if (!isPrepared(x)) return false; const k = codeOf(x); if (seen.has(k)) return false; seen.add(k); return true; });
}
/** Lane chats working now (prepared rows left out); null with no feed, never a made-up 0. */
export function workingOf(feed: QueueFeed | null): number | null {
  return feed ? all(feed).filter(isWorkingChat).length : null;
}
/** The prepared follow-ons of one chat (`after` names its code): its pane's "next: …". */
export function followOns(feed: QueueFeed | null, chat: QueueChat): QueueChat[] {
  const me = codeOf(chat);
  return me ? preparedOf(feed).filter((x) => (x.after ?? "").toUpperCase() === me) : [];
}

/** The status line's words: "3 prepared · 4 working of 5". */
export function queueWords(prepared: number, working: number | null, slots: number): string {
  const w = working === null ? `up to ${slots} at once` : `${working} working of ${slots}`;
  return `${prepared} prepared · ${w}`;
}

/** 🔀 STARTSWAP (J, 7 Dec: "remove the 0 working of 5 count"): the line says only what waits. */
export const preparedWords = (n: number) => `${n} prepared`;

/**
 * 🔀 STARTSWAP (J, 7 Dec: "turns all the chat panes into the start cards by most recent in the bottom like in claude"):
 * a column's start cards: its prepared chats, once each, oldest first so the newest is at the bottom (Claude's own list).
 * A row with no time keeps the order it was written in (written later = newer).
 */
export function startCardsOf(chats: readonly QueueChat[]): QueueChat[] {
  const seen = new Set<string>();
  const when = (x: QueueChat) => x.begun ?? x.sentAt ?? null;
  return chats.map((x, i) => ({ x, i })).filter(({ x }) => { if (!isPrepared(x)) return false; const k = codeOf(x); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => { const ta = when(a.x), tb = when(b.x); return ta !== null && tb !== null && ta !== tb ? ta - tb : a.i - b.i; })
    .map(({ x }) => x);
}

/** Which mark a model wears ("Sonnet 5.5" → sonnet); a model we do not know is "other". */
export function modelKind(model?: string): "opus" | "sonnet" | "fable" | "haiku" | "other" {
  const m = (model ?? "").toLowerCase();
  return m.includes("opus") ? "opus" : m.includes("sonnet") ? "sonnet" : m.includes("fable") ? "fable" : m.includes("haiku") ? "haiku" : "other";
}
/** The hover's words for a model: "Sonnet 5.5 · medium effort". */
export const modelWords = (model?: string, effort?: string) => (model ? `${model.trim()}${effort?.trim() ? ` · ${effort.trim()} effort` : ""}` : "");

const kitSkill =(kit?: string) => (kit ? (kit.startsWith("kit-") ? kit : `kit-${kit.replace(/\s.*$/, "")}`) : "kit-builder-lane");
const briefOf = (x: QueueChat) => `handovers/open/${(x.lane || codeOf(x)).toLowerCase()}-brief.md`;

/** The link cannot set the app's model (it reads only the words and the folder): the first line and the pressed card say it. */
const modelLine = (model: string, effort?: string) => `[${model}${effort ? ` ${effort}` : ""}: pick it in the model menu, then Send]`;
/** What a pressed card says. */
export const pickWords = (model?: string, effort?: string) => (model ? `In the app: pick ${model}${effort ? ` ${effort}` : ""}, then Send` : "In the app: press Send");

/** The first message a prepared chat gets: the same three lines a coordinator sends when it starts one. */
export function startPrompt(x: QueueChat): string {
  const code = codeOf(x);
  return [
    ...(x.model ? [modelLine(x.model, x.effort)] : []),
    `You are lane ${code} (${x.emoji ?? "🧩"}) of Polio${x.title ? `: ${x.title}` : ""}. J started you from the C-Panel's queue (no coordinator turn).`,
    `First call the skill \`${kitSkill(x.kit)}\`, then run \`node agents/start.mjs ${code} < /dev/null\` from \`${PLEO_FOLDER}\`, then \`node agents/start-lane.mjs --started ${code} $CLAUDE_CODE_HOST_SESSION_ID < /dev/null\` (puts your id on the row); your brief is \`${briefOf(x)}\`.`,
    `Done = what the brief says, tests green; your last message is three lines for J (You get · Look at · Not done); handover \`handovers/open/${(x.lane || code).toLowerCase()}.md\`. End with \`node agents/finish.mjs ${code}\`.`,
  ].join("\n");
}

/** The desktop app's new-chat link with the start line typed in (it never sends by itself). */
export const appLink = (prompt: string, folder = PLEO_FOLDER) => `claude://code/new?q=${encodeURIComponent(prompt)}&folder=${encodeURIComponent(folder)}`;
export const startLink = (x: QueueChat, folder = PLEO_FOLDER) => appLink(startPrompt(x), folder);

/** The press for the coordinator to start it instead (the phone, or a Builder with no app on the PC). */
export const startPress = (x: QueueChat) => ({ kind: "continue", target: `pending:${codeOf(x)}`, text: `Start the prepared chat ${x.emoji ?? ""} ${codeOf(x)} now (J pressed Start in the C-Panel queue): start_session with its brief ${briefOf(x)}.`.replace(/\s+/g, " ") });

/** Stop: words to the chat itself, relayed by the coordinator; the chat ends cleanly with its handover. */
export const STOP_WORDS = "⏹ Stop (J pressed Stop in the C-Panel): finish the line you are on, write your handover with ## Not done, and stop.";
export const stopPress = (x: QueueChat) => ({ kind: "say", target: x.id, text: STOP_WORDS });

/**
 * 🚀 STARTPAGE (J, 11 Dec 2026: "always be able to start a coordinator that is not an extension of the previous one or
 * attached at all"; "tell it to check builder notes, start the first 5 solid lanes which should be opus 5.5 med or high"):
 * a coordinator of its own. Its first command takes it a seat and carries nothing over.
 */
export function startCoordinatorPrompt(o: { model: string; effort: string; words?: string }): string {
  return [
    modelLine(o.model, o.effort),
    "You are a new coordinator of Polio, started by J from the Start page. You are not a continuation of the last coordinator: do not read its chat or handout.",
    `Your first command, from \`${PLEO_FOLDER}\`: \`node agents/handover.mjs --fresh < /dev/null\`. It gives you your own seat and prints what to do; do it at once, starting with the skill \`kit-coordinator\`.`,
    "Check J's Builder notes, start the first 5 solid ones on Opus 5.5 (medium or high as you judge), and leave start cards for the rest: at least 8, 20 at most.",
    ...(o.words?.trim() ? ["", "J's words, whole:", o.words.trim()] : []),
  ].join("\n");
}

/** The merge card: needs no prepared row (its first command writes its own), so the card is always there. */
export function mergePrompt(o: { model: string; effort: string }): string {
  return [
    modelLine(o.model, o.effort),
    "You are a merge chat of Polio, started by J from the Start page's merge card.",
    `First call the skill \`kit-builder-lane\`, then run \`node agents/queue/merge-start.mjs < /dev/null\` from \`${PLEO_FOLDER}\`: it puts you on the board and prints your brief. Decide yourself what merges; do not ask J.`,
  ].join("\n");
}

/**
 * 🚀 STARTER line 5: New coordinator, complete on its own: the link starts the next coordinator, whose first act is
 * the mechanical hand-over (`agents/handover.mjs <old id> <old n>`) and the rest of NEW-COORDINATOR-SEQUENCE.md.
 */
export function newCoordinatorPrompt(o: { oldId: string; oldN: number | null; model: string; effort: string; words?: string; mode?: "carry" | "fresh" }): string {
  if (o.mode === "fresh") return startCoordinatorPrompt(o);
  const n = o.oldN ?? "<n>";
  return [
    `You are the new coordinator of Polio, started by J from the C-Panel's New coordinator button (carry the old coordinator's work).`,
    `First call the skill \`kit-coordinator\`. Then run \`node agents/handover.mjs ${o.oldId || "<old id>"} ${n} < /dev/null\` from \`${PLEO_FOLDER}\` (the mechanical hand-over: handout, watchers, lane list) and do the rest of \`handovers/NEW-COORDINATOR-SEQUENCE.md\` at once, no questions.`,
    `J picked ${o.model} ${o.effort} for you: if the app's model menu shows another, say so in one line.`,
    ...(o.words?.trim() ? ["", "J's words, whole:", o.words.trim()] : []),
  ].join("\n");
}
