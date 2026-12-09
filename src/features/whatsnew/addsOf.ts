/**
 * ✨ NEWSHOVER (J, 8 Dec 2026: "I want to visually see the whats new updates as work from the chat panes that on hover
 * expand on the workspace and highlights the changed part"): which What's new lines a chat added.
 *
 * A chat's lines are the file entries named after its code word (`20261207-2200-paneq.json` → PANEQ). Legacy numbered
 * entries carry no code and belong to no pane.
 *
 * Import-free on purpose: `tests/newshover-unit.mjs` runs it with Node directly.
 */

/** `"20261207-2200-paneq"` → `"paneq"`; null when the id is not `<yyyymmdd>-<hhmm>-<code>`. */
export function codeOfId(id: string | undefined): string | null {
  const m = /^\d{8}-\d{4}-(.+)$/.exec(id ?? "");
  return m ? m[1]!.toLowerCase() : null;
}

export interface PaneAdd { key: string; id: string; words: string; where?: string; open?: string[]; in?: string; explain?: string }

/** The added lines of the chat whose code word is `code`, newest file first, in each file's own order. */
export function addsFor(list: readonly { id?: string; added: readonly { words: string; where?: string; open?: string[]; in?: string; explain?: string }[] }[], code: string | undefined | null): PaneAdd[] {
  const want = (code ?? "").trim().toLowerCase();
  if (!want) return [];
  const mine = list.filter((m) => codeOfId(m.id) === want).sort((a, b) => (a.id! < b.id! ? 1 : a.id! > b.id! ? -1 : 0));
  return mine.flatMap((m) => m.added.map((a, i) => ({ key: `${m.id}+${i}`, id: m.id!, words: a.words, where: a.where, open: a.open, in: a.in, explain: a.explain })));
}

/** 🟡 GOLDTEXT: a press on line `at` clears it and every line above it: their keys, top first. */
export function throughKeys(list: readonly { key: string }[], at: number): string[] {
  return list.slice(0, Math.max(0, Math.min(at, list.length - 1)) + 1).map((a) => a.key);
}

/** What a hovered line says when its part is not on this page: where it lives, in its own words when it has them. */
export function elsewhereWords(a: Pick<PaneAdd, "in" | "where">): string {
  if (a.in) return `Not on this page: it is in ${a.in}`;
  return a.where ? "Not on this page right now: it shows when its panel is open" : "Nothing to point at: this one has no place on screen";
}
