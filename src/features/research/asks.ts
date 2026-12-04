/**
 * 📄 PAPERVIEW (J, 4 Dec: "I also need a place to prompt for the next research papers the bottom box doesnt
 * suffice"): what J asked for, kept whole in this browser, and the words that go to the coordinator. A report that
 * carries `"ask": "<id>"` is the answer to that ask.
 */
export type AskKind = "paper" | "timeline";
export type Ask = { id: string; at: number; text: string; kind: AskKind; base?: string; pictures: number; sent: boolean };
export type AskState = "not sent" | "waiting" | "being written" | "done";

export const ASKS_KEY = "polio.research.asks";
export const DRAFT_KEY = "polio.research.askDraft";

export const askId = (now = Date.now()) => `ask-${now.toString(36)}`;

/** The press's words: three lines for the coordinator, then J's note exactly as he wrote it. */
export function askWords(a: Pick<Ask, "id" | "kind" | "base" | "text" | "pictures">): string {
  const head = [
    `Research ask ${a.id}: a ${a.kind}${a.base ? `, building on the report "${a.base}"` : ""}${a.pictures ? `, with ${a.pictures} picture${a.pictures === 1 ? "" : "s"}` : ""}.`,
    `The chat that writes it puts "ask": "${a.id}" in the report file, so J's list shows its state.`,
    "J's note, whole:",
  ];
  return `${head.join("\n")}\n\n${a.text}`;
}

export function stateOfAsk(a: Ask, answer?: { status: string }): AskState {
  if (answer) return answer.status === "done" ? "done" : "being written";
  return a.sent ? "waiting" : "not sent";
}

export function readAsks(raw: string | null): Ask[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((a) => a && typeof a.id === "string" && typeof a.text === "string") : [];
  } catch { return []; }
}
