/**
 * 🟡 GOLDTEXT (J, 8 Dec 21:18: "i should have been provided answered to all of my quetions in a single paragraph or two
 * line by line, then i want it to respond the same way in the biulder coordinator and i want each response for
 * everything i said and its change mentioned with a colormatched font to its chat and the text is linkable to its chat
 * pane"): a coordinator's answer to J, one line per thing he said, each line naming the chat that does it.
 *
 * The coordinator writes each such line as
 *
 *     1. [GOLDTEXT] Gold Added lines you click away: building now.
 *
 * (the number, or a "-" / "•", is optional; the code word in square brackets is the chat's code, capitals). The
 * Builder draws that line in the chat's colour, as a link to its pane. Lines without a code stay plain words.
 * Lower-case tokens the message box makes (`[pic 2]`, `[note 3]`, `[line X]`, `[research]`) never match.
 *
 * Import-free on purpose: `tests/goldtext-unit.mjs` runs it with Node directly.
 */
export type PointLine =
  | { kind: "point"; n: string; code: string; words: string }
  | { kind: "text"; text: string };

const POINT = /^\s*(?:(\d{1,3})[.)]|[-•·*])?\s*\[([A-Z][A-Z0-9-]{1,23})\]\s*[:·—-]?\s*(.+)$/;

/** The message as its lines, or null when no line names a chat (then it is drawn as before). */
export function pointLinesOf(text: string): PointLine[] | null {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let points = 0;
  const out: PointLine[] = lines.map((l) => {
    const m = POINT.exec(l);
    if (!m) return { kind: "text", text: l };
    points++;
    return { kind: "point", n: m[1] ?? "", code: m[2]!, words: m[3]!.trim() };
  });
  if (!points) return null;
  /* Blank lines at the ends say nothing. */
  while (out.length && out[0]!.kind === "text" && !(out[0] as { text: string }).text.trim()) out.shift();
  while (out.length && out[out.length - 1]!.kind === "text" && !(out[out.length - 1] as { text: string }).text.trim()) out.pop();
  return out;
}

/** A chat as the lines need it. */
export interface PointChat { id: string; code?: string; lane?: string; name?: string }

/** The chat a line's code names: by code word, then lane, then a name that starts with it. */
export function chatOfCode<T extends PointChat>(chats: readonly T[], code: string): T | null {
  const want = code.trim().toUpperCase();
  if (!want) return null;
  return chats.find((c) => (c.code ?? "").toUpperCase() === want)
    ?? chats.find((c) => (c.lane ?? "").toUpperCase() === want)
    ?? chats.find((c) => new RegExp(`(^|\\s)${want.replace(/[-]/g, "\\-")}(\\b|$)`, "i").test(c.name ?? ""))
    ?? null;
}
