/**
 * 📝 NOTES: the pure part of the A-Z note colours (no imports, so tests read it under Node).
 * A is the terminal's own gold, then colours far apart from each other, all bright enough to read on black.
 */
export const DEFAULT_INKS: readonly string[] = [
  "#ffd98a", "#7fe7ff", "#ff9bd2", "#b8f56b", "#c4a8ff", "#ffb37a", "#5ff0c0", "#ff8f8f", "#9fb8ff", "#f5f07a",
  "#e59bff", "#7affa1", "#ffc6e8", "#8ae0ff", "#ffcf5c", "#b0ffe0", "#ff9e5e", "#d4ff8a", "#a8c8ff", "#ffa3b8",
  "#80ffd8", "#f0c0ff", "#ffe8a3", "#9ef0ff", "#ffb0f0", "#c8ff70",
];

/**
 * A note's name by its place: N1, N2, N3 … (📝 NOTES4, J 11 Dec 07:43: "maybe this is how notes should work? N1 N2 N3
 * because abcd could be used for codes to @ instead"). Pictures are P1, P2 the same way.
 */
export function letterOf(i: number): string {
  return `N${Math.max(0, Math.floor(i)) + 1}`;
}

/** A letter's colour: J's own pick for it, else the default (letters past Z wear A-Z's colours again). */
export function inkAt(i: number, own: Readonly<Record<number, string>> = {}): string {
  const k = ((Math.floor(i) % 26) + 26) % 26;
  return own[k] ?? DEFAULT_INKS[k]!;
}

/** The place of a note typed after `@` ("n3" → 2), or -1. */
export function placeOfLetter(s: string): number {
  const m = /^n(\d{1,3})$/i.exec(String(s ?? "").trim());
  return m ? Number(m[1]) - 1 : -1;
}
