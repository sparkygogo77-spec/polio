/**
 * 🏮 LANTERNWALL part 4 (J, 1 Dec 2026): "Let me immediately mark models for prompting with right click, allowed to
 * select multiple, and immediately prompt a small floating coordinator tab that can expand."
 *
 * The models J marked (right-click on a card toggles one), and the words the tab's line starts with. Import-free.
 */
export type Marked = { id: string; name: string; path?: string };

/** The line's start for the marked models: their names (and files), so the coordinator knows exactly which. */
export function promptStart(mod: string, marked: readonly Marked[]): string {
  if (!marked.length) return "";
  const list = marked.map((m) => (m.path ? `${m.name} (${m.path})` : m.name)).join(", ");
  return `${mod} model${marked.length === 1 ? "" : "s"} ${list}: `;
}

/** A right-click: marked → unmarked, else added at the end. */
export const toggleMark = (list: readonly Marked[], m: Marked): Marked[] =>
  list.some((x) => x.id === m.id) ? list.filter((x) => x.id !== m.id) : [...list, m];
