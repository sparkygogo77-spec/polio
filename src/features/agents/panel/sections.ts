/**
 * 🎨 CHATLOOK item 3 (J, 29 Nov 2026, his marks on the coordinator's message: the "You get" part painted green, "Look
 * at" yellow, "Not done" blue, what follows purple). A chat's report, cut into its sections so each draws as one
 * coloured block. Import-free, so `tests/chatlook-*.mjs` run it straight under node.
 */

export type SectionKind = "lead" | "get" | "look" | "notdone" | "more";
export interface Section { kind: SectionKind; label: string; body: string }

/** Each section's colour: green, yellow, blue, purple as J painted them. */
export const SECTION_INK: Record<Exclude<SectionKind, "lead">, string> = { get: "#3dffae", look: "#ffd166", notdone: "#4dabf7", more: "#b197fc" };

const KNOWN: [RegExp, SectionKind][] = [[/^you get$/i, "get"], [/^look at$/i, "look"], [/^not done$/i, "notdone"]];
/* A head line: "**You get:**", "You get:", "**Your call: the timeline.**", "- **Tests:** …" (a bold head, then words). */
const HEAD = /^\s*(?:[-*•]\s+)?\*\*([^*\n]{2,40}?)\s*:?\s*\*\*\s*:?\s*(.*)$/;
const PLAIN = /^\s*(you get|look at|not done)\s*:\s*(.*)$/i;

/**
 * The sections of `text`, in order. Words before the first head are the lead (drawn as before). Only a report with at
 * least one of the three heads J asks for (You get, Look at, Not done) is cut: any other text comes back as one lead.
 * After those, a bold head of another name ("**Your call:**") starts a section of its own (`more`); one inside a
 * section's list ("- **Tests:** …") stays in it.
 */
export function sectionsOf(text: string): Section[] {
  const lines = text.split(/\r?\n/);
  const out: Section[] = [];
  let cur: Section = { kind: "lead", label: "", body: "" };
  let found = false;
  const push = () => { if (cur.kind !== "lead" || cur.body.trim()) out.push({ ...cur, body: cur.body.replace(/^\n+|\n+$/g, "") }); };
  for (const line of lines) {
    const m = HEAD.exec(line) ?? PLAIN.exec(line);
    const name = m ? m[1]!.trim().replace(/:$/, "") : "";
    const known = m ? KNOWN.find(([re]) => re.test(name))?.[1] : undefined;
    const listItem = /^\s*[-*•]\s+/.test(line);
    if (m && (known || (found && !listItem))) {
      push();
      if (known) found = true;
      cur = { kind: known ?? "more", label: name, body: m[2] ?? "" };
      continue;
    }
    cur.body += (cur.body ? "\n" : "") + line;
  }
  push();
  return found ? out : [{ kind: "lead", label: "", body: text }];
}

/** `**bold**` runs in a line, as plain words and bold words. */
export function boldRuns(s: string): { text: string; bold: boolean }[] {
  const out: { text: string; bold: boolean }[] = [];
  let at = 0;
  for (const m of s.matchAll(/\*\*([^*\n]+?)\*\*/g)) {
    if (m.index! > at) out.push({ text: s.slice(at, m.index), bold: false });
    out.push({ text: m[1]!, bold: true });
    at = m.index! + m[0].length;
  }
  if (at < s.length) out.push({ text: s.slice(at), bold: false });
  return out;
}
